#!/usr/bin/env node
/**
 * OCR 兜底链路冒烟（需要 Playwright）
 *
 * 应用里 OCR 只在「扫描件 PDF 没有文本层」时触发，走的是 src/vendor/ocr 下的
 * Tesseract + 中文语言包。这条链路平时最容易悄悄坏掉（语言包缺失、wasm 路径错、
 * worker 加载 404），而界面不报错，只是导入结果少几门课。这个脚本用浏览器画一张
 * 已知文字的画布，交给同一套 Tesseract 配置识别，验证 worker、wasm 与 chi_sim
 * 语言包确实能起来。
 *
 * 用法：
 *   node tests/smoke-ocr.js
 *   CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/smoke-ocr.js
 */
'use strict';

const path = require('path');
const { chromium } = require('playwright');
const { listen } = require('./serve');

const PORT = Number(process.env.PORT || 8124);
const TEXT = '高等数学 星期一 第一节';

(async () => {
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
  const missing = [];
  page.on('response', (r) => { if (r.status() === 404) missing.push(r.url()); });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__APP_READY__ === true, { timeout: 20000 });

  const result = await page.evaluate(async (expected) => {
    const t0 = performance.now();
    // 与应用 initOcrLib 相同的加载方式，保证测的是同一份 vendor 资源
    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL('vendor/ocr/tesseract.min.js', document.baseURI).href;
        s.onload = resolve;
        s.onerror = () => reject(new Error('tesseract.min.js 加载失败'));
        document.head.appendChild(s);
      });
    }
    const loadMs = Math.round(performance.now() - t0);

    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    ctx.font = '56px "PingFang SC", "Heiti SC", sans-serif';
    ctx.fillText(expected, 24, 100);

    const ocrBase = new URL('vendor/ocr/', document.baseURI).href;
    const t1 = performance.now();
    const worker = await window.Tesseract.createWorker('chi_sim', 1, {
      workerPath: ocrBase + 'worker.min.js',
      corePath: ocrBase,
      langPath: ocrBase,
      gzip: true
    });
    await worker.setParameters({ tessedit_pageseg_mode: '6' });
    const initMs = Math.round(performance.now() - t1);
    const { data } = await worker.recognize(canvas);
    const totalMs = Math.round(performance.now() - t0);
    await worker.terminate();

    const clean = (s) => String(s || '').replace(/\s+/g, '');
    const hit = [...clean(expected)].filter((ch) => clean(data.text).includes(ch));
    return {
      text: clean(data.text),
      expected: clean(expected),
      hitChars: hit.length,
      totalChars: clean(expected).length,
      loadMs, initMs, totalMs
    };
  }, TEXT);

  const ratio = result.hitChars / result.totalChars;
  const pass = ratio >= 0.6 && result.text.length > 0;
  console.log(`识别文本：${result.text}`);
  console.log(`字符命中：${result.hitChars}/${result.totalChars}（${Math.round(ratio * 100)}%）`);
  console.log(`耗时：库加载 ${result.loadMs} ms，worker 初始化 ${result.initMs} ms，合计 ${result.totalMs} ms`);
  console.log(`404 资源：${missing.length === 0 ? '无' : missing.slice(0, 3).join(' | ')}`);
  console.log(pass ? 'PASS  OCR 兜底链路可用' : 'FAIL  OCR 结果与预期差异过大');

  await browser.close();
  server.close();
  process.exit(pass ? 0 : 1);
})();
