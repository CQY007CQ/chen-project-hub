#!/usr/bin/env node
/**
 * 仓库体检：总库只存目录与元数据，源码/测试/截图由各独立仓库自己维护。
 *
 * 本脚本在总库检查：
 *   分类目录合法、目录命名、project.json 字段与目录一致、repo 指向独立仓库、
 *   索引区块新鲜度（根 README、分类 README、导航页）、元数据里的密钥与凭据模式。
 *
 * 各项目源码的检查与测试在独立仓库的 CI 里执行，总库不再重复。
 *
 * 用法：
 *   node scripts/check-repo.mjs
 *   node scripts/check-repo.mjs --only travel-route-core
 *
 * 退出码：有不通过项时为 1。
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECTS = path.join(ROOT, "projects");
const CATEGORIES = ["web-app", "miniprogram", "game", "algorithm", "course", "tool", "data"];
const REQUIRED_META = ["name", "category", "summary", "result", "entry", "test", "updated", "repo"];

const SECRET_RULES = [
  { re: /sk-[A-Za-z0-9]{16,}/, name: "疑似 OpenAI 风格密钥" },
  { re: /sk-ant-[A-Za-z0-9_-]{20,}/, name: "疑似 Anthropic 密钥" },
  { re: /AIza[0-9A-Za-z_-]{20,}/, name: "疑似 Google API Key" },
  { re: /cloud1-[a-z0-9]{8,}/, name: "疑似腾讯云环境 ID" },
  { re: /wbpk_[A-Za-z0-9_]{8,}/, name: "WorkBuddy 云端发布键" },
  { re: /wbapp_[A-Za-z0-9]{6,}/, name: "WorkBuddy 应用 ID" },
  { re: /AKID[0-9A-Za-z]{13,}/, name: "疑似腾讯云 SecretId" },
  { re: /AKIA[0-9A-Z]{16}/, name: "疑似 AWS Access Key" },
  { re: /gh[pousr]_[A-Za-z0-9]{20,}/, name: "GitHub Access Token" },
  { re: /github_pat_[A-Za-z0-9_]{20,}/, name: "GitHub Fine-grained Token" },
  { re: /xox[baprs]-[A-Za-z0-9-]{10,}/, name: "疑似 Slack Token" },
  { re: /sk_live_[0-9A-Za-z]{16,}/, name: "疑似 Stripe 密钥" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, name: "私钥文件内容" },
];

/** 校验 YYYY-MM-DD 是否为真实存在的日期，拦住 2026-02-30 这类格式合法但无效的值。 */
function validDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");

function checkProject(cat, name, allNames) {
  const dir = path.join(PROJECTS, cat, name);
  const issues = [];
  const warns = [];

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    issues.push("目录名只允许小写字母、数字和连字符");
  }
  const dup = (allNames || []).filter((n) => n === name).length;
  if (dup > 1) issues.push("项目名在仓库里出现 " + dup + " 次，索引和提交信息会冲突");

  const extra = fs.readdirSync(dir).filter(
    (f) => f !== "project.json" && f !== ".gitkeep" && !f.startsWith(".")
  );
  if (extra.length) issues.push("总库只存目录，项目目录里不应有源码或截图：" + extra.join(", "));

  const metaPath = path.join(dir, "project.json");
  if (!fs.existsSync(metaPath)) {
    issues.push("缺 project.json，根索引里不会出现这个项目");
  } else {
    let meta;
    try {
      meta = JSON.parse(readIf(metaPath));
    } catch (e) {
      issues.push("project.json 解析失败：" + e.message);
    }
    if (meta) {
      for (const k of REQUIRED_META) {
        if (!String(meta[k] === undefined ? "" : meta[k]).trim()) issues.push("project.json 缺字段或为空：" + k);
      }
      if (meta.category !== cat) issues.push(`project.json 的 category 是 ${meta.category}，与目录 ${cat} 不一致`);
      if (meta.name !== name) issues.push(`project.json 的 name 是 ${meta.name}，与目录名不一致`);
      if (meta.updated && !validDate(meta.updated)) {
        issues.push("project.json 的 updated 应是真实日期，格式 YYYY-MM-DD：" + meta.updated);
      }
      if (meta.repo) {
        const m = String(meta.repo).match(/^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/);
        if (!m) {
          issues.push("project.json 的 repo 应为 https://github.com/<owner>/<repo>：" + meta.repo);
        } else if (m[2] !== name) {
          issues.push("project.json 的 repo 仓库名与目录名不一致：" + m[2] + " != " + name);
        }
      }
      if (meta.entry && !/\.(html|js|mjs)$/.test(String(meta.entry))) {
        warns.push("project.json 的 entry 不是可直接打开的文件：" + meta.entry);
      }
      const text = readIf(metaPath);
      for (const rule of SECRET_RULES) {
        if (rule.re.test(text)) issues.push("project.json 命中" + rule.name);
      }
    }
  }

  return { cat, name, issues, warns };
}

