/**
 * 剪贴板写入（内容脚本 / 页面上下文共用）。
 *
 * 优先用异步 Clipboard API；被拒（非安全上下文、权限策略、文档失焦等）时退到
 * `execCommand("copy")` 兜底。兜底路径必须保证「复制」不产生副作用：
 * 不改变页面选区、不抢走焦点——否则复制动作会把划词工具栏/选区上下文弄丢。
 *
 * 两条硬约束（踩过的坑，改之前先读）：
 * 1. `execCommand("copy")` 复制的是 **选区**，不是传进来的字符串。所以只有当选区内容
 *    与待复制文本完全一致时才能直接借选区复制；否则必须走离屏 textarea。
 * 2. `execCommand("copy")` 只认 **当前聚焦的输入框** 里的选区。离屏 textarea 不 `focus()`
 *    时它会退回到（可能已折叠的）文档选区，什么都没复制却仍返回 `true`——
 *    调用方会误判成功、给用户假的「已复制」。因此这里一律返回真实结果，不吞错误。
 */

/** 离屏 textarea 的标记：选区检测据此忽略它（详见 shared/selection.ts） */
export const CLIPBOARD_HELPER_ATTR = "data-aiction-clipboard-helper"

/**
 * Clipboard API 被拒时的兜底复制（同步执行，返回是否真的写进剪贴板）。
 *
 * 首选：页面现有选区的内容与待复制文本一致时，直接对选区执行 `execCommand("copy")`——
 * 不创建、不聚焦任何节点，因此不会触发 focusin / selectionchange 相关的选区重算。
 * 否则退到离屏 textarea（复制后还原选区与焦点）——兜底路径同样不能让复制按钮
 * 成为「会关掉工具栏」的特例。
 */
export function copyTextFallback(text: string): boolean {
  if (!text) return false

  const selection = window.getSelection()

  // 借选区复制：只在内容一字不差时成立。旧实现无条件走这条路，
  // 结果是「页面上还留着一段选区」时（面板里复制回答、选区已被点击收起来等）
  // 复制到的是选区内容而不是 text，且照样报成功——这就是「时灵时不灵」的主因。
  if (selection && !selection.isCollapsed && selection.toString() === text) {
    try {
      if (document.execCommand("copy")) return true
    } catch {
      // 继续走 textarea 方案
    }
  }

  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
    : []
  const previousActive = document.activeElement as HTMLElement | null

  const textarea = document.createElement("textarea")
  textarea.setAttribute(CLIPBOARD_HELPER_ATTR, "true")
  textarea.setAttribute("readonly", "")
  textarea.setAttribute("aria-hidden", "true")
  textarea.tabIndex = -1
  textarea.style.position = "fixed"
  textarea.style.top = "0"
  textarea.style.left = "0"
  textarea.style.width = "1px"
  textarea.style.height = "1px"
  textarea.style.opacity = "0"
  textarea.style.pointerEvents = "none"
  textarea.value = text
  document.body.appendChild(textarea)

  let copied = false
  try {
    // 先 focus 再 select：不 focus 时 execCommand("copy") 复制不到这个 textarea 的内容
    textarea.focus({ preventScroll: true })
    textarea.select()
  } catch {
    // 极端情况下 focus/select 抛错也继续尝试 execCommand
  }

  try {
    copied = document.execCommand("copy")
  } catch {
    copied = false
  } finally {
    // 清理必须同步完成且在 finally 里：选区检测用的是 requestAnimationFrame，
    // 只要这里同步收尾，检测拿到的就还是还原后的真实选区（而不是这个临时节点）
    textarea.remove()
    // 先把焦点还回去再复原选区：focus 一个非文本元素会把文档选区重置掉
    if (previousActive && previousActive !== document.body) {
      previousActive.focus?.({ preventScroll: true })
    }
    if (selection) {
      selection.removeAllRanges()
      ranges.forEach((range) => selection.addRange(range))
    }
  }

  return copied
}

/** 写入剪贴板：成功返回 true（失败不抛错，调用方按需给反馈） */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false

  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      return copyTextFallback(text)
    } catch {
      return false
    }
  }
}
