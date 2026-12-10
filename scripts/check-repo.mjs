#!/usr/bin/env node
/**
 * 仓库体检：逐个检查 projects/ 下的项目是否符合 TEMPLATE 定义的规范。
 *
 * 检查项对应 TEMPLATE/PROJECT_CHECKLIST.md 里能自动判断的部分：
 *   目录命名、必备文件、README 七个小节、README 引用的截图是否存在、
 *   package.json 的 demo/test 脚本、敏感信息扫描。
 *
 * 用法：
 *   node scripts/check-repo.mjs          只做静态检查
 *   node scripts/check-repo.mjs --run    额外跑每个项目的测试命令
 *   node scripts/check-repo.mjs --only travel-route-core
 *
 * 退出码：有项目不通过时为 1。
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECTS = path.join(ROOT, "projects");

const REQUIRED_SECTIONS = [
  "项目信息",
  "功能与创新点",
  "目录结构",
  "环境与运行",
  "运行结果",
  "数据与开源许可",
];

const SECRET_RULES = [
  { re: /sk-[A-Za-z0-9]{16,}/, name: "疑似 OpenAI 风格密钥" },
  { re: /AIza[0-9A-Za-z_-]{20,}/, name: "疑似 Google API Key" },
  { re: /cloud1-[a-z0-9]{8,}/, name: "疑似腾讯云环境 ID" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, name: "私钥文件内容" },
  { re: /(password|passwd)\s*[:=]\s*["'][^"']{4,}["']/i, name: "明文密码" },
];

const args = process.argv.slice(2);
const runTests = args.includes("--run");
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const rel = (p) => path.relative(ROOT, p);
const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");

function listFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".DS_Store" || e.name.startsWith("._")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) listFiles(full, out);
    else out.push(full);
  }
  return out;
}

function checkProject(name) {
  const dir = path.join(PROJECTS, name);
  const issues = [];
  const warns = [];

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    issues.push("目录名只允许小写字母、数字和连字符");
  }

  const readme = path.join(dir, "README.md");
  if (!fs.existsSync(readme)) {
    issues.push("缺 README.md");
  } else {
    const text = readIf(readme);
    for (const sec of REQUIRED_SECTIONS) {
      if (!new RegExp("^##\\s*" + sec, "m").test(text)) issues.push("README 缺小节：" + sec);
    }
    for (const m of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = m[1].replace(/^\.\//, "");
      if (/^https?:/.test(target)) continue;
      if (!fs.existsSync(path.join(dir, target))) issues.push("README 引用的图片不存在：" + target);
    }
  }

  const srcFiles = listFiles(path.join(dir, "src")).filter((f) => !f.endsWith(".gitkeep"));
  if (!srcFiles.length) issues.push("src/ 里没有源码");

  const testFiles = listFiles(path.join(dir, "tests")).filter((f) => !f.endsWith(".gitkeep"));
  if (!testFiles.length) issues.push("tests/ 里没有测试脚本");

  const images = listFiles(path.join(dir, "docs", "images")).filter((f) =>
    /\.(png|jpe?g|gif|webp)$/i.test(f)
  );
  if (!images.length) issues.push("docs/images/ 里没有截图");

  const nested = listFiles(dir).filter((f) => /(^|\/)(\.DS_Store|\._[^/]*)$/.test(f));
  if (nested.length) issues.push("含 macOS 垃圾文件：" + nested.map(rel).join(", "));

  const pkgPath = path.join(dir, "package.json");
  let pkg = null;
  if (fs.existsSync(pkgPath)) {
    try {
      pkg = JSON.parse(readIf(pkgPath));
    } catch (e) {
      issues.push("package.json 解析失败：" + e.message);
    }
    if (pkg && (!pkg.scripts || !pkg.scripts.test)) warns.push("package.json 没有 test 脚本");
  } else {
    warns.push("没有 package.json，评审时无法用统一命令复现");
  }

  const textFiles = listFiles(dir).filter((f) => /\.(js|mjs|cjs|json|md|html|txt|sh|py|css)$/i.test(f));
  for (const f of textFiles) {
    const text = readIf(f);
    for (const rule of SECRET_RULES) {
      if (rule.re.test(text)) issues.push(rel(f) + " 命中" + rule.name);
    }
  }

  if (runTests && pkg && pkg.scripts && pkg.scripts.test) {
    const r = spawnSync("npm", ["test", "--silent"], { cwd: dir, encoding: "utf8", timeout: 180000 });
    if (r.status !== 0) {
      const tail = ((r.stderr || "") + (r.stdout || "")).trim().split("\n").slice(-4).join(" | ");
      issues.push("npm test 失败：" + tail.slice(0, 200));
    }
  }

  return { name, issues, warns, src: srcFiles.length, tests: testFiles.length, images: images.length };
}

if (!fs.existsSync(PROJECTS)) {
  console.error("找不到 projects/ 目录");
  process.exit(1);
}

let names = fs
  .readdirSync(PROJECTS, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith("."))
  .map((e) => e.name)
  .sort();

if (only) names = names.filter((n) => n === only);

let failed = 0;
let warned = 0;
console.log("检查 " + names.length + " 个项目" + (runTests ? "（含运行测试）" : "") + "\n");

for (const name of names) {
  const r = checkProject(name);
  const ok = r.issues.length === 0;
  if (!ok) failed++;
  if (r.warns.length) warned++;
  console.log((ok ? "✓ " : "✗ ") + name + "  " + r.src + " 源码 / " + r.tests + " 测试 / " + r.images + " 截图");
  for (const i of r.issues) console.log("    ✗ " + i);
  for (const w of r.warns) console.log("    · " + w);
}

console.log("\n结果：" + (names.length - failed) + " 通过 / " + failed + " 未通过" + (warned ? "，" + warned + " 个有提醒" : ""));
process.exit(failed === 0 ? 0 : 1);
