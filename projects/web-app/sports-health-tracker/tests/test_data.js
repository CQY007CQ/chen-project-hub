#!/usr/bin/env node
// 自包含数据完整性检查：只依赖 Node 内置 fs/vm，无需 npm install。
// 从 src/sports-health.html 真实源码抽取内联数据对象，验证条目数、引用自洽与敏感信息红线。
// 用法：node tests/test_data.js [path-to-html]
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const htmlPath = process.argv[2] || path.join(__dirname, "..", "src", "sports-health.html");
const html = fs.readFileSync(htmlPath, "utf8");
let pass = 0, fail = 0;
function ok(cond, label, detail) {
  if (cond) { pass++; console.log("  ✓ " + label + (detail ? "   [" + detail + "]" : "")); }
  else { fail++; console.error("  ✗ " + label + (detail ? "   [" + detail + "]" : "")); }
}

// 抽取顶层 const 对象（与仓库 audit_lib.js 同一套括号平衡算法，能正确处理字符串内的花括号）
function extractObjConst(src, name) {
  const start = src.indexOf("const " + name + " = {");
  if (start < 0) throw new Error("找不到 const " + name);
  let i = src.indexOf("{", start);
  let depth = 0, inStr = "", esc = false;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { inStr = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error("未闭合 " + name);
}
const grab = (name) => vm.runInNewContext("(" + extractObjConst(html, name) + ")", {});

console.log("=== A) 内联数据对象存在且条目数符合预期 ===");
const SPORTS = grab("SPORTS");
const LIB = grab("LIBRARY");
const FOOD = grab("FOOD_DB");
const ALIAS = grab("FOOD_ALIAS");
const MOT = grab("MOTION_TPL");
ok(Object.keys(SPORTS).length === 16, "SPORTS 运动类型 16 项", Object.keys(SPORTS).length + " 项");
ok(Object.keys(LIB).length === 9, "LIBRARY 动作库分类 9 类", Object.keys(LIB).length + " 类");
ok(Object.keys(FOOD).length === 190, "FOOD_DB 食物营养表 190 条", Object.keys(FOOD).length + " 条");
ok(Object.keys(ALIAS).length === 63, "FOOD_ALIAS 食物别名 63 条", Object.keys(ALIAS).length + " 条");
ok(Object.keys(MOT).length > 0, "MOTION_TPL 动作模板非空", Object.keys(MOT).length + " 个模板");

console.log("=== B) 动作库引用自洽：每个动作的 tpl 都在 MOTION_TPL 中定义 ===");
const defined = new Set(Object.keys(MOT));
const used = new Set(), missing = [];
let itemCount = 0;
Object.keys(LIB).forEach((cat) => {
  (LIB[cat].items || []).forEach((it) => {
    itemCount++;
    if (it.tpl) { used.add(it.tpl); if (!defined.has(it.tpl)) missing.push(it.tpl); }
  });
});
ok(itemCount > 0, "动作库条目非空", itemCount + " 个动作");
ok(missing.length === 0, "无悬空模板引用", missing.length ? missing.join(", ") : "全部命中");

console.log("=== C) 单文件自包含：无外链脚本 / 无外部样式依赖 ===");
const extScript = [...html.matchAll(/<script[^>]+src\s*=/gi)];
ok(extScript.length === 0, "没有 <script src=...> 外部脚本", extScript.length + " 处");
const extCss = [...html.matchAll(/<link[^>]+rel\s*=\s*["']stylesheet/gi)];
ok(extCss.length === 0, "没有外部样式表", extCss.length + " 处");

console.log("=== D) 敏感信息红线：源码与截图清单不得含密钥 / 私钥 / 账号密码 / 个人身份信息 ===");
const secretRe = /sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|xox[baprs]-[A-Za-z0-9]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|cn|org)|1[3-9]\d{9}/;
ok(!secretRe.test(html), "sports-health.html 无密钥/私钥/邮箱/手机号", secretRe.test(html) ? "发现敏感信息" : "干净");
const swSrc = fs.readFileSync(path.join(__dirname, "..", "src", "sw.js"), "utf8");
ok(!secretRe.test(swSrc), "sw.js 无密钥/私钥/邮箱/手机号", secretRe.test(swSrc) ? "发现敏感信息" : "干净");

console.log("=== E) 构建号与 Service Worker 一致 ===");
const m = html.match(/const BUILD\s*=\s*"([^"]+)"/);
const swm = swSrc.match(/const BUILD\s*=\s*"([^"]+)"/);
ok(!!m && !!swm, "HTML 与 sw.js 都有 BUILD 常量", (m && m[1]) + " / " + (swm && swm[1]));
ok(!!m && !!swm && m[1] === swm[1], "两处构建号一致", m && m[1]);

console.log("\n数据完整性: PASS " + pass + " / FAIL " + fail);
process.exit(fail === 0 ? 0 : 1);
