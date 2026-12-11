#!/usr/bin/env node
/**
 * 生成一份「扫描件」课表 PDF：页面上只有像素，没有文字层。
 *
 * 用途：应用遇到没有文本层的 PDF 会走 OCR 兜底（Tesseract + chi_sim）。仓库里
 * 的 sample-schedule.pdf 是矢量的，有文本层，覆盖不到这条路径。这里用浏览器把
 * 同一套课表排版画成位图，再把它嵌进 PDF，得到一份真正需要 OCR 的样本。
 *
 * 生成物 tests/fixtures/sample-schedule-scan.pdf 直接提交进仓库，测试脚本零依赖读它。
 * 只在需要改动样本时执行：
 *   node tests/make-scan-pdf.js
 * 需要 Playwright（与浏览器冒烟共用）。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, 'fixtures', 'sample-schedule-scan.pdf');
const A4 = { w: 595, h: 842 }; // pt
const SCALE = 2.6;               // 渲染倍率，保证 4 倍放大后 OCR 仍清楚

const DAYS = ['星期一', '星期二', '星期三', '星期四', '星期五'];
// 与 make-sample-pdf.py 完全一致的一份课表，方便两个样本对照
const COURSES = [
  [0, 1, 2, '高等数学', '1-16', '教学楼A101', '张明'],
  [0, 3, 4, '大学英语', '1-16', '教学楼B202', '李华'],
  [0, 5, 6, '线性代数', '1-8', '教学楼C305', '王强'],
  [1, 1, 2, '程序设计基础', '1-16', '实验楼D112', '赵伟'],
  [1, 3, 4, '大学物理', '1-16', '教学楼B112', '陈静'],
  [2, 1, 2, '体育与健康', '1-16', '体育馆', '刘洋'],
  [2, 3, 4, '中国近现代史纲要', '1-10', '教学楼A208', '孙丽'],
  [3, 1, 2, '高等数学', '1-16', '教学楼A101', '张明'],
  [3, 5, 6, '形势与政策', '1-8', '教学楼C501', '周涛'],
  [4, 3, 4, '软件工程导论', '1-16', '教学楼D404', '吴敏'],
];

function buildHtml() {
  // 真实教务表是「表头行 + 每两节一行」的整格网格，应用识别图片版 PDF 时
  // 也是先找整页的横竖分隔线再逐格 OCR。所以这里必须画实线网格，
  // 不能用虚线或只画列边，否则横向分隔线检不出来，整张表会被当成一两行。
  const SLOTS = [[1, 2], [3, 4], [5, 6], [7, 8]];
  const find = (day, slot) => COURSES.find((c) => c[0] === day && c[1] === slot[0]);
  const cell = (c) => (c
    ? `<div class="name">${c[3]}</div><div class="meta">（${c[1]}-${c[2]}节）${c[4]}周</div><div class="meta">${c[5]} 教师:${c[6]}</div>`
    : '');
  const head = `<tr><th class="slot">节次</th>${DAYS.map((d) => `<th>${d}</th>`).join('')}</tr>`;
  const body = SLOTS.map(([a, b]) => `<tr><th class="slot">${a}-${b}节</th>${
    DAYS.map((_, d) => `<td>${cell(find(d, [a, b]))}</td>`).join('')
  }</tr>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #fff; font-family: "PingFang SC", "Heiti SC", sans-serif; }
    .page { width: ${A4.w}pt; height: ${A4.h}pt; padding: 34pt 26pt; }
    .title { font-size: 15pt; text-align: center; margin-bottom: 12pt; letter-spacing: 1pt; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1pt solid #333; padding: 8pt 4pt; vertical-align: top; height: 132pt; }
    th { text-align: center; font-size: 11pt; font-weight: 600; background: #fff; height: auto; padding: 7pt 3pt; }
    th.slot { width: 46pt; font-size: 10pt; }
    .name { font-size: 10.5pt; margin-bottom: 3pt; }
    .meta { font-size: 8.4pt; line-height: 1.4; }
  </style></head><body>
    <div class="page">
      <div class="title">2026-2027 学年第一学期课程表</div>
      <table>${head}${body}</table>
    </div>
  </body></html>`;
}

// 手工拼一份单页 PDF：页面里只有一个 DCTDecode 图片对象，没有文字层
function buildPdf(jpeg, w, h) {
  const objs = [];
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  const content = `q ${A4.w} 0 0 ${A4.h} 0 0 cm /Im0 Do Q`;
  objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  objs.push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`);

  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')];
  let offset = chunks[0].length;
  const offsets = [];
  objs.forEach((body, i) => {
    const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1');
    offsets.push(offset);
    const bodyBuf = i === 4
      ? Buffer.concat([Buffer.from(body + '\nstream\n', 'latin1'), jpeg, Buffer.from('\nendstream\nendobj\n', 'latin1')])
      : Buffer.from(body + '\nendobj\n', 'latin1');
    chunks.push(head, bodyBuf);
    offset += head.length + bodyBuf.length;
  });
  const xrefStart = offset;
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => { xref += String(o).padStart(10, '0') + ' 00000 n \n'; });
  xref += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(chunks);
}

(async () => {
  const exe = process.env.CHROMIUM_PATH;
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const page = await browser.newPage({
    viewport: { width: Math.round(A4.w), height: Math.round(A4.h) },
    deviceScaleFactor: SCALE
  });
  await page.setContent(buildHtml(), { waitUntil: 'load' });
  const shot = await page.screenshot({ type: 'jpeg', quality: 88, fullPage: true });
  await browser.close();

  // 用 sharp/jimp 都不合适（引入依赖），这里直接读 JPEG 头取宽高
  const size = jpegSize(shot);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buildPdf(shot, size.width, size.height));
  console.log(`已生成 ${OUT}（${shot.length} 字节，${size.width}×${size.height} 像素）`);
})();

// 从 JPEG 的 SOF 段读宽高，避免引入图像库
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error('JPEG 里没找到 SOF 段');
}
