/**
 * 反馈工单（`POST /v1/feedback`，契约 §4.5）。
 *
 * **只在 background 里调用**：Bearer 凭据（登录态 access token 或匿名 device token）只存在于
 * background，UI 侧按 `facade.ts` 的约束没有直连 `/v1/*` 的路径。反馈页因此走
 * `FEEDBACK_SUBMIT_REQUEST` 消息，由 background 代发。
 *
 * 三条纪律：
 * 1. **不猜原因**：错误只按 `AuthError.code` / HTTP status 归类成页面能用的四类；
 * 2. **不落日志**：正文与联系方式是用户自由文本 / PII，任何 `console` 都不带它们；
 * 3. **载荷复核**：消息通道对任意扩展页面可达，长度在这里再收一次（页面侧的计数只是体验）。
 */
import { AuthError } from "@/shared/auth/errors"
import { apiJson } from "@/shared/auth/request"
import type { FeedbackSubmitResponse } from "@/shared/auth/types"

/** 与 `aiction-api` 的 `feedback.MaxBody` / `MaxContact` 一致（rune 计数） */
export const MAX_FEEDBACK_BODY = 2000
export const MAX_FEEDBACK_CONTACT = 200
/** 幂等键字符集与长度（契约 §4.5） */
const CLIENT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,100}$/

export interface FeedbackSubmitInput {
  text: string
  contact?: string
  uiLang?: string
  clientToken: string
}

/** rune 长度：与服务端 `utf8.RuneCountInString` 同口径 */
export function runeLength(value: string): number {
  return [...value].length
}

interface FeedbackCreated {
  id: string
  created_at: string
}

/** 结构校验：服务端返回的不是 `{id: string}` 就按服务端错误处理，不假装成功 */
function parseCreated(raw: unknown): FeedbackCreated | null {
  if (!raw || typeof raw !== "object") return null
  const record = raw as Record<string, unknown>
  const id = typeof record.id === "string" ? record.id.trim() : ""
  if (!id) return null
  return { id, created_at: typeof record.created_at === "string" ? record.created_at : "" }
}

export async function submitFeedback(input: FeedbackSubmitInput): Promise<FeedbackSubmitResponse> {
  const text = String(input.text ?? "").trim()
  const contact = String(input.contact ?? "").trim()
  const clientToken = String(input.clientToken ?? "").trim()

  if (text === "" || runeLength(text) > MAX_FEEDBACK_BODY) {
    return { success: false, code: "invalid", error: "invalid feedback text" }
  }
  if (runeLength(contact) > MAX_FEEDBACK_CONTACT) {
    return { success: false, code: "invalid", error: "invalid feedback contact" }
  }
  if (!CLIENT_TOKEN_PATTERN.test(clientToken)) {
    return { success: false, code: "invalid", error: "invalid client token" }
  }

  try {
    const raw = await apiJson<unknown>("/v1/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        // 空字符串与缺字段等价：契约里 contact 是可选的
        ...(contact ? { contact } : {}),
        ...(input.uiLang ? { ui_lang: String(input.uiLang).slice(0, 32) } : {}),
        client_token: clientToken
      })
    })
    const created = parseCreated(raw)
    if (!created) {
      return { success: false, code: "server", error: "unexpected feedback response" }
    }
    return { success: true, id: created.id }
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.code === "RATE_LIMITED") {
        return { success: false, code: "rate_limited", error: "rate limited" }
      }
      // 4xx 说明本地复核漏了（页面与 background 的约束不一致），归 server 让用户重试也没用，
      // 但不要把服务端原文透出去（可能含内部标识）。
      if (error.status !== undefined && error.status < 500 && error.status !== 429) {
        return { success: false, code: "invalid", error: "rejected by server" }
      }
      return { success: false, code: "network", error: "network or server failure" }
    }
    return { success: false, code: "server", error: "unexpected failure" }
  }
}
