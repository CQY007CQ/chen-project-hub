#!/usr/bin/env node
/**
 * super-schedule 浏览器冒烟 + 截图（需要 Playwright，非零依赖）
 * 首次使用：
 *   npm i playwright && npx playwright install chromium
 * 运行：
 *   node tests/smoke-browser.js          只跑回归
 *   node tests/smoke-browser.js --shots  跑回归并刷新 docs/images/ 截图
 *
 * 脚本自带一个 node:http 静态服务器，直接托管 src/，不依赖 python 或其他服务。
 */
'use strict';

const path = require('path');
const { chromium } = require('playwright');
const { listen } = require('./serve');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'images');
const WANT_SHOTS = process.argv.includes('--shots');
const PORT = Number(process.env.PORT || 8123);

(async () => {
  // 8123 被占用时自动退到系统分配的空闲端口，避免本机同时跑别的静态服务就整条命令失败
  let server, usedPort = PORT;
  try {
    server = await listen(PORT);
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    usedPort = 0;
    server = await listen(0);
    usedPort = server.address().port;
    console.log('端口 ' + PORT + ' 已被占用，改用 ' + usedPort);
  }
  const base = `http://127.0.0.1:${usedPort}/`;
  // 默认用 Playwright 自带 Chromium；本机已有 Chrome 时可设 CHROMIUM_PATH 跳过下载。
  const exe = process.env.CHROMIUM_PATH;
  let browser;
  try {
    browser = await chromium.launch(exe ? { executablePath: exe } : {});
  } catch (e) {
    console.error('浏览器启动失败：' + e.message.split('\n')[0]);
    console.error('先执行 npx playwright install chromium，或用 CHROMIUM_PATH 指向已有的 Chrome 可执行文件。');
    server.close();
    process.exit(2);
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept());
  const missing = [];
  page.on('response', (r) => { if (r.status() === 404) missing.push(r.url()); });

  const results = [];
  const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra]);

  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__APP_READY__ === true, { timeout: 20000 }).catch(() => {});

  ok('01 应用就绪', await page.evaluate(() => window.__APP_READY__ === true));
  ok('02 首屏进周课表', (await page.locator('#weekView').isVisible()) && !(await page.locator('#homeView').isVisible()));
  ok('03 空状态提示', (await page.locator('#grid .grid-empty').count()) === 1, await page.locator('.empty-title').innerText().catch(() => ''));
  if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, 'first-run-empty.png') });

  // 设置页载入示例课表
  await page.locator('.tab[data-tab="settings"]').click();
  ok('04 设置页可见', await page.locator('#settingsView').isVisible());
  if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, 'settings.png'), fullPage: false });

  await page.locator('#loadDemoBtn').click();
  await page.waitForTimeout(400);
  ok('05 课程计数同步', (await page.locator('#courseCount').innerText()).includes('18'), await page.locator('#courseCount').innerText().catch(() => ''));

  await page.locator('.tab[data-tab="schedule"]').click();
  await page.waitForTimeout(300);
  ok('06 周视图渲染', await page.locator('#weekView').isVisible());
  await page.waitForTimeout(2200); // 等「示例课表已载入」提示消失，截图里不带 toast
  const cards = await page.locator('#grid .course-card').count();
  ok('07 示例课表渲染 18 门', cards === 18, 'cards=' + cards);
  ok('08 非本周课程置灰', (await page.locator('#grid .course-card.inactive').count()) > 0, 'inactive=' + await page.locator('#grid .course-card.inactive').count());
  if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, 'week-view.png') });

  // 日视图
  await page.locator('#dateBar .day-head').nth(2).click();
  await page.waitForTimeout(350);
  ok('09 切到日视图', await page.locator('#dayView').isVisible());
  const dayCards = await page.locator('#dayScroll .day-card').count();
  ok('10 日视图有课程卡', dayCards > 0, 'cards=' + dayCards);
  if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, 'day-view.png') });

  await page.locator('#viewToggleBtn').click();
  await page.waitForTimeout(300);
  ok('11 切回周视图', await page.locator('#weekView').isVisible());

  // 加课弹层
  await page.locator('#addBtn').click();
  await page.waitForTimeout(350);
  ok('12 加课弹层可打开', await page.locator('#addSheet').isVisible());
  if (WANT_SHOTS) await page.screenshot({ path: path.join(SHOTS, 'add-course.png') });
  await page.locator('#closeAddBtn').click();
  await page.waitForTimeout(300);

  // 导入入口
  ok('13 PDF 导入入口存在', (await page.locator('label.file-btn input[type="file"][data-import]').count()) >= 1);

  // 持久化
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__APP_READY__ === true, { timeout: 20000 }).catch(() => {});
  ok('14 刷新后课程仍在', (await page.locator('#grid .course-card').count()) === 18);
  // PDF 导入链路：用仓库里的合成样本真实走一遍上传 -> 解析 -> 预览
  const fixture = path.join(ROOT, 'tests', 'fixtures', 'sample-schedule.pdf');
  await page.locator('.tab[data-tab="settings"]').click();
  await page.waitForTimeout(200);
  await page.locator('#settingsView input[data-import]').first().setInputFiles(fixture);
  await page.waitForSelector('#previewCard:not([hidden])', { timeout: 30000 });
  const previewRows = await page.locator('#previewList .preview-row').count();
  ok('15 样本 PDF 解析出预览行', previewRows === 10, 'rows=' + previewRows);
  if (WANT_SHOTS) {
    await page.locator('#previewCard').scrollIntoViewIfNeeded();
    await page.waitForTimeout(2600); // 等「正在解析 PDF…」提示淡出
    await page.screenshot({ path: path.join(SHOTS, 'pdf-import.png') });
  }

  const jsErrors = errors.filter((e) => !/ServiceWorker|sw\.js|favicon\.ico/i.test(e));
  ok('16 无 JS 报错', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '));
  ok('17 无 404 资源', missing.length === 0, missing.slice(0, 3).join(' | '));

  await browser.close();
  server.close();

  let pass = 0;
  for (const [s, n, x] of results) { if (s === 'PASS') pass++; console.log(`${s}  ${n}${x ? '  (' + x + ')' : ''}`); }
  console.log(`\n合计 ${pass}/${results.length}`);
  if (WANT_SHOTS) console.log('截图已写入 docs/images/');
  process.exit(pass === results.length ? 0 : 1);
})();
