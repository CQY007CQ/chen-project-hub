#!/usr/bin/env bash
# 从各项目的 project.json 生成根 README 的项目索引区块。
# 用法：bash scripts/gen-index.sh
# 只替换 <!-- BEGIN:PROJECT_INDEX --> 与 <!-- END:PROJECT_INDEX --> 之间的内容。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

python3 - "$ROOT" <<'PY'
import json
import os
import re
import sys

root = sys.argv[1]
projects_dir = os.path.join(root, "projects")
readme_path = os.path.join(root, "README.md")

ORDER = ["web-app", "game", "algorithm", "course", "tool", "data"]
TITLES = {
    "web-app": "web-app · 网页应用",
    "game": "game · 互动游戏",
    "algorithm": "algorithm · 算法演示",
    "course": "course · 课程项目",
    "tool": "tool · 命令行工具",
    "data": "data · 数据与可视化",
}

rows = {c: [] for c in ORDER}
problems = []

if not os.path.isdir(projects_dir):
    sys.exit("找不到 projects/ 目录")

for cat in sorted(os.listdir(projects_dir)):
    cat_dir = os.path.join(projects_dir, cat)
    if not os.path.isdir(cat_dir) or cat.startswith("."):
        continue
    if cat not in ORDER:
        problems.append(f"projects/{cat}/ 不是允许的分类目录")
        continue
    for name in sorted(os.listdir(cat_dir)):
        proj_dir = os.path.join(cat_dir, name)
        if not os.path.isdir(proj_dir) or name.startswith("."):
            continue
        meta_path = os.path.join(proj_dir, "project.json")
        if not os.path.isfile(meta_path):
            problems.append(f"projects/{cat}/{name}/ 缺 project.json，未进索引")
            continue
        try:
            meta = json.load(open(meta_path, encoding="utf-8"))
        except Exception as e:
            problems.append(f"projects/{cat}/{name}/project.json 解析失败：{e}")
            continue
        if meta.get("category") != cat:
            problems.append(
                f"projects/{cat}/{name}/project.json 的 category 是 {meta.get('category')}，与目录 {cat} 不一致"
            )
            continue
        if meta.get("name") != name:
            problems.append(
                f"projects/{cat}/{name}/project.json 的 name 是 {meta.get('name')}，与目录名不一致"
            )
            continue
        missing = [k for k in ("summary", "result", "entry", "test") if not str(meta.get(k, "")).strip()]
        if missing:
            problems.append(f"projects/{cat}/{name}/project.json 字段为空：{', '.join(missing)}，未进索引")
            continue
        rows[cat].append(
            f"| [{name}](projects/{cat}/{name}/) | {meta['summary']} | {meta['result']} |"
        )

lines = []
for cat in ORDER:
    if not rows[cat]:
        continue
    lines.append(f"### {TITLES[cat]}")
    lines.append("")
    lines.append("| 项目 | 说明 | 运行结果 |")
    lines.append("| --- | --- | --- |")
    lines.extend(rows[cat])
    lines.append("")

block = "\n".join(lines).rstrip("\n") + "\n"

readme = open(readme_path, encoding="utf-8").read()
pattern = re.compile(
    r"(<!-- BEGIN:PROJECT_INDEX -->\n)(.*?)(<!-- END:PROJECT_INDEX -->)",
    re.S,
)
if not pattern.search(readme):
    sys.exit("README.md 里找不到 PROJECT_INDEX 标记区块")

new_readme = pattern.sub(lambda m: m.group(1) + block + m.group(3), readme)
open(readme_path, "w", encoding="utf-8").write(new_readme)

count = sum(len(v) for v in rows.values())
print(f"已写入 {count} 个项目到 README.md 的索引区块")
for p in problems:
    print("  提醒：" + p, file=sys.stderr)
PY
