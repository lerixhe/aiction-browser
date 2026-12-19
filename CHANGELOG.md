# Changelog

`aiction-browser`（Chrome 扩展）的发布记录。**版本真源是 `package.json` 的 `version`**
（`wxt.config.ts` 不再写死，WXT 直接读它）；仓库 HEAD 可以领先商店已上架版本，
**上架包编号必须大于商店里的当前版本**才能提交审核。

跨仓库的产品版本对照（api / admin / website / browser）只在维护者本地的私有仓库台账里
（本仓库是公开仓库，商业与后端内部文档不入库，见 `AGENTS.md` 的「仓库边界」）。语义化版本。

## [Unreleased]

## [1.1.0] - 2026-12-19

**已上架 Chrome 商店**（2026-12-19 审核通过，商店版本从 `0.6.0` 直接到 `1.1.0`；`1.0.0` / `1.0.1`
未单独提审，内容随本版一并通过）。与 `aiction-api` v1.7.0 配套（`/v1/me` 下发 `features.models_version` 让模型缓存能即时失效）。
本版把划词助手的外观收到一套统一语言上：回答旁多了一颗朗读按钮，面板里的文字按钮换成图标 + 自绘
tooltip，聊天面板与朗读条重做视觉，同时修掉拖拽工具栏时的布局抖动。

### 上架

- `1.1.0` 是新标记（AIction Cloud 改名、扩展内反馈页、首启欢迎页、划词工具栏修复与图标化、朗读回答、
  聊天面板/朗读条重做、`models_version` 缓存失效）在商店里的首个正式版本。上架状态已同步到
  `aiction-api/deploy/RELEASES.md` §5 的 browser（上架）列。

### 新增（朗读回答）

- **助手每条回答旁新增「朗读」按钮**（`ChatPanel.tsx`，共用 `useSpeechPlayer`）：与「复制」并列，
  读的是这条回答的正文；PDF 阅读器同样接上（`PdfViewer.tsx`）。同一段文本在加载或播放中时忽略重复的
  开始请求，避免连点把播放器状态打乱。7 语言新增 `chat.speakMessage` / `chat.speakShort`（「朗读回答」/「朗读」）。

### 变更（划词助手界面统一）

- **面板里的文字按钮换成纯图标 + 自绘 tooltip**（`ChatPanel.tsx`）：朗读、复制、展开/收起、设置等按钮
  不再占用文字宽度，hover / focus 时在按钮上方浮出一枚深色小气泡（`role="tooltip"`、140ms 淡入，
  样式随主题切换）；`aria-label` 与 `title` 语义保留在图标按钮上，读屏与键盘可达性不变。
- **聊天面板视觉重做**（`ChatPanel.tsx` / `styles.ts`，140 行改动）：玻璃底改为 `blur(24px) saturate(180%)`，
  回答在卡片态落一层淡底内容块、追问态助手用极淡气泡、用户用轻盈渐变主色气泡（右上收一个小圆角），
  流式时右侧渐隐、结束后定格；思考块展开态左右内缩到与正文同列；消息入场 260ms 缓动。纯视觉，不动数据流。
- **朗读控制条重做**（`SpeechPlayer.tsx` / `SpeechWidget.tsx`）：控件尺寸统一微调（28/34/104/54），
  进度按千分位取整避免每帧重绘，播放中只更新 `left/top/width/height/border-radius` 的 `willChange`，
  播放/暂停/停止的图标与禁用态更清楚。

### 修复

- **官方模型下拉框不再被 24h 缓存卡住**：`/v1/me` 响应新增 `features.models_version`（`/v1/models`
  对该调用方结果的指纹）。落盘的白名单缓存会记录该版本，进入账号页刷新 `/v1/me` 后若版本变化
  （例如运营刚把模型加进套餐或下调 `min_plan`）立即作废旧缓存并重拉 `/v1/models`；版本未变时冷启动
  仍零网络读取。旧服务端不返回该字段时保持原有 24h 缓存行为。

### 性能

- **拖拽工具栏不再布局抖动**（`SelectionToolbar.tsx`）：鼠标移动期间不再每个事件都写 `top/left` 并同步
  读 `getBoundingClientRect`（写-读交替会让浏览器每帧强制同步布局）；改为把坐标攒进 `requestAnimationFrame`，
  每帧只写一次，松手时取消待执行的帧并落最终位置。拖动时不再连带触发父级选区相关的重排。

