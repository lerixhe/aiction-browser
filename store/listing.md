# AIction — Chrome Web Store 商品页文案

> 上架表单字段的定稿文案。**标题 / 短描述与 `public/_locales/<lang>/messages.json` 的
> `extName` / `extDescription` 必须逐字符一致**（含 en dash `–` U+2013）：商店表单按语言分别提交，
> 且扩展管理页读的是同一份 `messages.json`，两处不一致 = 用户看到两个不同的简介。
> §2 只钉住 en / zh_CN 的定稿，其余 5 种语言是同一句话的本地化，改口径时 7 份一起改。
>
> 硬约束：名称 ≤ 45 字符、短描述 ≤ 132 字符、详细描述 ≤ 16000 字符。
> 合规红线见文末。

## 1. 名称（item name）

| 语言 | 文案 | 字符 |
|------|------|------|
| English | `AIction – Select to Ask AI \| Custom Actions` | 43 |
| 中文 | `AIction – 划词 AI 助手 \| 自定义 AI Actions` | 35 |

取舍说明：`品牌 → 核心场景 → 差异化功能` 三段式；不写第三方厂商名（商标风险），
不堆多个 `|`（keyword stuffing 风险）。

## 2. 短描述（short description）

| 语言 | 文案 | 字符 |
|------|------|------|
| English | `Select text to explain, summarize, translate or chat. Sign in for free AIction Cloud — no API key. Or use your own. Reads PDFs.` | 127 |
| 中文 | `在任意网页划词，一键解释、总结、翻译或追问。登录即可免费使用 AIction Cloud，无需 API Key，也可用自己的 Key。含 PDF 阅读器。` | 77 |

取舍说明：短描述只有 132 字符，**只留一个卖点**。这里留「免费 + 无需 API Key」而不是
「动作完全自定义」——后者是竞品也能说的功能，「登录就能免费用，不用去申请 Key」才是
我们与其它划词扩展的真正差别，也是新用户流失最集中的那一步（不知道要登录）。
`Reads PDFs` / `含 PDF 阅读器` 作为第二个差异化点保留在句尾。

> ⚠️ 2025-02 拒审（Yellow Argon / 关键字垃圾内容）后已移除短描述里的第三方厂商名。
> 旧版中文短描述列举了四家厂商名（如「直连 A/B/C/D」），**不要回退**，详见 §6。

## 3. 详细描述（detailed description）

Chrome Web Store 的详细描述是**纯文本渲染**，不支持 Markdown / HTML，仅保留换行。
因此用 `▸` 分节、`•` 列项，段间留空行。

### English

```
Select text on any page and a small toolbar appears. Pick an action, watch the answer stream in, then keep asking in a floating chat panel.

Sign in and AIction Cloud is free — no API key, no setup, nothing to buy. Or plug in the API key and model you already pay for — your endpoint, your bill.

▸ HOW IT WORKS
1. Select text on a page.
2. Click an action on the toolbar.
3. Read the streamed reply, then keep asking in the panel.

▸ ACTIONS YOU DEFINE
Most text-selection tools give you fixed buttons. In AIction every button is a prompt template: write {selection} wherever the selected text should go, then change the name, icon, template, order or visibility. "Explain this code", "Polish this email", "Pull out the key numbers" — whatever you need.
Two actions are built in: Explain, and Translate with automatic Chinese ↔ English direction.

▸ TWO ENGINES
AIction Cloud: sign in and use the built-in models for free. No API key, no setup, no billing details — the same account works across devices. Both engines are one switch apart in the settings.

Bring your own model: AIction also talks to a service you already have. Any endpoint that follows the OpenAI chat completions format works — a mainstream API provider, an aggregator, or a gateway you host yourself. Enter the base URL, key and model name once, then switch between saved providers from the toolbar popup without leaving the page.

▸ BUILT-IN PDF READER
Open a PDF with AIction and selection, actions and chat work inside the document too — no separate app needed.

▸ ALSO INCLUDED
• Visible reasoning output — the model's thinking process is shown whenever the endpoint streams it
• Read selected text aloud: Edge online voices or the system voice, adjustable speed, automatic language matching
• Draggable, pinnable chat panels — several can be open on the same page
• One-click copy of the selected text
• Light / dark / auto theme, 7 interface languages: English, 日本語, 한국어, Русский, Tiếng Việt, 简体中文, 繁體中文 (auto-follows your browser by default)
• Export and import your configuration as JSON
• Editable system prompt with {pageTitle}, {pageUrl} and {surround} context placeholders

▸ PRIVACY
With your own API key, the selected text, page content and AI replies travel directly from your browser to the endpoint you configure — they never reach our servers, and we never see your key.
With AIction Cloud, the same content goes to our gateway (api.aiction.app) and is forwarded to the model provider that answers it. Usage is counted to keep the service healthy; message content is not used for analytics. Switch engines at any time.
We collect only anonymous usage statistics (feature counts, response latency) to improve the extension. You can turn this off at Settings → About. If you uninstall, an optional survey page opens once; it only sends what you choose to fill in.

▸ OPEN SOURCE
AIction is released under GPL-3.0. Source code and issue tracker:
https://github.com/lerixhe/aiction-browser
Contact: support@aiction.app
```

