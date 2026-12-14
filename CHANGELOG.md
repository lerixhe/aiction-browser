# Changelog

`aiction-browser`（Chrome 扩展）的发布记录。**版本真源是 `package.json` 的 `version`**
（`wxt.config.ts` 不再写死，WXT 直接读它）；仓库 HEAD 可以领先商店已上架版本，
**上架包编号必须大于商店里的当前版本**才能提交审核。

跨仓库的产品版本对照（api / admin / website / browser）只在维护者本地的私有仓库台账里
（本仓库是公开仓库，商业与后端内部文档不入库，见 `AGENTS.md` 的「仓库边界」）。语义化版本。

## [0.7.1] - 2026-12-15

0.7.0 之后的一批设置页 / 提示链路打磨。**GitHub Release 已发，仍未提商店审核**（商店里还是 0.6.0）。

### 新增

- **设置页父子层级**：父项会切换或约束下方配置时，从属行收进新的 `SubGroup`
  （淡边框容器，`role="group"` + `aria-labelledby` 指向父行标题），不再与父项看起来平级。
  - 语音：以「语音引擎」为父行，语音音色 / 语速 / 自动匹配语言作为从属行；切引擎只替换框内对应行。
  - 账号：以「AI 引擎」为父行，官方服务时显示「官方模型」，切到「我的 API Key」改为「API 提供商」入口
    （未配置直接开新增弹层，已配置定位当前提供商并跳到分区）；只读形态（`OFFICIAL_AI_ENABLED = false`）同样保留入口。
    7 语言补 5 个 `options.account.*` key。

### 修复

- **Popup「在当前页面提问」会静默失败**：扩展页面（如设置页）的 `runtime.onMessage` 监听器也会收到该消息，
  `tabs.sendMessage` 以 `undefined` resolve，看起来成功、Popup 关闭但面板不出现。
  现在要求 content script 同步应答 `{ ok: true }` 才算打开，否则显式提示；补了对应单测。
- **Chrome 翻译提示条**：三个 entrypoint 的 HTML 加 `translate="no"` / `notranslate` 静态信号；
  扩展页面由 `I18nProvider` 把生效 locale 以 BCP-47 回写 `<html lang>`（内容脚本不改宿主页面，按 `isExtensionPage` 隔离）。

### 变更

- 本地 mock 的设备注册假邮箱改为完整地址，与契约「取消打码」保持一致。
- `docs/OPTIONS_UI.md` 补 `SubGroup` 组件与两条变更记录；`docs/ANALYTICS.md`、`docs/OPTIONS_UI.md` 的版本对照更新到 0.7.1。

## [0.7.0] - 2026-12-14

官方服务（`api.aiction.app`）这一整套能力进插件。**GitHub Release 已发，尚未提商店审核**，
因此官网 hero 仍写 `v0.6.0`；发版流程见 [`docs/RELEASE.md`](./docs/RELEASE.md)。

### 新增

- **官方账号**：Google 登录（PKCE + `chrome.identity.launchWebAuthFlow`）、分层会话存储
  （access / session + refresh / local）、单飞 + 代际的会话内核、匿名 device token 兜底；
  Options 账号分区、Popup 账号行、面板失败态与重试入口。
- **官方权益**：套餐方案表、用量趋势曲线、官方模型选择（「显示与实际」对齐）、订阅与结算的服务层
  （结算端点仍是占位，内测期不售卖）。
- **免费内测形态**：0 价档在客户端丢弃，隐藏套餐与额度 UI，官方服务仅登录后可用。
- **默认引擎与网关**：dev 包连本地 mock、prod 包连线上（构建期常量），
  `mock-official-api.mjs` 提供对话 / 额度墙 / M3 端点的本地模拟。

### 修复

- 认证：白名单落盘（首字节）、模型行自愈、dev 授权页跟随官网域名（消除 cookie 域不匹配）、
  评审发现的四个用户可见缺陷。
- 安全：净化 markdown 输出（防注入）、凭据边界检查脚本进构建前自检。
- 体验：拖拽与主题状态监听优化、套餐 / 用量拉取失败可重试、background 初始化 locale
  （错误提示不再永远是英文）、账户邮箱按完整形式展示。
- 埋点：`selection_toolbar_shown` 改为按工具栏渲染次数计数；登录链路补 5 个事件。

### 变更

- **一个版本号**：`package.json` 是唯一真源（此前 `wxt.config.ts` 里另有一份写死的 version）。
- dev / prod 产物可区分（dev 包 manifest 名带 `(dev)`），默认构建改走 `build:dev`。
- 仓库边界收紧：商业与后端内部文档不进公开仓库。

## [0.6.0] - 2026-10-21

埋点重构 + 错误分类结构化（`error_name` / `error_detail` / `http_status`、`redact.ts` 出口护栏），
事件总数 39 → 40。商店已上架版本。
