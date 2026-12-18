/**
 * 反馈页的提交逻辑（契约 §4.5 `POST /v1/feedback`）。
 *
 * 三条纪律：
 * 1. **正文约束前后端各写一份**：这里用 rune 计数（`[...text].length`）与服务端
 *    `utf8.RuneCountInString` 对齐，避免「前端说没超、后端 413」。background 侧会再复核一次
 *    （消息通道对任意扩展页面可达）。
 * 2. **幂等键一次页面访问一个**：`client_token` 生成一次，提交失败重试复用它，
 *    成功后「再写一条」才换新的。服务端据此把重试变成 no-op，而不是第二条工单。
 * 3. **凭据不出 background**：这里只发 `FEEDBACK_SUBMIT_REQUEST` 消息，不直接碰 `/v1/*`
 *    （`shared/auth/facade.ts` 的约束）；错误按 background 回传的结构化 code 映射，不猜文案。
 */
import { useCallback, useRef, useState } from "react"

import { trackEvent } from "@/shared/analytics"
import type { FeedbackSubmitResponse } from "@/shared/auth/types"
import { MESSAGE_TYPES } from "@/shared/constants"

/** 与服务端 `feedback.MaxBody` / `feedback.MaxContact` 保持一致（rune 计数） */
export const MAX_FEEDBACK_BODY = 2000
export const MAX_FEEDBACK_CONTACT = 200

export type FeedbackPhase = "idle" | "submitting" | "success" | "error"

/** 页面能区分的错误种类；每种对应一句文案（见 locale 的 `feedback.err*`） */
export type FeedbackErrorKind = "empty" | "tooLong" | "rate" | "network" | "server"

export interface FeedbackState {
  phase: FeedbackPhase
  error: FeedbackErrorKind | null
}


/** 按 rune 计数：emoji 与中文都算一个字符，与服务端口径一致 */
export function runeLength(value: string): number {
  return [...value].length
}

function newClientToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  // 老浏览器兜底：32 位 hex，只含 [0-9a-f]，满足服务端的字符白名单
  return Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10)).join("")
}

/** 纯校验：返回第一个不合格的原因，全部合格返回 null（单测覆盖点） */
export function validateFeedback(text: string, contact: string): FeedbackErrorKind | null {
  if (text.trim() === "") return "empty"
  if (runeLength(text.trim()) > MAX_FEEDBACK_BODY) return "tooLong"
  if (runeLength(contact.trim()) > MAX_FEEDBACK_CONTACT) return "tooLong"
  return null
}

/** 把 background 回传的结构化 code 映射成页面文案（不看文案、不猜原因） */
export function feedbackErrorKind(code: string | undefined): FeedbackErrorKind {
  switch (code) {
    case "rate_limited":
      return "rate"
    case "network":
      return "network"
    case "invalid":
      return "tooLong"
    default:
      return "server"
  }
}

/** 走 background 代发（Bearer 凭据只在 background，见 `shared/auth/feedback.ts`） */
async function requestSubmit(payload: {
  text: string
  contact: string
  uiLang: string
  clientToken: string
}): Promise<FeedbackSubmitResponse> {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.FEEDBACK_SUBMIT_REQUEST,
      payload
    })) as FeedbackSubmitResponse | undefined
    if (!response || typeof response !== "object" || typeof response.success !== "boolean") {
      return { success: false, code: "server", error: "no response" }
    }
    return response
  } catch {
    return { success: false, code: "server", error: "message channel closed" }
  }
}

function uiLang(): string {
  try {
    return chrome.i18n?.getUILanguage?.() ?? ""
  } catch {
    return ""
  }
}

export function useFeedbackSubmit() {
  const [state, setState] = useState<FeedbackState>({ phase: "idle", error: null })
  const clientToken = useRef<string>(newClientToken())

  const submit = useCallback(async (text: string, contact: string) => {
    const invalid = validateFeedback(text, contact)
    if (invalid) {
      setState({ phase: "error", error: invalid })
      return
    }
    const body = text.trim()

    setState({ phase: "submitting", error: null })
    const response = await requestSubmit({
      text: body,
      contact: contact.trim(),
      uiLang: uiLang(),
      clientToken: clientToken.current
    })
    if (response.success) {
      void trackEvent("feedback_submitted", { length_bucket: lengthBucket(body) })
      setState({ phase: "success", error: null })
      return
    }
    const kind = feedbackErrorKind(response.code)
    void trackEvent("feedback_failed", { reason: kind })
    setState({ phase: "error", error: kind })
  }, [])

  /** 「再写一条」：清空状态并换一个新幂等键（否则服务端会把新内容当重放） */
  const reset = useCallback(() => {
    clientToken.current = newClientToken()
    setState({ phase: "idle", error: null })
  }, [])

  return { state, submit, reset }
}

/** 埋点只放分桶，不放正文长度原值（`ANALYTICS.md` §3 属性规范） */
export function lengthBucket(value: string): "s" | "m" | "l" {
  const size = runeLength(value)
  if (size < 100) return "s"
  if (size < 600) return "m"
  return "l"
}
