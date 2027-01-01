// 【系统：离线】没网也能打开；有网的时候，每次打开都是最新的。
// 网上有哪一版、每个文件该是什么内容，写在 files.json 里（node kiku/tools/stamp.mjs 生成）。每个文件核对过内容才收，齐了才整版换上：
// 刚发布那几分钟，网上的文件有新有旧，不核对就会把旧的当成新的存下来，以后一直说「已经是最新版」。
// 东西放 IndexedDB，不放 Cache：主站更新时会删掉同域名下不认识的 Cache
const VERSION = '2'; // 这个文件自己的版本，平时不动。1 月 1 日 22 点以前的老版本靠这一行认出有新的，别删
const BASE = new URL('./', self.location).href, NOW = 'shell|now', NEXT = 'shell|next';
/** 打开的时候最多等多久（毫秒）：问一句有没有新的；有新的，一共等到把它下齐。等不到就先开手里的，背后接着下 */
const WAIT = { ask: 2500, all: 9000 };
const open = () => new Promise((ok, no) => { const r = indexedDB.open('kiku', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => { r.result.onclose = () => { conn = null; }; ok(r.result); }; r.onerror = () => no(r.error); });
let conn = null;
/** iPhone 上连着的库会自己断，断了重开一次 */
const act = async (mode, f, once) => { try { const d = await (conn ??= open()); return await new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } catch (e) { conn = null; if (once) throw e; return act(mode, f, true); } };
const get = (k) => act('readonly', (s) => s.get(k)), put = (k, v) => act('readwrite', (s) => s.put(v, k)), drop = (k) => act('readwrite', (s) => s.delete(k));
const give = (v) => v && new Response(v.body, { headers: { 'Content-Type': v.type } }), pack = async (r) => ({ type: r.headers.get('Content-Type') || 'application/octet-stream', body: await r.arrayBuffer() });
const fileKey = (p, h) => `file|${p}|${h}`, artKey = (n) => 'art|' + new URL(`../art/${n}.webp`, BASE).href, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const sum = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);

/** 阅读改版以前的版本存的阅读录音，跟听力的放在一起，就是这 67 条。stock.js 里也有一份，平时由它收拾 */
const OLD = /^audio\/R(0[1-7]|[2-6]-(0[1-9]|1[0-2]))$/;
let making = null;
/** 手机满了，新版放不进来：删几条阅读的录音腾地方，以后会自己再下载。先删老版本存的，再删现在存的。听力的不动 */
const room = () => (making ??= (async () => { const ks = (await act('readonly', (s) => s.getAllKeys())).map(String), old = ks.filter((k) => OLD.test(k)), out = old.length ? old : ks.filter((k) => k.startsWith('read/')).slice(-5); if (!out.length) throw new Error('满了'); for (const k of out) await drop(k); await sleep(1000); })().finally(() => { making = null; }));
/** 换新版要用的，写不进去就腾了地方再写。地方要过一会儿才真的空出来，所以多试几次 */
const keep = async (k, v) => { for (let i = 0; ; i++) try { return await put(k, v); } catch (e) { if (i > 3 || !/Quota|Unknown/.test(e?.name)) throw e; await room(); } };

