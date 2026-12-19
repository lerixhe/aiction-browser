import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import { TtsCircleContent, TtsControlBar, TtsCountdownRing } from "@/entrypoints/content/components/SpeechPlayer"
import type { useSpeechPlayer } from "@/entrypoints/content/hooks/useSpeechPlayer"
import { EDGE_INSET } from "@/entrypoints/content/components/floating"
import { useUiTheme } from "@/shared/ui/theme"
import { useI18n } from "@/shared/i18n/context"
import { uiLayer, uiMotion, uiRadius, uiTypography } from "@/shared/ui/tokens"
import { trackEvent, type AnalyticsSource } from "@/shared/analytics"

export type SpeechPlayerInstance = ReturnType<typeof useSpeechPlayer>

/**
 * 控件内部操作（拖进度条等）可申请「抑制自动收起」：hold/release 需配对，
 * 全部 release 后，此前被抑制的收起意图会继续执行。
 */
export const HoldContext = createContext<{ hold: () => void; release: () => void } | null>(null)

/** 展开控制条尺寸 */
const BAR_WIDTH = 428
const BAR_HEIGHT = 42
/** 折叠小圆球直径（收起态） */
const CIRCLE_SIZE = 34
/** 展开控制条圆角 */
const CONTROL_BAR_RADIUS = 21
/** 播放完毕后闲置多久自动退场（卸载控件），与倒计时圆环共用 */
const TTS_DISMISS_MS = 5000
/** 鼠标移出后收起为圆球的延迟 */
const HOVER_COLLAPSE_MS = 300
/** 触发后用户未交互（未悬停）时的自动收起延迟 */
const AUTO_COLLAPSE_MS = 4000
/** 悬浮岛距视口顶部（安全区）的间距 */
const TOP_INSET = EDGE_INSET + 4

/** 焦点抑制收起只针对文本输入类元素（含下拉框；按钮残留焦点不应阻止收起） */
function isTextEntryElement(el: HTMLElement): boolean {
  return el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT" || el.isContentEditable
}

/**
 * 悬浮控件的落位锚点（视口坐标，因容器是 position: fixed）：
 * 视口顶部中间，展开/收起都以此为几何中心，morph 时中心不动。
 */
interface Placement {
  cx: number
  cy: number
}

interface Props {
  player: SpeechPlayerInstance
  /** 触发来源（web / pdf）：仅作为埋点维度 */
  source?: AnalyticsSource
}

/**
 * 悬浮朗读控件：触发朗读后在**视口顶部中间**浮出。
 *
 * - 默认以小圆球出现；鼠标移入自动展开为控制条，移出（或触发后一直未交互）
 *   自动收起回圆球，触摸屏点击圆球同样展开
 * - 位置：视口顶部中间，用 `position: fixed` 固定（不跟文档滚走）——朗读常伴随
 *   页面滚动，若随文档滚走就等于把控件丢了；fixed 与滚动同帧，无需监听 scroll
 * - 拖动进度条（hold）或焦点在输入类控件时，鼠标滑出不收起
 * - 播放完毕（finished）且处于圆球态时，5s 倒计时圆环走完自动退场（卸载控件）；
 *   悬停/展开期间计时暂停，移开后从头重计
 */
