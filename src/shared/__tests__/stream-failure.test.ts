import { describe, expect, it } from "vitest"

import { classifyChatError, isStreamFailure, streamFailureError } from "@/shared/errors"

/**
 * 网关在流中途发来的错误事件（契约 §6.3.1）经 AI SDK 投影成一句话。
 * 它必须被当成 provider_error，而不是落进 unknown / network：
 * 前者会变成「官方服务不可用」的通用文案，用户复述问题时说不出任何细节。
 */
describe("streamFailureError", () => {
  it("把字符串原因包成带结构化标记的 Error", () => {
    const error = streamFailureError("upstream returned an empty stream")
    expect(error.message).toBe("upstream returned an empty stream")
    expect(isStreamFailure(error)).toBe(true)
    expect(classifyChatError(error)).toBe("provider_error")
  })

  it("不破坏已有的 Error（APICallError 的 statusCode 必须保留）", () => {
    const apiError = Object.assign(new Error("invalid request"), { statusCode: 400 })
    const wrapped = streamFailureError(apiError)
    expect(wrapped).toBe(apiError)
    expect(isStreamFailure(wrapped)).toBe(false)
    expect(classifyChatError(wrapped)).toBe("provider_error")
  })

  it("普通 fetch 失败不会被误认成流中途失败", () => {
    expect(classifyChatError(new TypeError("Failed to fetch"))).toBe("unknown")
  })
})