### 测试

- `npm run typecheck`、`check:i18n`（125 项断言）、`check:auth-boundary`、`npm test`（22 文件 / 272 用例）全部通过。

## [1.0.1] - 2026-12-19

GitHub Release 已发，**未提商店审核**（商店仍 `0.6.0`；上架包编号 `1.0.1` 大于已上架版本）。
修掉划词工具栏「点了没反应 / 状态不明」的一类问题，并把商店文案卖点改成与扩展内一致的口径。

### 修复（划词工具栏 + 朗读 + 对话面板）

- **按钮点击不再被 mousedown 重渲染吞掉**：`ActionIcon` 未 memo 化，鼠标按下触发的状态更新会让 React
  替换 SVG 子节点，`click` 事件落不到原节点上。现在 `ActionIcon` 用 `memo` 且图标颜色走 `currentColor`，
  按下期间不再重建路径。
- **点击过程中工具栏不再自行关闭**：动作按钮的 `onMouseDown` 阻止选区/焦点被抢，工具栏 ref 改为同步赋值
  （不再等 effect），避免 mousedown → 选区变化 → 工具栏卸载把 `click` 一起带走。
- **复制失败有明确反馈**：复制成功与失败各自可见，不再只在成功时提示。
- **朗读状态立即可见**：`useSpeechPlayer` 一按下就进入 loading，失败渲染明确的失败态（而不是回到初始态
  让人以为没响应）；内部改为显式状态机，避免并发开始/停止互相覆盖。
- **对话面板不再先闪空态再发请求**：`ChatSession` 以「生成中」状态挂载，等设置的过程不再渲染空态，
  也顺带堵住这段时间内的重复提交。

### 变更

- **商店文案卖点改为「登录即可免费用 AIction Cloud，无需 API Key」**（`store/listing.md` §2 / §3）：
  短描述原本只说「登录后可用 AIction Cloud」，是能力描述而不是理由；改为免费 + 无需 Key 之后，
  与扩展内（Popup 空态卡、首次安装引导页）的口径一致。7 种语言的 `public/_locales/*/messages.json`
  的 `extDescription` 同步（en / zh_CN 与 §2 逐字符一致，其余 5 种是同一句话的本地化）。
  同时把 §4 合规红线补上「免费」的用法边界（不得写「永久免费 / 不限量 / 免费 N 次」）与
  「引擎一律称 AIction Cloud、不自称官方服务」的命名规则；ru 字典里残留的两处「Официальн…」一并改掉。
  纯文案改动：能力、权限与数据流向未变。


## [1.0.0] - 2026-12-18

**1.0.0：正式版**。功能内容与本版原定的 `0.10.0` 完全相同（`0.10.0` 发过 4 分钟即撤下，
未进商店、未有任何外部引用），只是版本号定为 1.0.0 —— 内置引擎、免费额度、登录链路、
反馈通道都已定型，不再需要用小版号表示「还在长」。GitHub Release 已发，**未提商店审核**
（商店仍 `0.6.0`，提审包编号 `1.0.0` 大于已上架版本）。

与 `aiction-api` v1.6.0 配套：网关把流中途失败显式告诉客户端、并新增反馈工单接口。
本版同时把「登录即可免费使用官方 AI」做成各处的主入口、加了首启欢迎页，并把内置引擎正式叫
**AIction Cloud**。

内测用户反馈「内建 AI 连不上，或连上了一会儿就断线、一个字都没翻出来」。这一版是配套
`aiction-api` 的加固：网关开始把流中途的失败显式告诉客户端，客户端则要把这句话显示出来，
并且别让自己（MV3 service worker）在长回答里被回收。

### 修复

- **流中途失败不再显示成通用文案**：网关现在发 `data: {"error":{"code":"upstream_error","message":"…"}}`
  （不发 usage、不发 `[DONE]`，见 `aiction-api` 契约 §6.3.1）。`@ai-sdk/openai-compatible` 把它投影成一句话，
  原先只能归到 `unknown` → 面板显示「官方服务不可用」。现在 `streamFailureError()` 给它打结构化标记：
  归因进 `provider_error`，结论后面附上真实原因（`sanitizeErrorMessage` 抹凭据 + 截断 160 字），
  用户报障时能直接贴出原因。「测试连接」走同一条包装。

