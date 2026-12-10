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
for item in README.md PROJECT_CHECKLIST.md package.json src data tests docs; do
  cp -R "$ROOT/TEMPLATE/$item" "$DEST/$item"
done

# 把模板里的占位名换成真实项目名，省得后面忘记改
if [ -f "$DEST/package.json" ]; then
  sed -i '' "s/\"name\": \"project-name\"/\"name\": \"$NAME\"/" "$DEST/package.json" 2>/dev/null \
    || sed -i "s/\"name\": \"project-name\"/\"name\": \"$NAME\"/" "$DEST/package.json"
fi

echo "已创建 $DEST"
echo "模板自带一个能跑的最小示例，先确认环境没问题："
echo "  cd $DEST && npm test"
echo ""
echo "下一步：替换 src/ 和 tests/ 里的示例代码，按 README 七个章节填写，再对照 PROJECT_CHECKLIST.md 核对。"
echo "提交前跑：node scripts/check-repo.mjs --only $NAME --run"
