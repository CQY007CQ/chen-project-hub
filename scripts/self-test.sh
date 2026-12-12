#!/usr/bin/env bash
# 脚本自测：验证 new-project.sh、gen-index.sh、check-repo.mjs 三个工具本身的行为。
# 全部通过退出码 0，有失败退出码 1。会创建再删除一个临时目录，不改动已登记项目。
set -o pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="zz-selftest-$$"
DEST="$ROOT/projects/tool/$NAME"
README_BAK="$(mktemp)"
cp "$ROOT/README.md" "$README_BAK"

pass=0
fail=0
ck() {
  ck_label="$1"; ck_expect="$2"; ck_actual="$3"
  if [ "$ck_expect" = "$ck_actual" ]; then
    pass=$((pass + 1))
  else
    fail=$((fail + 1))
    printf '  ✗ %s：期望 %s，实际 %s\n' "$ck_label" "$ck_expect" "$ck_actual"
  fi
}

cleanup() {
  [ -e "$DEST" ] && rm -rf "$DEST"
  cp "$README_BAK" "$ROOT/README.md"
  rm -f "$README_BAK"
}
trap cleanup EXIT

echo "── new-project.sh 参数校验 ──"
bash "$ROOT/scripts/new-project.sh" >/dev/null 2>&1
ck "无参数应报错" 1 "$?"
bash "$ROOT/scripts/new-project.sh" tool >/dev/null 2>&1
ck "只给分类应报错" 1 "$?"
bash "$ROOT/scripts/new-project.sh" nope foo >/dev/null 2>&1
ck "非法分类应报错" 1 "$?"
bash "$ROOT/scripts/new-project.sh" tool Bad_Name >/dev/null 2>&1
ck "非法项目名应报错" 1 "$?"
bash "$ROOT/scripts/new-project.sh" tool travel-route-core >/dev/null 2>&1
ck "重名应拒绝覆盖" 1 "$?"
bash "$ROOT/scripts/new-project.sh" tool "$NAME" "not-a-url" >/dev/null 2>&1
ck "非法仓库地址应报错" 1 "$?"

echo "── new-project.sh 生成结果 ──"
bash "$ROOT/scripts/new-project.sh" tool "$NAME" >/dev/null 2>&1
ck "创建应成功" 0 "$?"
ck "目录存在" 1 "$([ -d "$DEST" ] && echo 1 || echo 0)"
ck "只有 project.json" "project.json" "$(ls "$DEST" | tr '\n' ' ' | sed 's/ $//')"
ck "project.json 的 category" "tool" "$(python3 -c "import json;print(json.load(open('$DEST/project.json'))['category'])" 2>/dev/null)"
ck "project.json 的 repo" "https://github.com/CQY007CQ/$NAME" "$(python3 -c "import json;print(json.load(open('$DEST/project.json'))['repo'])" 2>/dev/null)"

echo "── check-repo.mjs ──"
node "$ROOT/scripts/check-repo.mjs" --only travel-route-core >/dev/null 2>&1
ck "已登记项目应通过" 0 "$?"
node "$ROOT/scripts/check-repo.mjs" --only "$NAME" >/dev/null 2>&1
ck "空字段的新项目应判不通过" 1 "$?"
python3 - "$DEST/project.json" <<'PY'
import json,sys
p=sys.argv[1]; d=json.load(open(p,encoding="utf-8"))
d["repo"]="https://example.com/foo/bar"
json.dump(d,open(p,"w",encoding="utf-8"),ensure_ascii=False,indent=2)
PY
node "$ROOT/scripts/check-repo.mjs" --only "$NAME" >/dev/null 2>&1
ck "非法 repo 应判不通过" 1 "$?"

echo "── gen-index.sh 幂等 ──"
bash "$ROOT/scripts/gen-index.sh" >/dev/null 2>&1
before="$(shasum "$ROOT/README.md" | awk '{print $1}')"
bash "$ROOT/scripts/gen-index.sh" >/dev/null 2>&1
after="$(shasum "$ROOT/README.md" | awk '{print $1}')"
ck "连续两次生成结果一致" "$before" "$after"

echo ""
echo "脚本自测：$pass 通过 / $fail 失败"
[ "$fail" -eq 0 ]
