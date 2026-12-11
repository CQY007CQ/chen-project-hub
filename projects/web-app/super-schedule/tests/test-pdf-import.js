#!/usr/bin/env node
/**
 * PDF 导入链路回归：把 tests/fixtures/sample-schedule.pdf 走一遍真实解析，
 * 断言课程名、星期、节次、周次、教室、教师都被正确拆出来。
 *
 * 为什么单独一个文件：结构检查（test.js）只读源码文本，浏览器冒烟（smoke-browser.js）
 * 只点界面，两者都覆盖不到「PDF → 课程数组」这段纯逻辑。而这是项目最核心的能力
 * （把 PDF 课表变成可编辑数据），出错时界面依然正常，只是课排错了 —— 属于最贵的静默错误。
 *
 * 零第三方依赖：pdf.js 用仓库里的 src/vendor 副本，PDF 用提交进仓库的固定样本。
 * 用法：node tests/test-pdf-import.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const PDF = path.join(ROOT, 'tests', 'fixtures', 'sample-schedule.pdf');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  ✓ ' + name + (extra ? '   [' + extra + ']' : '')); }
  else { fail++; console.error('  ✗ ' + name + (extra ? '   [' + extra + ']' : '')); }
};

// ── 用 Node 原生 pdf.js（vendor 副本 + 内联 worker）抽出文本项 ──
async function extractItems() {
  const pdfjs = require(path.join(SRC, 'vendor', 'pdf.min.js'));
  /* Node 里没有 Worker 线程：pdf.js 会退到「假 worker」，但它默认去 require
     `pdfjs-dist/build/pdf.worker.js`（我们没装这个包）。把 workerSrc 指到
     仓库里的 worker 副本，假 worker 才装载得起来。这一步是 Node 跑 pdf.js 的关键。 */
  pdfjs.GlobalWorkerOptions.workerSrc = path.join(SRC, 'vendor', 'pdf.worker.min.js');
  const data = new Uint8Array(fs.readFileSync(PDF));
  const doc = await pdfjs.getDocument({
    data,
    cMapUrl: path.join(SRC, 'vendor', 'cmaps') + path.sep,
    cMapPacked: true,
    useSystemFonts: true,
    verbosity: 0
  }).promise;
  const items = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    tc.items.forEach((it) => {
      const s = String(it.str || '').trim();
      if (!s) return;
      const tf = it.transform || [1, 0, 0, 1, 0, 0];
      /* 与产品 extractPdfItems 完全一致：PDF 的 transform 是文本空间坐标，
         必须经 viewport.transform 换成屏幕坐标，否则 y 轴方向相反、
         行列会全部错位（产品里也是这么做的，不能省）。 */
      let sx = tf[4], sy = tf[5];
      try {
        const t = pdfjs.Util.transform(viewport.transform, tf);
        sx = t[4]; sy = t[5];
      } catch (e) {}
      items.push({ s, x: sx, y: sy, w: it.width || 0, page: p });
    });
  }
  return items;
}

