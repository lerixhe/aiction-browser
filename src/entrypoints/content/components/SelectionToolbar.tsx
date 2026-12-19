import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

import ToolbarActionMenu, { ToolbarTooltip } from "@/entrypoints/content/components/ToolbarActionMenu"
import { useUiTheme } from "@/shared/ui/theme"
import { uiLayer, uiMotion, uiRadius, uiTypography } from "@/shared/ui/tokens"
import { ActionIcon } from "@/shared/ui/iconify"
import { useI18n } from "@/shared/i18n/context"
import type { AnchorRect } from "@/entrypoints/content/components/floating"
import { clampToViewportSafe } from "@/entrypoints/content/components/floating"
import type { ActionTemplate, QuickAction, SelectionAnchor } from "@/shared/types"

interface Props {
  visible: boolean
  anchor: SelectionAnchor | null
  actions: ActionTemplate[]
  quickActions: QuickAction[]
  onAction: (template: string, text: string) => void
  /** true = 成功态，false = 失败态，void/undefined = 由该动作自己的浮层反馈（如朗读控件） */
  onQuickAction: (action: QuickAction) => void | boolean | Promise<void | boolean>
  onClose: () => void
  /** 工具栏实际落位变化（文档坐标矩形），供悬浮面板锚定 */
  onRectChange?: (rect: AnchorRect) => void
}

/** 工具栏左上角始终落在鼠标末位下方，避免盖住光标（也以左上角为视觉基准向右下展开） */
const CURSOR_CLEARANCE = 20
const BUTTON_HEIGHT = 28
const BUTTON_GAP = 2
/** 快捷动作完成态停留时长（与面板复制按钮保持一致） */
const COPY_FEEDBACK_MS = 1600

