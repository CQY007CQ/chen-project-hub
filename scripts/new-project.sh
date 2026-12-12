#!/usr/bin/env bash
# 从 TEMPLATE 创建一个新项目目录。
# 用法：bash scripts/new-project.sh <分类> <项目名>
# 例如：bash scripts/new-project.sh web-app music-score-counter
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CATEGORIES="web-app miniprogram game algorithm course tool data"

usage() {
  echo "用法：bash scripts/new-project.sh <分类> <项目名>" >&2
  echo "可选分类：$CATEGORIES" >&2
  echo "例如：bash scripts/new-project.sh web-app music-score-counter" >&2
}

CAT="${1:-}"
NAME="${2:-}"

if [ -z "$CAT" ] || [ -z "$NAME" ]; then
  if [ -n "$CAT" ] && [ -z "$NAME" ]; then
    echo "错误：只给了一个参数，分类之后还需要项目名。" >&2
  fi
  usage
  exit 1
fi

case " $CATEGORIES " in
  *" $CAT "*) ;;
  *)
    echo "错误：分类 \"$CAT\" 不在允许列表里。" >&2
    usage
    exit 1
    ;;
esac

if ! printf '%s' "$NAME" | grep -Eq '^[a-z0-9]+(-[a-z0-9]+)*$'; then
  echo "错误：项目名只能用小写字母、数字和连字符，且不能以连字符开头或结尾。" >&2
  exit 1
fi

# 全仓库唯一：不同分类下也不允许重名
EXISTING="$(find "$ROOT/projects" -maxdepth 2 -type d -name "$NAME" -print 2>/dev/null || true)"
if [ -n "$EXISTING" ]; then
  echo "错误：已经存在同名项目目录，没有覆盖。" >&2
  echo "$EXISTING" >&2
  exit 1
fi

DEST="$ROOT/projects/$CAT/$NAME"
if [ -e "$DEST" ]; then
  echo "错误：$DEST 已存在，没有覆盖。" >&2
  exit 1
fi

mkdir -p "$ROOT/projects/$CAT"
mkdir -p "$DEST"
for item in README.md PROJECT_CHECKLIST.md package.json src data tests docs; do
  cp -R "$ROOT/TEMPLATE/$item" "$DEST/$item"
done

# 把模板里的占位名换成真实项目名，省得后面忘记改
if [ -f "$DEST/package.json" ]; then
  sed -i '' "s/\"name\": \"project-name\"/\"name\": \"$NAME\"/" "$DEST/package.json" 2>/dev/null \
    || sed -i "s/\"name\": \"project-name\"/\"name\": \"$NAME\"/" "$DEST/package.json"
fi

# 生成 project.json 骨架，字段留空由作者填，category 直接写对
cat > "$DEST/project.json" <<JSON
{
  "name": "$NAME",
  "category": "$CAT",
  "summary": "",
  "result": "",
  "entry": "",
  "test": "node tests/test.js",
  "updated": "$(date +%Y-%m-%d)"
}
JSON

echo "已创建 $DEST"
echo "模板自带一个能跑的最小示例，先确认环境没问题："
echo "  cd $DEST && npm test"
echo ""
echo "下一步：替换 src/ 和 tests/ 里的示例代码，填好 project.json 与 README 七个章节，再对照 PROJECT_CHECKLIST.md 核对。"
echo "提交前跑：node scripts/check-repo.mjs --only $NAME --run"
