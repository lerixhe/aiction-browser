/**
 * 请求构造（`prepareChatRequest`）：真实对话与「测试连接」共用这一处，M2 只加了两件事。
 *
 * 这两件事都很容易被「顺手改坏」：
 * - `X-AIction-Feature` 只在**官方** provider 上加（给第三方端点送无意义的头不合适）；
 * - 官方链路不吃用户的 `modelParams`（网关按档位强制覆盖，客户端传什么都不重要）。
 */
import { describe, expect, it } from "vitest"
import { prepareChatRequest, shouldRescueOfficial401 } from "@/shared/chat-stream"
import type { ProviderConfig } from "@/shared/types"

const signal = new AbortController().signal

const official: ProviderConfig = {
  id: "official",
  kind: "official",
  name: "AIction",
  apiKey: "",
  apiBaseUrl: "https://api.example/v1",
  model: "aiction-fast",
  modelParams: {}
}

const byok: ProviderConfig = {
  id: "byok-1",
  name: "Mine",
  apiKey: "sk-1",
  apiBaseUrl: "https://endpoint.example/v1",
  model: "gpt-x",
  modelParams: {}
}

const messages = [
  { role: "system" as const, content: "sys" },
  { role: "user" as const, content: "hi" }
]

describe("官方链路的计费主体头（契约 §6.1）", () => {
  it("官方 provider 带上 X-AIction-Feature", () => {
    const { streamParams } = prepareChatRequest({ provider: official, messages, signal, feature: "page_qa" })
    expect(streamParams.headers).toEqual({ "X-AIction-Feature": "page_qa" })
  })

  it("调用点没传 feature 时落到 selection_chat（服务端白名单里最保守的一档）", () => {
    const { streamParams } = prepareChatRequest({ provider: official, messages, signal })
    expect(streamParams.headers).toEqual({ "X-AIction-Feature": "selection_chat" })
  })

  it("BYOK 不加这个头（不给第三方端点送无意义的计费标注）", () => {
    const { streamParams } = prepareChatRequest({ provider: byok, messages, signal, feature: "selection_chat" })
    expect(streamParams.headers).toBeUndefined()
  })

  it("官方 provider 带上会话 ID（契约 §1.3），BYOK 不带", () => {
    const officialRequest = prepareChatRequest({
      provider: official,
      messages,
      signal,
      sessionId: "conv-abc-123"
    })
    expect(officialRequest.streamParams.headers).toEqual({
      "X-AIction-Feature": "selection_chat",
      "X-AIction-Session-Id": "conv-abc-123"
    })

    const byokRequest = prepareChatRequest({ provider: byok, messages, signal, sessionId: "conv-abc-123" })
    expect(byokRequest.streamParams.headers).toBeUndefined()
  })

  it("没有会话 ID 时官方链路不发这个头（服务端按主体兜底，不因缺头失败）", () => {
    const { streamParams } = prepareChatRequest({ provider: official, messages, signal })
    expect(streamParams.headers).not.toHaveProperty("X-AIction-Session-Id")
  })

  it("官方链路带上契约 §1.3 的四个通用头（网关强制校验）", () => {
    const apiHeaders = {
      "X-Ext-Id": "ext-1",
      "X-Client-Version": "0.0.0",
      "X-Device-Id": "device-1",
      "X-Platform": "chrome"
    }
    const { streamParams } = prepareChatRequest({
      provider: official,
      messages,
      signal,
      feature: "page_qa",
      apiHeaders
    })
    expect(streamParams.headers).toEqual({ ...apiHeaders, "X-AIction-Feature": "page_qa" })
  })
})

