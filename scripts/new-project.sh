#!/usr/bin/env bash
# 在总库登记一个新项目。总库只存目录元数据，源码与测试放在独立仓库。
# 用法：bash scripts/new-project.sh <分类> <项目名> <独立仓库地址>
# 例如：bash scripts/new-project.sh web-app my-tool https://github.com/CQY007CQ/my-tool
set -eo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CATEGORIES="web-app miniprogram game algorithm course tool data"

usage() {
  echo "用法：bash scripts/new-project.sh <分类> <项目名> <独立仓库地址>" >&2
  echo "可选分类：$CATEGORIES" >&2
  echo "例如：bash scripts/new-project.sh web-app my-tool https://github.com/CQY007CQ/my-tool" >&2
  echo "总库只登记元数据；源码、测试、截图放在独立仓库。" >&2
}

CAT="${1:-}"
NAME="${2:-}"
REPO="${3:-}"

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

if [ -z "$REPO" ]; then
  REPO="https://github.com/CQY007CQ/$NAME"
elif ! printf '%s' "$REPO" | grep -Eq '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$'; then
  echo "错误：仓库地址应为 https://github.com/<owner>/<repo>。" >&2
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

mkdir -p "$ROOT/projects/$CAT" "$DEST"
cat > "$DEST/project.json" <<JSON
{
  "name": "$NAME",
  "category": "$CAT",
  "summary": "",
  "result": "",
  "entry": "",
  "test": "",
  "updated": "$(date +%Y-%m-%d)",
  "repo": "$REPO"
}
JSON

echo "已登记 $DEST"
echo "下一步：建好独立仓库 $REPO，按 TEMPLATE/ 整理源码与测试，然后把 summary/result/entry/test 填进 project.json。"
echo "填完跑：bash scripts/gen-index.sh && node scripts/check-repo.mjs --only $NAME"
