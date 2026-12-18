import { describe, expect, it } from "vitest"

import { newChatSessionId } from "@/shared/session-id"

/**
 * 会话 ID 的口径（契约 §1.3）：一个对话一个值、每轮复用。
 * 它会被原样放进 `X-AIction-Session-Id`，所以必须满足服务端的接受条件
 * （1..256 个可打印 ASCII），且两次生成不能相撞——撞了就是两段对话共用一个缓存。
 */
describe("newChatSessionId", () => {
  it("生成可打印 ASCII 且不超过 256 字符", () => {
    const id = newChatSessionId()
    expect(id.length).toBeGreaterThan(0)
    expect(id.length).toBeLessThanOrEqual(256)
    expect(id).toMatch(/^[\x20-\x7e]+$/)
  })

  it("每次调用都是新值", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newChatSessionId()))
    expect(ids.size).toBe(50)
  })
})
