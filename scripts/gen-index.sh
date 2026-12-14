#!/usr/bin/env bash
# 从各项目的 project.json 生成根 README、分类 README 与导航页的项目区块。
#
# 用法：
#   bash scripts/gen-index.sh          生成并写入文件
#   bash scripts/gen-index.sh --check  只校验索引是否最新，不写任何文件；有差异或元数据问题退出 1
#
# --check 供体检脚本与 CI 使用，全程只读，不会覆盖本地未提交的改动。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECK=0
[ "${1:-}" = "--check" ] && CHECK=1

python3 - "$ROOT" "$CHECK" <<'PY'
import html
import json
import os
import re
import sys

root, check = sys.argv[1], sys.argv[2] == "1"
projects_dir = os.path.join(root, "projects")
readme_path = os.path.join(root, "README.md")
REPO_RE = re.compile(r"^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$")


def md_cell(value):
    """转义 Markdown 表格单元格，避免管道符或换行破坏表格结构。"""
    s = str(value)
    s = s.replace("\\", "\\\\").replace("|", "\\|")
    s = s.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br>")
    return html.escape(s)


diffs = []


def emit(path, old, new):
    """写入或仅校验一个文件；返回是否发现差异。"""
    if old == new:
        return False
    diffs.append(path)
    print("  索引差异：" + os.path.relpath(path, root))
    if not check:
        with open(path, "w", encoding="utf-8") as f:
            f.write(new)
    return True

