/* 晨的课表 Service Worker：应用外壳缓存优先，保证桌面图标秒开；导入依赖按需缓存 */
const PARAMS = new URL(self.location.href).searchParams;
const SHARE = PARAMS.get('sharecode');
const VERSION = '41';
const CACHE = 'super-schedule-v' + VERSION;

function href(path, versioned) {
  const u = new URL(path, self.location.href);
  if (SHARE) u.searchParams.set('sharecode', SHARE);
  if (versioned) u.searchParams.set('v', VERSION);
  return u.href;
}

// 导航地址本身不带 v，单独加入预缓存；带 v 的资源升级后自然换新 URL。
const NAV = href('./', false);
const SHELL = [
  NAV,
  href('./styles.css', true),
  href('./app.js', true),
  href('./manifest.json', true),
  href('./icon-192.png', true),
  href('./apple-touch-icon.png', true)
];

function isShell(url) {
  const p = url.pathname.replace(/^\/+/, '');
  return p === '' || p === 'index.html' ||
    p === 'styles.css' || p === 'app.js' || p === 'manifest.json' ||
    p === 'icon-192.png' || p === 'apple-touch-icon.png';
}

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
  }
  return res;
}

/* 页面导航：网络优先，1.5 秒拿不到再回退缓存。
   这样每次打开都能拿到最新 HTML，不会像缓存优先那样一直停在旧版；
   弱网/断网时立刻返回缓存，秒开体验保留。 */
async function networkFirstNav(req) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    let res;
    try {
      res = await fetch(req, { signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
    if (!res || !res.ok) throw new Error('bad status');
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(NAV, copy)).catch(() => {});
    return res;
  } catch (e) {
    // 回退顺序：同 URL → 跨版本的外壳（忽略 query，避免新缓存还没写就白屏）→ 直接走网络
    return (await caches.match(req))
      || (await caches.match(NAV))
      || (await caches.match(NAV, { ignoreSearch: true }))
      || fetch(req);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // 逐个缓存并核对结果：外壳（HTML/CSS/JS）必须落地，否则桌面图标打开会白屏
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
      const keys = await cache.keys();
      const ok = keys.some((r) => /\/?$|index\.html/.test(new URL(r.url).pathname));
      if (!ok && NAV) await cache.add(NAV).catch(() => {});
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 打开页面（导航请求）一律先问服务器，保证微信里也能拿到最新版本
  if (req.mode === 'navigate') {
    event.respondWith(networkFirstNav(req));
    return;
  }

  // version.json 是版本探针，必须每次问服务器：走缓存会让「检测到新版本」永远失效
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(
      fetch(url.href, { cache: 'no-store' }).catch(() =>
        new Response('{"v":"0"}', { headers: { 'Content-Type': 'application/json' } }))
    );
    return;
  }

  // 网关要求所有静态资源带 sharecode：这里统一补齐。
  // PDF/OCR 是在用到时才按需请求的，且 Tesseract 会在目录地址后直接拼文件名，
  // 无法在页面里加 query，只能由 SW 在请求层补，否则懒加载资源一律 403。
  if (SHARE && !url.searchParams.has('sharecode')) {
    url.searchParams.set('sharecode', SHARE);
    const fixed = new Request(url.href, {
      method: 'GET',
      headers: req.headers,
      mode: 'same-origin',
      credentials: 'same-origin',
      redirect: 'follow'
    });
    event.respondWith(cacheFirst(fixed));
    return;
  }

  if (isShell(url)) {
    event.respondWith(
      cacheFirst(req).catch(async () => (await caches.match(NAV)) || Response.error())
    );
    return;
  }

  // PDF / OCR 资源体积大，按需加载后再缓存，不占用首屏带宽。
  event.respondWith(cacheFirst(req));
});
