# 发布流程（RELEASE）

本文件是 `aiction-browser` **每一次发版的固定流程**。顺序是硬约束，不要跳步、不要调换：

> **先打 tag → 再从 tag 构建正式包 → 把 zip 作为附件挂到 release → release 正文按 CHANGELOG 写。**

理由只有一条：**任何一个对外发出的 zip，必须能对应回仓库里的一个 commit**。先 build 后 tag 的话，
zip 来自「当时的工作区」，而工作区是会变的（未提交改动、`.output/` 里的旧产物、跑过 `build:dev`），
出了问题既无法复现也无法定位。先 tag、再从 tag 构建，产物天然可复现：`git checkout v0.7.0 && npm run build`。

## 0. 版本真源

| 项 | 真源 | 约束 |
|---|---|---|
| 版本号 | `package.json` 的 `version` | `wxt.config.ts` 不再写死；WXT 直接读它 |
| tag 名 | `v<version>` | annotated tag（`git tag -a`），与 api / website 口径一致 |
| 上架包编号 | 同上 | **必须严格大于商店已上架版本**，否则无法提交审核 |
| 变更内容 | `CHANGELOG.md` 的该版本条目 | release 正文由它派生，不另写一套说法 |

## 1. 流程（逐条照做）

### 1.1 提版本号 + 写 CHANGELOG

```bash
cd ~/Projects/aiction-workspace/aiction-browser
npm version 0.7.0 --no-git-tag-version   # 只改 package.json 与 lock，不打 tag
```

- `CHANGELOG.md` 顶部新增条目：`## [<version>] - <YYYY-MM-DD>`，分「新增 / 修复 / 变更」。
  **日期就是发版日**；还没提商店审核时在条目里写明「GitHub Release 已发，未提商店审核」。
- **`npm version` 不带 `--no-git-tag-version` 会立刻打一个轻量 tag**——那是错的（tag 必须在代码稳定、
  验证通过之后才打，而且我们要 annotated tag）。真要误打了：`git tag -d vX.Y.Z` 后重来。

### 1.2 验证 + 提交 + 推送

```bash
npm run typecheck
npm test
npm run check:i18n            # 动过语言 / 商店文案才需要
npm run build:dev             # 日常验证产物（连本地 mock）

git add -A && git commit -m "chore(release): 0.7.0"
git push                      # 必须先把 commit 推上去，否则 tag 指向远不存在的 commit
```

工作区必须**干净**（`git status --porcelain` 无输出）才进入下一步。

### 1.3 打 tag（先于构建）

```bash
V=$(node -p 'require("./package.json").version')
git tag -a "v$V" -m "aiction-browser v$V — $(date +%F)"
git push origin "v$V"
git describe --tags --exact-match   # 应回显 v$V：tag 就在 HEAD 上
```

### 1.4 从 tag 构建正式包（`build`，不是 `build:dev`）

```bash
git status --porcelain              # 空
git rev-parse HEAD                  # 与 git rev-parse "v$V^{commit}" 一致
npm ci                              # 干净环境；SKIP 需自证 node_modules 未漂移
npm run build                       # 产物：.output/chrome-mv3（连 api.aiction.app）
npm run zip                         # 产物：.output/aiction-browser-<version>-chrome.zip
```

构建后自检三条（缺一条就别发）：

```bash
node -p 'require("./.output/chrome-mv3/manifest.json").version'          # == package.json version
rg -o -m1 '127\.0\.0\.1:8787|api\.aiction\.app' .output/chrome-mv3/background.js   # 必须是 api.aiction.app
unzip -l .output/aiction-browser-*.zip | head -5                         # manifest.json 在 zip 根，不能多一层目录
```

> `manifest.json` 的 `name` 是 `__MSG_extName__`（走 `_locales`），**不是**判断 dev / prod 的依据；
> 判断只看端点与产物目录（`.output/chrome-mv3` vs `.output/chrome-mv3-dev`）。

### 1.5 附件命名

固定为 WXT 的默认输出名，**不要手工改名 / 重打包**：

```
aiction-browser-<version>-chrome.zip        # 例：aiction-browser-0.7.0-chrome.zip
```

- 必须带 `chrome` 字样：同一版本将来还会有 `-firefox.zip`，附件名要能一眼看出是哪个浏览器的包。
- 前缀用包名 `aiction-browser`（不是 `aiction`）：与 GitHub 仓库名、商店条目名一致。
- **附件就是这个 zip 本身**，不再额外挂 `.crx` / 源码包 / 截图。
- `.output/` 不入库（见 `.gitignore`），附件只存在于 GitHub Release。

### 1.6 release 正文：从 CHANGELOG 派生

