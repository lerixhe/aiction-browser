#!/usr/bin/env bash
# 把私有后端仓库挂进本仓库的 ignored 目录（.private-docs/api）。
#
# 仅本地开发便利：链接在 .gitignore 覆盖范围里，不进索引；后端代码永不进本仓库。
# 方案与实测结论见 .private-docs/BACKEND_DEV_PLAN.md §2.2。
#
# 用法：
#   npm run link:backend
#   AICTION_API_DIR=/path/to/aiction-api npm run link:backend
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${AICTION_API_DIR:-$REPO_ROOT/../aiction-api}"
LINK="$REPO_ROOT/.private-docs/api"

if [ ! -d "$TARGET" ]; then
  echo "找不到后端仓库：$TARGET" >&2
  echo "先创建它，或用 AICTION_API_DIR=/path/to/aiction-api 指定路径。" >&2
  exit 1
fi

# 防指错目录：Go 后端一定带 go.mod（缺了只警告，不阻断——骨架期可能还没建）
if [ ! -f "$TARGET/go.mod" ]; then
  echo "警告：$TARGET 下没有 go.mod，确认它真的是后端仓库。" >&2
fi

mkdir -p "$REPO_ROOT/.private-docs"
# -n：目标是已存在的符号链接时不要往里套一层
ln -sfn "$TARGET" "$LINK"

# 自检：链接必须仍被 git 忽略，否则立刻撤销并报错（暴露后端代码是这里唯一不可接受的失败）
if ! git -C "$REPO_ROOT" check-ignore -q "$LINK"; then
  echo "错误：$LINK 未被 .gitignore 覆盖，已撤销链接。请先修 .gitignore 再重试。" >&2
  rm -f "$LINK"
  exit 1
fi

echo "已链接：$LINK -> $(cd "$TARGET" && pwd)"
echo "提示：rg 默认不跟随符号链接，搜后端代码要显式给路径："
echo "      rg <pattern> .private-docs/api"
