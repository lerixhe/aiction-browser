import type {
  ChatFeature,
  ChatStreamCancelRequest,
  ChatStreamEvent,
  ChatStreamRequest,
  ChatStreamStartRequest,
  ChatMessage
} from "@/shared/types"
import { MESSAGE_TYPES, ERROR_MESSAGES, STREAM_EVENTS } from "@/shared/constants"

/** Popup「在当前页面提问」请求：content script 收到后开一个空的聊天态面板并聚焦输入框 */
export interface OpenChatRequest {
  type: typeof MESSAGE_TYPES.OPEN_CHAT
}

/** content script 收到请求后的同步应答：Popup 只有拿到它才认为面板已打开 */
export interface OpenChatResponse {
  ok: true
}

export function isOpenChatRequest(message: unknown): message is OpenChatRequest {
  return (message as OpenChatRequest | null)?.type === MESSAGE_TYPES.OPEN_CHAT
}

/**
 * 向当前活动标签页的 content script 发送「在当前页面提问」。
 * 页面没有可用的 content script（chrome://、扩展商店、页面未刷新等）时抛错，
 * 由调用方（Popup）显式提示——不静默失败。
 *
 * ⚠️ 不能只看 `sendMessage` 是否 reject：扩展页面（例如设置页）里的 `runtime.onMessage`
 * 监听器也会收到该消息（返回 false / 不响应），`tabs.sendMessage` 会以 `undefined` resolve，
 * 看起来像成功；Popup 随之关闭但面板不会出现。必须校验 content script 的同步应答。
 */
export async function requestOpenChatInActiveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) {
    throw new Error("NO_ACTIVE_TAB")
  }
  const response = (await chrome.tabs.sendMessage(tab.id, {
    type: MESSAGE_TYPES.OPEN_CHAT
  } satisfies OpenChatRequest)) as OpenChatResponse | undefined
  if (response?.ok !== true) {
    throw new Error("OPEN_CHAT_UNSUPPORTED")
  }
}

interface StreamChatOptions {
  onEvent: (event: ChatStreamEvent) => void
  signal?: AbortSignal
  /** 计费主体（契约 §6.1）：只有官方链路用，但**由调用点填**（background 不知道你是划词还是页内提问） */
  feature?: ChatFeature
  /**
   * 会话 ID（契约 §1.3）：由会话实例生成一次、该对话每轮复用。
   * 每轮都传同一个值，上游才能复用 prompt cache（见 `shared/session-id.ts`）。
   */
  sessionId?: string
}

function isTerminalEvent(event: ChatStreamEvent): boolean {
  return (
    event.type === STREAM_EVENTS.COMPLETED ||
    event.type === STREAM_EVENTS.CANCELLED ||
    event.type === STREAM_EVENTS.FAILED
  )
}

export async function streamChat(messages: ChatMessage[], options: StreamChatOptions): Promise<void> {
  const request: ChatStreamStartRequest = {
    type: MESSAGE_TYPES.CHAT_STREAM_START,
    payload: {
      messages,
      ...(options.feature ? { feature: options.feature } : {}),
      ...(options.sessionId ? { sessionId: options.sessionId } : {})
    }
  }

  await new Promise<void>((resolve, reject) => {
    let port: chrome.runtime.Port
    try {
      port = chrome.runtime.connect({ name: MESSAGE_TYPES.STREAM_PORT_NAME })
    } catch {
      reject(new Error(ERROR_MESSAGES.CONTEXT_INVALIDATED))
      return
    }
    let settled = false

    const cleanup = () => {
      try {
        port.onMessage.removeListener(handleMessage)
        port.onDisconnect.removeListener(handleDisconnect)
      } catch {
        // Extension context may have been invalidated
      }
      options.signal?.removeEventListener("abort", handleAbort)
    }

    const settle = (callback: () => void) => {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      callback()
    }

    const handleMessage = (message: ChatStreamEvent) => {
      options.onEvent(message)

      if (!isTerminalEvent(message)) {
        return
      }

      settle(() => {
        try { port.disconnect() } catch { /* context invalidated */ }
        resolve()
      })
    }

    const handleDisconnect = () => {
      if (settled) {
        return
      }

      settle(() => {
        const runtimeError = chrome.runtime.lastError?.message
        reject(new Error(runtimeError || ERROR_MESSAGES.STREAM_DISCONNECTED))
      })
    }

    const handleAbort = () => {
      const cancelRequest: ChatStreamCancelRequest = {
        type: MESSAGE_TYPES.CHAT_STREAM_CANCEL
      }

      try {
        port.postMessage(cancelRequest)
      } catch {
        settle(resolve)
      }
    }

    port.onMessage.addListener(handleMessage)
    port.onDisconnect.addListener(handleDisconnect)
    options.signal?.addEventListener("abort", handleAbort, { once: true })

    if (options.signal?.aborted) {
      handleAbort()
      return
    }

    try {
      port.postMessage(request satisfies ChatStreamRequest)
    } catch {
      cleanup()
      reject(new Error(ERROR_MESSAGES.CONTEXT_INVALIDATED))
    }
  })
}
