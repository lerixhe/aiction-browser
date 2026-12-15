/**
 * 卸载调研（`setUninstallURL`）的三条纪律：
 * 1. URL 远低于 Chrome 的 1023 字符上限（断言 < 900）；
 * 2. 参数只放短枚举，隐私开关关闭时不带匿名 ID 与使用深度；
 * 3. `setupUninstallSurvey` 失败不抛错（不能阻塞 SW 启动）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { installChromeStub, uninstallChromeStub, type StorageStub } from "@/shared/auth/__tests__/chrome-stub"
import { resetAnonymousIdCache } from "@/shared/anonymous-id"

vi.mock("@/shared/analytics", () => ({
  isTelemetryEnabled: async () => telemetryEnabled
}))

let telemetryEnabled = true

import {
  INSTALLED_AT_KEY,
  MAX_UNINSTALL_URL_LENGTH,
  ageBucket,
  buildUninstallUrl,
  collectUninstallSurveyInput,
  recordInstallTime,
  setupUninstallSurvey
} from "@/entrypoints/background/uninstall-survey"

let stub: StorageStub

beforeEach(() => {
  telemetryEnabled = true
  resetAnonymousIdCache()
  stub = installChromeStub()
})

afterEach(() => {
  uninstallChromeStub()
})

describe("buildUninstallUrl", () => {
  it("carries only the short enum parameters", () => {
    const url = new URL(
      buildUninstallUrl(
        {
          version: "0.7.3",
          browser: "chrome",
          os: "mac",
          uiLang: "zh-CN",
          installAgeDays: 12,
          loggedIn: true,
          planTier: "free",
          usageBucket: 2,
          anonymousId: "00000000-0000-4000-8000-000000000000"
        },
        "https://aiction.app"
      )
    )
    expect(url.origin + url.pathname).toBe("https://aiction.app/uninstall")
    expect(url.searchParams.get("v")).toBe("0.7.3")
    expect(url.searchParams.get("b")).toBe("chrome")
    expect(url.searchParams.get("os")).toBe("mac")
    expect(url.searchParams.get("l")).toBe("zh-CN")
    expect(url.searchParams.get("age")).toBe("7")
    expect(url.searchParams.get("li")).toBe("1")
    expect(url.searchParams.get("p")).toBe("free")
    expect(url.searchParams.get("u")).toBe("2")
    expect(url.searchParams.get("aid")).toBe("00000000-0000-4000-8000-000000000000")
  })

  it("omits fields that are unknown or empty", () => {
    const url = new URL(
      buildUninstallUrl({ version: "0.7.3", browser: "chrome", os: "win", uiLang: "en" }, "https://aiction.app")
    )
    expect(url.searchParams.has("age")).toBe(false)
    expect(url.searchParams.has("li")).toBe(false)
    expect(url.searchParams.has("p")).toBe(false)
    expect(url.searchParams.has("u")).toBe(false)
    expect(url.searchParams.has("aid")).toBe(false)
  })

  it("stays far below Chrome's 1023 character limit with the longest realistic input", () => {
    const url = buildUninstallUrl(
      {
        version: "10.20.30",
        browser: "firefox",
        os: "chromeos",
        uiLang: "zh-TW",
        installAgeDays: 3650,
        loggedIn: true,
        planTier: "anonymous",
        usageBucket: 2,
        anonymousId: "00000000-0000-4000-8000-000000000000"
      },
      "https://www-dev.aiction.app"
    )
    expect(url.length).toBeLessThan(MAX_UNINSTALL_URL_LENGTH)
    expect(MAX_UNINSTALL_URL_LENGTH).toBeLessThan(1023)
  })
})

describe("ageBucket", () => {
  it("maps days to the documented bucket floor", () => {
    expect(ageBucket(0)).toBe(0)
    expect(ageBucket(1)).toBe(1)
    expect(ageBucket(6)).toBe(1)
    expect(ageBucket(7)).toBe(7)
    expect(ageBucket(29)).toBe(7)
    expect(ageBucket(30)).toBe(30)
    expect(ageBucket(89)).toBe(30)
    expect(ageBucket(90)).toBe(90)
    expect(ageBucket(4000)).toBe(90)
  })
})

describe("collectUninstallSurveyInput", () => {
  it("includes anonymous id and usage depth only when telemetry is on", async () => {
    stub.local.set("aiction:first:first_action_clicked", 1)
    stub.local.set(INSTALLED_AT_KEY, Date.now() - 10 * 86_400_000)
    stub.uiLanguage = "zh-CN"

    const on = await collectUninstallSurveyInput()
    expect(on.anonymousId).toBeTruthy()
    expect(on.usageBucket).toBe(1)
    expect(on.installAgeDays).toBe(10)
    expect(on.uiLang).toBe("zh-CN")
    expect(on.version).toBe("0.0.0-test")

    telemetryEnabled = false
    const off = await collectUninstallSurveyInput()
    expect(off.anonymousId).toBeUndefined()
    expect(off.usageBucket).toBeUndefined()
    // Non-behavioural context is still sent: the page must localize and work.
    expect(off.uiLang).toBe("zh-CN")
    expect(off.version).toBe("0.0.0-test")
  })

  it("reads the signed-in state and plan from the local snapshot", async () => {
    stub.local.set("aiction:authSnapshot", {
      state: "signed-in",
      plan: "free",
      updatedAt: Date.now()
    })
    const input = await collectUninstallSurveyInput()
    expect(input.loggedIn).toBe(true)
    expect(input.planTier).toBe("free")
  })

  it("buckets usage depth from first-action / first-provider milestones", async () => {
    expect((await collectUninstallSurveyInput()).usageBucket).toBe(0)
    stub.local.set("aiction:first:first_action_clicked", 1)
    expect((await collectUninstallSurveyInput()).usageBucket).toBe(1)
    stub.local.set("aiction:first:provider_configured", 1)
    expect((await collectUninstallSurveyInput()).usageBucket).toBe(2)
  })
})

describe("recordInstallTime", () => {
  it("records once and never overwrites", async () => {
    await recordInstallTime(1000)
    expect(stub.local.get(INSTALLED_AT_KEY)).toBe(1000)
    await recordInstallTime(2000)
    expect(stub.local.get(INSTALLED_AT_KEY)).toBe(1000)
  })
})

describe("setupUninstallSurvey", () => {
  it("registers the survey URL on the dev/prod host", async () => {
    stub.uiLanguage = "zh-CN"
    await setupUninstallSurvey()
    expect(stub.uninstallUrls).toHaveLength(1)
    const url = new URL(stub.uninstallUrls[0])
    expect(url.pathname).toBe("/uninstall")
    expect(url.searchParams.get("l")).toBe("zh-CN")
    expect(url.searchParams.get("v")).toBe("0.0.0-test")
    expect(stub.uninstallUrls[0].length).toBeLessThan(MAX_UNINSTALL_URL_LENGTH)
  })

  it("never throws when the browser rejects setUninstallURL", async () => {
    const original = chrome.runtime.setUninstallURL
    ;(chrome.runtime as unknown as { setUninstallURL: () => Promise<void> }).setUninstallURL = async () => {
      throw new Error("boom")
    }
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    await expect(setupUninstallSurvey()).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
    chrome.runtime.setUninstallURL = original
  })
})
