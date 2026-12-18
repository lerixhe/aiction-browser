/**
 * 首次安装引导页（`welcome.html`）。
 *
 * 为什么需要它：安装完成的那一刻是唯一一次用户愿意读完一句话的时刻，而在此之前
 * `onInstalled` 什么界面都不打开（只做埋点、卸载调研 URL 和右键菜单），新用户是在
 * 零上下文里自己摸索「这个扩展要不要填 Key」。一块留白被留成了流失。
 *
 * 三条纪律：
 * 1. **一屏一件事**：登录，或「我用自己的 Key」。不做功能罗列，不做设置向导。
 * 2. **不阻塞**：任何一步都能退出（稍后再设置），关掉这一页不影响扩展工作。
 * 3. **不加权限**：本页只发 `AUTH_SIGN_IN` / `OPEN_OPTIONS` 两条已有消息，不开新权限、
 *    不读页面内容，因此与商店审核说明无关。
 *
 * 登录态以 `useAuthSnapshot()` 为准（它在登录完成后会收到推送），本页**不自己维护**
 * 「已登录」布尔值——两份状态会在用户中途在设置页登录后对不上。
 */
import { useEffect, useState } from "react"

import { trackEvent } from "@/shared/analytics"
import type { AuthSignInResponse } from "@/shared/auth/types"
import { useAuthSnapshot } from "@/shared/auth/use-auth-snapshot"
import { MESSAGE_TYPES } from "@/shared/constants"
import { useI18n } from "@/shared/i18n/context"
import { useUiThemeName } from "@/shared/ui/theme"
import { BrandIcon } from "@/shared/ui/icons"
import { uiMotion, uiRadius, uiShadow, uiSpace, uiThemes, uiTypography } from "@/shared/ui/tokens"