### 修复（MV3 生命周期）

- **流式期间每 20 秒发一次端口心跳**（`MESSAGE_TYPES.CHAT_STREAM_KEEPALIVE`，`shared/messaging.ts`）。
  MV3 的 service worker 空闲约 30 秒就被回收，超过这个时长的对话会在端口断开时报
  `STREAM_DISCONNECTED` —— 正是「连上了一会就断线，一个字都没翻出来」的客户端版本。
  心跳在收尾时清除；background 对未知消息类型本来就忽略，不需要改动协议。

### 新增（用户反馈入口）

- **Popup 底部新增「反馈」按钮 + 独立的扩展内反馈页**（`src/entrypoints/feedback/`，输出 `feedback.html`）。
  页面只有一个正文框（1–2000 字）+ 可选联系方式（邮箱 / 微信 / QQ，不校验格式）+ 提交，
  提交成功后在页内切「已收到」，失败就地提示（空 / 超长 / 频控 / 网络 / 服务端）。
  底部两个按钮并排（各 `flex: 1`、高度仍 34），**纵向占用不增加**。
- 提交由 **background 代发**（`MESSAGE_TYPES.FEEDBACK_SUBMIT_REQUEST` → `shared/auth/feedback.ts` →
  `POST /v1/feedback`，`aiction-api` 契约 §4.5）：Bearer 凭据（含匿名 device token）只在 background，
  UI 侧按 `facade.ts` 的约束没有直连 `/v1/*` 的路径。因此**未登录也能提交**，`user` 主体会额外带上 `user_id`。
  上下文（版本 / 平台 / 安装 ID）不再手拼，全部由契约 §1.3 的请求头下发；`ui_lang` 取 `chrome.i18n.getUILanguage()`。
  background 在代发前再复核一次长度与幂等键形状（消息通道对任意扩展页面可达）。
- 幂等：每次进入页面生成一个 `client_token`，提交失败重试复用它（服务端据此返回首次那条），
  「再写一条」才换新。
- 埋点 3 个：`feedback_opened` / `feedback_submitted` / `feedback_failed`（见 `docs/ANALYTICS.md` §2.12），
  正文与联系方式**不上报**。
- i18n：新增 `feedback.*`（19 键）+ `popup.feedback`，7 语言齐平；`npm run check:i18n` 通过。
- 本地联调：`scripts/mock-official-api.mjs` 增加 `/v1/feedback`（含 `feedback_429` / `feedback_500`
  失败注入与自测断言）。
- 测试：`src/entrypoints/__tests__/feedback-submit.test.ts`（rune 计数校验 / 错误映射 / 埋点分桶）。

### 新增（登录即可免 Key 用官方 AI）

- **Popup 空态改成主入口**：没有任何引擎且未登录时，原来那句「添加 API 供应商」把首启用户指向
  需要自己申请密钥的路；现在同一位置渲染「免费官方 AI」卡片——标题 + 一行说明 + 实心「登录即可开始」
  按钮 + 次级「我自己有 API Key」链接，纵向不增高（实测 413px，预算 600）。
- **官方引擎条目对未登录用户也可见**，标注「登录后可用」并在勾选位显示登录胶囊；点它直接开始登录，
  不再静默失败（与设置页分段控件的规则一致）。
- **头部登录按钮升为实心主色胶囊**（高度仍 22，头部仍 34）；「提问」按钮在没有引擎时不再是个死按钮，
  未登录时直接开始登录并降为次级样式，保证卡片上的 CTA 是唯一主操作。
- 新增埋点 `signin_cta_clicked`，带 `surface`（`popup-header` / `popup-empty` / `popup-engine-menu` /
  `popup-ask`）：`auth_sign_in_started` 无法回答是哪个位置真的推动了用户。
- 7 语言新增 4 个键；文案里不含数字与价格（公开仓库）。

### 新增（首启欢迎页）

- **安装后打开一次欢迎页**（`src/entrypoints/welcome/`，输出 `welcome.html`）：一屏一个动作——用 Google
  登录，或「我自己有 API Key」「稍后设置」（后两者落到设置页）。只在 `install` 分支打开，`update` 不打扰。
  已登录状态与登录成功后渲染「一切就绪」面板，由 `useAuthSnapshot()` 驱动而非本地布尔值。
