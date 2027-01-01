// 没网也能打开。外壳放 IndexedDB，不放 Cache：主站更新时会删掉同域名下不认识的 Cache
// VERSION 由 node kiku/tools/stamp.mjs 写，改了文件不跑它，手机上拿不到新的
const VERSION = 'bfbf4bcfe8';
const SHELL = ['./', 'app.js', 'core.js', 'store.js', 'sync.js', 'player.js', 'copy.js', 'board.js', 'update.js', 'version.js', 'read.js', 'style.css', 'board.css', 'read.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'data/pieces.json', 'data/read.json', 'data/talk.json',
  ...['town', 'i-wen-speak', 'i-ting-listen', 'i-ting-done', 'i-stamp', 'i-flower', 'm-agency', 'm-station', 'm-home', 'i-tower', 'i-dango', 'i-taiyaki', 'i-ramen', 'i-phone', 'i-huahua-speak', 'i-huahua', 'i-huahua-joy', 'i-key'].map((n) => `../art/${n}.webp`)];
const BASE = new URL('./', self.location).href;
const open = () => new Promise((ok, no) => { const r = indexedDB.open('kiku', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let conn = null;
const act = async (mode, f) => { const d = await (conn ??= open()); return new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
const clean = (u) => { const x = new URL(u, BASE); x.search = x.hash = ''; return x.href.replace(/index\.html$/, ''); };
const key = (u) => `${u.includes('/art/') ? 'art' : 'shell/' + VERSION}|${u}`;
const get = async (u) => { const v = await act('readonly', (s) => s.get(key(u))); return v && new Response(v.body, { headers: { 'Content-Type': v.type } }); };
const put = async (u, r) => { const v = { type: r.headers.get('Content-Type') || 'application/octet-stream', body: await r.arrayBuffer() }; await act('readwrite', (s) => s.put(v, key(u))); };
self.addEventListener('install', (e) => e.waitUntil((async () => {
  await Promise.all(SHELL.map(async (p) => { const u = clean(p), r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); await put(u, r); }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await act('readonly', (s) => s.getAllKeys())) if (String(k).startsWith('shell/') && !String(k).startsWith(`shell/${VERSION}|`)) await act('readwrite', (s) => s.delete(k));
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = clean(q.url);
  if (q.method !== 'GET' || new URL(u).origin !== self.location.origin) return;
  const art = u.includes('/art/'); if (!art && !u.startsWith(BASE)) return;
  if (u.includes('/audio/')) return; // 录音由页面自己存
  e.respondWith((async () => {
    // 听力、阅读的内容，对话句数：有网拿最新的，三秒没回来用手里的
    if (/\/data\/(pieces|read|talk)\.json$/.test(u)) {
      const net = fetch(q).then(async (r) => { if (!r.ok) throw 0; await put(u, r.clone()); return r; });
      const old = await get(u); if (!old) return net;
      return Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 3000))]);
    }
    const hit = await get(u).catch(() => null); if (hit) return hit;
    const r = await fetch(q); if (r.ok && art) e.waitUntil(put(u, r.clone())); return r;
  })());
});