正文写到 `.output/release-notes-v<version>.md`（本地文件，**不入库**），结构沿用 0.6.0：

```markdown
## v0.7.0 (YYYY-MM-DD)

<一句话：这个版本改变了什么>

### 新增 / ### 修复 / ### 变更
- <CHANGELOG 该条目的英文版，一条一行，作者视角>

### 安装
1. 下载下面的 `aiction-browser-0.7.0-chrome.zip` 并解压
2. chrome://extensions 打开开发者模式
3. 「加载已解压的扩展程序」指向解压目录

---

## v0.7.0 (YYYY-MM-DD)

<同一条目的中文原文，直接搬 CHANGELOG，不改口径>
```

- 英文段在前、中文段在后（与 0.6.0 一致）。
- 条目只能来自 CHANGELOG：**不要临时在 release 里发明 CHANGELOG 没有的功能**；
  两者不一致时改 CHANGELOG，再重新生成正文。
- 版本号、日期、附件名三处必须与 tag 完全一致。
- 商店审核未通过 / 未提交时，正文里要写明（例如「GitHub Release 已发，尚未提商店审核」），
  免得用户以为商店里已有该版本。

### 1.7 发 release

```bash
V=$(node -p 'require("./package.json").version')
gh release create "v$V" ".output/aiction-browser-$V-chrome.zip" \
  --title "v$V" \
  --notes-file ".output/release-notes-v$V.md" \
  --latest
```

- 仓库是私有的，`gh` 用 `lerixhe` 账号（`gh auth status` 自查）。
- 附件在 release 页面的「Assets」里，下载名就是文件名。
- **重发同一版本**：先 `gh release delete "v$V" --yes --cleanup-tag`？**不要加 `--cleanup-tag`**——
  先 `gh release delete "v$V" --yes` 删 release，tag 保留；需要改 tag 时手工 `git tag -d` + 重推。
  然后从 1.4 重新构建（tag 未变）、1.7 重新发布。**重发必须先删 release 再建**，`gh release create` 撞名会失败。

### 1.8 商店（与 GitHub Release 分开算）

- 上传的就是 1.4 那个 zip，**不要为商店另打一份包**。
- 只有商店审核通过，才算「已上架」；`CHANGELOG.md` 与官网 hero 的已上架版本号届时再同步
  （官网在 `aiction-website`，hero 写的是商店版本，不是仓库 HEAD 版本）。

## 2. 检查清单（发之前逐项打勾）

| # | 检查 |
|---|---|
| 1 | `package.json` 的 `version` 已提，`CHANGELOG.md` 有同版本条目且日期=今天 |
| 2 | 工作区干净，commit 已 push（`git log origin/master..HEAD` 为空） |
| 3 | tag `v<version>` 已打、已推，`git describe --tags --exact-match` == tag |
| 4 | 用的是 `npm run build`（prod），产物在 `.output/chrome-mv3`，`background.js` 里是 `api.aiction.app` |
| 5 | zip 名 `aiction-browser-<version>-chrome.zip`，manifest 在 zip 根，manifest `version` == tag |
| 6 | release 正文来自 CHANGELOG，英文段 + 中文段，日期 / 版本 / 附件名三处一致 |
| 7 | release 已 `--latest`，附件可下载，正文里没有 CHANGELOG 之外的功能 |
| 8 | 商店包编号 > 已上架版本；提审与本 release 用的是同一个 zip |

## 3. 常见坑

1. **先 build 后 tag**：zip 无法复现，事后追不到它来自哪个 commit。顺序就是本文件第一行。
2. **commit 没推就推 tag**：tag 指向远端不存在的 commit，别人 clone 时 tag 悬空。
3. **用 `build:dev` 出包**：产物在 `.output/chrome-mv3-dev`，连 `127.0.0.1:8787`，装到别人机器上「登录点了没反应」。
4. **`npm version` 顺手打了轻量 tag**：与 api / website 的 annotated tag 口径不一致，`git describe` 的 `tag` 类型也对不上；删掉重打。
5. **手工改 zip 名 / 重新压缩**：WXT 打的包根目录就是 `manifest.json`，自己压一层目录会导致「清单文件缺失或不可读取」。
6. **忘了 `--latest`**：新 release 不会顶掉旧的在最上面。
7. **release 正文另写一套**：与 CHANGELOG 分叉后，两个地方都要改，必然有一处过期。
8. **重发时 `--cleanup-tag`**：会在删 release 的同时删远端 tag，原本「tag 不变、只重发产物」的语义就丢了。

## 4. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-12-14 | 首次落盘：固定「先 tag → 再构建 → 附件带 chrome → 正文按 CHANGELOG」的顺序；补齐 tag 类型、附件命名、重发与商店口径 |
