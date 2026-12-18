import { afterEach, describe, expect, it, vi } from "vitest"

import { MESSAGE_TYPES } from "@/shared/constants"
import { requestOpenChatInActiveTab, streamChat } from "@/shared/messaging"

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

/**
 * 负载护栏：会话 ID 必须真的随消息交给 background（它才是唯一发请求的地方）。
 * 少了这一步，服务端只能退回按主体兜底——不失败，但拿不到按对话的 prompt cache。
 */
describe("streamChat 的请求负载", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubStreamPort() {
    const posted: unknown[] = []
    const messages: ((event: unknown) => void)[] = []
    const port = {
      onMessage: { addListener: (fn: (event: unknown) => void) => messages.push(fn), removeListener: vi.fn() },
      onDisconnect: { addListener: vi.fn(), removeListener: vi.fn() },
      postMessage: (message: { type?: string }) => {
        posted.push(message)
        if (message.type === MESSAGE_TYPES.CHAT_STREAM_START) {
          for (const fn of messages) fn({ type: "completed" })
        }
      },
      disconnect: vi.fn()
    }
    vi.stubGlobal("chrome", { runtime: { connect: () => port, lastError: undefined } })
    return posted
  }

  it("把 feature 与会话 ID 原样放进 payload", async () => {
    const posted = stubStreamPort()
    await streamChat([{ id: "m1", role: "user", content: "hi" }], {
      onEvent: () => undefined,
      feature: "page_qa",
      sessionId: "conv-abc-123"
    })

    expect(posted).toEqual([
      {
        type: MESSAGE_TYPES.CHAT_STREAM_START,
        payload: {
          messages: [{ id: "m1", role: "user", content: "hi" }],
          feature: "page_qa",
          sessionId: "conv-abc-123"
        }
      }
    ])
  })

  it("没有会话 ID 时不写这个字段（服务端兜底，不要把空串送出去）", async () => {
    const posted = stubStreamPort()
    await streamChat([{ id: "m1", role: "user", content: "hi" }], { onEvent: () => undefined })

    const payload = (posted[0] as { payload: Record<string, unknown> }).payload
    expect(payload).not.toHaveProperty("sessionId")
    expect(payload).not.toHaveProperty("feature")
  })
})

/**
 * MV3 的 service worker 空闲约 30 秒就被回收。真实对话超过这个时长时，
 * 端口一断，用户看到的是「连上了一会就断线，一个字都没翻出来」。
 * 心跳必须在流式期间按固定节奏发生，并在收尾后停掉。
 */
describe("streamChat 的 service worker 心跳", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("流式期间每 20 秒发一次心跳，收尾后停止", async () => {
    vi.useFakeTimers()
    const posted: { type?: string }[] = []
    const listeners: ((event: unknown) => void)[] = []
    const port = {
      onMessage: {
        addListener: (fn: (event: unknown) => void) => listeners.push(fn),
        removeListener: vi.fn()
      },
      onDisconnect: { addListener: vi.fn(), removeListener: vi.fn() },
      postMessage: (message: { type?: string }) => {
        posted.push(message)
        // 故意不在这里结束：模拟一个超过 30 秒的长回答
      },
      disconnect: vi.fn()
    }
    vi.stubGlobal("chrome", { runtime: { connect: () => port, lastError: undefined } })

    const done = streamChat([{ id: "m1", role: "user", content: "hi" }], {
      onEvent: () => undefined
    })
    expect(posted.map((message) => message.type)).toEqual([MESSAGE_TYPES.CHAT_STREAM_START])

    await vi.advanceTimersByTimeAsync(20_000)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(posted.filter((message) => message.type === MESSAGE_TYPES.CHAT_STREAM_KEEPALIVE)).toHaveLength(2)

    for (const listener of listeners) listener({ type: "completed" })
    await expect(done).resolves.toBeUndefined()

    await vi.advanceTimersByTimeAsync(60_000)
    expect(posted.filter((message) => message.type === MESSAGE_TYPES.CHAT_STREAM_KEEPALIVE)).toHaveLength(2)
  })
})