export default function SpeechWidget({ player, source = "web" }: Props) {
  const theme = useUiTheme()
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const [placement, setPlacement] = useState<Placement | null>(null)

  const holdCountRef = useRef(0)
  /** 抑制期间的收起意图：最后一个持有者 release 后继续执行 */
  const pendingCollapseRef = useRef(false)
  /** 控件内最后获得焦点的元素（文本输入类元素存在时滑出不收起） */
  const focusedElementRef = useRef<HTMLElement | null>(null)
  /** 鼠标是否在控件内 */
  const hoveringRef = useRef(false)

  const collapseTimerRef = useRef<number | null>(null)
  const widgetRef = useRef<HTMLDivElement | null>(null)
  /** 控件挂载时刻：自动退场时用来算控件存活时长 */
  const mountedAtRef = useRef(Date.now())

  // 回调走 ref，让 document 级监听器不随回调重建
  const expandedRef = useRef(expanded)
  expandedRef.current = expanded

  const clearCollapseTimer = useCallback(() => {
    if (collapseTimerRef.current != null) {
      window.clearTimeout(collapseTimerRef.current)
      collapseTimerRef.current = null
    }
  }, [])

  /** 排定一次延迟收起（收起 = 展开控制条 → 小圆球） */
  const scheduleCollapse = useCallback(
    (delay: number) => {
      clearCollapseTimer()
      collapseTimerRef.current = window.setTimeout(() => {
        collapseTimerRef.current = null
        if (holdCountRef.current > 0) {
          pendingCollapseRef.current = true
          return
        }
        setExpanded(false)
      }, delay)
    },
    [clearCollapseTimer]
  )

  const hold = useCallback(() => {
    holdCountRef.current += 1
  }, [])

  const release = useCallback(() => {
    holdCountRef.current = Math.max(0, holdCountRef.current - 1)
    if (holdCountRef.current === 0 && pendingCollapseRef.current) {
      pendingCollapseRef.current = false
      scheduleCollapse(HOVER_COLLAPSE_MS)
    }
  }, [scheduleCollapse])

  const holdApi = useMemo(() => ({ hold, release }), [hold, release])

  // ---------- 落位：视口顶部中间（fixed，跟随视口无需滚动监听） ----------

  const computePlacement = useCallback(() => {
    // 水平：视口水平中心；视口比控制条还窄时钳到左侧（保持可点）
    const minCx = EDGE_INSET + BAR_WIDTH / 2
    const cx = Math.min(Math.max(window.innerWidth / 2, minCx), Math.max(minCx, window.innerWidth - EDGE_INSET - BAR_WIDTH / 2))
    // 垂直：以控制条高度定的中心（圆球态按自身高度居中补偿，中心不动）
    setPlacement({ cx, cy: TOP_INSET + BAR_HEIGHT / 2 })
  }, [])

  useLayoutEffect(() => {
    computePlacement()
  }, [computePlacement])

  // 只需跟 resize：fixed 定位本身就跟着视口，滚动无需重算
  useEffect(() => {
    window.addEventListener("resize", computePlacement)
    return () => window.removeEventListener("resize", computePlacement)
  }, [computePlacement])

  // ---------- 交互：悬停展开 / 移出收起 ----------

  const handleMouseEnter = useCallback(() => {
    hoveringRef.current = true
    pendingCollapseRef.current = false
    clearCollapseTimer()
    setExpanded(true)
  }, [clearCollapseTimer])

  const handleMouseLeave = useCallback(() => {
    hoveringRef.current = false
    if (holdCountRef.current > 0) {
      pendingCollapseRef.current = true
      return
    }
    // 正在输入类控件（语音/语速下拉框等）时鼠标滑出不收起
    const el = focusedElementRef.current
    if (el && isTextEntryElement(el)) return
    scheduleCollapse(HOVER_COLLAPSE_MS)
  }, [scheduleCollapse])

  const handleClick = useCallback(() => {
    // 收起态点击圆球 = 展开（触摸屏入口；展开态点击交给内部控件）
    if (!expandedRef.current) setExpanded(true)
  }, [])

  // 触发后用户一直未交互（未悬停/未持有）：延迟自动收起为圆球；悬停时点击圆球已展开，不受影响
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!hoveringRef.current && holdCountRef.current === 0 && !pendingCollapseRef.current) {
        setExpanded(false)
      }
    }, AUTO_COLLAPSE_MS)
    return () => window.clearTimeout(timer)
  }, [])

  // ---------- 播放完毕：圆球态闲置 5s 自动退场（倒计时圆环同步启停） ----------

  const isFinished = player.state.status === "finished"
  const isFailed = player.state.status === "failed"
  const statusLabel =
    isFailed
      ? t("ui.tts.failed")
      : player.state.status === "loading"
        ? t("ui.tts.preparing")
        : player.state.status === "finished"
          ? t("ui.tts.finished")
          : player.state.status === "paused"
            ? t("ui.tts.paused")
            : t("ui.tts.speaking")
  const dismissCounting = isFinished && !expandedRef.current && holdCountRef.current === 0 && !hoveringRef.current

  useEffect(() => {
    if (!dismissCounting) return
    const timer = window.setTimeout(() => {
      // 播完后闲置自动退场（之后的 stop 不会再报 speech_finished，因为已播完）
      void trackEvent("speech_dismissed", {
        source,
        elapsed_ms: Date.now() - mountedAtRef.current
      })
      player.stop()
    }, TTS_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [dismissCounting, player.stop, source])

  // 卸载时清理计时器
  useEffect(() => {
    return () => clearCollapseTimer()
  }, [clearCollapseTimer])

  // Esc = 请求收起（不退场；退场只由取消/停止/闲置计时触发）
  useEffect(() => {
    if (!expanded) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      clearCollapseTimer()
      setExpanded(false)
    }
    document.addEventListener("keydown", handleKeyDown, true)
    return () => document.removeEventListener("keydown", handleKeyDown, true)
  }, [expanded, clearCollapseTimer])

  // ---------- 渲染 ----------

  // 与 SelectionToolbar 一致的表面阴影与高质感光泽
  const isDarkTheme = theme.bg.page.startsWith("#") && (() => {
    const hex = theme.bg.page.replace("#", "")
    const r = parseInt(hex.substring(0, 2), 16)
    const g = parseInt(hex.substring(2, 4), 16)
    const b = parseInt(hex.substring(4, 6), 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5
  })()

  const surfaceShadow = isDarkTheme
    ? "0 12px 32px -4px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.08), 0 2px 6px rgba(0, 0, 0, 0.3)"
    : "0 12px 32px -4px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.05), 0 2px 6px rgba(15, 23, 42, 0.04)"

  const w = expanded ? BAR_WIDTH : CIRCLE_SIZE
  const h = expanded ? BAR_HEIGHT : CIRCLE_SIZE
  const radius = expanded ? CONTROL_BAR_RADIUS : CIRCLE_SIZE / 2

  // 位置按当前尺寸反推（中心取自 placement）：展开/收起时 left/top 与宽高一起过渡，中心保持不动
  const left = placement ? placement.cx - w / 2 : -9999
  const top = placement ? placement.cy - h / 2 : -9999

  return (
    <div
      ref={widgetRef}
      data-aiction-speech-widget="true"
      role="group"
      aria-label={statusLabel}
      title={statusLabel}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocusCapture={(event) => {
        focusedElementRef.current = event.target as HTMLElement
      }}
      onBlurCapture={() => {
        focusedElementRef.current = null
      }}
      onClick={handleClick}
      style={{
        position: "fixed",
        left,
        top,
        width: w,
        height: h,
        zIndex: uiLayer.panel,
        pointerEvents: "auto",
        borderRadius: radius,
        background: isFailed
          ? theme.state.errorBg
          : isDarkTheme
            ? "rgba(26, 26, 46, 0.88)"
            : "rgba(255, 255, 255, 0.88)",
        backdropFilter: "blur(20px) saturate(180%)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        border: `1px solid ${isFailed ? theme.state.error : isDarkTheme ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.08)"}`,
        boxShadow: surfaceShadow,
        overflow: "hidden",
        fontFamily: uiTypography.fontFamily,
        cursor: expanded ? "default" : "pointer",
        willChange: "left, top, width, height, border-radius",
        animation: `speech-widget-enter 240ms ${uiMotion.easingDecelerate} backwards`,
        transition: `left ${HOVER_COLLAPSE_MS}ms ${uiMotion.easingSpringGentle}, top ${HOVER_COLLAPSE_MS}ms ${uiMotion.easingSpringGentle}, width ${HOVER_COLLAPSE_MS}ms ${uiMotion.easingSpringGentle}, height ${HOVER_COLLAPSE_MS}ms ${uiMotion.easingSpringGentle}, border-radius ${HOVER_COLLAPSE_MS}ms ${uiMotion.easingSpringGentle}`
      } as React.CSSProperties}>
      <style>{`
        @keyframes speech-widget-enter {
          from { opacity: 0; transform: translate3d(0, 4px, 0) scale(0.95); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
      `}</style>

      <HoldContext.Provider value={holdApi}>
        {/* 两层内容独立固定尺寸居中，morph 时不被重排挤压 */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: CIRCLE_SIZE,
            height: CIRCLE_SIZE,
            transform: "translate(-50%, -50%)",
            opacity: expanded ? 0 : 1,
            pointerEvents: expanded ? "none" : "auto",
            transition: `opacity 140ms ${uiMotion.easingStandard} ${expanded ? 0 : 120}ms`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
          <TtsCircleContent player={player} />
          {/* 退场倒计时：与退场计时器同帧启停（悬停/展开暂停，移开重计） */}
          {dismissCounting && <TtsCountdownRing />}
        </div>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: BAR_WIDTH,
            height: BAR_HEIGHT,
            transform: "translate(-50%, -50%)",
            opacity: expanded ? 1 : 0,
            pointerEvents: expanded ? "auto" : "none",
            transition: `opacity 140ms ${uiMotion.easingStandard} ${expanded ? 120 : 0}ms`,
            overflow: "hidden"
          }}>
          <TtsControlBar player={player} />
        </div>
      </HoldContext.Provider>
    </div>
  )
}