ORDER = ["web-app", "miniprogram", "game", "algorithm", "course", "tool", "data"]
TITLES = {
    "web-app": "web-app · 网页应用",
    "miniprogram": "miniprogram · 微信小程序",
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
        repo = str(meta.get("repo", "")).strip()
        if repo and not REPO_RE.match(repo):
            problems.append(f"projects/{cat}/{name}/project.json 的 repo 不是合法的 github.com 仓库地址，未进索引")
            continue
        rows[cat].append(
            {
                "name": name,
                "summary": meta["summary"],
                "result": meta["result"],
                "entry": str(meta.get("entry", "")),
                "repo": repo,
            }
        )

lines = []
for cat in ORDER:
    if not rows[cat]:
        continue
    lines.append(f"### {TITLES[cat]}")
    lines.append("")
    lines.append("| 项目 | 说明 | 运行结果 |")
    lines.append("| --- | --- | --- |")
    lines.extend(
        f"| [{m['name']}]({m['repo'] if m['repo'] else 'projects/' + cat + '/' + m['name'] + '/'}) | {md_cell(m['summary'])} | {md_cell(m['result'])} |"
        for m in rows[cat]
    )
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
emit(readme_path, readme, new_readme)

count = sum(len(v) for v in rows.values())
print(f"索引含 {count} 个项目")

# 各分类目录里的 README 也带一份自己的清单区块，内容和根索引同源。
cat_pattern = re.compile(
    r"(<!-- BEGIN:CATEGORY_PROJECTS -->\n)(.*?)(<!-- END:CATEGORY_PROJECTS -->)",
    re.S,
)
cat_written = 0
for cat in ORDER:
    readme_cat = os.path.join(projects_dir, cat, "README.md")
    if not os.path.isfile(readme_cat):
        problems.append(f"projects/{cat}/ 缺 README.md，分类目录说明为空")
        continue
    text_cat = open(readme_cat, encoding="utf-8").read()
    if not cat_pattern.search(text_cat):
        problems.append(f"projects/{cat}/README.md 里找不到 CATEGORY_PROJECTS 标记区块")
        continue
    if rows[cat]:
        body = (
            "| 项目 | 说明 | 运行结果 |\n| --- | --- | --- |\n"
            + "\n".join(
                f"| [{m['name']}]({m['repo'] if m['repo'] else m['name'] + '/'}) | {md_cell(m['summary'])} | {md_cell(m['result'])} |"
                for m in rows[cat]
            )
            + "\n"
        )
    else:
        body = "这个分类目前还没有项目。\n"
    new_cat = cat_pattern.sub(lambda m: m.group(1) + body + m.group(3), text_cat)
    if emit(readme_cat, text_cat, new_cat):
        cat_written += 1

print(f"分类 README 清单区块：{cat_written} 个有更新")

# GitHub Pages 导航页的卡片区块，与索引同源，避免手写漂移。
CAT_TITLE = {
    "web-app": "网页应用",
    "miniprogram": "微信小程序",
    "game": "互动游戏",
    "algorithm": "算法演示",
    "course": "课程项目",
    "tool": "工具与脚本",
    "data": "数据与可视化",
}
cat_desc = {}
cat_path = os.path.join(root, "CATEGORIES.md")
if os.path.isfile(cat_path):
    for line in open(cat_path, encoding="utf-8").read().splitlines():
        m = re.match(r"^\|\s*\[`([a-z-]+)`\]\(([^)]+)\)\s*\|\s*(.+?)\s*\|", line)
        if m:
            cat_desc[m.group(1)] = m.group(3)

GITHUB = "https://github.com/CQY007CQ/chen-project-hub"
landing = []
for cat in ORDER:
    if not rows[cat]:
        continue
    landing.append("<section>")
    landing.append('  <div class="sec-head"><h2>%s</h2><span class="slug">%s</span><span class="count">%d</span></div>'
                   % (CAT_TITLE[cat], cat, len(rows[cat])))
    desc = cat_desc.get(cat)
    if desc:
        landing.append(
            '  <p class="note-line">收录标准：%s。完整判定见 <a class="link" href="%s/blob/main/CATEGORIES.md">CATEGORIES.md</a>。</p>'
            % (html.escape(desc), GITHUB)
        )
    landing.append('  <div class="grid">')
    for m in rows[cat]:
        entry = m["entry"]
        online = entry.endswith(".html")
        landing.append('    <div class="card">')
        landing.append('      <div class="card-top"><span class="name">%s</span><span class="state%s">%s</span></div>'
                       % (html.escape(m["name"]),
                          "" if online else " cli",
                          "可在线运行" if online else "命令行"))
        landing.append('      <p class="desc">%s</p>' % html.escape(m["summary"]))
        landing.append('      <div class="result">%s</div>' % html.escape(m["result"]))
        landing.append('      <div class="actions">')
        if online:
            if m["repo"]:
                repo_slug = m["repo"].rstrip("/").split("/")[-1]
                owner = m["repo"].rstrip("/").split("/")[-2]
                live = "https://%s.github.io/%s/%s" % (owner, repo_slug, entry)
                tip = "打开应用（独立仓库 Pages）"
            else:
                live = "projects/%s/%s/%s" % (cat, m["name"], entry)
                tip = "打开应用"
            landing.append('        <a class="btn" href="%s">%s</a>' % (live, tip))
        repo = m["repo"]
        src = repo if repo else "%s/tree/main/projects/%s/%s" % (GITHUB, cat, m["name"])
        doc = (repo + "/blob/main/README.md") if repo else "%s/blob/main/projects/%s/%s/README.md" % (GITHUB, cat, m["name"])
        landing.append('        <a class="btn ghost" href="%s">源码</a>' % src)
        landing.append('        <a class="link" href="%s">%s</a>'
                       % (doc, "运行说明" if not online else "说明"))
        landing.append('      </div>')
        landing.append('    </div>')
    landing.append('  </div>')
    landing.append("</section>")

landing_path = os.path.join(root, "index.html")
if os.path.isfile(landing_path):
    landing_pattern = re.compile(
        r"(<!-- BEGIN:LANDING_PROJECTS -->\n)(.*?)(<!-- END:LANDING_PROJECTS -->)",
        re.S,
    )
    text_landing = open(landing_path, encoding="utf-8").read()
    if landing_pattern.search(text_landing):
        body = "\n".join(landing) + "\n"
        emit(landing_path, text_landing, landing_pattern.sub(lambda m: m.group(1) + body + m.group(3), text_landing))
    else:
        problems.append("index.html 里找不到 LANDING_PROJECTS 标记区块")
else:
    problems.append("缺 index.html，导航页不会更新")

for p in problems:
    print("  提醒：" + p, file=sys.stderr)

if check:
    if diffs:
        print("索引区块不是最新：" + "、".join(os.path.relpath(p, root) for p in diffs), file=sys.stderr)
    if problems:
        print("元数据有问题，索引已跳过相关条目", file=sys.stderr)
    if diffs or problems:
        sys.exit(1)
    print("索引校验通过（只读，未改动任何文件）")
else:
    print("生成完成" + ("（有提醒，见上）" if problems else ""))
PY