// ── 从 app.js 里取解析函数，在隔离上下文里跑（不加载整份应用，避免 DOM 依赖） ──
function loadParsers() {
  const app = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');

  /* 按函数名截取一段源码。难点在于花括号计数必须跳过字符串、模板串、注释和
     **正则字面量**——文件里有 /教师\s*:?\s*([\u4e00-\u9fa5]{2,4})/ 这种含 \/ 的正则，
     只做「遇到 / 就当正则开始」会误判；所以先做一次轻量词法扫描，记录每个字符
     处于什么状态（代码 / 字符串 / 模板 / 注释 / 正则），再只对「代码」状态的花括号计数。 */
  function states(src) {
    const out = new Uint8Array(src.length); // 0=code 1=str 2=tpl 3=line-comment 4=block-comment 5=regex
    let i = 0, mode = 0, quote = '';
    let prevSignificant = ''; // 上一个有意义的代码字符，用于判断 / 是除号还是正则
    while (i < src.length) {
      const c = src[i], n = src[i + 1];
      out[i] = mode;
      if (mode === 0) {
        if (c === '/' && n === '/') { mode = 3; out[i] = 3; i += 2; out[i] = 3; i++; continue; }
        if (c === '/' && n === '*') { mode = 4; out[i] = 4; i += 2; out[i] = 4; i++; continue; }
        if (c === '"' || c === "'") { mode = 1; quote = c; i++; continue; }
        if (c === '`') { mode = 2; i++; continue; }
        if (c === '/') {
          // 正则只可能出现在这些符号之后（或文件/块开头）
          if (!prevSignificant || /[=(,:[{;!&|?+\-*%~^<>]/.test(prevSignificant) || /\breturn\b$/.test(src.slice(Math.max(0, i - 7), i))) {
            mode = 5; i++; continue;
          }
        }
        if (!/\s/.test(c)) prevSignificant = c;
        i++; continue;
      }
      if (mode === 1) {
        if (c === '\\') { i += 2; continue; }
        if (c === quote) { mode = 0; quote = ''; }
        i++; continue;
      }
      if (mode === 2) {
        if (c === '\\') { i += 2; continue; }
        if (c === '`') { mode = 0; i++; continue; }
        /* 模板里的 ${...} 是真正的代码，里面的 {} 要参与括号计数，
           否则 `${pageNo}` 的右花括号会被当成函数结束（实测截断点就在这里）。
           进入插值后压栈，遇到配平的 } 再回到模板状态。 */
        if (c === '$' && n === '{') {
          let d = 1, j = i + 2;
          while (j < src.length && d > 0) {
            const cj = src[j];
            if (cj === '{') d++;
            else if (cj === '}') d--;
            else if (cj === '"' || cj === "'" || cj === '`') {
              const q = cj;
              j++;
              while (j < src.length && src[j] !== q) { if (src[j] === '\\') j++; j++; }
            }
            j++;
          }
          // 插值整体保持模板状态（内部不参与外层花括号计数）
          for (let k = i; k < Math.min(j, src.length); k++) out[k] = 2;
          i = j; continue;
        }
        i++; continue;
      }
      if (mode === 3) { if (c === '\n') mode = 0; i++; continue; }
      if (mode === 4) { if (c === '*' && n === '/') { mode = 0; i += 2; continue; } i++; continue; }
      if (mode === 5) {
        if (c === '\\') { out[i] = 5; if (i + 1 < src.length) out[i + 1] = 5; i += 2; continue; }
        if (c === '[') {
          /* 正则字符类：`\/` 是转义斜杠、`\]` 是转义右括号，都跳过；
             类内可能出现嵌套 `[`（如 [[:alpha:]]），按「遇到未转义的 ] 结束」处理。
             ⚠️ 跳过区间的每个字符都必须标成 5：`[\/}\]` 里有一个 }，
                若不标记就会被当成代码态的花括号，函数在正则中间被截断（实测踩过）。 */
          let j = i + 1;
          while (j < src.length) {
            if (src[j] === '\\') { j += 2; continue; }
            if (src[j] === ']') break;
            j++;
          }
          for (let k = i; k <= Math.min(j, src.length - 1); k++) out[k] = 5;
          i = j + 1; continue;
        }
        if (c === '/') { out[i] = 5; mode = 0; i++; while (i < src.length && /[a-z]/i.test(src[i])) { out[i] = 5; i++; } continue; }
        i++; continue;
      }
    }
    return out;
  }
  const ST = states(app);

  const pick = (name) => {
    const start = app.indexOf('function ' + name + '(');
    if (start < 0) throw new Error('找不到函数 ' + name);
    let i = app.indexOf('{', start), depth = 0, end = -1;
    for (let j = i; j < app.length; j++) {
      if (ST[j] !== 0) continue;              // 只数代码状态的花括号
      if (app[j] === '{') depth++;
      else if (app[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
    }
    if (end < 0) throw new Error('函数 ' + name + ' 未闭合');
    return app.slice(start, end);
  };

  /* 解析链还依赖几个顶层常量（周次正则、教师黑名单、课程词典）。
     它们是一行一条的 const 声明，按「行首 const NAME = ... ;」整段截取即可。 */
  const pickConst = (name) => {
    const re = new RegExp('^const ' + name + '\\s*=', 'm');
    const m = re.exec(app);
    if (!m) return null;
    let i = m.index, depth = 0, inStr = '', esc = false, end = -1;
    for (let j = i; j < app.length; j++) {
      const ch = app[j];
      if (inStr) {
        if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === inStr) inStr = '';
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '[' || ch === '{' || ch === '(') depth++;
      else if (ch === ']' || ch === '}' || ch === ')') { depth--; if (depth < 0) { end = j; break; } }
      else if (ch === ';' && depth === 0) { end = j + 1; break; }
    }
    if (end < 0) return null;
    // 数组字面量常量（COURSE_DICT）可能很长，整段照搬
    return app.slice(i, end);
  };

  // 解析链路依赖的辅助函数，按依赖顺序拼起来
  const names = [
    'parseWeeks', 'weeksToText', 'dayIndexOfText', 'isDayHeader', 'periodMarkOf',
    'hasPeriodMark', 'fitDaySlots', 'normalizeOcrText', 'extractWeeks',
    'parseDenseCell', 'parsePdfToCourses', 'parsePdfToCoursesLegacy', 'parseCellText',
    'isHeaderName', 'findCourseName', 'findRoom', 'correctCourseName', 'roomNumberIn',
    'dedupeCourses', 'pickColor', 'clusterFix',
    'mergeAdjacentSpans', 'mergeDuplicateCourses', 'ensureUniqueIds', 'rebalanceColors',
    'uid', 'esc'
  ];
  const chunks = [];
  // 顶层常量先放：函数体里直接引用它们
  ['WEEKS_RE', 'TEACHER_BAD', 'COURSE_DICT'].forEach((n) => {
    const c = pickConst(n);
    if (c) chunks.push(c);
  });
  const seen = new Set();
  names.forEach((n) => {
    if (seen.has(n)) return;
    try { chunks.push(pick(n)); seen.add(n); } catch (e) { /* 该版本没有此函数就跳过 */ }
  });
  const code = chunks.join('\n') + '\n;({parsePdfToCourses, parseDenseCell, parseWeeks, hasPeriodMark, weeksToText});';
  const sandbox = {
    console,
    parseNotes: [],
    Math, Number, String, Array, Object, JSON, RegExp, Date, isFinite, parseInt, parseFloat,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  return vm.runInContext(code, sandbox, { timeout: 15000 });
}

(async () => {
  console.log('=== A) 样本 PDF 存在且可抽文本 ===');
  ok('固定样本 PDF 存在', fs.existsSync(PDF), fs.existsSync(PDF) ? fs.statSync(PDF).size + ' 字节' : '缺失');
  if (!fs.existsSync(PDF)) { console.error('缺样本，无法继续'); process.exit(1); }

  const items = await extractItems();
  ok('pdf.js 抽出文本项', items.length > 0, items.length + ' 项');
  ok('抽出星期表头', items.some((i) => /星期一/.test(i.s)), items.filter((i) => /星期/.test(i.s)).map((i) => i.s).join(','));

  console.log('\n=== B) 解析成课程（核心链路）===');
  const P = loadParsers();
  const courses = P.parsePdfToCourses(items);
  ok('解析出课程', courses.length > 0, courses.length + ' 门');

  // 期望值与 make-sample-pdf.py 里的 COURSES 一一对应
  const EXPECT = [
    { name: '高等数学', day: 0, start: 1, end: 2, weeks: '1-16', room: 'A101' },
    { name: '大学英语', day: 0, start: 3, end: 4, weeks: '1-16', room: 'B202' },
    { name: '线性代数', day: 0, start: 5, end: 6, weeks: '1-8', room: 'C305' },
    { name: '程序设计基础', day: 1, start: 1, end: 2, weeks: '1-16', room: 'D112' },
    { name: '大学物理', day: 1, start: 3, end: 4, weeks: '1-16', room: 'B112' },
    { name: '体育与健康', day: 2, start: 1, end: 2, weeks: '1-16' },
    { name: '中国近现代史纲要', day: 2, start: 3, end: 4, weeks: '1-10', room: 'A208' },
    { name: '高等数学', day: 3, start: 1, end: 2, weeks: '1-16', room: 'A101' },
    { name: '形势与政策', day: 3, start: 5, end: 6, weeks: '1-8', room: 'C501' },
    { name: '软件工程导论', day: 4, start: 3, end: 4, weeks: '1-16', room: 'D404' },
  ];
  ok('课程门数与样本一致', courses.length === EXPECT.length, '解析 ' + courses.length + ' / 期望 ' + EXPECT.length);

  EXPECT.forEach((e) => {
    const hit = courses.filter((c) => c.name === e.name && c.day === e.day && c.start === e.start && c.end === e.end)[0];
    ok('识别「' + e.name + '」星期' + (e.day + 1) + ' ' + e.start + '-' + e.end + '节',
      !!hit, hit ? ('周次 ' + hit.weeks + ' 教室 ' + (hit.room || '空')) : '未解析出来');
    if (hit) {
      ok('  周次 = ' + e.weeks, String(hit.weeks) === e.weeks, '实际 ' + hit.weeks);
      if (e.room) {
        ok('  教室含 ' + e.room, String(hit.room || '').indexOf(e.room) > -1, '实际 ' + (hit.room || '空'));
        /* 只断言「含」是不够的：曾经「体育馆」那格被隔壁列的房间号污染成
           「体育馆 A101」，仍然「含 A101」之外的任何检查都不会红。
           这里再钉一条：教室字段里出现的每个房号必须属于本格预期的那个，
           多出来的房号 = 串到了邻列。 */
        const nums = String(hit.room || '').match(/[A-Za-z]?\d{3,4}[A-Za-z]?/g) || [];
        const extra = nums.filter((n) => n.toUpperCase() !== e.room.toUpperCase());
        ok('  教室不多出邻列的房号', extra.length === 0,
          extra.length ? '多出 ' + extra.join(',') : 'ok');
      } else {
        /* 样本里「体育与健康」故意只写「体育馆」没有房号：
           它必须原样保留，不能被补上任何房号。 */
        ok('  教室为空房号时不被凭空补房号', !/[A-Za-z]?\d{3,4}/.test(String(hit.room || '')),
          JSON.stringify(hit.room || '空'));
      }
    }
  });

  console.log('\n=== C) 周次与节次解析的边界写法 ===');
  ok('1-8,10-16 解析为 15 周', P.parseWeeks('1-8,10-16').size === 15, P.parseWeeks('1-8,10-16').size + ' 周');
  ok('1-16单 只取单周（8 周）', [...P.parseWeeks('1-16单')].every((w) => w % 2 === 1), [...P.parseWeeks('1-16单')].join(','));
  ok('「（3-4节）」被识别为节次标记', !!P.hasPeriodMark('（3-4节）'), 'ok');
  const even = [...P.parseWeeks('2-16双')];
  ok('2-16双 只取双周（8 周）', even.length === 8 && even.every((w) => w % 2 === 0), even.join(','));
  const oddText = [...P.parseWeeks('1-16单周')];
  ok('1-16单周 带后缀也认（8 周）', oddText.length === 8 && oddText.every((w) => w % 2 === 1), oddText.join(','));
  ok('3-17 解析为 15 周', P.parseWeeks('3-17').size === 15, P.parseWeeks('3-17').size + ' 周');
  ok('周次集合回写成紧凑文本', P.weeksToText(P.parseWeeks('1-8,10-16')) === '1-8,10-16', P.weeksToText(P.parseWeeks('1-8,10-16')));

  console.log('\nPDF 导入链路: PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error('链路执行失败：' + e.message);
  console.error(e.stack);
  process.exit(1);
});