/** 勾选点（与 Popup 自绘图标的做法一致：离线可用，不依赖 iconify 集合） */
function CheckIcon({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: "block" }}>
      <path
        d="m5 12l5 5L20 7"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Welcome() {
  const themeName = useUiThemeName()
  const theme = uiThemes[themeName]
  const { t } = useI18n()
  const { snapshot } = useAuthSnapshot()

  const [signingIn, setSigningIn] = useState(false)
  const [failed, setFailed] = useState(false)

  const signedIn = snapshot.state === "signed-in"

  // 页面底色与 Popup 同一套取色：扩展页面不受宿主页面主题影响，必须自己铺满
  useEffect(() => {
    document.documentElement.style.background = theme.bg.page
    document.body.style.margin = "0"
    document.body.style.background = theme.bg.page
    document.body.style.color = theme.text.primary
  }, [theme])

  const openOptions = async (hash?: "connection") => {
    try {
      await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.OPEN_OPTIONS,
        payload: hash ? { hash, entry: "welcome" } : { entry: "welcome" }
      })
    } catch {
      // 消息通道不可用时退回原生入口：不能出现「按钮点了没反应」
      void chrome.runtime.openOptionsPage()
    }
  }

  const handleSignIn = async () => {
    if (signingIn) return
    setSigningIn(true)
    setFailed(false)
    void trackEvent("signin_cta_clicked", { surface: "welcome" })
    try {
      // 与 Popup / Options 同一口径：业务失败不会 reject，两个都要判
      const response = (await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.AUTH_SIGN_IN,
        payload: { entry: "welcome" }
      })) as AuthSignInResponse | undefined
      // `cancelled`（用户关掉授权窗）是正常路径，不弹错；只有 failed 才提示
      if (response && response.success === false) setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setSigningIn(false)
    }
  }

  // ── 样式 ────────────────────────────────────────────────
  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: uiSpace[24],
    background: theme.bg.page,
    color: theme.text.primary,
    fontFamily: uiTypography.fontFamily
  }

  const cardStyle: React.CSSProperties = {
    width: "100%",
    maxWidth: 520,
    boxSizing: "border-box",
    padding: uiSpace[32],
    borderRadius: uiRadius.xl,
    background: theme.bg.surface,
    border: `1px solid ${theme.border.default}`,
    boxShadow: uiShadow.lg,
    display: "flex",
    flexDirection: "column",
    gap: uiSpace[16]
  }

  const titleStyle: React.CSSProperties = {
    margin: 0,
    fontSize: 24,
    lineHeight: 1.3,
    fontWeight: uiTypography.fontWeight.semibold,
    letterSpacing: "-0.01em"
  }

  const descStyle: React.CSSProperties = {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.6,
    color: theme.text.secondary
  }

  const pointRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    gap: uiSpace[8],
    fontSize: 13,
    lineHeight: 1.5,
    color: theme.text.primary
  }

  const pointMarkStyle: React.CSSProperties = {
    flexShrink: 0,
    marginTop: 2,
    color: theme.accent.primary
  }

  const primaryButtonStyle: React.CSSProperties = {
    width: "100%",
    height: 44,
    borderRadius: uiRadius.lg,
    border: "none",
    background: signingIn ? theme.bg.surfaceMuted : theme.accent.primary,
    color: signingIn ? theme.text.secondary : theme.text.inverse,
    fontSize: 14,
    fontWeight: uiTypography.fontWeight.semibold,
    fontFamily: uiTypography.fontFamily,
    cursor: signingIn ? "default" : "pointer",
    transition: `background ${uiMotion.durationFast} ${uiMotion.easingStandard}`
  }

  const linkButtonStyle: React.CSSProperties = {
    border: "none",
    background: "transparent",
    padding: 0,
    color: theme.text.secondary,
    fontSize: 13,
    fontFamily: uiTypography.fontFamily,
    cursor: "pointer",
    textDecoration: "none"
  }

  const trustStyle: React.CSSProperties = {
    margin: 0,
    fontSize: 12,
    lineHeight: 1.5,
    color: theme.text.secondary,
    opacity: 0.9
  }

  const errorStyle: React.CSSProperties = {
    margin: 0,
    fontSize: 12.5,
    lineHeight: 1.5,
    color: theme.state.error
  }

  const actionsStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: uiSpace[10],
    marginTop: uiSpace[4]
  }

  const footRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: uiSpace[8]
  }

  return (
    <div style={pageStyle}>
      <div style={cardStyle}>
        <BrandIcon size={40} />

        {signedIn ? (
          <>
            <h1 style={titleStyle}>{t("welcome.signedInTitle")}</h1>
            <p style={descStyle}>{t("welcome.signedInDesc")}</p>
            <div style={actionsStyle}>
              <button
                type="button"
                style={primaryButtonStyle}
                onClick={() => window.close()}>
                {t("welcome.close")}
              </button>
              <button type="button" style={linkButtonStyle} onClick={() => void openOptions()}>
                {t("welcome.openSettings")}
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 style={titleStyle}>{t("welcome.title")}</h1>
            <p style={descStyle}>{t("welcome.desc")}</p>

            <div style={{ display: "flex", flexDirection: "column", gap: uiSpace[8] }}>
              {(["welcome.point1", "welcome.point2", "welcome.point3"] as const).map((key) => (
                <div key={key} style={pointRowStyle}>
                  <span style={pointMarkStyle}>
                    <CheckIcon color="currentColor" />
                  </span>
                  <span>{t(key)}</span>
                </div>
              ))}
            </div>

            <div style={actionsStyle}>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={signingIn}
                style={primaryButtonStyle}>
                {signingIn ? t("options.account.signingIn") : t("welcome.ctaSignIn")}
              </button>
              {failed ? <p style={errorStyle}>{t("options.account.signInFailed")}</p> : null}
              <div style={footRowStyle}>
                <button type="button" style={linkButtonStyle} onClick={() => void openOptions("connection")}>
                  {t("welcome.ctaOwnKey")}
                </button>
                <button type="button" style={linkButtonStyle} onClick={() => void openOptions()}>
                  {t("welcome.ctaLater")}
                </button>
              </div>
            </div>

            <p style={trustStyle}>{t("welcome.trust")}</p>
          </>
        )}
      </div>
    </div>
  )
}