/** 拿一个文件，内容对得上才要。对不上，换个网址再拿一次；还不对，就是网上还没换齐 */
async function grab(p, h) {
  for (const q of [h, `${h}-${Date.now().toString(36)}`]) { const r = await fetch(`${BASE}${p}?v=${q}`, { cache: 'reload' }); if (!r.ok) throw new Error(p); const v = await pack(r); if (await sum(v.body) === h) return v; }
  throw new Error(`还没换齐：${p}`);
}
/** 内容（对话、故事）随时会换，不跟着版本走：页面要的时候先拿网上的，这里只管手里总有一份 */
async function stockData(m) {
  await Promise.all(Object.entries(m.data).map(async ([p, h]) => { const had = await get('data|' + p); if (had && (!h || had.h === h)) return; try { const r = await fetch(`${BASE}${p}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); const v = await pack(r); await keep('data|' + p, { ...v, h: await sum(v.body) }); } catch (e) { if (!had) throw e; } }));
}
/** 图少一张不要紧，页面自己会再去拿。不为它耽误换新版 */
async function stockArt(m) { const have = new Set(await act('readonly', (s) => s.getAllKeys())); for (const n of m.art) if (!have.has(artKey(n))) try { const r = await fetch(`../art/${n}.webp`); if (r.ok) await put(artKey(n), await pack(r)); } catch { /* 下次再说 */ } }

let busy = null, asked = false, sweeping = null;
/** 去网上看一眼。有新的：下齐、核对、放好，等下一次打开换上。回网上那一版是哪一版；没连上、没换齐就抛错 */
const look = () => (busy ??= (async () => {
  asked = false; const r = await fetch(`${BASE}files.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('files.json'); const m = await r.json(), now = await get(NOW); asked = true;
  // 刚换上新的，又看到更早的一版：是网上还没换齐，不往回换。过了二十分钟还是它，才是真的退回去了
  if (now && (now.version === m.version || (m.at < now.at && Date.now() - now.got < 1200000))) return now;
  if ((await get(NEXT))?.version !== m.version) {
    await sweeping;
    await Promise.all(Object.entries(m.files).map(async ([p, h]) => { if (!(await get(fileKey(p, h)))) await keep(fileKey(p, h), await grab(p, h)); }));
    await stockData(m); await keep(NEXT, m);
  }
  return m;
})().finally(() => { busy = null; }));
/** 放好的那一版换上。只在打开页面的那一下换，所以一个页面里的文件总是同一版 */
async function turn() { const m = await get(NEXT); if (!m) return get(NOW); const now = { ...m, got: Date.now() }; await put(NOW, now); await drop(NEXT); return now; }
/** 用不着的旧文件丢掉，录音和图不动。正在下新的就先不丢：刚下好、还没登记的会被当成没用的 */
const tidy = () => (busy ? Promise.resolve() : (sweeping ??= sweep().catch(() => {}).finally(() => { sweeping = null; }))).then(async () => { const now = await get(NOW); if (now) await stockArt(now); });
async function sweep() {
  const [now, next] = [await get(NOW), await get(NEXT)], used = new Set([now, next].flatMap((m) => (m ? Object.entries(m.files).map(([p, h]) => fileKey(p, h)) : [])));
  const all = await act('readonly', (s) => s.getAllKeys()), lump = all.find((k) => /^shell\/.*\/data\/read\.json$/.test(k));
  // 老版本的书全在这一份里：换个名字留下，stock.js 拆成一本一本，换上新版正好没网也能接着读
  if (lump && !all.includes('data|data/read.json')) await put('data|data/read.json', await get(lump)).catch(() => {});
  for (const k of all) if (/^(file\||shell\/)/.test(k) && !used.has(k)) await drop(k);
}
async function page(e) {
  const had = await get(NOW).catch(() => null);
  if (!had || navigator.onLine !== false) { const c = look().catch(() => {}); e.waitUntil(c); await Promise.race([c, sleep(WAIT.ask)]); if (busy && (asked || !had)) await Promise.race([c, sleep(WAIT.all - WAIT.ask)]); }
  const m = await turn().catch(() => had), v = m && await get(fileKey('index.html', m.files['index.html'])).catch(() => null); e.waitUntil(tidy().catch(() => {}));
  return give(v) || fetch(e.request);
}
self.addEventListener('install', (e) => e.waitUntil((async () => { await look(); if (!(await get(NOW))) await turn(); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); e.waitUntil(tidy().catch(() => {})); });
/** 页面来问：网上是哪一版。有新的，答的时候已经放好了，它重新载入就是新的 */
self.addEventListener('message', (e) => { const to = e.ports[0]; if (e.data?.do === 'look' && to) e.waitUntil(look().then((m) => to.postMessage({ version: m.version }), () => to.postMessage({}))); });
self.addEventListener('fetch', (e) => {
  const q = e.request, x = new URL(q.url); if (q.method !== 'GET' || x.origin !== self.location.origin) return; x.search = x.hash = '';
  const art = x.pathname.includes('/art/'), p = x.href.startsWith(BASE) ? x.href.slice(BASE.length) : null; if (!art && p === null) return;
  if (p?.startsWith('audio/')) return; // 录音由页面自己存
  if (p === '' || p === 'index.html') { if (q.mode === 'navigate') e.respondWith(page(e)); return; }
  e.respondWith((async () => {
    if (art) { const hit = await get('art|' + x.href).catch(() => null); if (hit) return give(hit); const r = await fetch(q); if (r.ok) { const c = r.clone(); e.waitUntil(pack(c).then((v) => put('art|' + x.href, v)).catch(() => {})); } return r; }
    // 内容：有网拿最新的，三秒没回来用手里的
    if (/^data\/[\w-]+\.json$/.test(p)) {
      const old = await get('data|' + p).catch(() => null), net = fetch(q).then(async (r) => { if (!r.ok) throw new Error(p); const v = await pack(r.clone()); await put('data|' + p, { ...v, h: await sum(v.body) }).catch(() => {}); return r; }); if (!old) return net;
      return Promise.race([net.catch(() => give(old)), sleep(3000).then(() => give(old))]);
    }
    const h = (await get(NOW).catch(() => null))?.files[p], v = h && await get(fileKey(p, h)).catch(() => null); return give(v) || fetch(q);
  })());
});