### 中文

```
在任意网页选中一段文字，工具栏会立刻浮现。选一个动作，看 AI 流式作答，然后在浮动面板里继续追问。

登录即可免费使用 AIction Cloud —— 不用填 API Key，也不用任何配置；也可以填你自己已有的 API Key 与模型 —— 你的端点、你的账单。

▸ 怎么用
1. 在网页上选中文字。
2. 点击工具栏里的动作。
3. 流式回答随即出现，想追问就在面板里继续。

▸ 动作由你定义
大多数划词工具只给你固定的「翻译 / 总结」按钮。AIction 把每个按钮都做成提示词模板：用 {selection} 代表选中的文字，名称、图标、模板、排序、启停全部可改。比如「解释这段代码」「润色这封邮件」「提取其中的关键数字」。
内置两个动作：解释，以及中英互译（按原文主体语言自动判定方向）。

▸ 两种引擎
AIction Cloud：登录后免费用内置模型，无需自备 API Key，也不用任何配置，更不用绑卡；同一账号可在多台设备复用。两种引擎在设置里一键切换。

用你自己的模型：AIction 也支持调用你自己已有的 AI 服务。任何遵循 OpenAI chat completions 格式的端点都能用 —— 你订阅的服务商、聚合 API，或自建网关。填入地址、密钥与模型名即可，之后在工具栏弹窗里随时切换，不必离开当前页面。

▸ 内置 PDF 阅读器
用 AIction 打开 PDF，文档里的选中、动作与对话照样可用，不需要额外装软件。

▸ 你可能在意的其他细节
• 支持思维链展示：端点返回推理内容时，可直接看到模型的思考过程
• 选中文字一键朗读：Edge 在线语音或系统语音，语速可调，自动匹配语言
• 对话面板可拖拽、可钉住，同一页面上可以同时开多个
• 一键复制选中文字
• 浅色 / 深色 / 跟随系统，界面支持 7 种语言：English、日本語、한국어、Русский、Tiếng Việt、简体中文、繁體中文（默认跟随浏览器语言）
• 配置可导出为 JSON 备份，也能导入恢复
• 系统提示词可自定义，支持 {pageTitle}、{pageUrl}、{surround} 等页面上下文占位符

▸ 隐私
使用自己的 API Key 时，选中文字、页面内容与 AI 回复直接从浏览器发往你自己配置的端点，不经过我们的服务器，我们也拿不到你的 Key。
使用 AIction Cloud 时，同样的内容会发往我们的网关（api.aiction.app），再由网关转发给作答的模型服务商；网关会记录用量以保障服务稳定，消息内容不用于产品分析。随时可切回自己的 Key。
我们只收集匿名的使用统计（功能使用次数、响应耗时）来改进产品，可在「设置 → 关于」里随时关闭。卸载时会打开一次可选的调研页，只发送您主动填写的内容。

▸ 开源
AIction 采用 GPL-3.0 开源协议，源码与问题反馈：
https://github.com/lerixhe/aiction-browser
联系邮箱：support@aiction.app
```

## 4. 合规红线（写文案时不要越过）

依据 `docs/PRIVACY_POLICY.md` 与 `docs/ANALYTICS.md` 核对：

