# AIction 扩展文档

本目录是 `aiction-browser`（公开仓库）的长期文档。**开发规范的唯一权威是 [`../AGENTS.md`](../AGENTS.md)**，
这里放的是「改某块代码之前必须读」的专题文档与素材索引。

## 目录

```
docs/
├── README.md              # 本文档索引（含维护约定）
├── RELEASE.md             # 发版流程（先 tag → 再构建 → 附件命名 → release 正文口径）
├── ANALYTICS.md           # 埋点总览：机制 / 事件清单 / 属性规范 / 维护流程
├── OPTIONS_UI.md          # 设置页 UI 规范与变更记录
├── TOOLING.md             # 素材与设计工具总览（图标 / 截图 / 宣传图 / 文案）
├── I18N_LOCALE_REGISTRY.md  # i18n 语言真源（registry）与加语言流程
├── PRIVACY_POLICY.md      # 隐私政策（与官网同步的真源）
├── gemini-promo-brief.md  # 宣传图设计简报（配色 / 标语清单）
└── images/options-ui/     # 设置页改造前后对比图（手工截，无脚本）
```

## 何时读哪一份

| 你要做的事 | 先读 | 关键约束 |
|---|---|---|
| 新增 / 修改埋点 | [ANALYTICS.md](./ANALYTICS.md) | 每个事件的属性、触发点、变更记录都要同步；禁用自由文本；出口有 `sanitizeProperties()` 护栏 |
| 改设置页（`src/entrypoints/options/`）任何 UI | [OPTIONS_UI.md](./OPTIONS_UI.md) | 即时保存 vs 草稿的判定标准、卡片级保存条、行式版面、`SettingRow`/`SaveBar` 用法 |
| 加语言 / 改语言匹配逻辑 | [I18N_LOCALE_REGISTRY.md](./I18N_LOCALE_REGISTRY.md) | 语言清单只能存在于 `src/shared/i18n/registry.ts`；跑 `npm run check:i18n` |
| 写素材 / 设计脚本，或改版后重拍 | [TOOLING.md](./TOOLING.md) | 先查工具矩阵与「改了什么要跑哪个」；`playwright`/`sharp` 的坑写在 §3 |
| 改数据流、权限、遥测 | [PRIVACY_POLICY.md](./PRIVACY_POLICY.md) | 改完必须同步官网 `aiction-website/src/content/privacy/{en,zh}.md` 与 `about.telemetryDesc` 文案 |
| 发版 / 出正式包 | [RELEASE.md](./RELEASE.md) | **先打 tag 再从 tag 构建**；包名 `aiction-browser-<version>-chrome.zip`；release 正文只从 `CHANGELOG.md` 派生 |
| 出商店素材 / 改品牌文案 | [../store/README.md](../store/README.md)、[../store/listing.md](../store/listing.md)、[gemini-promo-brief.md](./gemini-promo-brief.md) | 名称与短描述须与 `public/_locales/*` 逐字符一致；不要罗列第三方厂商名 |

## 与仓库根文档的分工

- [`../AGENTS.md`](../AGENTS.md)：开发规范、目录结构、工程纪律、公开/私有边界。**冲突时以它为准**。
  [`../CLAUDE.md`](../CLAUDE.md) 只是指向它的指针。
- [`../README.md`](../README.md) / [`../README.zh-CN.md`](../README.zh-CN.md)：面向用户的介绍与安装说明
  （功能描述的真源；官网文案以它为准）。
- `../store/`：上架素材与文案定稿（含拒审记录）。
- `../scripts/store-screenshots/README.md`：截图流水线的操作细节。
- `.output/release-notes-*.md`：本地构建产物里的发布说明，**不入库**，不要当文档索引。

## 维护约定

1. **改动即同步**：埋点、设置页卡片、语言清单、素材脚本、数据流这五类改动，各自必须在同一次提交里更新对应文档。
2. **不写会话快照**：文档只写仍然成立的机制、判定与检查清单；某次排查的过程、当时的数字交给 git 历史。
3. **不写商业数据**：价目、额度、风控阈值与后端实现细节属于私有仓库（`aiction-api/docs/`），这里只写占位或引用。
4. **过时内容直接删**：整段被实现取代的推导可以删掉，只保留结论与「为什么当初这么定」；
   需要完整留档的靠 git 历史（工作区不再有 `废弃/` 归档目录）。
5. **文档版本号跟着代码走**：文档头部的「最后更新 / 对照版本」在改内容时一并改，别让它停在旧版本上。
