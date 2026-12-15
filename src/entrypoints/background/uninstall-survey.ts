/**
 * 卸载调研：扩展被移除后由 Chrome 打开一个服务端渲染的问卷页
 * （`SURVEY_BASE + /uninstall`，见 aiction-api `internal/httpapi/survey_handlers.go`）。
 *
 * 三条纪律：
 * 1. **每次有机会都重设**：`setUninstallURL` 的值保存在安装态里，版本号会过期，
 *    所以 `onInstalled`（install + update）与 `onStartup` 各设一次。
 * 2. **只放短枚举**：Chrome 的 URL 上限是 1023 字符；参数压在 ~150 字符，单测断言 < 900。
 *    绝不放邮箱、token、页面内容或真实身份。
 * 3. **隐私开关**：只有「协助改善用户体验」打开时才带匿名 ID（`aid`）与使用深度（`u`）；
 *    关闭时只带版本 / 浏览器 / OS / 语言这四个非行为字段，页面照样可用。
 *
 * 失败只告警，绝不阻塞 SW 启动。
 */
import { getAnonymousId } from "@/shared/anonymous-id"
import { isTelemetryEnabled } from "@/shared/analytics"
import { SURVEY_BASE, UNINSTALL_SURVEY_PATH } from "@/shared/auth/config"
import { readSnapshot } from "@/shared/auth/storage"
import { getErrorMessage } from "@/shared/errors"

/** 安装时间（ms）。0.7.3 起在 install 时写入；更早的安装读不到就省略 age 参数。 */
export const INSTALLED_AT_KEY = "aiction:installedAt"

const FIRST_ACTION_KEY = "aiction:first:first_action_clicked"
const FIRST_PROVIDER_KEY = "aiction:first:provider_configured"

/** URL 自检阈值：Chrome 硬上限 1023，留足余量。 */
export const MAX_UNINSTALL_URL_LENGTH = 900

export interface UninstallSurveyInput {
  version: string
  browser: string
  os: string
  uiLang: string
  installAgeDays?: number
  loggedIn?: boolean
  planTier?: string
  usageBucket?: number
  anonymousId?: string
}

/** 安装天数 → 分桶下界（0/1/7/30/90）；页面端只做展示，不参与精确计算。 */
export function ageBucket(days: number): number {
  if (days < 1) return 0
  if (days < 7) return 1
  if (days < 30) return 7
  if (days < 90) return 30
  return 90
}

export function buildUninstallUrl(input: UninstallSurveyInput, base: string = SURVEY_BASE): string {
  const url = new URL(base + UNINSTALL_SURVEY_PATH)
  const set = (key: string, value: string | undefined) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  }
  set("v", input.version)
  set("b", input.browser)
  set("os", input.os)
  set("l", input.uiLang)
  if (input.installAgeDays !== undefined && Number.isFinite(input.installAgeDays) && input.installAgeDays >= 0) {
    set("age", String(ageBucket(input.installAgeDays)))
  }
  if (input.loggedIn !== undefined) {
    set("li", input.loggedIn ? "1" : "0")
  }
  set("p", input.planTier)
  if (input.usageBucket !== undefined) {
    set("u", String(input.usageBucket))
  }
  set("aid", input.anonymousId)
  return url.toString()
}

function detectOS(): string {
  const nav = (globalThis as { navigator?: { userAgent?: string; platform?: string } }).navigator
  const source = `${nav?.platform ?? ""} ${nav?.userAgent ?? ""}`
  if (/iPhone|iPad|iPod/i.test(source)) return "ios"
  if (/Android/i.test(source)) return "android"
  if (/Windows/i.test(source)) return "win"
  if (/Mac/i.test(source)) return "mac"
  if (/CrOS/i.test(source)) return "chromeos"
  if (/Linux/i.test(source)) return "linux"
  return "other"
}

function detectBrowser(): string {
  const env = (import.meta as { env?: { BROWSER?: string } }).env?.BROWSER
  if (env === "firefox" || env === "edge" || env === "chrome") {
    return env
  }
  return "chrome"
}

function detectUILang(): string {
  try {
    const lang = chrome.i18n?.getUILanguage?.()
    if (lang) return lang
  } catch {
    // i18n 不可用（部分测试桩 / 上下文失效）：退回 navigator
  }
  const nav = (globalThis as { navigator?: { language?: string } }).navigator
  return nav?.language ?? "en"
}

async function readLocal<T>(key: string): Promise<T | undefined> {
  try {
    const result = await chrome.storage.local.get(key)
    return result[key] as T | undefined
  } catch {
    return undefined
  }
}

/** 首次安装时记下时间；已有值不覆盖（升级不重置「装了多久」）。 */
export async function recordInstallTime(now: number = Date.now()): Promise<void> {
  try {
    const existing = await readLocal<unknown>(INSTALLED_AT_KEY)
    if (typeof existing !== "number") {
      await chrome.storage.local.set({ [INSTALLED_AT_KEY]: now })
    }
  } catch {
    // SW 上下文异常：年龄参数缺失不影响问卷
  }
}

export async function collectUninstallSurveyInput(now: number = Date.now()): Promise<UninstallSurveyInput> {
  const telemetry = await isTelemetryEnabled()
  const [installedAt, firstAction, firstProvider, snapshot, anonymousId] = await Promise.all([
    readLocal<unknown>(INSTALLED_AT_KEY),
    readLocal<unknown>(FIRST_ACTION_KEY),
    readLocal<unknown>(FIRST_PROVIDER_KEY),
    readSnapshot().catch(() => null),
    telemetry ? getAnonymousId().catch(() => undefined) : Promise.resolve(undefined)
  ])

  const input: UninstallSurveyInput = {
    version: chrome.runtime.getManifest().version,
    browser: detectBrowser(),
    os: detectOS(),
    uiLang: detectUILang()
  }
  if (typeof installedAt === "number" && installedAt > 0 && installedAt <= now) {
    input.installAgeDays = Math.floor((now - installedAt) / 86_400_000)
  }
  if (snapshot) {
    const signedIn = snapshot.state === "signed-in"
    input.loggedIn = signedIn
    if (signedIn && snapshot.plan) {
      input.planTier = snapshot.plan
    }
  }
  if (telemetry) {
    input.usageBucket = firstProvider ? 2 : firstAction ? 1 : 0
    if (anonymousId) {
      input.anonymousId = anonymousId
    }
  }
  return input
}

/** 注册（或刷新）卸载后打开的问卷地址。任何失败都只告警。 */
export async function setupUninstallSurvey(): Promise<void> {
  try {
    const input = await collectUninstallSurveyInput()
    const url = buildUninstallUrl(input)
    if (url.length > MAX_UNINSTALL_URL_LENGTH) {
      console.warn("[uninstall-survey] url too long, skipping:", url.length)
      return
    }
    await chrome.runtime.setUninstallURL(url)
  } catch (error) {
    console.warn("[uninstall-survey] setup failed:", getErrorMessage(error))
  }
}