| 可以写 | 不能写 |
|--------|--------|
| 「用自己的 Key 时，选文不经过我们的服务器」「直连你自己配置的端点」（**必须带上「用自己的 Key 时」这个前提**：AIction Cloud 会把内容发往我们的网关） | 「不收集任何数据」「零遥测」「完全离线」「本地运行」「内容永不离开浏览器」 |
| 「用自己的 Key 即可使用，无需注册」（登录只影响 AIction Cloud，BYOK 链路不需要账号） | 「无需注册即可使用 AIction Cloud」（0.7 起 AIction Cloud 要求登录）；「输入永不离开浏览器」（有发往用户自己端点的请求，表述易被误解） |
| 用协议级表述说明兼容性：「任意 OpenAI chat completions 格式的端点」「你订阅的服务商 / 聚合 API / 自建网关」（协议名与技术格式不属于商标堆砌） | **名称 / 短描述 / 详细描述里罗列第三方厂商名**（OpenAI、Claude、Gemini、DeepSeek、OpenRouter …）——Google 直接判 keyword stuffing，见 §6 |
| 「同一页面可同时开多个面板」等可验证的功能陈述 | 排名 / 绝对化宣称（"best"、"No.1"、"最强大的"）、"绕过付费墙"类表述 |
| 「登录即可免费使用 AIction Cloud，无需 API Key」——当前真实的定价事实，且免费只修饰 AIction Cloud 一个引擎 | **「永久免费」「不限量」「免费 N 次 / 每天 N 次」**：额度、周期与是否收费属于服务端数据（公开仓库不写数值），写死就是随时可能失真的承诺，Google 按「误导性陈述」处理 |
| 「也可填自己的 API Key，用你自己的账号与账单」（BYOK 由用户自己付费给端点） | 把 BYOK 也归进「免费」：「完全免费」「全程免费」——用户自带 Key 时是他自己付钱 |
| 引擎称 **AIction Cloud**（品牌名，唯一称谓） | 自称「官方服务 / Official service / 公式」：对用户没有指向性，且与我们自己的品牌名并存会造成「两个引擎」的误读 |

补充：
- 遥测默认开启，任何隐私表述都必须保留「可关闭」的口径，与 PRIVACY_POLICY 的 PostHog 章节一致。
- 若今后新增 / 删除功能，先改本文件，再同步 `messages.json`，最后核对 `OPTIONS_UI` 的 About 文案。
- **「无需注册即可使用」已是过期口径**：0.7 免费内测起 AIction Cloud 要登录（`officialSignInRequired`），
  不登录时只剩 BYOK 可用。准确说法是「用自己的 API Key 无需注册；登录后可用 AIction Cloud」。
- **「免费」的前提与时序**：免费期内成立，但它由服务端额度决定，不是产品承诺。一旦开始收费
  （或 `FREE_BETA_UI` 翻回 false 上线套餐），**本文件 §2 / §3 与 7 份 `messages.json` 必须同版本改掉**，
  否则商店页构成虚假宣传。改之前先看 `aiction-browser/src/shared/auth/config.ts` 的两个开关。

### 4.1 权限说明（审核问询时用）

| 权限 | 用途（写进审核答复的措辞） |
|------|--------------------------|
| `storage` | 保存设置、动作模板与登录会话（凭据只留在本机，不同步） |
| `contextMenus` | PDF 页右键「用 AIction 打开」 |
| `identity` | **仅用于打开 AIction Cloud 账号的登录页**。扩展不读取浏览器身份、不发起 OAuth 之外的任何登录请求；登录只影响 AIction Cloud，不登录仍可使用自己的 API Key |
| `<all_urls>` | 划词工具栏需要注入到用户浏览的任意页面；不对页面内容做后台采集 |

> 若商店因 `identity` 追问，优先用上表措辞，并强调「登录只影响 AIction Cloud；不登录仍可用 BYOK」。
> 回滚手段：`shared/auth/config.ts` 的 `OFFICIAL_AUTH_ENABLED` 置 false 发一个小版本即可关掉全部登录入口。

### 4.2 商店描述的版本对应关系

**M1（登录基础设施）**：只交付登录 / 登出 / 账号状态 / 额度展示，AIction Cloud 链路未接线，
对用户可见的能力与数据流向没有变化，所以当时**刻意没有改**商店描述。

**M2（AIction Cloud 链路，已接线）**：`OFFICIAL_AI_ENABLED` 置 true，AIction Cloud 成为可选引擎
（免注册的匿名额度 + 登录后更高额度），BYOK 链路完全不变。对用户可见的能力与数据流向都变了，
因此本文件的三处文案已同步改掉（否则构成虚假宣传）：

