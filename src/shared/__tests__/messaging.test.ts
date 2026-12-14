import { afterEach, describe, expect, it, vi } from "vitest"

import { MESSAGE_TYPES } from "@/shared/constants"
import { requestOpenChatInActiveTab } from "@/shared/messaging"

describe("requestOpenChatInActiveTab", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("content script 应答 { ok: true } 时才成功", async () => {
    const sendMessage = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal("chrome", {
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 7 }]),
        sendMessage
      }
    })

    await expect(requestOpenChatInActiveTab()).resolves.toBeUndefined()
    expect(sendMessage).toHaveBeenCalledWith(7, { type: MESSAGE_TYPES.OPEN_CHAT })
  })

  it("被扩展页面监听器吞掉（resolve undefined）视为不支持", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 7 }]),
        sendMessage: vi.fn().mockResolvedValue(undefined)
      }
    })

    await expect(requestOpenChatInActiveTab()).rejects.toThrow("OPEN_CHAT_UNSUPPORTED")
  })

  it("sendMessage reject（没有接收方）时抛错", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 7 }]),
        sendMessage: vi.fn().mockRejectedValue(new Error("Receiving end does not exist"))
      }
    })

    await expect(requestOpenChatInActiveTab()).rejects.toThrow("Receiving end does not exist")
  })

  it("没有活动标签页时抛错", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        query: vi.fn().mockResolvedValue([]),
        sendMessage: vi.fn()
      }
    })

    await expect(requestOpenChatInActiveTab()).rejects.toThrow("NO_ACTIVE_TAB")
  })
})
