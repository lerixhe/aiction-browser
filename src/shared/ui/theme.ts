import { useSyncExternalStore } from "react"

import { getSettings } from "@/shared/storage"
import { type UiThemeName, uiThemes } from "@/shared/ui/tokens"
import type { ThemePreference } from "@/shared/types"

function getSystemThemeName(): UiThemeName {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light"
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function resolveThemeName(preference: ThemePreference): UiThemeName {
  if (preference === "auto") {
    return getSystemThemeName()
  }

  return preference
}

let currentThemePreference: ThemePreference = "auto"
let currentThemeName: UiThemeName = getSystemThemeName()
const themeListeners = new Set<() => void>()
let isInitialized = false

function notifyThemeListeners() {
  const next = resolveThemeName(currentThemePreference)
  if (next !== currentThemeName) {
    currentThemeName = next
    themeListeners.forEach((listener) => listener())
  }
}

function initThemeStore() {
  if (isInitialized || typeof window === "undefined") return
  isInitialized = true

  void getSettings().then((settings) => {
    currentThemePreference = settings.theme
    notifyThemeListeners()
  })

  const mediaQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null

  const onSystemThemeChange = () => {
    if (currentThemePreference === "auto") {
      notifyThemeListeners()
    }
  }

  mediaQuery?.addEventListener("change", onSystemThemeChange)

  const onStorageChanged: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (_changes, areaName) => {
    if (areaName !== "sync") {
      return
    }

    void getSettings().then((settings) => {
      currentThemePreference = settings.theme
      notifyThemeListeners()
    })
  }

  try {
    chrome.storage.onChanged.addListener(onStorageChanged)
  } catch {
    // Extension context may have been invalidated
  }
}

function subscribeTheme(callback: () => void) {
  initThemeStore()
  themeListeners.add(callback)
  return () => {
    themeListeners.delete(callback)
  }
}

function getThemeSnapshot(): UiThemeName {
  return currentThemeName
}

export function useUiThemeName(): UiThemeName {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => "light")
}

export function useUiTheme() {
  const themeName = useUiThemeName()
  return uiThemes[themeName]
}

