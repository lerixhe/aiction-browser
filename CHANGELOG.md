# Changelog

`aiction-browser`（Chrome 扩展）的发布记录。**版本真源是 `package.json` 的 `version`**
（`wxt.config.ts` 不再写死，WXT 直接读它）；仓库 HEAD 可以领先商店已上架版本，
**上架包编号必须大于商店里的当前版本**才能提交审核。

跨仓库的产品版本对照（api / admin / website / browser）只在维护者本地的私有仓库台账里
（本仓库是公开仓库，商业与后端内部文档不入库，见 `AGENTS.md` 的「仓库边界」）。语义化版本。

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
