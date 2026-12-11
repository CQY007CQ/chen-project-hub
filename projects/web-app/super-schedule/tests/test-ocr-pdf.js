#!/usr/bin/env node
/**
 * 扫描件 PDF 的整条导入链路回归（需要 Playwright，耗时明显长于其他脚本）
 *
 * 覆盖的是应用里最贵的一条静默失败路径：PDF 没有文本层 -> OCR 兜底 -> 解析成课程。
 * 前面的样本 sample-schedule.pdf 有文本层，走不到这段；这里用 sample-schedule-scan.pdf
 * （页面只有像素）真实上传，等预览列表出现，再核对识别出的课程。
 *
 * 用法：
 *   npm run test:ocr-pdf
 *   CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:ocr-pdf
 *
 * 不接进 CI：整条链路要跑 OCR 与表格重建，单次几十秒，抖动主要来自无头环境的内存。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { listen } = require('./serve');

const PORT = Number(process.env.PORT || 8125);
const FIXTURE = path.join(__dirname, 'fixtures', 'sample-schedule-scan.pdf');
const EXPECT_NAMES = ['高等数学', '大学英语', '线性代数', '程序设计基础', '大学物理',
  '体育与健康', '中国近现代史纲要', '形势与政策', '软件工程导论'];

(async () => {
  if (!fs.existsSync(FIXTURE)) {
    console.error('缺样本：' + FIXTURE + '\n先跑 node tests/make-scan-pdf.js 生成。');
    process.exit(2);
  }

  let server;
  try {
    server = await listen(PORT);
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    server = await listen(0);
  }
  const base = `http://127.0.0.1:${server.address().port}/`;

  const exe = process.env.CHROMIUM_PATH;
  let browser;
  try {
    browser = await chromium.launch(exe ? { executablePath: exe } : {});
  } catch (e) {
    console.error('浏览器启动失败：' + e.message.split('\n')[0]);
    server.close();
    process.exit(2);
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__APP_READY__ === true, { timeout: 20000 });

  // 先证明样本确实没有文本层，否则这个用例测的还是矢量 PDF
  const textItems = await page.evaluate(async (bytes) => {
    if (!window.pdfjsLib) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL('vendor/pdf.min.js', document.baseURI).href;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href;
    }
    const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
    let n = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      tc.items.forEach((it) => { if (String(it.str || '').trim()) n++; });
    }
    return n;
  }, Array.from(fs.readFileSync(FIXTURE)));
  console.log('样本文本层条目：' + textItems + '（0 表示只能靠 OCR）');

  const t0 = Date.now();
  await page.locator('.tab[data-tab="settings"]').click();
  await page.waitForTimeout(200);
  await page.locator('#settingsView input[data-import]').first().setInputFiles(FIXTURE);
  await page.waitForSelector('#previewCard:not([hidden])', { timeout: 240000 });
  const elapsed = Math.round((Date.now() - t0) / 1000);

  const names = await page.locator('#previewList .preview-row input[data-k="name"]').evaluateAll(
    (els) => els.map((el) => el.value.trim())
  );
  const hint = (await page.locator('#previewHint').innerText()).replace(/\s+/g, ' ').slice(0, 120);
  const matched = EXPECT_NAMES.filter((n) => names.some((got) => got.includes(n)));

  console.log('预览提示：' + hint);
  console.log('解析出 ' + names.length + ' 条，耗时约 ' + elapsed + ' 秒');
  console.log('识别到的课程名：' + names.join(' / '));
  console.log('命中预期课程：' + matched.length + '/' + EXPECT_NAMES.length + '（' + matched.join('、') + '）');

  const pass = textItems === 0 && names.length >= 6 && matched.length >= 5;
  console.log(pass ? 'PASS  扫描件 OCR 到课程的整条链路可用' : 'FAIL  扫描件解析结果不足');

  await browser.close();
  server.close();
  process.exit(pass ? 0 : 1);
})();
