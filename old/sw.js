/* 波波岛日语：App 外壳先缓存；单词、句子、话题、变形的内容跟着外壳一起留下，别的内容看过就留着，留着的先给、背后取新的；录音和配图用过就留着（单句的录音最多 7500 条，整段的和配图最多 800 条）；配图留着的同时在背后看一眼换没换。「存到手机」的另放一处，不会被挤掉。云的请求一样都不碰。 */
const VERSION = '7c771eb545';
/** 录音用过就一直用存下来的那份。换了录音、文件名没变时，这里加 1，旧的才会丢掉重新读（下面 SAVED 的名字也要一起换）。配图换了不用加：renew() 自己会换 */
const MEDIA_VERSION = 1;
// 录音的仓库名字沿用上一版，已经存在手机里的不用重下
const SHELL = 'k15-shell-' + VERSION, DATA = 'k15-data', MEDIA = 'k14-media-' + MEDIA_VERSION;
/**
 * 用过的留多少，两堆各数各的，各挤各的。单句（audio/items/，一条十来 KB）：对话的单句，单词、句子、话题、变形的声音都在这儿，文件名看不出是谁的。
 * 单词、句子、话题、变形加起来六千四百来条，学几个星期就过八百，跟整段的录音、配图数在一起，会把它们全挤掉。七千五百条全装得下，还给对话的单句留了一千条，存满了七八十 MB
 */
const MAX_MEDIA = 800, MAX_LINES = 7500;
/** 「存到手机」存下来的（src/offline.ts 写进来，名字两边要一样）。只有用户自己点了才删 */
const SAVED = 'k16-saved';
const FILES = ["./index.html","./mark.svg","./manifest.webmanifest","./assets/AskSheet-C4XXo531.css","./assets/AskSheet-CkEtlde3.js","./assets/End-BQXqInxW.css","./assets/End-Cu2MXfWq.js","./assets/Run-1r03XwS5.css","./assets/Run-BOyWtezn.js","./assets/Speak-ByrIcF1v.css","./assets/Speak-C7zNvXIF.js","./assets/after-Dt8aBF3s.js","./assets/cloud-D6hu09cr.js","./assets/detail-rYuiy0Fj.js","./assets/homophones-DNSJzUzU.js","./assets/index-CXkZDCPb.css","./assets/index-CtsCHe_a.js","./assets/info-Bh0zbM2X.js","./assets/message-circle-CrbDBE3p.js","./assets/messages-square-BUaHg08U.js","./assets/more-tabs-Bo5ojYC8.css","./assets/more-tabs-Cb_ACtaY.js","./assets/more-work-CFKBjRpa.css","./assets/more-work-CqOGi6HC.js","./assets/pages-B01q-aEq.css","./assets/pages-BfeOa88K.js","./assets/pages-CMWAYcEe.css","./assets/pages-CpvN0uib.js","./assets/pages-DAtW8Z1u.css","./assets/pages-DJrnjIbg.css","./assets/pages-DnRddMYX.js","./assets/pages-Dx4dD-jO.js","./assets/parts-Cj7Ye-An.js","./assets/parts-VKrIWzSJ.css","./assets/quiet-DBenG1vt.css","./assets/quiet-DSFsDhPj.js","./assets/sound-D9WbA6Bn.js","./assets/steps-_4bDsXBu.js","./assets/turn-pick-DtcdY6lB.js","./assets/volume-x-C9Gc-Zwu.js"];
/** 用到才下、下了一直留着的（背景人声）。跟录音放在一起，但是不会被挤掉 */
const LATER = ["./assets/crowd-6-PmKYYmqD.mp3","./assets/crowd-9-DdK6unvb.mp3"];
/** 现在的内容是哪一版（src/content.ts 的 V） */
const CONTENT = '19.2';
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

/** 天天要用的四样，压缩以后一共四百五十来 KB：点没点开过，都留在手机里，地铁里头一回点也打得开 */
const DAILY = ['vocab', 'phrases', 'topics', 'forms'];
/** 拿掉了的课程，以前留下的正文 */
const GONE = /\/content\/(course|lessons-\d)\.json/;
/** 听过长对话的，放完要做的题也留下：那时候可能已经没网了 */
const WITH = { long: ['details'] };
const nameOf = (url) => new URL(url).pathname.split('/').pop().replace('.json', '');
/** 新的放好了，再丢同一个文件上一版的 */
async function keepData(c, url, r) { await c.put(url, r); for (const k of await c.keys(url, { ignoreSearch: true })) if (k.url !== url) await c.delete(k); }
/** 页面自己正在取的：不再取一份 */
const coming = new Set();
/** 已经有的跳过。有一个没取到，后面的不取了，下回再接着 */
async function fill(c, urls) {
  for (const u of urls) {
    if (coming.has(u) || await c.match(u) || await saved(u)) continue;
    const r = await fetch(u);
    if (r.ok) await keepData(c, u, r);
  }
}
/** 天天要用的齐了没有。一回只有一个在取；齐了就不再看，直到浏览器把这里关掉重开。齐了才丢课程的正文 */
let stocked = null;
const stock = (c) => (stocked ??= (async () => {
  const urls = DAILY.map((n) => new URL(`../content/${n}.json?v=${CONTENT}`, registration.scope).href);
  await fill(c, urls);
  for (const u of urls) if (!(await c.match(u) || await saved(u))) throw new Error(u);
  for (const k of await c.keys()) if (GONE.test(k.url)) await c.delete(k);
})().catch(() => { stocked = null; }));