| 必须改的表述 | 改法 |
|---|---|
| 「无需注册即可使用」 | M2 时写成「匿名也有 AIction Cloud 额度」；**0.7 起 AIction Cloud 要求登录，这条已作废**，改为「用自己的 Key 无需注册；登录后可用 AIction Cloud」 |
| 「选文不经过我们的服务器」 | 加前提：「**用自己的 Key 时**」不过我们的服务器；AIction Cloud 会把内容发往网关 |
| 短描述里的「Bring your own API key」 | 不再是唯一形态，改为「Your API key or our official service」 |

**0.7（免费内测）**：AIction Cloud 改为**登录后可用**；扩展不再展示套餐、额度、订阅与升级入口。
短描述与详细描述已改为「登录后可用 AIction Cloud」，BYOK 链路不变。

**1.0（命名与卖点）**：内置引擎在**所有界面与商店文案里统一叫 AIction Cloud**，不再自称「官方服务」；
短描述与详细描述的卖点从「有两种引擎」改成「登录就能免费使用，无需 API Key」。
纯文案改动：能力、权限与数据流向都没变，因此不需要重新解释隐私分叉，只需保证 7 种语言的
`extDescription` 与 §2 同步（含 ru 的「Официальная модель」这类残留称谓）。

同步落点（改一处必须改全部，逐字符一致）：

1. 本文件 §2 短描述与 §3 详细描述；
2. `public/_locales/*/messages.json` 的 `extDescription`（7 种语言，≤132 字符）；
3. `docs/PRIVACY_POLICY.md` §3「Text Processing」的分叉说明（AIction Cloud 的数据流向）。

回滚手段：`shared/auth/config.ts` 的 `OFFICIAL_AI_ENABLED` 置 false 发一个小版本即可关掉 AIction Cloud 引擎，
界面会自动只显示真实引擎（不会出现「显示 AIction Cloud、请求发到 BYOK」的偏差）；此时上面三句要一并改回去。

## 5. 仍缺的上架素材

| 素材 | 规格 | 状态 |
|------|------|------|
| 商店图标 | 128×128 PNG | ✅ `store/icons/icon-128.png` |
| 截图 | 1280×800 或 640×400，至少 1 张 | ✅ `store/screenshots/01…04-*.png`（4 张，1280×800，24-bit PNG 无 alpha；虚拟浏览器窗口 + 品牌背景） |
| 小宣传图 | 440×280 | ✅ `store/promo/small-440x280.png` |
| Marquee 宣传图 | 1400×560 | ✅ `store/promo/marquee-1400x560.png` |
| 分类 | Productivity / Tools | 待定 |
| 语言 | English / 日本語 / 한국어 / Русский / Tiếng Việt / 简体中文 / 繁體中文（7 种，默认跟随浏览器） | ✅ |

## 6. 拒审记录（提交前逐条核对）

### 2025-02｜Yellow Argon｜关键字垃圾内容（keyword stuffing）

- **判定原文**：`English: OpenAI, Anthropic Claude, Google Gemini, DeepSeek, OpenRouter, or your own gateway.`
- **命中文案**：详细描述英文版「▸ BRING YOUR OWN MODEL」段——把五家厂商名当作一串兼容性清单罗列。
- **同一病根的其余位置**（本次一并清掉，否则重提很可能再被打回）：
  - 详细描述中文版「▸ 用你自己的模型」段（同样罗列五家）
  - 详细描述「▸ ALSO INCLUDED / 你可能在意的其他细节」里点名的 `DeepSeek reasoning_content`
  - **中文短描述**（`直连 OpenAI/Claude/Gemini/DeepSeek`）→ 已改为「直连你自己配置的 AI 服务」，
    同时同步 `public/_locales/zh_CN/messages.json` 的 `extDescription`
- **纠正口径**：兼容性只写**协议/格式**层面的表述（OpenAI chat completions 格式、你订阅的服务商 / 聚合 API / 自建网关），
  不在任何商店字段里点名第三方厂商。
- **不受本政策管、可保留厂商名的地方**：`README.md` / `README.zh-CN.md`（GitHub，非商店元数据）、
  扩展 UI 内的 provider 列表（用户可见的功能界面，不是元数据）。**但不要把 README 的兼容性段落直接复制回商店文案。**
- **复审前自检**：§1–§3（真正粘贴进商店表单的部分）不得出现厂商名——
  人工核对，或用 `sed -n '1,/## 4\./p' store/listing.md | rg -n "Claude|Gemini|OpenRouter|Anthropic|DeepSeek"`
  （§4/§6 的说明文字本身含厂商名，不算提交内容）；
  `OpenAI` 只允许以「OpenAI chat completions 格式」这种协议表述出现。
