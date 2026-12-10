#!/usr/bin/env node
/**
 * super-schedule 静态检查（零依赖，只用 Node 内置模块）
 * 用法：node tests/test.js
 * 检查项：目录完整性、JS 语法、版本一致性、Service Worker 缓存清单、
 *         第三方资源完整性、内联常量规模、隐私与分享码红线。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
let pass = 0;
const failures = [];

function check(name, fn) {
  try {
    const extra = fn();
    pass++;
    console.log(`PASS  ${name}${extra ? '  (' + extra + ')' : ''}`);
  } catch (e) {
    failures.push(name + ': ' + e.message);
    console.log(`FAIL  ${name}  (${e.message})`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function read(rel) { return fs.readFileSync(path.join(SRC, rel), 'utf8'); }
function size(rel) { return fs.statSync(path.join(SRC, rel)).size; }
function exists(rel) { return fs.existsSync(path.join(SRC, rel)); }

const html = read('index.html');
const app = read('app.js');
const sw = read('sw.js');

/* ---------- 1. 必需文件 ---------- */
const REQUIRED = [
  'index.html', 'app.js', 'styles.css', 'sw.js', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/pdf.worker.bundle.js',
  'vendor/cmaps/Adobe-GB1-UCS2.bcmap', 'vendor/cmaps/UniGB-UCS2-H.bcmap',
  'vendor/cmaps/UniGB-UCS2-V.bcmap', 'vendor/cmaps/UniCNS-UCS2-H.bcmap',
  'vendor/cmaps/Adobe-Japan1-UCS2.bcmap',
  'vendor/ocr/tesseract.min.js', 'vendor/ocr/worker.min.js',
  'vendor/ocr/tesseract-core-lstm.wasm', 'vendor/ocr/tesseract-core-lstm.wasm.js',
  'vendor/ocr/tesseract-core-simd-lstm.wasm', 'vendor/ocr/tesseract-core-simd-lstm.wasm.js',
  'vendor/ocr/chi_sim.traineddata.gz'
];
check('01 必需文件齐全', () => {
  const missing = REQUIRED.filter((f) => !exists(f));
  assert(missing.length === 0, '缺 ' + missing.join(', '));
  return REQUIRED.length + ' 个文件';
});

/* ---------- 2. 语法 ---------- */
check('02 app.js 可编译', () => {
  new vm.Script(app, { filename: 'app.js' });
  return 'SyntaxOK';
});
check('03 sw.js 可编译', () => {
  new vm.Script(sw, { filename: 'sw.js' });
  return 'SyntaxOK';
});
check('04 manifest.json 是合法 JSON', () => {
  const m = JSON.parse(read('manifest.json'));
  assert(m.name && m.start_url, '缺少 name / start_url');
  return m.short_name;
});

/* ---------- 3. 版本一致性 ---------- */
check('05 三处版本号一致', () => {
  const htmlVer = /var v = '(\d+)';/.exec(html)[1];
  const appVer = /const ASSET_VERSION = '(\d+)';/.exec(app)[1];
  const swVer = /const VERSION = '(\d+)';/.exec(sw)[1];
  assert(htmlVer === appVer && appVer === swVer, `html=${htmlVer} app=${appVer} sw=${swVer}`);
  return 'v' + htmlVer;
});
check('06 index.html 引用的脚本与版本号匹配', () => {
  const m = /<script src="app\.js\?v=(\d+)"><\/script>/.exec(html);
  assert(m, '未找到 app.js 引用');
  const appVer = /const ASSET_VERSION = '(\d+)';/.exec(app)[1];
  assert(m[1] === appVer, `引用 v${m[1]} 与常量 v${appVer} 不符`);
  return 'app.js?v=' + m[1];
});

/* ---------- 4. Service Worker 缓存清单 ---------- */
check('07 sw.js 预缓存文件都存在', () => {
  const block = /const SHELL = \[([\s\S]*?)\];/.exec(sw);
  assert(block, '未找到 SHELL 清单');
  const files = [...block[1].matchAll(/\.\/([A-Za-z0-9._-]+)/g)].map((x) => x[1]);
  assert(files.length >= 5, '清单条目过少：' + files.length);
  const missing = files.filter((f) => !exists(f));
  assert(missing.length === 0, '清单里缺文件：' + missing.join(', '));
  return files.length + ' 条缓存项';
});

