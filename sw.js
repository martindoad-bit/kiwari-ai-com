/* Kiwari V15：App 外壳先缓存，内容优先用新的，录音和配图用过就留着（最多 800 条）。 */
const VERSION = '36d3459578';
/** 录音和配图用过就一直用存下来的那份。换了录音或配图、文件名没变时，这里加 1，旧的才会丢掉重新读 */
const MEDIA_VERSION = 1;
// 录音的仓库名字沿用上一版，已经存在手机里的不用重下
const SHELL = 'k15-shell-' + VERSION, DATA = 'k15-data', MEDIA = 'k14-media-' + MEDIA_VERSION, MAX_MEDIA = 800;
const FILES = ["./index.html","./mark.svg","./manifest.webmanifest","./assets/crowd-6-PmKYYmqD.mp3","./assets/crowd-9-DdK6unvb.mp3","./assets/index-B1l1fPqH.css","./assets/index-BmBDfVcS.js"];

// 名字不带版本的（index.html 等）要绕过浏览器自己的缓存去拿，不然刚发布时会把旧页面当成新外壳存下来
const fresh = (f) => new Request(f, { cache: f.includes('/assets/') ? 'default' : 'reload' });
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, DATA, MEDIA].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

async function dataFirst(req) {
  const c = await caches.open(DATA);
  try {
    const r = await timeout(fetch(req), 4000);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (err) {
    const hit = await c.match(req);
    if (hit) return hit;
    return fetch(req);
  }
}

/** Safari 放录音一定带 Range，缓存里存整份，要哪段切哪段 */
async function media(req, event) {
  const c = await caches.open(MEDIA), url = req.url, range = req.headers.get('range');
  let full = await c.match(url);
  if (!full) {
    const r = await fetch(url);
    if (r.status !== 200) return r;
    event.waitUntil((async () => {
      await c.put(url, r.clone());
      const keys = await c.keys();
      for (const k of keys.slice(0, Math.max(0, keys.length - MAX_MEDIA))) await c.delete(k);
    })());
    full = r.clone();
  }
  if (!range) return full;
  const m = /bytes=(\d+)-(\d*)/.exec(range), buf = await full.arrayBuffer();
  if (!m) return new Response(buf, { headers: full.headers });
  const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  if (a >= buf.byteLength) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(a, b + 1), { status: 206, headers: { 'Content-Type': full.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${a}-${b}/${buf.byteLength}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    // no-cache：每次问一下有没有新版。旧页面要的脚本发布后就没有了，拿到旧页面会白屏
    e.respondWith(timeout(fetch(e.request.url, { cache: 'no-cache', redirect: 'manual' }), 4000).catch(() => caches.match(new URL('./index.html', registration.scope).href).then((r) => r || fetch(e.request))));
  } else if (/\.(mp3|webp)$/.test(u.pathname)) e.respondWith(media(e.request, e));
  else if (/\/content\/.*\.json$/.test(u.pathname)) e.respondWith(dataFirst(e.request));
  else e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
