#!/usr/bin/env node
// smoke.js — generic vm-sandbox render smoke test for single-file HTML apps.
// Detects every render*/build*/show*/wire*/init function in the page <script> and
// runs it with a stubbed DOM/Canvas. Reports any function that throws.
//
// Usage: node smoke.js <path-to-html>
// Works for any offline single-file app that renders via JS functions and uses
// document.querySelector / getElementById / localStorage / Canvas. No browser needed.

const fs = require("fs");
const vm = require("vm");

const file = process.argv[2];
if (!file) { console.error("usage: node smoke.js <file.html>"); process.exit(2); }
const html = fs.readFileSync(file, "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((m) => m[1]).join("\n");

// ---- element registry (key insight: querySelector('#id') MUST return the SAME object) ----
const registry = new Map();
function mkEl(id) {
  const listeners = {};
  const el = {
    id: id || "",
    innerHTML: "",
    textContent: "",
    value: "",
    checked: false,
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    appendChild() {}, removeChild() {}, prepend() {},
    addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
    removeEventListener() {},
    dispatchEvent() {},
    getContext() { return ctx2d(); },
    querySelector() { return mkEl(""); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 100, height: 100, top: 0, left: 0 }; },
    focus() {}, blur() {}, click() {}, scrollIntoView() {},
    width: 300, height: 150,
    _listeners: listeners,
  };
  return el;
}
function getEl(sel) {
  if (typeof sel === "string" && sel[0] === "#") {
    const id = sel.slice(1);
    if (!registry.has(id)) registry.set(id, mkEl(id));
    return registry.get(id);
  }
  return mkEl("");
}

function ctx2d() {
  const noop = () => {};
  return new Proxy({}, {
    get(_, p) {
      if (p === "measureText") return () => ({ width: 10 });
      if (p === "createLinearGradient" || p === "createRadialGradient")
        return () => ({ addColorStop: noop });
      if (p === "getImageData") return () => ({ data: [] });
      if (p === "canvas") return { width: 300, height: 150 };
      return noop;
    },
    set() { return true; },
  });
}

const documentStub = {
  querySelector: getEl,
  querySelectorAll: () => [],
  getElementById: getEl,
  getElementsByClassName: () => [],
  getElementsByTagName: () => [],
  createElement: () => mkEl(""),
  createElementNS: () => mkEl(""),
  addEventListener() {}, removeEventListener() {},
  body: mkEl("body"), documentElement: mkEl("html"),
  execCommand() { return true; },
};
const localStore = {};
const sandbox = {
  console,
  document: documentStub,
  window: {
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    scrollTo() {}, open() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }),
    location: { href: "" },
  },
  navigator: { userAgent: "node", language: "zh-CN" },
  localStorage: {
    getItem: (k) => (k in localStore ? localStore[k] : null),
    setItem: (k, v) => { localStore[k] = String(v); },
    removeItem: (k) => { delete localStore[k]; },
  },
  setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  fetch: async () => ({ ok: true, json: async () => ({}) }),
  Blob: function () {}, URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
  Notification: function () { return { close() {} }; },
  FileReader: function () { return { readAsText() {}, readAsDataURL() {} }; },
  alert: () => {}, confirm: () => true, prompt: () => null,
  HTMLCanvasElement: function () {},
  AudioContext: function () { return { createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: {} }), createGain: () => ({ connect() {}, gain: {} }), currentTime: 0, resume() {} }; },
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  getComputedStyle: () => ({ getPropertyValue: () => "" }),
};
sandbox.window.document = documentStub;
sandbox.globalThis = sandbox;

vm.createContext(sandbox);
try {
  vm.runInContext(scripts, sandbox, { filename: "page.js" });
} catch (e) {
  console.error("SCRIPT PARSE/RUN FAILED:", e.message);
  process.exit(1);
}

// detect render*/build*/show*/init (0-arg) and call them
const names = [...scripts.matchAll(/function\s+(render\w+|build\w+|show\w+|init)\s*\(([^)]*)\)/g)]
  .filter((m) => m[2].trim() === "")
  .map((m) => m[1]);
const uniq = [...new Set(names)];
let ok = 0, fail = 0;
for (const n of uniq) {
  try {
    const fn = sandbox[n];
    if (typeof fn === "function") { fn.call(sandbox); ok++; }
    else fail++;
  } catch (e) {
    fail++;
    console.error("THROW in", n, "->", e.message.split("\n")[0]);
  }
}
console.log(`render functions called without throw: ${ok} / ${uniq.length}`);

/* ── 覆盖率下限：本门自己也是被测对象 ──
   ⚠️ 本门靠**正则**从源码里发现函数。正则匹配不到时，下面的循环一次都不执行，
   ok=0 / fail=0，脚本照样打印 "0 / 0" 再退出 0 —— 一个**结构上不可能失败**的空门。
   实测：把整个 <script> 掏空，本门仍然全绿。所以必须自己给自己设下限。
   （这不是假想：函数一改成箭头函数 / 加个参数 / 改个前缀，正则就漏掉，
     而"绿"会让人以为渲染全都跑过了。） */
const ALL_DECL = [...scripts.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g)]
  .map((m) => ({ name: m[1], args: m[2].trim() }));
const RENDERISH = /^(render|build|show|draw|paint|mount|wire|init|open|close)/;
const withArgs = ALL_DECL.filter((d) => RENDERISH.test(d.name) && d.args !== "").map((d) => d.name);

const FLOOR = 40; // 当前实际 44。跌到这个数以下就必须有人来解释为什么
const problems = [];
if (uniq.length < FLOOR) problems.push("只发现 " + uniq.length + " 个零参渲染函数（下限 " + FLOOR + "）—— 函数发现正则可能已失效");
if (ok < FLOOR) problems.push("实际只调用了 " + ok + " 个渲染函数（下限 " + FLOOR + "）");
if (withArgs.length === 0) problems.push("带参数的渲染函数一个都没扫到 —— 源码结构或探测方式已变，结论不可信");
console.log(`  带参数、本门不自动调用（由 validate_buttons / torture2 等覆盖）: ${withArgs.length} 个`);
if (withArgs.length) console.log("    " + withArgs.slice(0, 14).join(", ") + (withArgs.length > 14 ? " …" : ""));

// also sanity-check icon helper if present
if (typeof sandbox.icon !== "function") {
  fail++;
  console.error("MISSING: icon() 不在沙箱里（本门的图标契约检查被静默跳过）");
} else {
  const good = String(sandbox.icon("play") || "").includes("<svg");
  console.log(`icon(play)= ${good ? "OK" : "BAD(" + sandbox.icon("play") + ")"}`);
  console.log(`icon(unknown)= "${sandbox.icon("zzz")}"`);
  if (!good) { fail++; console.error("FAIL: icon(\"play\") 没有产出 <svg>"); }
}

if (problems.length) {
  console.error("覆盖不足：");
  problems.forEach((p) => console.error("  ✗ " + p));
  fail++;
}
console.log(fail === 0 ? "SCRIPT RAN OK" : `FAILURES: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
