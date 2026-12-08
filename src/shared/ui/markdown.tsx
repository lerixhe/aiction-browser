import { Marked } from "marked"
import { useMemo } from "react"

import { useUiTheme } from "@/shared/ui/theme"
import { uiTypography } from "@/shared/ui/tokens"

interface MarkdownRendererProps {
  content: string
  color?: string
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const safeMarked = new Marked({
  breaks: false,
  gfm: true
})

safeMarked.use({
  renderer: {
    html({ text }) {
      return escapeHtml(text)
    },
    link({ href, tokens }) {
      const cleanHref = (href || "").trim()
      if (/^(javascript|vbscript|data):/i.test(cleanHref)) {
        return this.parser.parseInline(tokens)
      }
      return false
    },
    image({ href, text }) {
      const cleanHref = (href || "").trim()
      if (/^(javascript|vbscript):/i.test(cleanHref)) {
        return escapeHtml(text || "")
      }
      return false
    }
  }
})

export function MarkdownRenderer({ content, color }: MarkdownRendererProps) {
  const theme = useUiTheme()

  const html = useMemo(() => {
    return safeMarked.parse(content) as string
  }, [content])

  return (
    <div
      className="markdown-content"
      style={{
        fontSize: uiTypography.fontSize.sm,
        color: color || theme.text.primary,
        lineHeight: 1.4
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
