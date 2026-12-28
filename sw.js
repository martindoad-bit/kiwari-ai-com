/* 波波岛日语：App 外壳先缓存，内容优先用新的，录音和配图用过就留着（单句的录音最多 5000 条，整段的和配图最多 800 条）；配图留着的同时在背后看一眼换没换。打开过课程，几组的正文一起留下。「存到手机」的另放一处，不会被挤掉。 */
const VERSION = '5fc25e86f0';
/** 录音用过就一直用存下来的那份。换了录音、文件名没变时，这里加 1，旧的才会丢掉重新读（下面 SAVED 的名字也要一起换）。配图换了不用加：renew() 自己会换 */
const MEDIA_VERSION = 1;
// 录音的仓库名字沿用上一版，已经存在手机里的不用重下
const SHELL = 'k15-shell-' + VERSION, DATA = 'k15-data', MEDIA = 'k14-media-' + MEDIA_VERSION;
/**
 * 用过的留多少，两堆各数各的，各挤各的。单句（audio/items/，一条十几 KB）：对话的单句和课程的声音都在这儿，文件名看不出是谁的。
 * 课程自己就有四千来条，学几个星期就过八百，跟整段的录音、配图数在一起，会把它们全挤掉。五千条装得下整个课程，还给对话的单句留了近一千条，存满了八九十 MB
 */
const MAX_MEDIA = 800, MAX_LINES = 5000;
/** 「存到手机」存下来的（src/offline.ts 写进来，名字两边要一样）。只有用户自己点了才删 */
const SAVED = 'k16-saved';
const FILES = ["./index.html","./mark.svg","./manifest.webmanifest","./assets/AskSheet-C4XXo531.css","./assets/AskSheet-D_fLmlzS.js","./assets/Blossom-BC7S4PKS.js","./assets/Blossom-qIn7X2kZ.css","./assets/Download-Biy-ojFV.css","./assets/Download-C_Gpkl6X.js","./assets/End-CH7bwulj.css","./assets/End-DBX63VB3.js","./assets/Speak-BT-L_y5H.js","./assets/Speak-WOTzIEql.css","./assets/Tap-6RSubYZL.css","./assets/Tap-MtNLoQMe.js","./assets/Tool-DUisUxSI.js","./assets/after-DOWaJhON.js","./assets/ask-B70U-H3k.js","./assets/basics-COpXG2mi.js","./assets/basics-KLoCwTPn.css","./assets/home-CqYWaD-J.js","./assets/homophones-DNSJzUzU.js","./assets/index-CZopxseq.js","./assets/index-Daqg805w.css","./assets/lines-BcOyjqUz.js","./assets/more-tabs-DiNWUM01.js","./assets/more-tabs-_2pgrFsf.css","./assets/more-work-Bafb2bYH.css","./assets/more-work-BxAWcQZt.js","./assets/options-CrHrvQXC.js","./assets/packs-CeUj57EV.js","./assets/packs-DqxcrjpV.css","./assets/rolldown-runtime-DRW34idl.js","./assets/saved-Bc-yczVV.js","./assets/steps-ClscKIvI.js","./assets/trip-D0I2t3NU.js","./assets/trip-DYImOgc2.css","./assets/turn-pick-C1ZxNwu4.js"];
/** 用到才下、下了一直留着的（背景人声）。跟录音放在一起，但是不会被挤掉 */
const LATER = ["./assets/crowd-6-PmKYYmqD.mp3","./assets/crowd-9-DdK6unvb.mp3"];
/** 现在的内容是哪一版（src/content.ts 的 V） */
const CONTENT = '18.0';
const current = (url) => new URL(url).searchParams.get('v') === CONTENT;

