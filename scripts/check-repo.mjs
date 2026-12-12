#!/usr/bin/env node
/**
 * 仓库体检：逐个检查 projects/<分类>/<项目> 是否符合 TEMPLATE 定义的规范。
 *
 * 检查项对应 TEMPLATE/PROJECT_CHECKLIST.md 里能自动判断的部分：
 *   分类目录合法、目录命名、project.json 与目录一致、必备文件、
 *   README 七个小节、README 引用的截图是否存在、package.json 的 test 脚本、
 *   敏感信息（含云端发布键与应用 ID）扫描。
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

const CATEGORIES = ["web-app", "miniprogram", "game", "algorithm", "course", "tool", "data"];

const REQUIRED_SECTIONS = [
  "项目信息",
  "功能与创新点",
  "目录结构",
  "环境与运行",
  "运行结果",
  "数据与开源许可",
  "后续计划",
];

const REQUIRED_META = ["name", "category", "summary", "result", "entry", "test", "updated"];

const SECRET_RULES = [
  { re: /sk-[A-Za-z0-9]{16,}/, name: "疑似 OpenAI 风格密钥" },
  { re: /AIza[0-9A-Za-z_-]{20,}/, name: "疑似 Google API Key" },
  { re: /cloud1-[a-z0-9]{8,}/, name: "疑似腾讯云环境 ID" },
  { re: /wbpk_[A-Za-z0-9_]{8,}/, name: "WorkBuddy 云端发布键" },
  { re: /wbapp_[A-Za-z0-9]{6,}/, name: "WorkBuddy 应用 ID" },
  { re: /AKID[0-9A-Za-z]{13,}/, name: "疑似腾讯云 SecretId" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, name: "私钥文件内容" },
  { re: /(?:^|[\s,{])["']?(?:password|passwd)["']?\s*[:=]\s*["'](?!\/|https?:)[^"']{4,}["']/i, name: "明文密码" },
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

function checkProject(cat, name, allNames) {
  const dir = path.join(PROJECTS, cat, name);
  const issues = [];
  const warns = [];

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    issues.push("目录名只允许小写字母、数字和连字符");
  }

  const dup = (allNames || []).filter((n) => n === name).length;
  if (dup > 1) issues.push("项目名在仓库里出现 " + dup + " 次，索引和提交信息会冲突");

  let metaResult = "";
  let metaTest = "";

  const metaPath = path.join(dir, "project.json");
  if (!fs.existsSync(metaPath)) {
    issues.push("缺 project.json，根索引里不会出现这个项目");
  } else {
    try {
      const meta = JSON.parse(readIf(metaPath));
      for (const k of REQUIRED_META) {
        if (!String(meta[k] === undefined ? "" : meta[k]).trim()) issues.push("project.json 缺字段或为空：" + k);
      }
      if (meta.category !== cat) issues.push(`project.json 的 category 是 ${meta.category}，与目录 ${cat} 不一致`);
      if (meta.name !== name) issues.push(`project.json 的 name 是 ${meta.name}，与目录名不一致`);
      if (meta.entry && !fs.existsSync(path.join(dir, meta.entry))) {
        issues.push("project.json 指向的入口文件不存在：" + meta.entry);
      }
      if (meta.updated && !/^\d{4}-\d{2}-\d{2}$/.test(String(meta.updated))) {
        issues.push("project.json 的 updated 应写成 YYYY-MM-DD：" + meta.updated);
      }
      metaResult = String(meta.result || "");
      metaTest = String(meta.test || "");
    } catch (e) {
      issues.push("project.json 解析失败：" + e.message);
    }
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
    // 普通相对链接同样要真实存在，分类目录调整后最容易在这里留下坏链
    for (const m of text.matchAll(/(?<!!)\[[^\]]*\]\(([^)]+)\)/g)) {
      let target = m[1].trim();
      if (/^(https?:|#|mailto:)/.test(target)) continue;
      target = target.split("#")[0];
      if (!target) continue;
      if (!fs.existsSync(path.join(dir, target))) issues.push("README 的相对链接指向不存在的文件：" + target);
    }
  }

  let srcFiles = [];
  let testFiles = [];
  const images = listFiles(path.join(dir, "docs", "images")).filter((f) =>
    /\.(png|jpe?g|gif|webp)$/i.test(f)
  );

  if (cat === "miniprogram") {
    // 小程序是原生布局：入口、页面、分包、工具链，不用 src/tests 两个目录
    for (const f of ["app.json", "app.js", "project.config.json"]) {
      if (!fs.existsSync(path.join(dir, f))) issues.push("小程序缺 " + f);
    }
    srcFiles = listFiles(path.join(dir, "pages")).filter((f) => !f.endsWith(".gitkeep"));
    if (!srcFiles.length) issues.push("pages/ 里没有页面");
    testFiles = listFiles(path.join(dir, "tools", "test")).filter((f) => !f.endsWith(".gitkeep"));
    if (fs.existsSync(path.join(dir, "allcheck.sh"))) testFiles.push("allcheck.sh");
    if (!testFiles.length) issues.push("找不到测试入口（allcheck.sh 或 tools/test/）");
  } else {
    srcFiles = listFiles(path.join(dir, "src")).filter((f) => !f.endsWith(".gitkeep"));
    if (!srcFiles.length) issues.push("src/ 里没有源码");
    testFiles = listFiles(path.join(dir, "tests")).filter((f) => !f.endsWith(".gitkeep"));
    if (!testFiles.length) issues.push("tests/ 里没有测试脚本");
  }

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
    if (pkg && pkg.name && pkg.name !== name) {
      warns.push("package.json 的 name 是 " + pkg.name + "，与目录名 " + name + " 不一致");
    }
    if (pkg && (!pkg.scripts || !pkg.scripts.test)) warns.push("package.json 没有 test 脚本");
    if (pkg && pkg.scripts && pkg.scripts.test && metaTest && pkg.scripts.test.trim() !== metaTest.trim()) {
      warns.push("project.json 的 test 是 " + metaTest + "，package.json 的 test 是 " + pkg.scripts.test);
    }
  } else {
    warns.push("没有 package.json，评审时无法用统一命令复现");
  }

  // project.json 的 result 写着「33 条断言全过」这类数字，README 里必须能找到同样的数字，
  // 否则两边会各说各话。只比对 >=2 位的数字，避免 1、2 这种噪声。
  if (metaResult) {
    const numbers = (metaResult.match(/\d+(?:\.\d+)?/g) || []).filter((n) => n.length >= 2);
    const readmeText = readIf(readme);
    const missing = numbers.filter((n) => !readmeText.includes(n));
    if (missing.length) {
      warns.push("project.json 的 result 数字在 README 里找不到：" + missing.join(", "));
    }
  }

  // 单文件接近 GitHub 100 MB 硬限制时直接报错，避免推送才失败
  for (const f of listFiles(dir)) {
    const mb = fs.statSync(f).size / 1024 / 1024;
    if (mb > 95) issues.push("文件超过 95 MB，GitHub 会拒收：" + rel(f) + "（" + mb.toFixed(1) + " MB）");
    else if (mb > 20) warns.push("大文件 " + rel(f) + "（" + mb.toFixed(1) + " MB）");
  }

  // 项目 README 的许可说明要和根 LICENSE 一致
  const licSection = readIf(readme).split(/^##\s*数据与开源许可/m)[1] || "";
  if (licSection && !/MIT/.test(licSection)) {
    warns.push("README 的「数据与开源许可」没有写明与根目录一致的 MIT 许可");
  }

  const textFiles = listFiles(dir).filter((f) => /\.(js|mjs|cjs|json|md|html|txt|sh|py|css)$/i.test(f));  for (const f of textFiles) {
    // 第三方打包产物不参与密钥扫描：压缩库和内嵌 base64 WASM 的包装文件里，
    // 随机字符串会撞上 AKID / sk- 这类正则，属于必然误报。这类文件的合规性
    // 由 README 的来源与许可证说明承担，不再逐字扫。
    const vendoredBundle = /(^|\/)vendor\//.test(rel(f)) && fs.statSync(f).size > 1024 * 1024;
    if (vendoredBundle) continue;
    const text = readIf(f);
    for (const rule of SECRET_RULES) {
      if (rule.re.test(text)) issues.push(rel(f) + " 命中" + rule.name);
    }
  }

  if (runTests && cat === "miniprogram") {
    // 小程序的全量回归（allcheck.sh）会核对提示词实验产物与文档的一致性，
    // 公开镜像替换过 AppID 与云环境 ID，这类比对必然不相等；
    // 它还需要真实第三方 Key 才能覆盖天气与 AI 链路。CI 只验证可静态判定的部分。
    for (const f of ["app.js", "app.json", "project.config.json"]) {
      if (!fs.existsSync(path.join(dir, f))) continue;
      if (f.endsWith(".js")) {
        const r = spawnSync(process.execPath, ["--check", path.join(dir, f)], { encoding: "utf8" });
        if (r.status !== 0) issues.push(f + " 语法检查失败");
      } else {
        try {
          JSON.parse(readIf(path.join(dir, f)));
        } catch (e) {
          issues.push(f + " 不是合法 JSON");
        }
      }
    }
    const sh = spawnSync("bash", ["-n", path.join(dir, "allcheck.sh")], { encoding: "utf8" });
    if (sh.status !== 0) issues.push("allcheck.sh 语法检查失败");
  } else if (runTests && pkg && pkg.scripts && pkg.scripts.test) {
    const r = spawnSync("npm", ["test", "--silent"], { cwd: dir, encoding: "utf8", timeout: 180000 });
    if (r.status !== 0) {
      const tail = ((r.stderr || "") + (r.stdout || "")).trim().split("\n").slice(-4).join(" | ");
      issues.push("npm test 失败：" + tail.slice(0, 200));
    }
  }

  return { cat, name, issues, warns, src: srcFiles.length, tests: testFiles.length, images: images.length };
}

if (!fs.existsSync(PROJECTS)) {
  console.error("找不到 projects/ 目录");
  process.exit(1);
}

// 只枚举 projects/<分类>/<项目>，分类目录本身不当作项目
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

// 分类目录说明：每个分类都要有一份带标记区块的 README，否则点进目录只有项目没有说明。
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
if (only) selected = entries.filter((e) => e.name === only);

let failed = 0;
let warned = 0;
console.log("检查 " + selected.length + " 个项目" + (runTests ? "（含运行测试）" : "") + "\n");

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
  console.log(
    (ok ? "✓ " : "✗ ") + r.cat + "/" + r.name + "  " + r.src + " 源码 / " + r.tests + " 测试 / " + r.images + " 截图"
  );
  for (const i of r.issues) console.log("    ✗ " + i);
  for (const w of r.warns) console.log("    · " + w);
}

// 索引新鲜度：根 README 和各分类 README 的标记区块必须与 project.json 现状一致。
// 只在全量检查时做，避免 --only 时误判。做法是先备份、跑生成脚本、比对，再还原，
// 这样检查本身不会改动工作区。
if (!only) {
  const readmes = [
    path.join(ROOT, "README.md"),
    ...CATEGORIES.map((c) => path.join(PROJECTS, c, "README.md")),
    path.join(ROOT, "index.html"),
  ];
  const snapshot = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);
  const before = readmes.map(snapshot);
  const gen = spawnSync("bash", ["scripts/gen-index.sh"], { cwd: ROOT, encoding: "utf8" });
  const after = readmes.map(snapshot);
  const stale = [];
  readmes.forEach((p, i) => {
    if (before[i] !== after[i]) stale.push(p);
  });
  if (stale.length) {
    failed++;
    console.log("\n✗ 索引区块与 project.json 不一致，需要重新生成并提交：" + stale.map(rel).join("、"));
    if (gen.stderr && gen.stderr.trim()) console.log("    " + gen.stderr.trim().split("\n")[0]);
    stale.forEach((p) => fs.writeFileSync(p, before[readmes.indexOf(p)]));
  }
}

for (const i of catIssues) {
  failed++;
  console.log("✗ 分类目录  " + i);
}

console.log("\n结果：" + (selected.length - failed) + " 通过 / " + failed + " 未通过" + (warned ? "，" + warned + " 个有提醒" : ""));
process.exit(failed === 0 ? 0 : 1);
