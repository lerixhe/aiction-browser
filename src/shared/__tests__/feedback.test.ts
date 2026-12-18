import { describe, expect, it } from "vitest"

import { MAX_FEEDBACK_BODY, MAX_FEEDBACK_CONTACT, runeLength, submitFeedback } from "@/shared/auth/feedback"

/**
 * background 侧的复核（`shared/auth/feedback.ts`）：消息通道对任意扩展页面可达，
 * 所以长度与幂等键形状必须在代发前再挡一次。这些分支不触网。
 */
describe("background 复核反馈载荷", () => {
  it("空正文与超长正文直接拒绝，不发请求", async () => {
    const empty = await submitFeedback({ text: "   ", clientToken: "token-1" })
    expect(empty).toMatchObject({ success: false, code: "invalid" })

    const tooLong = await submitFeedback({
      text: "字".repeat(MAX_FEEDBACK_BODY + 1),
      clientToken: "token-1"
    })
    expect(tooLong).toMatchObject({ success: false, code: "invalid" })
  })

  it("联系方式超长拒绝", async () => {
    const result = await submitFeedback({
      text: "正文",
      contact: "a".repeat(MAX_FEEDBACK_CONTACT + 1),
      clientToken: "token-1"
    })
    expect(result).toMatchObject({ success: false, code: "invalid" })
  })

  it("幂等键必须符合契约 §4.5 的字符白名单", async () => {
    for (const clientToken of ["", "has space", "emoji🙂", "a".repeat(101)]) {
      const result = await submitFeedback({ text: "正文", clientToken })
      expect(result).toMatchObject({ success: false, code: "invalid" })
    }
  })

  it("rune 计数与服务端同口径", () => {
    expect(runeLength("🙂")).toBe(1)
    expect(runeLength("汉字")).toBe(2)
  })
})
