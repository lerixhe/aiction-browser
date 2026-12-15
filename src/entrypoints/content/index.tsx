import React from "react"
import ReactDOM from "react-dom/client"

import App from "@/entrypoints/content/App"
import { I18nRoot } from "@/shared/i18n/root"

/**
 * 不写 `cssInjectionMode: "ui"`：那个模式会在**每个页面**运行时
 * `fetch(chrome.runtime.getURL('/content-scripts/content.css'))` 把样式读进 shadow root，
 * 而本扩展所有 UI 都是内联样式（tokens / theme），根本没有 CSS 文件 →
 * `content.css` 不产物，于是每页控制台都报一条
 * `[wxt] Failed to load styles ... TypeError: Failed to fetch`。
 * 默认的 manifest 模式不做这次 fetch。
 *
 * ⚠️ 将来若真给 shadow UI 加了 `.css`（被本入口导入），必须把 `cssInjectionMode: "ui"`
 * 加回来：否则 WXT 会按 manifest 模式把样式注入宿主页面文档，从 shadow root 里读不到。
 */
export default defineContentScript({
  matches: ["<all_urls>"],

  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: "aiction-ui",
      position: "inline",
      anchor: "body",
      onMount(container) {
        const app = document.createElement("div")
        container.append(app)

        const root = ReactDOM.createRoot(app)
        root.render(
          <I18nRoot>
            <App />
          </I18nRoot>
        )
        return root
      },
      onRemove(root) {
        root?.unmount()
      }
    })

    ui.mount()
  }
})
