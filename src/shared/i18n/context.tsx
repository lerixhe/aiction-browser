import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { i18nStore } from "@/shared/i18n/index"
import { getLocaleDefinition, type Locale } from "@/shared/i18n/translations"

/**
 * 只有扩展自己的页面（options / popup / pdf-viewer，`chrome-extension:` / `moz-extension:`）
 * 才允许改 `<html lang>`；内容脚本是注入到别人的页面上，改宿主页面的 lang 会破坏宿主页的
 * 语言判定（Chrome 翻译、朗读、SEO）。
 */
function isExtensionPage(): boolean {
  if (typeof document === "undefined" || !document.documentElement) return false
  return /-extension:$/.test(globalThis.location?.protocol ?? "")
}

interface I18nContextValue {
  t: (key: string, substitutions?: string[]) => string
  locale: Locale
}

const I18nContext = createContext<I18nContextValue>({
  t: (key) => key,
  locale: "en"
})

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [, setTick] = useState(0)

  useEffect(() => {
    i18nStore.setLocale(locale)
  }, [locale])

  // 把生效语言回写到 <html lang>。
  // 不写这一步的话，entrypoint 的 index.html 里写死的 lang="en" 会一直留着，
  // 而页面文案已经是中文 → Chrome 依据 lang 判定「这是英文页面」，于是弹出
  // 「是否翻译成中文？」的翻译提示条。语言一变（含「跟随浏览器」解析结果变化）就同步。
  useEffect(() => {
    if (!isExtensionPage()) return
    // HTML 的 lang 用 BCP-47 标签（zh-CN），不是内部 id（zh_CN）
    const tag = getLocaleDefinition(locale).tag
    if (document.documentElement.lang !== tag) document.documentElement.lang = tag
  }, [locale])

  useEffect(() => {
    return i18nStore.subscribe(() => setTick((n) => n + 1))
  }, [])

  return (
    <I18nContext.Provider value={{ t: i18nStore.t.bind(i18nStore), locale: i18nStore.getLocale() }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