export default function SelectionToolbar({
  visible,
  anchor,
  actions,
  quickActions,
  onAction,
  onQuickAction,
  onClose,
  onRectChange
}: Props) {
  const theme = useUiTheme()
  const { t } = useI18n()
  const toolbarRef = useRef<HTMLDivElement>(null)
  const posRef = useRef<{ x: number; y: number } | null>(null)

  // 回调走 ref，让位置更新逻辑不随回调重建
  const onRectChangeRef = useRef(onRectChange)
  onRectChangeRef.current = onRectChange

  /** 上报工具栏当前落位（文档坐标），悬浮面板据此锚定 */
  const reportRect = useCallback(() => {
    const el = toolbarRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    onRectChangeRef.current?.({
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height
    })
  }, [])

  const isDraggingRef = useRef(false)
  const dragOffsetRef = useRef({ x: 0, y: 0 })
  const userDraggedRef = useRef(false)
  const dragRafRef = useRef<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  /**
   * 是否已完成首次定位。未定位前一律 `visibility: hidden`：
   * 容器样式初始是 `top:0; left:0`，若不遮住，工具栏会先在页面左上角被画出来**并可点**，
   * 下一帧才跳到选区下方——这期间的点击会打在「马上要移走的按钮」上：
   * mousedown 命中（有按下效果）→ mouseup 落到页面 → click 不触发 → 复制静默失败。
   */
  const [positioned, setPositioned] = useState(false)
  const [hoveredQuickId, setHoveredQuickId] = useState<string | null>(null)
  const [pressedQuickId, setPressedQuickId] = useState<string | null>(null)
  /** 快捷动作刚结束的那个按钮：成功显示对钩，失败显示明确错误态 */
  const [quickFeedback, setQuickFeedback] = useState<{ id: string; ok: boolean } | null>(null)
  const feedbackTimerRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current)
    },
    []
  )

  // 工具栏收起后清掉反馈态：否则下一次划词弹出时按钮还挂着上一轮的对钩/错误图标
  useEffect(() => {
    if (visible) return
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
      feedbackTimerRef.current = null
    }
    setQuickFeedback(null)
  }, [visible])

  const flashQuickFeedback = useCallback((actionId: string, ok: boolean) => {
    setQuickFeedback({ id: actionId, ok })
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null
      setQuickFeedback(null)
    }, COPY_FEEDBACK_MS)
  }, [])

  const updatePosition = useCallback(() => {
    if (!visible || !toolbarRef.current || !posRef.current) return false
    if (userDraggedRef.current) return true

    const toolbarWidth = toolbarRef.current.offsetWidth
    const toolbarHeight = toolbarRef.current.offsetHeight

    // 统一以工具栏左上角为基准：落在鼠标末位下方 CURSOR_CLEARANCE 处，
    // 再钳制进视口安全区（超宽时贴左缘、右侧自然溢出）
    const { x, y } = clampToViewportSafe(
      posRef.current.x,
      posRef.current.y + CURSOR_CLEARANCE,
      toolbarWidth,
      toolbarHeight
    )

    toolbarRef.current.style.top = `${y}px`
    toolbarRef.current.style.left = `${x}px`
    reportRect()
    return true
  }, [visible, reportRect])

  useLayoutEffect(() => {
    if (!visible || !anchor) {
      setPositioned(false)
      return
    }

    posRef.current = {
      x: anchor.mouseX + window.scrollX,
      y: anchor.mouseY + window.scrollY
    }
    userDraggedRef.current = false

    // 同步定位（不能放进 requestAnimationFrame）：layout effect 在首次绘制前跑，
    // 这里量宽高、写 top/left，工具栏第一次出现在屏幕上就是最终位置。
    // 放进 rAF 的话会多等一帧（页面长任务时可到几百毫秒），这期间工具栏停在
    // (0,0) 且可点击——就是「按下有反馈、却没有对钩、复制没生效」的来源。
    setPositioned(updatePosition())
  }, [visible, anchor, updatePosition])

  useEffect(() => {
    let pendingX = 0
    let pendingY = 0

    const handleMouseMove = (event: MouseEvent) => {
      if (!isDraggingRef.current || !toolbarRef.current) return

      const scrollX = window.scrollX
      const scrollY = window.scrollY
      pendingX = event.clientX + scrollX - dragOffsetRef.current.x
      pendingY = event.clientY + scrollY - dragOffsetRef.current.y

      posRef.current = { x: pendingX, y: pendingY }

      if (dragRafRef.current === null) {
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null
          if (!toolbarRef.current) return
          toolbarRef.current.style.top = `${pendingY}px`
          toolbarRef.current.style.left = `${pendingX}px`
        })
      }
    }

    const handleMouseUp = () => {
      if (!isDraggingRef.current) return
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current)
        dragRafRef.current = null
      }
      if (toolbarRef.current && posRef.current) {
        toolbarRef.current.style.top = `${posRef.current.y}px`
        toolbarRef.current.style.left = `${posRef.current.x}px`
      }
      isDraggingRef.current = false
      setIsDragging(false)
      reportRect()
    }

    document.addEventListener("mousemove", handleMouseMove, { passive: true })
    document.addEventListener("mouseup", handleMouseUp, { passive: true })

    return () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current)
        dragRafRef.current = null
      }
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }
  }, [reportRect])

  // 按下态必须在「任何地方」松开时都清掉：指针在按钮外松开时按钮收不到 mouseup，
  // 否则会一直保持着按下色、看起来像「点了但没反应」
  useEffect(() => {
    if (pressedQuickId === null) return
    const clear = () => setPressedQuickId(null)
    document.addEventListener("pointerup", clear, true)
    return () => document.removeEventListener("pointerup", clear, true)
  }, [pressedQuickId])

  const handleDragStart = useCallback((event: React.MouseEvent) => {
    event.preventDefault()
    if (!toolbarRef.current) return

    const rect = toolbarRef.current.getBoundingClientRect()
    isDraggingRef.current = true
    userDraggedRef.current = true
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    }
    setIsDragging(true)
  }, [])

  const handleActionClick = (action: ActionTemplate) => {
    // 触发动作后保留选区与工具栏（对话窗/朗读控件锚定在工具栏下方）；
    // 工具栏由用户另行选区/点击页面空白处时自然关闭
    onAction(action.template, "")
  }

  if (!visible || !anchor || (actions.length === 0 && quickActions.length === 0)) {
    return null
  }

  return (
    <div
      ref={toolbarRef}
      data-aiction-toolbar="true"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        zIndex: uiLayer.overlay,
        pointerEvents: "auto",
        fontFamily: uiTypography.fontFamily,
        willChange: isDragging ? "top, left" : "auto",
        // 未定位前既不可见也不可点（见 positioned 的注释）
        visibility: positioned ? "visible" : "hidden",
        opacity: visible ? 1 : 0,
        transition: "opacity 150ms cubic-bezier(0.25, 0.1, 0.25, 1.0)"
      }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        height: 28,
        borderRadius: uiRadius.lg,
        background: theme.bg.surface,
        border: `1px solid ${theme.border.default}`,
        boxShadow: (() => {
          const hex = theme.bg.page.replace("#", "")
          const r = parseInt(hex.substring(0, 2), 16)
          const g = parseInt(hex.substring(2, 4), 16)
          const b = parseInt(hex.substring(4, 6), 16)
          const isDark = (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5
          return isDark
            ? "0 8px 40px 0 rgb(0 0 0 / 0.28), 0 0 1px 0 rgb(0 0 0 / 0.28)"
            : "0 8px 40px 0 rgb(0 0 0 / 0.08), 0 0 1px 0 rgb(0 0 0 / 0.08)"
        })()
      }}>
        <div
          onMouseDown={handleDragStart}
          style={{
            width: 14,
            height: 28,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: isDragging ? "grabbing" : "grab",
            userSelect: "none",
            flexShrink: 0,
            opacity: isDragging ? 0.9 : 0.4,
            transition: `opacity ${uiMotion.durationFast} ${uiMotion.easingStandard}`
          }}
          onMouseEnter={(e) => { if (!isDragging) e.currentTarget.style.opacity = "0.8" }}
          onMouseLeave={(e) => { if (!isDragging) e.currentTarget.style.opacity = "0.4" }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 3px)",
            gridTemplateRows: "repeat(3, 3px)",
            gap: 2
          }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: 3,
                  height: 3,
                  borderRadius: "50%",
                  background: theme.text.secondary
                }}
              />
            ))}
          </div>
        </div>

        <div style={{
          width: 1,
          height: 16,
          background: theme.border.default,
          flexShrink: 0
        }} />

        <div style={{
          display: "flex",
          alignItems: "center",
          gap: BUTTON_GAP,
          height: BUTTON_HEIGHT,
          padding: "0 4px",
          pointerEvents: "auto"
        }}>
          {quickActions.map((action) => {
            const isHovered = hoveredQuickId === action.id
            const isPressed = pressedQuickId === action.id
            const feedback = quickFeedback?.id === action.id ? quickFeedback : null
            const isDone = feedback?.ok === true
            const isFailed = feedback?.ok === false
            const tooltip = t(`options.actions.quickAction.${action.type}` as never)
            const label = isFailed ? t("ui.copyFailed") : isDone ? t("chat.copied") : tooltip
            return (
              <ToolbarTooltip key={action.id} label={label}>
                <button
                  type="button"
                  aria-label={label}
                  onMouseEnter={() => setHoveredQuickId(action.id)}
                  onMouseLeave={() => {
                    setHoveredQuickId(null)
                    setPressedQuickId(null)
                  }}
                  // preventDefault：不接管焦点/不折叠页面选区。
                  // 否则 mousedown 默认行为会把划词选区收起，兜底复制（借选区）随之失效，
                  // 用户也看不到「复制的是什么」。
                  onMouseDown={(event) => {
                    event.preventDefault()
                    setPressedQuickId(action.id)
                  }}
                  onMouseUp={() => setPressedQuickId(null)}
                  onClick={() => {
                    if (quickFeedback?.id === action.id) setQuickFeedback(null)
                    void Promise.resolve(onQuickAction(action))
                      .then((ok) => {
                        // 只有显式成功/失败才做按钮级反馈；undefined 表示该动作有自己的浮层（朗读控件）
                        if (ok === true || ok === false) flashQuickFeedback(action.id, ok)
                      })
                      .catch(() => {
                        // 异常也必须让用户看到失败态，而不是点了没反应
                        flashQuickFeedback(action.id, false)
                      })
                  }}
                  style={{
                    width: BUTTON_HEIGHT,
                    height: BUTTON_HEIGHT,
                    borderRadius: uiRadius.sm,
                    border: "none",
                    // 用内阴影画失败描边，避免 1px border 撑动工具栏布局
                    boxShadow: isFailed ? `inset 0 0 0 1px ${theme.state.error}` : "none",
                    // hover：仅图标变主题色；按下：立即填充主题色（不变换，松开淡出）
                    // 成功：绿勾；失败：红底/红色警示图标，明确区分「点了没反应」
                    background: isFailed
                      ? theme.state.errorBg
                      : isPressed
                        ? theme.accent.primary
                        : "transparent",
                    color: isFailed
                      ? theme.state.error
                      : isDone
                        ? theme.state.success
                        : isPressed
                          ? theme.text.inverse
                          : isHovered
                            ? theme.accent.primary
                            : theme.text.primary,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    outline: "none",
                    padding: 0,
                    transition: isPressed ? "none" : `background ${uiMotion.durationFast} ${uiMotion.easingStandard}, color ${uiMotion.durationFast} ${uiMotion.easingStandard}`
                  }}>
                  <ActionIcon
                    icon={isDone ? "tabler:check" : isFailed ? "tabler:alert-triangle" : action.icon}
                    size={16}
                    color="currentColor"
                  />
                </button>
              </ToolbarTooltip>
            )
          })}

          <ToolbarActionMenu
            actions={actions}
            onActionClick={handleActionClick}
            theme={theme}
            onClose={onClose}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                event.stopPropagation()
                onClose()
              }
            }}
          />
        </div>
      </div>
    </div>
  )
}