if (!fs.existsSync(PROJECTS)) {
  console.error("找不到 projects/ 目录");
  process.exit(1);
}

const entries = [];
for (const cat of fs.readdirSync(PROJECTS, { withFileTypes: true })) {
  if (!cat.isDirectory() || cat.name.startsWith(".")) continue;
  if (!CATEGORIES.includes(cat.name)) {
    entries.push({ cat: cat.name, name: null });
    continue;
  }
  for (const p of fs.readdirSync(path.join(PROJECTS, cat.name), { withFileTypes: true })) {
    if (!p.isDirectory() || p.name.startsWith(".")) continue;
    entries.push({ cat: cat.name, name: p.name });
  }
}

// 分类说明仍要有标记区块，分类页现在是目录里唯一的说明文件
const catIssues = [];
for (const cat of CATEGORIES) {
  const readmeCat = path.join(PROJECTS, cat, "README.md");
  if (!fs.existsSync(readmeCat)) {
    catIssues.push("projects/" + cat + "/ 缺 README.md，分类说明缺失");
  } else if (!/<!-- BEGIN:CATEGORY_PROJECTS -->/.test(readIf(readmeCat))) {
    catIssues.push("projects/" + cat + "/README.md 缺 CATEGORY_PROJECTS 标记区块");
  }
}

const allNames = entries.filter((e) => e.name).map((e) => e.name);
let selected = entries;
if (only) {
  selected = entries.filter((e) => e.name === only);
  if (selected.length === 0) {
    console.error("找不到项目目录：" + only);
    process.exit(1);
  }
}

let failed = 0;
let warned = 0;
console.log("检查 " + selected.length + " 个目录条目（总库只存元数据）\n");

for (const e of selected) {
  if (e.name === null) {
    failed++;
    console.log("✗ " + e.cat + "  不在允许的分类里（" + CATEGORIES.join(" / ") + "）");
    continue;
  }
  const r = checkProject(e.cat, e.name, allNames);
  const ok = r.issues.length === 0;
  if (!ok) failed++;
  if (r.warns.length) warned++;
  console.log((ok ? "✓ " : "✗ ") + r.cat + "/" + r.name + (r.warns.length ? "  " + r.warns.length + " 个提醒" : ""));
  for (const i of r.issues) console.log("    ✗ " + i);
  for (const w of r.warns) console.log("    · " + w);
}

// 索引新鲜度：生成器 --check 只读比对，不写任何工作区文件
if (!only) {
  const gen = spawnSync("bash", ["scripts/gen-index.sh", "--check"], {
    cwd: ROOT, encoding: "utf8", timeout: 30000,
  });
  if (gen.error || gen.status !== 0) {
    failed++;
    console.log("\n✗ 索引区块与 project.json 不一致，或元数据有问题");
    const detail = (gen.stderr || gen.error?.message || "").trim().split("\n")[0];
    if (detail) console.log("    " + detail);
  } else if (gen.stdout.trim()) {
    console.log("\n✓ " + gen.stdout.trim());
  }
}

for (const i of catIssues) {
  failed++;
  console.log("✗ 分类目录  " + i);
}

console.log("\n结果：" + (selected.length - failed) + " 通过 / " + failed + " 未通过" + (warned ? "，" + warned + " 个有提醒" : ""));
process.exit(failed === 0 ? 0 : 1);
