/* 波波岛日语：App 外壳先缓存，内容优先用新的，录音和配图用过就留着（最多 800 条）；配图留着的同时在背后看一眼换没换。「存到手机」的另放一处，不会被挤掉。 */
const VERSION = '5332b336b4';
/** 录音用过就一直用存下来的那份。换了录音、文件名没变时，这里加 1，旧的才会丢掉重新读（下面 SAVED 的名字也要一起换）。配图换了不用加：renew() 自己会换 */
const MEDIA_VERSION = 1;
// 录音的仓库名字沿用上一版，已经存在手机里的不用重下
const SHELL = 'k15-shell-' + VERSION, DATA = 'k15-data', MEDIA = 'k14-media-' + MEDIA_VERSION, MAX_MEDIA = 800;
/** 「存到手机」存下来的（src/offline.ts 写进来，名字两边要一样）。只有用户自己点了才删 */
const SAVED = 'k16-saved';
const FILES = ["./index.html","./mark.svg","./manifest.webmanifest","./assets/End-DppDXW0L.css","./assets/End-P16ZRkfT.js","./assets/after-BVdc57tH.js","./assets/homophones-DNSJzUzU.js","./assets/index-Bfx-2BC9.js","./assets/index-h72LlYY7.css","./assets/more-tabs-CfPOMM8k.js","./assets/more-tabs-oYMS2rfu.css","./assets/more-work-BbZ5BRkr.js","./assets/more-work-CUkz7MIj.css"];
/** 用到才下、下了一直留着的（背景人声）。跟录音放在一起，但是不会被挤掉 */
const LATER = ["./assets/crowd-6-PmKYYmqD.mp3","./assets/crowd-9-DdK6unvb.mp3"];
/** 现在的内容是哪一版（src/content.ts 的 V） */
const CONTENT = '17.2';
const current = (url) => new URL(url).searchParams.get('v') === CONTENT;

// 名字不带版本的（index.html 等）要绕过浏览器自己的缓存去拿，不然刚发布时会把旧页面当成新外壳存下来
const fresh = (f) => new Request(f, { cache: f.includes('/assets/') ? 'default' : 'reload' });
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, DATA, MEDIA, SAVED].includes(k)) await caches.delete(k);
    // 上几版的内容（?v= 不一样）没人会再读，占着地方
    const data = await caches.open(DATA);
    for (const r of await data.keys()) if (!current(r.url)) await data.delete(r);
    const m = await caches.open(MEDIA);
    for (const r of await m.keys()) if (r.url.includes('/assets/') && !LATER.some((f) => r.url.endsWith(f.slice(1)))) await m.delete(r);
    await self.clients.claim();
  })());
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

/** 没存过东西的人不建这个仓库 */
const saved = async (url, how) => (await caches.has(SAVED) ? (await caches.open(SAVED)).match(url, how) : undefined);

async function dataFirst(req) {
  const c = await caches.open(DATA);
  try {
    const r = await timeout(fetch(req), 4000);
    if (r.ok && current(req.url)) c.put(req, r.clone());
    return r;
  } catch (err) {
    // 存到手机的内容可能是上一版的，网址里的版本号不用一样
    const hit = await c.match(req) || await saved(req.url) || await saved(req.url, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(req);
  }
}

/** Safari 放录音一定带 Range，缓存里存整份，要哪段切哪段 */
async function media(req, event) {
  const c = await caches.open(MEDIA), url = req.url, range = req.headers.get('range');
  let full = await saved(url) || await c.match(url);
  if (!full) {
    const r = await fetch(url);
    if (r.status !== 200) return r;
    event.waitUntil((async () => {
      await c.put(url, r.clone());
      const keys = (await c.keys()).filter((k) => !k.url.includes('/assets/'));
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

/** 两份是不是一模一样 */
const same = (a, b) => { const x = new Uint8Array(a), y = new Uint8Array(b); if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
/**
 * 配图用同一个名字换了，不用改上面的版本号：存着的那份照样先给（还是 media()，没变），另外在背后去网上看一眼，
 * 不一样了就换掉存着的那份，下一次看到的就是新的。网上没有了、回来的不是图：存着的不动。
 * 它存在哪个仓库就换进哪个仓库（「存到手机」的先给，所以先看它），不会多出一份。还没存过的不归这里管，media() 头一回取的时候会存。
 * 网不通回 false
 */
async function check(url) {
  try {
    let c = await caches.has(SAVED) ? await caches.open(SAVED) : null;
    if (!c || !(await c.match(url))) { c = await caches.open(MEDIA); if (!(await c.match(url))) return true; }
    const r = await timeout(fetch(url), 8000);
    if (r.status !== 200 || !/^image\//i.test(r.headers.get('Content-Type') || '')) return true;
    const buf = await r.clone().arrayBuffer(), old = await c.match(url);
    // 就在这会儿被删了（用户删了下载的、满了被挤掉）：不放回去
    if (!old || same(buf, await old.arrayBuffer())) return true;
    await c.put(url, r);
    return true;
  } catch (err) { return false; }
}
/** 等着看的图。一张一张来：一页几十张一起要的时候，背后只有一张在看，不跟前面抢。网不通，剩下的这一回就不看了 */
const todo = new Set();
let looking = null;
async function lookAll() { for (const u of todo) { todo.delete(u); if (!(await check(u))) todo.clear(); } }
const lookedAll = () => { looking = null; };
const renew = (url) => { todo.add(url); if (!looking) looking = lookAll().then(lookedAll, lookedAll); return looking; };

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // 带 X-Save 的是「存到手机」自己在取，让它直接去网上拿
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('x-save')) return;
  // 配图：下面照旧走 media()，另外在背后看一眼换没换。录音不看
  if (/\.(webp|avif)$/.test(u.pathname)) e.waitUntil(renew(e.request.url));
  if (e.request.mode === 'navigate') {
    // no-cache：每次问一下有没有新版。旧页面要的脚本发布后就没有了，拿到旧页面会白屏
    e.respondWith(timeout(fetch(e.request.url, { cache: 'no-cache', redirect: 'manual' }), 4000).catch(() => caches.match(new URL('./index.html', registration.scope).href).then((r) => r || fetch(e.request))));
  } else if (/\.(mp3|webp|avif)$/.test(u.pathname)) e.respondWith(media(e.request, e));
  else if (/\/content\/.*\.json$/.test(u.pathname)) e.respondWith(dataFirst(e.request));
  else e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
