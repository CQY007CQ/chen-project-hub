/**
 * 界面回归：用无头浏览器逐关打开 450 关的第 1 程，检查章节头是否被 HUD 压住、
 * 有没有横向溢出、四个选项是否落在画布内。
 *
 * 需要 Playwright（只在本机手动跑，不进 CI，也不写入 package.json 依赖）：
 *   npm i -D playwright && npx playwright install chromium
 *   node tests/ui-regression.js
 * 找不到 Playwright 时打印提示并以 0 退出，不阻塞其它测试。
 */
const path = require("path");
const fs = require("fs");

const HTML = path.join(__dirname, "..", "src", "changzheng-faith-road.html");
const VIEWPORTS = [
  { w: 360, h: 640, name: "360x640" },
  { w: 375, h: 667, name: "375x667" },
  { w: 390, h: 844, name: "390x844" },
  { w: 414, h: 896, name: "414x896" },
  { w: 844, h: 390, name: "844x390" }
];

function loadPlaywright() {
  const roots = ["playwright", process.env.PLAYWRIGHT_MODULE || ""].filter(Boolean);
  for (const r of roots) {
    try {
      return require(r);
    } catch (e) {}
  }
  return null;
}

(async () => {
  const pw = loadPlaywright();
  if (!pw) {
    console.log("未找到 Playwright，跳过界面回归。安装方式：npm i -D playwright && npx playwright install chromium");
    process.exit(0);
  }
  if (!fs.existsSync(HTML)) {
    console.error("找不到游戏本体：" + HTML);
    process.exit(1);
  }

  const browser = await pw.chromium.launch();
  const url = "file://" + encodeURI(HTML) + "?probe=1";
  let total = 0,
    bad = 0;
  const details = [];

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    await page.goto(url, { waitUntil: "load", timeout: 180000 });
    await page.waitForFunction(() => window.__probe && window.__probe.levels, null, { timeout: 120000 });
    const ids = await page.evaluate(() => window.__probe.levels.slice());
    let pass = 0,
      fail = 0;
    for (const id of ids) {
      const r = await page.evaluate((lv) => {
        try {
          window.__probe.stopVN();
          window.__probe.lvStart(lv, 0);
          window.__probe.go(lv);
        } catch (e) {
          return { err: String(e && e.message || e) };
        }
        const sc = document.querySelector(".screen.active");
        if (!sc) return { err: "没有前台屏幕" };
        const tag = sc.querySelector(":scope > .chapter-tag");
        const faith = document.querySelector(".faith-wrap");
        const tagTop = tag ? Math.round(tag.getBoundingClientRect().top) : null;
        const tagBottom = tag ? Math.round(tag.getBoundingClientRect().bottom) : null;
        const fb = faith ? Math.round(faith.getBoundingClientRect().bottom) : 0;
        const choices = [...sc.querySelectorAll(".choice")];
        const srect = sc.getBoundingClientRect();
        const out = choices.filter(c => {
          const b = c.getBoundingClientRect();
          return b.width > srect.width + 1 || b.right > srect.right + 1 || b.left < srect.left - 1;
        }).length;
        /* 背景画布按设计会往外出血，不能拿 scrollWidth 判溢出；
           只看真正的文字块（章节头、正文、选项）有没有超出屏幕右边界。 */
        const textOut = [...sc.querySelectorAll(".chapter-tag,.chapter-name,.chapter-date,.narrative,.choices")].filter(e => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.right > innerWidth + 1;
        }).length;
        const docOver = document.documentElement.scrollWidth > innerWidth + 1;
        return {
          tagTop, tagBottom, fb,
          hOver: docOver || textOut > 0,
          out,
          n: choices.length
        };
      }, id);

      total++;
      if (r.err) {
        fail++;
        details.push(vp.name + " " + id + " 渲染报错：" + r.err);
        continue;
      }
      const problems = [];
      if (r.tagTop !== null && r.tagTop < r.fb - 1) problems.push("章节头压住 HUD（tag top " + r.tagTop + " < " + r.fb + "）");
      if (r.tagBottom !== null && r.tagBottom > vp.h) problems.push("章节头超出画布（bottom " + r.tagBottom + "）");
      if (r.hOver) problems.push("横向溢出");
      if (r.out > 0) problems.push(r.out + " 个选项越界");
      if (r.n < 2) problems.push("选项数 " + r.n);
      if (problems.length) {
        fail++;
        details.push(vp.name + " " + id + "：" + problems.join("；"));
      } else {
        pass++;
      }
    }
    bad += fail;
    console.log(vp.name + "  通过 " + pass + " / " + ids.length + (fail ? "，失败 " + fail : ""));
    await page.close();
  }

  /* 洗牌记忆：同一程重复渲染拿同一份顺序；state.shuf 里已有的顺序会被直接采用。
     第二条用「倒序」当标记，模拟读档后重进这一程。 */
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  await page.waitForFunction(() => window.__probe && window.__probe.levels, null, { timeout: 120000 });
  const shuffle = await page.evaluate(() => {
    const pr = window.__probe;
    /* 选项文本开头是「壹贰叁肆」，按位置重排，比对时先去掉这个标号 */
    const read = () => [...document.querySelectorAll(".screen.active .choice")].map(e => e.textContent.replace(/^[壹贰叁肆]/, ""));
    pr.stopVN(); pr.lvStart("n63", 0); pr.go("n63");
    const a = read();
    pr.lvStart("n63", 0); pr.go("n63");
    const b = read();
    pr.state.shuf["n63#0"] = [0, 1, 2, 3];
    pr.lvStart("n63", 0); pr.go("n63");
    const base = read();
    pr.state.shuf["n63#0"] = [3, 2, 1, 0];
    pr.lvStart("n63", 0); pr.go("n63");
    const c = read();
    return {
      same: a.length === b.length && a.every((x, i) => x === b[i]),
      applied: base.length === c.length && base.every((x, i) => x === c[c.length - 1 - i])
    };
  });
  await page.close();
  total += 2;
  if (!shuffle.same) { bad++; details.push("洗牌：同一程两次渲染顺序不一致"); }
  if (!shuffle.applied) { bad++; details.push("洗牌：state.shuf 里记下的顺序没有被采用"); }
  console.log("洗牌记忆  " + (shuffle.same && shuffle.applied ? "通过 2 / 2" : "有失败"));

  await browser.close();
  if (bad) {
    console.log("\n失败明细：");
    details.slice(0, 40).forEach(d => console.log("  - " + d));
    if (details.length > 40) console.log("  …… 共 " + details.length + " 条");
    console.log("\n结果：检查 " + total + " 次，失败 " + bad + " 次");
    process.exit(1);
  }
  console.log("\n结果：检查 " + total + " 次，失败 0 次");
})();