/* ---------- 5. 第三方资源完整性（体积阈值，防止半截文件） ---------- */
check('08 PDF/OCR 第三方资源体积正常', () => {
  const mins = {
    'vendor/pdf.min.js': 200000,
    'vendor/pdf.worker.min.js': 500000,
    'vendor/pdf.worker.bundle.js': 500000,
    'vendor/ocr/chi_sim.traineddata.gz': 15000000
  };
  const bad = Object.entries(mins).filter(([f, n]) => size(f) < n).map(([f]) => f);
  assert(bad.length === 0, '体积异常：' + bad.join(', '));
  return Object.keys(mins).length + ' 个文件达标';
});
check('09 中文字体映射文件非空', () => {
  const cmaps = fs.readdirSync(path.join(SRC, 'vendor/cmaps'));
  const empty = cmaps.filter((f) => fs.statSync(path.join(SRC, 'vendor/cmaps', f)).size === 0);
  assert(cmaps.length === 5, 'cmaps 数量应为 5，实际 ' + cmaps.length);
  assert(empty.length === 0, '空文件：' + empty.join(', '));
  return '5 个 bcmap';
});

/* ---------- 6. 内联常量规模 ---------- */
check('10 节次表 12 节且时间递增', () => {
  const n = (app.match(/\{ n: \d+, s: '\d\d:\d\d', e: '\d\d:\d\d' \}/g) || []).length;
  assert(n === 12, '节次数量 ' + n);
  const times = [...app.matchAll(/s: '(\d\d):(\d\d)'/g)].map((m) => +m[1] * 60 + +m[2]);
  for (let i = 1; i < times.length; i++) assert(times[i] > times[i - 1], '第 ' + (i + 1) + ' 节开始时间未递增');
  return '12 节，08:00–22:30';
});
check('11 配色方案 9 套', () => {
  const block = /const COLORS = \{([\s\S]*?)\n\};/.exec(app)[1];
  const keys = [...block.matchAll(/^\s{2}(\w+):\s+\{/gm)].map((m) => m[1]);
  assert(keys.length === 9, '配色数量 ' + keys.length);
  return keys.join('/');
});
check('12 星期表 7 天且中英日三套齐全', () => {
  ['WEEK_NAMES', 'WEEK_SHORT', 'WEEK_EN'].forEach((name) => {
    const m = new RegExp('const ' + name + ' = \\[([^\\]]+)\\]').exec(app);
    assert(m, '缺少 ' + name);
    const n = m[1].split(',').length;
    assert(n === 7, name + ' 有 ' + n + ' 项');
  });
  return '7 天 × 3 套';
});
check('13 存储键与默认学期设置存在', () => {
  assert(/const STORAGE_KEY = 'super-schedule-v1';/.test(app), '存储键缺失');
  assert(/totalWeeks: 20/.test(app), '默认总周数不是 20');
  return "super-schedule-v1 / 20 周";
});
check('14 示例课表 18 门且覆盖四个星期', () => {
  const block = /const DEMO_COURSES = \[([\s\S]*?)\n\];/.exec(app)[1];
  const rows = block.split('\n').filter((l) => l.trim().startsWith('{ name:'));
  assert(rows.length === 18, '示例课表条数 ' + rows.length);
  const days = new Set(rows.map((r) => /day: (\d)/.exec(r)[1]));
  assert(days.size >= 4, '覆盖星期数 ' + days.size);
  return '18 门 / ' + days.size + ' 个星期';
});

/* ---------- 7. 隐私与分享码红线 ---------- */
check('15 无硬编码分享码', () => {
  const hits = ['index.html', 'app.js', 'sw.js', 'manifest.json'].filter((f) => /K3Z3IT7TY3/.test(read(f)));
  assert(hits.length === 0, '命中：' + hits.join(', '));
  return 'clear';
});
check('16 无真实课程与教师姓名', () => {
  const banned = ['韩晓明', '席慧玲', '罗建锋', '贺靖', '11210H', '11213H', '14501H', '18404H'];
  const hits = banned.filter((w) => app.includes(w) || html.includes(w) || sw.includes(w));
  assert(hits.length === 0, '命中：' + hits.join(', '));
  return banned.length + ' 个词未命中';
});
check('17 无托管域名与凭证模式', () => {
  const patterns = [
    [/workbuddy\.host/i, '托管域名'],
    [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, '邮箱'],
    [/(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/, '疑似 Token'],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, '私钥'],
    [/1[3-9]\d{9}/, '手机号']
  ];
  const scope = ['index.html', 'app.js', 'sw.js', 'manifest.json', 'styles.css'];
  for (const f of scope) {
    const txt = read(f);
    for (const [re, label] of patterns) assert(!re.test(txt), f + ' 命中' + label);
  }
  return scope.length + ' 个文件扫描通过';
});
check('18 README 引用的截图都存在', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const imgs = [...readme.matchAll(/!\[[^\]]*\]\((docs\/images\/[^)]+)\)/g)].map((m) => m[1]);
  assert(imgs.length >= 1, 'README 未引用截图');
  const missing = imgs.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  assert(missing.length === 0, '缺截图：' + missing.join(', '));
  return imgs.length + ' 张截图';
});

console.log(`\n合计 ${pass}/${pass + failures.length}`);
if (failures.length) {
  console.log('失败项：\n- ' + failures.join('\n- '));
  process.exit(1);
}
