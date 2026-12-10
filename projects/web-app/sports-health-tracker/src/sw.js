/* Service Worker · 全面健康单文件应用
   作用：把 sports-health.html 缓存下来，让「装到桌面后断网仍能打开」。

   ── 策略（v4.24 修正）──
   · **导航请求（文档本身）→ network-first**：联网时永远用网络上的最新版；
     断网/请求失败才回落到缓存。离线能力一分不减，但不再「永远慢一拍」。
   · **非文档资源 → cache-first + 后台更新**：本应用只有自己一个资源，
     这里保留原有兜底策略，不改变行为。

   ⚠️ 为什么文档请求绝不能 cache-first（真踩过的坑，2026-10-03）
   v4.15~v4.23 本文件对**所有**请求一律 `cache-first + 后台更新`（`return hit || net`）。
   单文件应用里「文档」就是全部内容 —— 于是每次刷新拿到的都是**上一次**缓存下来的那版。
   2026-10-03 在真实 Chromium + 本地 http 上把这件事量化了（给磁盘上的 HTML 打标记，
   浏览器里预先装着旧 cache-first 的 SW，然后再换新版文件）：
     普通刷新第 1 次 → 旧版    普通刷新第 2 次 → 仍是旧版
     普通刷新第 3、4 次 → 仍是旧版
     硬刷新（Cmd+Shift+R）1 次 → 立刻新版
   结论纠正：**不是「刷两次就好」，是普通刷新会一直停在旧版**（旧 SW 的 caches.match
   命中旧副本，且 sw.js 自身走 HTTP 缓存导致 reg.update() 也拉不到新脚本）。
   破坏性在于它与「改了没生效」的所有正常原因长得一模一样：界面毫无变化、控制台不报错、
   磁盘上的文件确实是新的 —— 用户只会得出「你根本没改」的结论，而代码其实早就对了。

   ── 构建号（v4.25 起必须有）──
   应用注册本文件时带构建号：`sw.js?b=v4.25`。网址变了 = 浏览器当全新脚本，
   既绕过 HTTP 缓存也绕过旧 SW 的缓存键，新 SW 必然装上。
   ⚠️ 本常量必须与 sports-health.html 里的 `const BUILD` 保持一致 ——
   应用会 fetch 本文件比对构建号，用来判断「用户手上那版是不是旧的」；
   回归门 validate_sw.js 会断言两边相等，改一边忘另一边会直接报红。 */
const BUILD = "v4.130";
const CACHE = "health-tracker-v4";
const ASSET = "sports-health.html";

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // 单文件应用只有自己一个资源；fetch 失败不应让 install 整体失败
      return c.add(new Request(ASSET, { cache: "reload" })).catch(function () {});
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 只有「2xx 且同源」的响应才值得进缓存。
   缓存一个 404 / 500 / opaque 响应，下次离线会把它当成应用外壳渲染出来 —— 白屏。 */
function isCacheable(res) {
  return !!res && res.ok === true && res.type === "basic";
}

/* 离线且缓存里也没有：必须兜一个**真实 Response**。
   respondWith(undefined) 在浏览器里会直接抛错，反而把「断网」变成「白屏 + 控制台报错」，
   比不装 SW 更糟。 */
function offlineShell() {
  return new Response(
    "<!doctype html><meta charset=utf-8><title>离线</title>" +
    "<body style='font-family:system-ui;padding:2rem;text-align:center'>" +
    "<h1>离线，且尚未缓存应用</h1>" +
    "<p>请在联网状态下打开一次本应用，之后即可离线使用。</p></body>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

self.addEventListener("fetch", function (e) {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* ── 文档请求：网络优先 ──
     联网时用户永远看到最新版；断网才回落到缓存（离线可用性不变）。 */
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        if (isCacheable(res)) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(ASSET, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(ASSET).then(function (hit) {
          return hit || offlineShell();
        });
      })
    );
    return;
  }

  /* ── 其余同源 GET：缓存优先 + 后台更新（保持原行为） ── */
  e.respondWith(
    caches.match(req).then(function (hit) {
      const net = fetch(req).then(function (res) {
        if (isCacheable(res)) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return new Response("", { status: 504, statusText: "Offline" });
      });
      return hit || net;
    })
  );
});

self.addEventListener("message", function (e) {
  if (e.data === "skipWaiting") self.skipWaiting();
});