describe("官方链路的参数", () => {
  it("官方 provider 即使带着 modelParams 也不发（网关按档位强制覆盖）", () => {
    // 这条断言必须是**真的不变量**而不是 fixture 恰好为空：
    // 官方 provider 的 modelParams 由 buildOfficialProvider 造成 {}，但「恰好为空」
    // 一旦有人给官方 provider 填上参数就会失效，而网关会忽略/报错，用户看不到任何提示。
    const officialWithParams = {
      ...official,
      modelParams: { maxTokens: 4096, contextSize: 500, reasoning: true, reasoningEffort: "high" as const }
    }
    const { streamParams, plan } = prepareChatRequest({ provider: officialWithParams, messages, signal })
    expect(streamParams.providerOptions).toBeUndefined()
    expect(streamParams.maxOutputTokens).toBeUndefined()
    expect(plan.max_tokens).toBeUndefined()
    expect(plan.context_size).toBeUndefined()
    expect(plan.provider_options).toBeUndefined()
    expect(plan.reasoning).toBeUndefined()
  })

  it("请求形态快照仍然可用（message_count / input_chars）", () => {
    const { plan } = prepareChatRequest({ provider: official, messages, signal })
    expect(plan.message_count).toBe(2)
    expect(plan.input_chars).toBe(messages.reduce((sum, message) => sum + message.content.length, 0))
  })
})

describe("官方对话的 401 救援判定（契约 §1.6）", () => {
  const base = { isOfficial: true, retried: false, status: 401, hasContent: false }

  it("官方链路 + 首次 + 401 + 还没出字 → 换凭据重试一次", () => {
    expect(shouldRescueOfficial401(base)).toBe(true)
  })

  it("已经重试过 → 不再重试（不循环）", () => {
    expect(shouldRescueOfficial401({ ...base, retried: true })).toBe(false)
  })

  it("已经产出内容 → 不重试（否则双倍计费 + 文本重复）", () => {
    expect(shouldRescueOfficial401({ ...base, hasContent: true })).toBe(false)
  })

  it("BYOK 的 401 不救援（刷新我们的 token 与用户的端点无关）", () => {
    expect(shouldRescueOfficial401({ ...base, isOfficial: false })).toBe(false)
  })

  it("非 401 不救援（400/429/5xx 重试会重复扣费或掩盖参数错误）", () => {
    expect(shouldRescueOfficial401({ ...base, status: 400 })).toBe(false)
    expect(shouldRescueOfficial401({ ...base, status: 429 })).toBe(false)
    expect(shouldRescueOfficial401({ ...base, status: 500 })).toBe(false)
    expect(shouldRescueOfficial401({ ...base, status: undefined })).toBe(false)
  })
})

/**
 * BYOK 直连 CommandCode 的 Provider API：上游要求 `CommandCode-Session-Id`，
 * 这条请求不经过我们的网关，服务端兜底够不着，只能在这一层补。
 * 同时必须守住既有纪律：**非 CommandCode 端点一个自定义头都不加**。
 */
describe("BYOK 直连 CommandCode 的会话头", () => {
  const cc: ProviderConfig = {
    id: "byok-cc",
    name: "CommandCode",
    apiKey: "sk-cc",
    apiBaseUrl: "https://api.commandcode.ai/provider/v1",
    model: "xiaomi/mimo-v2.6-flash",
    modelParams: {}
  }

  it("识别 commandcode.ai 端点时补上 CommandCode-Session-Id", () => {
    const { streamParams } = prepareChatRequest({ provider: cc, messages, signal, sessionId: "conv-1" })
    expect(streamParams.headers).toEqual({ "CommandCode-Session-Id": "conv-1" })
  })

  it("用户没手填 base URL、由 models.dev 提供 api 时同样识别", () => {
    const { streamParams } = prepareChatRequest({
      provider: { ...cc, apiBaseUrl: undefined, modelsDevId: "commandcode" },
      messages,
      signal,
      sessionId: "conv-1",
      modelsDevData: {
        commandcode: {
          id: "commandcode",
          name: "CommandCode",
          api: "https://api.commandcode.ai/provider/v1",
          models: {}
        }
      }
    })
    expect(streamParams.headers).toEqual({ "CommandCode-Session-Id": "conv-1" })
  })

  it("自建反代 / 其它端点不识别（保持零自定义头）", () => {
    for (const apiBaseUrl of ["https://my-relay.example/v1", "https://notcommandcode.ai/v1"]) {
      const { streamParams } = prepareChatRequest({
        provider: { ...cc, apiBaseUrl },
        messages,
        signal,
        sessionId: "conv-1"
      })
      expect(streamParams.headers).toBeUndefined()
    }
  })

  it("没有会话 ID 时不猜值（宁可不发，也不要发一个每请求都变的假 id）", () => {
    const { streamParams } = prepareChatRequest({ provider: cc, messages, signal })
    expect(streamParams.headers).toBeUndefined()
  })
})
