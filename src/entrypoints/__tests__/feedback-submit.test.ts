import { describe, expect, it } from "vitest"

import {
  MAX_FEEDBACK_BODY,
  MAX_FEEDBACK_CONTACT,
  feedbackErrorKind,
  lengthBucket,
  runeLength,
  validateFeedback
} from "@/entrypoints/feedback/useFeedbackSubmit"

describe("反馈正文校验（与服务端 feedback.Normalize 同口径）", () => {
  it("空正文与纯空白都不合格", () => {
    expect(validateFeedback("", "")).toBe("empty")
    expect(validateFeedback("   \n\t ", "")).toBe("empty")
  })

  it("按 rune 计数，不按 UTF-16 长度", () => {
    // 4 个字节的 emoji 在 JS 里是 2 个 code unit，但在服务端只是 1 个 rune
    expect(runeLength("🙂")).toBe(1)
    expect(runeLength("汉字")).toBe(2)
    expect(validateFeedback("字".repeat(MAX_FEEDBACK_BODY), "")).toBeNull()
    expect(validateFeedback("字".repeat(MAX_FEEDBACK_BODY + 1), "")).toBe("tooLong")
  })

  it("联系方式超长同样拦下，且不做格式校验", () => {
    expect(validateFeedback("正文", "a".repeat(MAX_FEEDBACK_CONTACT))).toBeNull()
    expect(validateFeedback("正文", "a".repeat(MAX_FEEDBACK_CONTACT + 1))).toBe("tooLong")
    // 微信 / QQ 这类非邮箱写法必须放行（服务端也不校验格式）
    expect(validateFeedback("正文", "wechat: abcd-1234")).toBeNull()
  })
})

describe("错误映射（background 回传的结构化 code）", () => {
  it("四类错误各有自己的页面文案，未知 code 落 server", () => {
    expect(feedbackErrorKind("rate_limited")).toBe("rate")
    expect(feedbackErrorKind("network")).toBe("network")
    expect(feedbackErrorKind("invalid")).toBe("tooLong")
    expect(feedbackErrorKind("server")).toBe("server")
    // 没拿到响应 / 未来的新 code：不要猜，按服务端错误处理
    expect(feedbackErrorKind(undefined)).toBe("server")
    expect(feedbackErrorKind("something_new")).toBe("server")
  })
})

describe("埋点分桶", () => {
  it("只暴露 s / m / l 三个值", () => {
    expect(lengthBucket("短")).toBe("s")
    expect(lengthBucket("a".repeat(100))).toBe("m")
    expect(lengthBucket("a".repeat(600))).toBe("l")
  })
})