- `SignInEntry` 收为具名白名单类型（`popup` | `options` | `welcome`），background 仍对未知值回退
  `options`，所以该值继续以枚举进埋点；`OPEN_OPTIONS` 白名单新增 `connection`，
  `options_opened.entry` 新增 `welcome`。7 语言新增 13 个键，无新权限、无新消息类型。

### 新增（自带密钥也带会话 ID）

- 自带 **CommandCode** 密钥的用户直连上游、不经过我们网关，服务端兜底帮不到他们：`/v1/chat/completions`
  自 2026-12-23 起强制 `CommandCode-Session-Id`，所以 BYOK 路径也按对话生成并复用同一个 ID，
  避免 12-23 之后自带密钥用户「突然不能用了」。官方通道仍由网关注入，扩展不重复发送。

### 变更（文案：官方服务 → AIction Cloud）

- 内置托管引擎在**所有界面文案**里改名为 **AIction Cloud**（此前自称「官方服务 / Official service」，
  插件不该用「官方」给自己命名）。7 语言的 i18n 字典、`public/_locales/*` 的扩展描述、
  商店文案与 README / 隐私政策同步；`store/listing.md` 的短描述与 `_locales` 仍逐字符一致。
- **只改展示名，不动内部标识**：`useOfficialService` / `officialModel` / `kind: "official"` /
  `aiction:auth.officialModels` / `official_service_used` 埋点与 `aiction-api` 契约里的 `official` 语义全部保留
  —— 这些是 storage 键与协议口径，改名要写迁移且收益为零。

### 变更（设置页分区名）

- 左侧分区「账号」改名为 **AIction Cloud**（7 语言），与「API 供应商」并列为两个引擎入口；
  为避免同一屏出现三次品牌，分区说明改为「账号、额度与内置模型」，卡片标题改为「我的账号」。
  内部标识不动：分区键仍是 `account`，`#account` 深链、`SECTION_KEYS` 顺序与埋点不变。

### 测试

- `npm run typecheck`、`check:i18n`（358 键 / 125 断言）、`check:auth-boundary`、`npm test`
  （22 个测试文件 / 270 个用例）全部通过；`build:dev` 产物含 `welcome.html` 与 `feedback.html`。

## [0.9.0] - 2026-12-18

GitHub Release 已发，**未提商店审核**（商店仍 `0.6.0`）。与 `aiction-api` v1.5.0 配套：
上游 Provider API 自 2026-12-23 00:00 UTC 起强制 `CommandCode-Session-Id`，网关按它复用 prompt cache，
所以一个对话必须全程复用同一个 ID。

### 新增

- **每个对话一个会话 ID**（`src/shared/session-id.ts` 的 `newChatSessionId()`：`crypto.randomUUID()`，
  非安全上下文回退 `getRandomValues`；长度远低于 256 上限）：`useChatState` 在 `ChatSession` 里用 ref 持有，
  首次发送时惰性生成，之后每轮复用；正文对话与 PDF 阅读器对话共用同一套。
- ID 经 `AICTION_CHAT_STREAM_START` 载荷传给后台，`prepareChatRequest` **只在官方 provider** 写
  `X-AIction-Session-Id` 头（BYOK 端点永远看不到本协议头）。
- 不传该字段仍然合法：网关按登录主体派生兜底，滚动更新期间旧内容脚本不受影响。

### 变更

- 上游 prompt cache 现在可跨轮命中，长对话的上游额度消耗下降（客户端计费口径不变，仍按上游
  `usage.prompt_tokens` 结算）。

### 测试

- 新增 `src/shared/__tests__/session-id.test.ts`（格式 / 唯一性）、`chat-stream.test.ts`（请求头接线）、
  `messaging.test.ts`（载荷形状）；`npm run typecheck` + `npm test` 全绿。

## [0.8.0] - 2026-12-15

卸载调研（配合 api v1.2.0 的 `/uninstall` 页）。**GitHub Release 已发，仍未提商店审核**（商店里还是 0.6.0）。

### 新增

