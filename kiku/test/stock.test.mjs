// 录音和书存在手机里：什么时候存、什么时候删，换新版、断网、手机满了各会怎样。手机的库和网都是假的，跑的是真的 stock.js 和 sw.js
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const at = (f) => new URL('../' + f, import.meta.url), file = (f) => readFileSync(at(f), 'utf8'), HOME = 'https://x.test/kiku/';

/* ---------- 假的手机 ---------- */
let disk = new Map(), room = Infinity;
const size = (v) => (typeof v === 'string' ? v.length : v?.size ?? v?.body?.byteLength ?? 0), used = (m) => [...m.values()].reduce((n, v) => n + size(v), 0);
/** 一次一个事务，排着队来；都写成了才算数，超了 room 就整个不算 */
let line = Promise.resolve();
function transaction() {
  const t = {}, todo = []; let now, error = null;
  const ask = (f) => { const q = {}; todo.push(() => { q.result = f(); q.onsuccess?.(); }); return q; };
  t.objectStore = () => ({ get: (k) => ask(() => now.get(k)), put: (v, k) => ask(() => { now.set(k, v); if (used(now) > room) error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); }), delete: (k) => ask(() => { now.delete(k); }), getAllKeys: () => ask(() => [...now.keys()].sort()) });
  line = line.then(() => new Promise((next) => setTimeout(() => { now = new Map(disk); while (todo.length && !error) todo.shift()(); t.error = error; if (!error) disk = now; (error ? t.onabort : t.oncomplete)(); next(); }))); return t;
}
const indexedDB = { open() { const r = { result: { transaction } }; setTimeout(() => r.onsuccess()); return r; } };
/* 假的网：web 里有的就给；off 断网；slow 等四秒半也没等到 */
let web = new Map(), off = false, slow = () => false, asked = [];
const answer = async (q) => { const u = new URL(q.url || q, HOME).href; asked.push(u); if (off) throw new TypeError('net'); if (slow(u)) return new Promise((_, no) => setTimeout(no, 4500)); const v = web.get(u); return v === undefined ? new Response('', { status: 404 }) : new Response(v, { headers: { 'Content-Type': /\.js/.test(u) ? 'text/javascript' : 'application/x' } }); };
Object.assign(globalThis, { indexedDB, fetch: answer, location: new URL(HOME) });
URL.createObjectURL = (b) => `blob:${b.size}-${Math.random()}`; const dropped = []; URL.revokeObjectURL = (u) => dropped.push(u);

