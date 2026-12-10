#!/usr/bin/env bash
# 从 TEMPLATE 创建一个新项目目录。
# 用法：bash scripts/new-project.sh travel-route-core
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="${1:-}"

if [ -z "$NAME" ]; then
  echo "用法：bash scripts/new-project.sh <项目英文名>" >&2
  echo "例如：bash scripts/new-project.sh word-frequency-demo" >&2
  exit 1
fi

if ! printf '%s' "$NAME" | grep -Eq '^[a-z0-9]+(-[a-z0-9]+)*$'; then
  echo "错误：项目名只能用小写字母、数字和连字符，且不能以连字符开头或结尾。" >&2
  exit 1
fi

DEST="$ROOT/projects/$NAME"
if [ -e "$DEST" ]; then
  echo "错误：$DEST 已存在，没有覆盖。" >&2
  exit 1
fi

mkdir -p "$DEST"
for item in README.md PROJECT_CHECKLIST.md src data tests docs; do
  cp -R "$ROOT/TEMPLATE/$item" "$DEST/$item"
done

echo "已创建 $DEST"
echo "下一步：编辑 $DEST/README.md，然后对照 PROJECT_CHECKLIST.md 填写。"