/**
 * 有信号、连不过来的地方（隧道里）：等到头也没有回音的，记下是什么时候，半分钟以内再要别的，少等一会儿。
 * 听后回答一轮要去十几件事里找题，一件一件等到头，要转一分多钟。等的是回音，不是下完：慢归慢、下得动的不受影响
 */
let silent = 0;
const patience = (ms) => (Date.now() - silent < 30000 ? 1500 : ms);
/**
 * 网址里带着版本号，版本号一样就是同一份：留着的先给，不等网；背后照样去取一回，真换了，下次打开就是新的。
 * 只有上一版的，先等新的，等不及了才给上一版的；一份都没有的，多等一会儿，还没有回音就算没网，页面上有「再试一次」（背后接着取，取到了照样存）
 */
async function dataFirst(req, event) {
  const c = await caches.open(DATA), url = req.url;
  // 拿到了就存下，哪怕慢得等不及、已经先给了存着的
  const ask = () => {
    coming.add(url);
    const got = fetch(req);
    event.waitUntil(got.then(async (r) => {
      silent = 0;
      if (!r.ok || !current(url)) return;
      await keepData(c, url, r.clone());
      coming.delete(url);
      await fill(c, (WITH[nameOf(url)] || []).map((n) => url.replace(`/${nameOf(url)}.json`, `/${n}.json`)));
      await stock(c);
    }).catch(() => {}).then(() => { coming.delete(url); }));
    return got;
  };
  const kept = current(url) && (await c.match(req) || await saved(url)), first = ask();
  if (kept) { first.catch(() => {}); return kept; }
  try { return await timeout(first, patience(4000)); } catch (err) {
    // 存到手机的内容可能是上一版的，网址里的版本号不用一样
    const hit = await c.match(req) || await saved(url) || await saved(url, { ignoreSearch: true });
    if (hit) return hit;
    const more = err.message === 'timeout' ? first : ask(), old = await c.match(url, { ignoreSearch: true });
    // 更新以后还没再打开过的，只有上一版的：再等一下网，真没有才给它
    return timeout(more, patience(old ? 4000 : 8000)).catch((e) => { if (e.message === 'timeout') silent = Date.now(); if (old) return old; throw e; });
  }
}

/** 两堆各留各的，多出来的挤掉最早存的 */
async function cut(c) {
  const keys = (await c.keys()).filter((k) => !k.url.includes('/assets/')), line = (k) => k.url.includes('/audio/items/');
  for (const [xs, most] of [[keys.filter((k) => !line(k)), MAX_MEDIA], [keys.filter(line), MAX_LINES]]) for (const k of xs.slice(0, Math.max(0, xs.length - most))) await c.delete(k);
}
/** 几十条一起来：正在数的时候又来的，合成一次数，不一条数一遍几千个 */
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
  // 云的（登录、记录、录音转文字，src/cloud/call.ts）：都写着 no-store，带着凭据。哪天跟网站放到一个地址上，也一样不碰、不存
  if (e.request.cache === 'no-store' || e.request.headers.has('authorization')) return;
  // 配图：下面照旧走 media()，另外在背后看一眼换没换。录音不看
  if (/\.(webp|avif)$/.test(u.pathname)) e.waitUntil(renew(e.request.url));
  if (e.request.mode === 'navigate') {
    // no-cache：每次问一下有没有新版。旧页面要的脚本发布后就没有了，拿到旧页面会白屏
    e.respondWith(timeout(fetch(e.request.url, { cache: 'no-cache', redirect: 'manual' }), 4000).catch(() => caches.match(new URL('./index.html', registration.scope).href).then((r) => r || fetch(e.request))));
  } else if (/\.(mp3|webp|avif)$/.test(u.pathname)) e.respondWith(media(e.request, e));
  else if (/\/content\/.*\.json$/.test(u.pathname)) e.respondWith(dataFirst(e.request, e));
  else e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