- **卸载调研**：用户移除扩展后，Chrome 在新标签页打开 `aiction.app/uninstall` 问卷页（服务端渲染，7 种语言；
  单页：1 个主因 + 至多一层追问 + 可选自由文本/邮箱）。扩展侧由 `setUninstallURL` 在
  `onInstalled`（install/update）与 `onStartup` 注册，只携带短枚举参数（版本/浏览器/OS/语言/安装天数分桶/
  登录态/套餐档位/使用深度/匿名 ID），URL 长度有单测断言（< 900 字符）；关闭遥测时不带匿名 ID 与使用深度。
  另在首次安装时记录本地安装时间 `aiction:installedAt`。题目与文案全在服务端，后续调整无需发版。
  隐私政策（本仓库与官网两处）已同步「卸载调研」章节。

### 变更

- `store/listing.md` 的隐私段（中英）补充「卸载时打开一次可选调研页，只发送您主动填写的内容」。
- 新增 `SURVEY_BASE` / `UNINSTALL_SURVEY_PATH` 构建期常量（跟 `AUTHORIZE_BASE` 同主机：prod `aiction.app`，dev `www-dev.aiction.app`）。

## [0.7.2] - 2026-12-15

划词链路的可靠性修补：工具栏“时不时现”、复制“时灵时不灵”这一类偶发问题的根因都在这一版里。
**GitHub Release 已发，仍未提商店审核**（商店里还是 0.6.0）。

### 修复

- **复制会报成功但实际没复制**：借选区执行 `execCommand("copy")` 复制的是**选区**而不是参数，
  因此只在 `selection.toString() === text` 时才走这条路（否则粘出来是残留选区内容却报成功，
  这就是“时灵时不灵”的主因）；离屏 `textarea` 先 `focus({ preventScroll: true })` 再 `select()`，
  否则 `execCommand` 静默失败却返回 `true`；返回值改为真实结果，清理放进 `finally`，
  顺序为先还原焦点再还原 range。`copyText` 空串直接 `false`，并统一导出 `copyTextFallback`。
  PDF 阅读器那份自己写的兜底（不离屏、不 focus、不看返回值、不还原选区）合并到共享 `copyText`。
  带 `CLIPBOARD_HELPER_ATTR` 的离屏 textarea 不再算作用户选区（否则复制完会凭空弹出一个“选中了整段回答”的工具栏）。
- **划词复制看不到成败**：复制分支原来 `void handleQuickAction(...)` 把返回值丢掉，成功与失败界面完全一样。
  现在把成败返回给工具栏：成功闪对钩（1600ms，与面板复制按钮一致）、失败不闪且保留按钮可重试；
  快捷按钮 `onMouseDown` 加 `preventDefault`（不接管焦点、不折叠选区，否则借选区兜底随之失效）。
- **工具栏先出现在左上角、那一瞬的点击会丢**：定位从 `requestAnimationFrame` 改为 `useLayoutEffect`
  同步执行，定位完成前 `visibility: hidden`（既不闪现在 `(0,0)` 也不可点）。原来工具栏先带着
  `top:0/left:0` 画出来且可点，下一帧才跳到选区下方——这期间的 mousedown 命中、 mouseup 落到页面，
  click 不触发，复制静默失败；页面有长任务时窗口能拉到几百毫秒，表现为偶发。
  另：按下态在 `document` 级 `pointerup` 清掉（指针在按钮外松开时按钮收不到 `mouseup`，会一直保持按下色，
  看起来像“点了没反应”）；工具栏收起时清掉完成态，避开下一次划词挂着上一轮的对钩。
- **工具栏偶尔干脆不出现**：`isToolbarVisible` 每次渲染都是新箭头函数，又进了订阅 effect 的依赖，
  App 一重渲染就退订并重加 5 个 `document` 监听；而该 cleanup 还会 `cancelAnimationFrame` 掉刚排上的
  选区更新——只要落在“已排 rAF、还没到帧”的窗口内，这一次选区就再没人处理。现在改为经 `ref` 读取 +
  `useCallback` 稳定引用，取消未执行 rAF 挪到独立的卸载 effect。
- **每页控制台一条 `[wxt] Failed to load styles` 报错**：`cssInjectionMode: "ui"` 会在每个页面运行时
  `fetch('/content-scripts/content.css')`，而本扩展 UI 全是内联样式、`content.css` 不产物。
  已移除该选项（注释里写明将来引入 `.css` 时必须加回）。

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