const blob = (s) => new Blob([s]), pieces = ['S01', 'K01'].map((id) => ({ id, art: 'a-' + id }));
const ep = (id, rec) => ({ id, art: 'x', ...(rec ? { rec } : {}), lines: [{ ja: 'あ' }] }), A = { id: 'rin1', eps: [ep('R01'), ep('R02')] }, B = { id: 'R2', eps: [ep('R2-01'), ep('R2-02')] }, D = { id: 'R7', eps: [ep('R7-01')] };
const shelf = (...bs) => { for (const b of bs) { web.set(`${HOME}data/books/${b.id}.json`, JSON.stringify(b)); for (const e of b.eps) web.set(`${HOME}audio/${e.rec || e.id}.mp3`, 'sound ' + (e.rec || e.id)); } };
const all = (...bs) => ({ texts: bs.map((b) => b.id), audio: bs.flatMap((b) => b.eps.map((e) => e.rec || e.id)), arts: [] }), keys = (re = /^(audio|read|text)\//) => [...disk.keys()].filter((k) => re.test(k)).sort();
let count = 0, want = null, K = null, told = [], heard = [];
/** 重新打开一次 App：手机里的东西还在，别的从头来 */
const boot = async () => { K = await import('../stock.js?' + ++count); told = []; heard = []; K.link({ pieces: () => pieces, wants: () => want, told: (r) => told.push(r), heard: (r) => heard.push(r) }); };
beforeEach(async () => {
  disk = new Map(); web = new Map(); off = false; slow = () => false; asked = []; room = Infinity; dropped.length = 0; want = null;
  for (const p of pieces) { web.set(`${HOME}audio/${p.id}.mp3`, 'sound ' + p.id); web.set(`https://x.test/art/${p.art}.webp`, 'art'); } shelf(A, B, D); await boot();
});

/* ---------- 阅读 ---------- */
test('只存要的：听力全存，阅读存要的两本，字也一样；别的书一点不拿', async () => {
  want = all(A, B); await K.stock();
  assert.deepEqual(keys(), ['audio/K01', 'audio/S01', 'read/R01', 'read/R02', 'read/R2-01', 'read/R2-02', 'text/R2', 'text/rin1']); assert.ok(!asked.some((u) => /R7/.test(u)));
  assert.deepEqual([...K.saved].sort(), ['K01', 'S01']); assert.deepEqual([...K.kept].sort(), ['R01', 'R02', 'R2-01', 'R2-02']); assert.deepEqual(told, ['R01', 'R02', 'R2-01', 'R2-02']); assert.deepEqual(heard, ['S01', 'K01']);
});
test('读完一本，换下一本：读完的录音和字删掉，听力的一条不少；流量只花在新的那本上', async () => {
  want = all(A, B); await K.stock(); await boot(); want = all(B, D); asked = []; await K.stock();
  assert.deepEqual(keys(), ['audio/K01', 'audio/S01', 'read/R2-01', 'read/R2-02', 'read/R7-01', 'text/R2', 'text/R7']); assert.deepEqual(asked.filter((u) => /mp3/.test(u)), [HOME + 'audio/R7-01.mp3']); assert.ok(!K.kept.has('R01'));
});
test('录音重录了换了名字：新的存下来，旧的删掉', async () => {
  want = all(A); await K.stock(); const A2 = { id: 'rin1', eps: [ep('R01', 'R01b'), ep('R02')] }; shelf(A2); await boot(); want = all(A2); await K.stock();
  assert.deepEqual(keys(/^read/), ['read/R01b', 'read/R02']);
});
test('刚要过的录音和书不删：可能正在放。过了一小时，再来问的时候才删', async (t) => {
  want = all(A, B); await K.stock(); const u = await K.story('R02'); await K.text('rin1'); want = all(B, D); await K.stock();
  assert.ok(disk.has('read/R02') && disk.has('text/rin1') && !disk.has('read/R01')); assert.equal(await K.story('R02'), u); assert.deepEqual(dropped, []);
  const now = Date.now(); t.mock.method(Date, 'now', () => now + 3601000); await K.stock(); assert.deepEqual(keys(/R0|rin1/), []); assert.deepEqual(dropped, [u]); assert.notEqual(await K.story('R02'), u, '删了的地址不再给');
});
test('拿不准就不删：阅读说不出要什么、出了错、书的字没拿到、听力的单子还没有', async () => {
  want = all(A, B); await K.stock(); const was = keys(); await boot();
  for (const w of [undefined, null, {}, all()]) { want = w; await K.stock(); assert.deepEqual(keys(), was); }
  K.link({ wants: () => { throw new Error('x'); } }); await K.stock(); assert.deepEqual(keys(), was);
  K.link({ wants: () => all(D) }); off = true; await K.stock(); assert.deepEqual(keys(), was, '没网，不知道新的那本用哪些录音'); K.link({ wants: () => all(A) }); await K.stock(); assert.deepEqual(keys(), was, '没网，删了拿不回来'); off = false;
  K.link({ pieces: () => [] }); await K.stock(); for (const k of was) assert.ok(disk.has(k));
});
test('要的书整本都要：阅读那边还没翻开、只报得出集的编号，也照书里写的名字存，头像和图一起；先后照它说的', async () => {
  const A2 = { id: 'rin1', cast: { 林: 'f-you' }, eps: [ep('R01'), ep('R02', 'R02-2')] }, books = new Map([['rin1', A2], ['R2', B]]); assert.deepEqual(K.plan({ texts: ['rin1', 'R2'], audio: ['R02', 'R01'], arts: ['封面'] }, books), { audio: ['R02-2', 'R01', 'R2-01', 'R2-02'], arts: ['封面', 'f-you', 'x'], sure: true });
  for (const texts of [['rin1', 'R7'], []]) assert.equal(K.plan({ texts, audio: [], arts: [] }, books).sure, false);
  shelf(A2); disk.set('audio/R02', blob('旧的')); web.delete(HOME + 'audio/R02.mp3'); want = { texts: ['rin1'], audio: ['R01', 'R02'], arts: [] }; await K.stock(); assert.deepEqual(keys(/R0/), ['read/R01', 'read/R02-2']);
});
test('正在存的时候又来问：停在手上这一条，照新的要求接着', async () => {
  want = all(A, B); const p = K.stock(); K.link({ told: () => { if (want.texts[0] === 'rin1') { want = all(D); K.stock(); } } }); await p; assert.deepEqual(keys(/^(read|text)/), ['read/R7-01', 'text/R7']);
});
test('录音：存着的没网也能放；没存过又没网就抛，来网了再要就有；两处一起要只拿一遍', async () => {
  want = all(A); await K.stock(); await boot(); off = true; assert.match(await K.story('R01'), /^blob:/); await assert.rejects(K.story('R7-01')); await assert.rejects(K.sound('M01'));
  off = false; asked = []; const [x, y] = await Promise.all([K.story('R7-01'), K.story('R7-01')]); assert.equal(x, y); assert.equal(asked.length, 1); await assert.rejects(K.story('没有'));
});
test('一本书的字：有网拿最新的并存下来；没网、三秒没回来用存着的；没存过就抛；拿到的不像书，用存着的', async (t) => {
  off = true; await assert.rejects(K.text('rin1')); off = false; assert.deepEqual(await K.text('rin1'), A); await new Promise((ok) => setTimeout(ok, 20)); const A2 = { ...A, tip: 1 }; shelf(A2); assert.deepEqual(await K.text('rin1'), A2); await new Promise((ok) => setTimeout(ok, 20));
  off = true; assert.deepEqual(await K.text('rin1'), A2); off = false; web.set(HOME + 'data/books/rin1.json', '<html>'); assert.deepEqual(await K.text('rin1'), A2); web.set(HOME + 'data/books/rin1.json', '{"id":"rin1"}'); assert.deepEqual(await K.text('rin1'), A2);
  slow = (u) => /rin1/.test(u); const t0 = Date.now(); assert.deepEqual(await K.text('rin1'), A2); assert.ok(Date.now() - t0 > 2500 && Date.now() - t0 < 4000);
});
test('手机满了：不炸，录音照样能放；删了读完的，腾出来的地方接着存', async () => {
  want = all(A); await K.stock(); room = used(disk) + 5; await boot(); want = all(A, B); await K.stock(); assert.ok(!keys(/^read/).includes('read/R2-01')); assert.match(await K.story('R2-01'), /^blob:/); assert.ok(!K.kept.has('R2-01'), '没存下就不说存了'); assert.deepEqual(keys(/^audio/), ['audio/K01', 'audio/S01']);
  await boot(); want = all(D); room = used(disk); await K.stock(); assert.deepEqual(keys(/^read/), ['read/R7-01']);
});

/* ---------- 从旧版升上来 ---------- */
const before = () => { for (const p of pieces) disk.set('audio/' + p.id, blob(p.id)); disk.set('audio/M99', blob('别的')); disk.set('audio/R99', blob('别的')); for (const r of ['R01', 'R02', 'R2-01', 'R2-02', 'R6-12']) disk.set('audio/' + r, blob(r)); };
test('旧版放在 audio/ 下面的阅读录音：还要的搬过去，不重新下载；不要的删掉；听力的、不认识的不碰', async () => {
  before(); want = all(A, B); await K.stock(); assert.deepEqual(keys(), ['audio/K01', 'audio/M99', 'audio/R99', 'audio/S01', 'read/R01', 'read/R02', 'read/R2-01', 'read/R2-02', 'text/R2', 'text/rin1']); assert.ok(!asked.some((u) => /mp3/.test(u))); assert.equal(await disk.get('read/R2-01').text(), 'R2-01');
});
test('刚升上来就没网：旧版存着的录音不删，照样能放', async () => { before(); off = true; want = all(A, B); const was = keys(); await K.stock(); assert.deepEqual(keys(), was); assert.match(await K.story('R2-02'), /^blob:/); assert.ok(K.kept.has('R6-12') && !K.saved.has('R6-12')); });
test('那 67 条的名字：旧版的每一条都认得，听力的一条也不会认错；sw.js 和 stock.js 写的一样', () => {
  const [x, y] = [/const OLD = \/\^(.*)\$\//.exec(file('stock.js'))[1], /const OLD = \/\^audio\\\/(.*)\$\//.exec(file('sw.js'))[1]], re = new RegExp(`^${x}$`); assert.equal(x, y);
  const old = [...Array.from({ length: 7 }, (_, i) => `R0${i + 1}`), ...[2, 3, 4, 5, 6].flatMap((b) => Array.from({ length: 12 }, (_, i) => `R${b}-${String(i + 1).padStart(2, '0')}`))]; assert.equal(old.length, 67); assert.ok(old.every((r) => re.test(r)));
  assert.deepEqual(JSON.parse(file('data/pieces.json')).pieces.filter((p) => re.test(p.id)), []);
});

/* ---------- sw.js ---------- */
/** 开一个 sw.js。say(名字, 参数) 叫它做一件事，等它做完 */
function worker(ver = 'new1') {
  const on = {}, self = { location: new URL(HOME + 'sw.js'), addEventListener: (k, f) => { on[k] = f; }, skipWaiting: async () => { self.ready = true; }, clients: { claim: async () => {} } };
  vm.runInNewContext(file('sw.js').replace(/const VERSION = '.*?'/, `const VERSION = '${ver}'`), { self, indexedDB, fetch: answer, URL, Response, TextDecoder, Promise, setTimeout, JSON, Set, Map, Error });
  const say = async (k, more) => { const wait = []; let got; on[k]({ ...more, waitUntil: (p) => wait.push(p), respondWith: (p) => { got = p; } }); const r = got && await got; for (const p of wait) await p; return r; };
  return { self, on, say, get: (p, method = 'GET') => say('fetch', { request: { url: new URL(p, HOME).href, method } }) };
}
const SHELL = vm.runInNewContext(/const SHELL = (\[[\s\S]*?\]);/.exec(file('sw.js'))[1]), ship = (ver = 'new1') => { for (const p of SHELL) web.set(new URL(p, HOME).href, `${p} ${ver}`); web.set(HOME + 'version.js', `export const VERSION = '${ver}'`); };
const bytes = (s) => ({ type: 'x', body: new TextEncoder().encode(s).buffer }), shells = () => new Set([...disk.keys()].filter((k) => k.startsWith('shell/')).map((k) => k.split('|')[0]));
const live = () => { before(); for (const f of ['', 'app.js', 'version.js']) disk.set(`shell/old|${HOME}${f}`, bytes('old')); disk.set(`shell/old|${HOME}data/read.json`, bytes(JSON.stringify({ books: [A, B] }))); };
test('从线上的旧版换过来：旧的外壳和那份 read.json 收干净，书的字一本一本留下，没网也读得了', async () => {
  live(); ship(); const w = worker(); await w.say('install'); assert.ok(w.self.ready); await w.say('activate'); assert.deepEqual([...shells()], ['shell/new1']); assert.ok(![...disk.keys()].some((k) => /read\.json/.test(k)));
  off = true; assert.equal(await (await w.get('app.js')).text(), 'app.js new1'); assert.equal(await (await w.get('./?x=1#/read')).text(), './ new1'); assert.deepEqual(await K.text('R2'), B); assert.match(await K.story('R2-01'), /^blob:/); assert.deepEqual(keys(/^text/), ['text/R2', 'text/rin1']);
});
test('再换新版，存着的书和录音都在', async () => {
  want = all(A, B); await K.stock(); const was = keys(); for (const v of ['new1', 'new2']) { ship(v); const w = worker(v); await w.say('install'); await w.say('activate'); } assert.deepEqual(keys(), was); assert.deepEqual([...shells()], ['shell/new2']);
});
test('新版装到一半断了、少一个文件、网上的文件还是旧的：不换，手机里还是完整的旧版，没有半份新的', async () => {
  live(); ship(); const was = [...disk.keys()];
  const fail = async (f) => { f(); const w = worker(); await assert.rejects(w.say('install')); assert.ok(!w.self.ready); assert.deepEqual([...disk.keys()], was); ship(); };
  await fail(() => web.delete(HOME + 'data/books.json')); await fail(() => web.set(HOME + 'version.js', "VERSION = 'old'")); await fail(() => { off = true; });
});
test('手机满了，新版装不进来：先删旧版存的阅读录音再装；还是装不下，就留在旧版', async () => {
  live(); ship(); disk.set('audio/R6-11', blob('x'.repeat(5000))); room = used(disk) + 10; await worker().say('install'); assert.ok(shells().has('shell/new1') && !disk.has('audio/R6-11')); assert.ok(disk.has('audio/S01') && disk.has('audio/R99'));
  disk = new Map(); live(); room = used(disk); await assert.rejects(worker().say('install')); assert.deepEqual([...shells()], ['shell/old']); assert.ok(disk.has('audio/S01'));
});
test('目录跟听力的内容一样：有网拿最新的并存下来，没网、三秒没回来用手里的；存不下也给最新的。录音、一本书的字它不管', async () => {
  ship(); const w = worker(); await w.say('install'); web.set(HOME + 'data/books.json', '新书'); const read = async () => (await w.get('data/books.json')).text(); assert.equal(await read(), '新书'); off = true; assert.equal(await read(), '新书'); off = false;
  slow = (u) => /books\.json/.test(u); let r; worker().on.fetch({ request: { url: HOME + 'data/books.json', method: 'GET' }, waitUntil() {}, respondWith: (p) => { r = p; } }); const t0 = Date.now(); assert.equal(await (await r).text(), '新书'); assert.ok(Date.now() - t0 > 2500 && Date.now() - t0 < 4000); slow = () => false;
  room = used(disk); web.set(HOME + 'data/books.json', '又多了一本新书'); assert.equal(await read(), '又多了一本新书'); for (const f of ['audio/S01.mp3', 'data/books/R2.json', 'data/read.json']) assert.equal(await w.get(f), undefined); assert.equal(await w.get('app.js', 'POST'), undefined);
});

/* ---------- 写在哪 ---------- */
test('录音在哪只写在 stock.js 一行；搬到别的网站，index.html 也放行了', () => {
  for (const f of readdirSync(at('.')).filter((f) => f.endsWith('.js') && f !== 'stock.js')) assert.ok(!/\.mp3|['"`/]audio\/['"`$]/.test(file(f)), f); assert.equal(file('stock.js').match(/\.mp3/g).length, 1);
  const u = new URL(K.AUDIO, HOME); if (u.origin !== new URL(HOME).origin) assert.ok(/connect-src [^;]*/.exec(file('index.html'))[0].includes(u.origin), `index.html 的 connect-src 里没有 ${u.origin}`);
});
