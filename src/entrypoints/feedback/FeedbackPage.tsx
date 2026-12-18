/**
 * 反馈页（Popup 底部「反馈」打开，输出为 `feedback.html`）。
 *
 * 独立页面而不是设置页里的第 8 个 section：这是一个聚焦的表单，塞进设置页会多一层
 * 「设置 → 反馈」的导航，而且 Popup 的按钮还要再跳一次。
 *
 * 提交走 `POST /v1/feedback`（契约 §4.5）：允许匿名 device 主体，所以未登录用户
 * 也能提交，页面里**没有**登录墙。
 */
import { useState } from "react"

import { Button, Hint, StatusMessage, TextArea } from "@/entrypoints/options/ui"
import { createOptionsCss } from "@/entrypoints/options/ui/css"
import { MAX_FEEDBACK_BODY, MAX_FEEDBACK_CONTACT, runeLength, useFeedbackSubmit } from "@/entrypoints/feedback/useFeedbackSubmit"
import { useI18n } from "@/shared/i18n/context"
import { useUiThemeName } from "@/shared/ui/theme"
import { uiSpace, uiThemes, uiTypography } from "@/shared/ui/tokens"

const REPO_URL = "https://github.com/lerixhe/aiction-browser/issues"

export default function FeedbackPage() {
  const { t } = useI18n()
  const themeName = useUiThemeName()
  const theme = uiThemes[themeName]
  const { state, submit, reset } = useFeedbackSubmit()

  const [text, setText] = useState("")
  const [contact, setContact] = useState("")

  const busy = state.phase === "submitting"
  const bodyLength = runeLength(text)
  const tooLong = bodyLength > MAX_FEEDBACK_BODY || runeLength(contact) > MAX_FEEDBACK_CONTACT

  const labelStyle = {
    display: "block",
    marginBottom: uiSpace[6],
    fontSize: 12.5,
    fontWeight: uiTypography.fontWeight.semibold,
    color: theme.text.primary
  } as const

  const counterStyle = {
    marginTop: uiSpace[6],
    fontSize: 11,
    textAlign: "right",
    color: tooLong ? theme.state.error : theme.text.secondary
  } as const

  const errorText = (kind: typeof state.error): string => {
    switch (kind) {
      case "empty":
        return t("feedback.errEmpty")
      case "tooLong":
        return t("feedback.errTooLong", [String(MAX_FEEDBACK_BODY)])
      case "rate":
        return t("feedback.errRate")
      case "network":
        return t("feedback.errNetwork")
      case "server":
      default:
        return t("feedback.errServer")
    }
  }

  return (
    <div className="opt-root">
      <style>{createOptionsCss(theme)}</style>

      <main className="opt-main">
        <header className="opt-topbar">
          <div className="opt-topbar-inner">
            <h1 className="opt-topbar-title">{t("feedback.title")}</h1>
            <p className="opt-topbar-desc">{t("feedback.intro")}</p>
          </div>
        </header>

        <div className="opt-scroll">
          <div className="opt-content" style={{ maxWidth: 760 }}>
            <section className="opt-card">
              <div className="opt-card-body">
                {state.phase === "success" ? (
                  <div style={{ padding: "8px 4px 4px" }}>
                    <StatusMessage tone="success">{t("feedback.successTitle")}</StatusMessage>
                    <p style={{ margin: "12px 0 20px", fontSize: 12.5, color: theme.text.secondary }}>
                      {t("feedback.successDesc")}
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setText("")
                        setContact("")
                        reset()
                      }}>
                      {t("feedback.writeAnother")}
                    </Button>
                  </div>
                ) : (
                  <form
                    noValidate
                    onSubmit={(event) => {
                      event.preventDefault()
                      void submit(text, contact)
                    }}>
                    <label style={labelStyle} htmlFor="feedback-body">
                      {t("feedback.bodyLabel")}
                    </label>
                    <TextArea
                      id="feedback-body"
                      value={text}
                      onValueChange={setText}
                      rows={10}
                      disabled={busy}
                      autoFocus
                      aria-describedby="feedback-counter"
                      placeholder={t("feedback.bodyPlaceholder")}
                    />
                    <div id="feedback-counter" style={counterStyle} aria-live="polite">
                      {t("feedback.counter", [String(bodyLength), String(MAX_FEEDBACK_BODY)])}
                    </div>

                    <label style={{ ...labelStyle, marginTop: uiSpace[16] }} htmlFor="feedback-contact">
                      {t("feedback.contactLabel")}
                    </label>
                    <input
                      id="feedback-contact"
                      className="opt-input"
                      type="text"
                      value={contact}
                      disabled={busy}
                      maxLength={MAX_FEEDBACK_CONTACT}
                      placeholder={t("feedback.contactPlaceholder")}
                      onChange={(event) => setContact(event.target.value)}
                    />
                    <Hint>{t("feedback.contactHint")}</Hint>

                    {state.phase === "error" && state.error ? (
                      <StatusMessage tone="error">{errorText(state.error)}</StatusMessage>
                    ) : null}

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: uiSpace[12],
                        marginTop: uiSpace[20]
                      }}>
                      <Button variant="primary" type="submit" disabled={busy || tooLong}>
                        {busy ? t("feedback.submitting") : t("feedback.submit")}
                      </Button>
                      <a
                        href={REPO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 12, color: theme.text.secondary }}>
                        {t("feedback.githubAlt")}
                      </a>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