// 名字不带版本的（index.html 等）要绕过浏览器自己的缓存去拿，不然刚发布时会把旧页面当成新外壳存下来
const fresh = (f) => new Request(f, { cache: f.includes('/assets/') ? 'default' : 'reload' });
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, DATA, MEDIA, SAVED].includes(k)) await caches.delete(k);
    // 上一版的内容不在这里丢：刚更新完就没网的人，还要靠它打开。同一个文件的新版来了才换掉（keepData），所以一个文件始终只有一份
    const m = await caches.open(MEDIA);
    for (const r of await m.keys()) if (r.url.includes('/assets/') && !LATER.some((f) => r.url.endsWith(f.slice(1)))) await m.delete(r);
    await self.clients.claim();
  })());
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

/** 没存过东西的人不建这个仓库 */
const saved = async (url, how) => (await caches.has(SAVED) ? (await caches.open(SAVED)).match(url, how) : undefined);

/** 打开了前一个，后面几个也留下，都不大：课程翻到下一组、去说三句，长对话放完做题，那时候可能已经没网了 */
const WITH = { course: ['lessons-1', 'lessons-2', 'lessons-3', 'lessons-4', 'lessons-5', 'topics'], long: ['details'] };
const nameOf = (url) => new URL(url).pathname.split('/').pop().replace('.json', '');
/** 新的放好了，再丢同一个文件上一版的 */
async function keepData(c, url, r) { await c.put(url, r); for (const k of await c.keys(url, { ignoreSearch: true })) if (k.url !== url) await c.delete(k); }
/** 已经有的跳过。课程的都齐了，告诉那一页：可以去取接下来两节的声音了（src/offline.ts 的 carry()），学到哪儿只有它知道 */
async function bring(c, url, id) {
  const name = nameOf(url);
  for (const n of WITH[name] || []) {
    const u = url.replace(`/${name}.json`, `/${n}.json`);
    if (await c.match(u) || await saved(u)) continue;
    const r = await fetch(u);
    if (r.ok) await keepData(c, u, r);
  }
  if (name === 'course') { const page = await self.clients.get(id); if (page) page.postMessage('course'); }
}

async function dataFirst(req, event) {
  const c = await caches.open(DATA), url = req.url;
  // 拿到了就存下，哪怕慢得等不及、已经先给了存着的
  const ask = () => { const got = fetch(req); event.waitUntil(got.then(async (r) => { if (r.ok && current(url)) { await keepData(c, url, r.clone()); await bring(c, url, event.clientId); } }).catch(() => {})); return got; };
  const first = ask();
  try { return await timeout(first, 4000); } catch (err) {
    // 存到手机的内容可能是上一版的，网址里的版本号不用一样
    const hit = await c.match(req) || await saved(url) || await saved(url, { ignoreSearch: true });
    if (hit) return hit;
    const more = err.message === 'timeout' ? first : ask(), old = await c.match(url, { ignoreSearch: true });
    // 更新以后还没再打开过的，只有上一版的：再等一下网，真没有才给它
    return old ? timeout(more, 4000).catch(() => old) : more;
  }
}

/** 两堆各留各的，多出来的挤掉最早存的 */
async function cut(c) {
  const keys = (await c.keys()).filter((k) => !k.url.includes('/assets/')), line = (k) => k.url.includes('/audio/items/');
  for (const [xs, most] of [[keys.filter((k) => !line(k)), MAX_MEDIA], [keys.filter(line), MAX_LINES]]) for (const k of xs.slice(0, Math.max(0, xs.length - most))) await c.delete(k);
}
/** 一节课几十条一起来：正在数的时候又来的，合成一次数，不一条数一遍几千个 */
let cutting = Promise.resolve(), next = null;
const trim = (c) => (next ??= cutting = cutting.then(() => { next = null; return cut(c); }).catch(() => {}));

/** Safari 放录音一定带 Range，缓存里存整份，要哪段切哪段 */
async function media(req, event) {
  const c = await caches.open(MEDIA), url = req.url, range = req.headers.get('range');
  let full = await saved(url) || await c.match(url);
  if (!full) {
    const r = await fetch(url);
    if (r.status !== 200) return r;
    event.waitUntil((async () => {
      await c.put(url, r.clone());
      await trim(c);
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
  else if (/\/content\/.*\.json$/.test(u.pathname)) e.respondWith(dataFirst(e.request, e));
  else e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
