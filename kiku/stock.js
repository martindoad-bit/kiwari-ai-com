// 【系统：离线】录音和书存在手机里：拿、存、删。听力的录音，存接下来要听的那几十篇（H.soon），听过的、存下的永远不删；阅读只存 R.wants() 要的那几本（正在读的、开了头没读完的、接下来那一本），别的删掉
// 手机里（IndexedDB）的名字：audio/编号 听力的录音，read/名字 阅读的录音，text/编号 一本书的字，art|网址 图（跟 sw.js 一个写法，没网时由它拿出来）。
// 都不带版本号，换新版不会丢。页面、样式、目录归 sw.js
import * as S from './store.js';
/** 录音在哪，只写在这一行。搬到别的网站就改这里；那边要允许别的网站来拿（CORS），index.html 的 connect-src 也要加上它，漏了测试会说 */
export const AUDIO = './audio/';
const BOOK = (id) => `./data/books/${id}.json`, HOUR = 3600000, LUMP = 'data|data/read.json';
/** 阅读改版以前的版本（2027-01-01），把阅读的录音也放在 audio/ 下面，就是这 67 条。别的 audio/ 都是听力的。sw.js 里也有一份 */
const OLD = /^R(0[1-7]|[2-6]-(0[1-9]|1[0-2]))$/;

/** app.js 交进来的：pieces 听力有哪些篇，soon 接下来要听的、照先后，wants 阅读要哪些，seen 手机里有哪些变了，heard、told 存好了一条听力、阅读的录音 */
let H = { pieces: () => [], soon: () => H.pieces(), wants: () => null, seen() {}, heard() {}, told() {} };
export const link = (o) => { H = { ...H, ...o }; };
/** saved 听力的，kept 阅读的：手机里有哪些录音。known：查过了没有，没查之前页面上不说 */
export const saved = new Set(), kept = new Set();
export let known = false;

/** 同一样东西正在拿，就一起等，不拿第二遍 */
const busy = new Map();
const once = (k, f) => { if (!busy.has(k)) busy.set(k, f().finally(() => busy.delete(k))); return busy.get(k); };
/** 网上没有这一条，回 null；没连上就抛 */
const fetched = async (name) => { const r = await fetch(`${AUDIO}${name}.mp3`); return r.ok ? new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }) : null; };

/* ---------- 听力 ---------- */
const urls = new Map();
/** 一篇的录音叫什么。重录过的换了名字（rec），不然手机里的旧录音会配上新的起止 */
const fileOf = (p) => p?.rec || p?.id, recOf = (id) => fileOf(H.pieces().find((p) => p.id === id)) || id;
/** 一篇的录音，能放的地址。没网也没存就抛 */
export async function sound(id) {
  const f = recOf(id); if (urls.has(f)) return urls.get(f);
  let b = await S.getFile('audio/' + f).catch(() => null);
  if (!b) { b = await fetched(f); if (!b) throw new Error(f); S.putFile('audio/' + f, b).catch(() => {}); saved.add(id); }
  const u = URL.createObjectURL(b); urls.set(f, u); return u;
}

/* ---------- 阅读 ---------- */
// asked：什么时候要过。一小时里要过的不删：可能正在放、正在读。iPhone 上删了存着的录音，正在放的那条也会断
const asked = new Map(), links = new Map(), recent = (k) => Date.now() - (asked.get(k) || 0) < HOUR;
/** 从网上拿一条，存下来。存不下也照样能放，stays 说存没存下 */
const pull = (rec) => once('read/' + rec, async () => {
  const b = await fetched(rec); if (!b) throw new Error(rec);
  return { b, stays: S.putFile('read/' + rec, b).then(() => { kept.add(rec); H.told(rec); return true; }, () => false) };
});
const held = async (rec) => (await S.getFile('read/' + rec).catch(() => null)) || (OLD.test(rec) && (await S.getFile('audio/' + rec).catch(() => null)));
/** 一集的录音，能放的地址。没网也没存就抛 */
export function story(rec) {
  asked.set('read/' + rec, Date.now());
  if (!links.has(rec)) { const p = (async () => URL.createObjectURL((await held(rec)) || (await pull(rec)).b))(); links.set(rec, p); p.catch(() => { if (links.get(rec) === p) links.delete(rec); }); }
  return links.get(rec);
}
const unlink = (rec) => { links.get(rec)?.then(URL.revokeObjectURL, () => {}); links.delete(rec); };

/** 存着的字变回一本书。书和 App 各换各的，不一定是同一批：这一版的 App 读不了的（格式换过、拿到的是别的东西），当没有 */
const parse = (t, id) => { try { const b = JSON.parse(t); return b.id === id && b.eps.length && b.eps.every((e) => e.id && e.lines.length && e.lines.every((l) => typeof l.kana === 'string' && typeof l.ruby === 'string')) ? b : null; } catch { return null; } };
/** 以前的版本，所有书的字在一份 read.json 里：拆成一本一本，再把它收掉。刚换上新版就没网，也能接着读 */
const split = () => once(LUMP, async () => {
  const v = await S.getFile(LUMP); if (!v) return; let bs = []; try { bs = JSON.parse(new TextDecoder().decode(v.body)).books; } catch { /* 坏的，直接收掉 */ }
  for (const b of bs) if (!(await S.getFile('text/' + b.id))) await S.putFile('text/' + b.id, JSON.stringify(b)); await S.delFile(LUMP);
}).catch(() => {});
/** 最近一次从网上拿到书是什么时候 */
let met = 0;
const book = (id) => once('text/' + id, async () => {
  const got = () => S.getFile('text/' + id).catch(() => null), old = (await got()) || (await split(), await got()), mine = parse(old, id), stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
  const net = (async () => {
    const r = await fetch(BOOK(id), { cache: 'no-cache', signal: stop.signal }), s = r.ok ? await r.text() : '', b = parse(s, id); if (!b) throw new Error(id); met = Date.now();
    if (s !== old) S.putFile('text/' + id, s).catch(() => {}); return b;
  })().finally(() => clearTimeout(t));
  return mine ? Promise.race([net.catch(() => mine), new Promise((ok) => setTimeout(ok, 3000, mine))]) : net;
});
/** 一本书的字。有网拿最新的并存下来，没网、三秒没回来用存着的；都没有就抛 */
export const text = (id) => { asked.set('text/' + id, Date.now()); return book(id); };

/** 阅读要哪些。还说不出来就是空的：不存，也不删 */
const wants = () => { let w = null; try { w = H.wants(); } catch { /* 当没说 */ } return { texts: w?.texts || [], audio: w?.audio || [], arts: w?.arts || [] }; };
/**
 * 该有哪些录音、图，照先后。要的书整本都要，录音叫什么以书里写的为准：阅读那边还没翻开这本的时候，只报得出集的编号。
 * 书里写着 mute 的，本来就没有录音，只存字和图。
 * sure：说得准。要的书有一本字还没拿到，就不知道它用哪些录音，先别删
 */
export function plan(w, books) {
  const bs = w.texts.map((id) => books.get(id)).filter(Boolean), eps = bs.filter((b) => !b.mute).flatMap((b) => b.eps), rec = new Map(eps.map((e) => [e.id, e.rec || e.id]));
  return { audio: [...new Set([...w.audio.map((r) => rec.get(r) || r), ...rec.values()])], arts: [...new Set([...w.arts, ...bs.flatMap((b) => [...Object.values(b.cast || {}), ...b.eps.map((e) => e.art), ...b.eps.flatMap((e) => e.lines.map((l) => l.pic))])].filter(Boolean))], sure: w.texts.length > 0 && bs.length === w.texts.length };
}
/** 删掉不要的书和阅读的录音；旧版放在 audio/ 下面的，还要的搬到 read/。先删后搬，满着的手机也搬得动 */
async function tidy(have, texts, audio) {
  const mine = [...have].map((k) => /^(read|text|audio)\/(.+)$/.exec(k)).filter((m) => m && (m[1] !== 'audio' || (OLD.test(m[2]) && !H.pieces().some((p) => p.id === m[2])))), move = [];
  let n = 0;
  for (const [k, kind, id] of mine) {
    const lane = kind === 'text' ? k : 'read/' + id; if (recent(lane)) continue;
    if ((kind === 'text' ? texts : audio).includes(id)) { if (kind === 'audio') move.push([k, lane, id]); continue; }
    if (kind !== 'text') { unlink(id); kept.delete(id); } await S.delFile(k); n++;
  }
  for (const [k, lane, id] of move) { if (!have.has(lane)) { const b = await S.getFile(k); await S.putFile(lane, new Blob([await b.arrayBuffer()], { type: 'audio/mpeg' })); } unlink(id); await S.delFile(k); }
  return n;
}

/* ---------- 存 ---------- */
let on = false, more = false;
/** 该存的存下来，不该留的删掉。正在存的时候又来问，就停在手上这一条，照新的要求从头看 */
export async function stock() {
  if (on) { more = true; return; } on = true;
  do { more = false; try { await round(); } catch { /* 断网了，或者手机满了：下次接着 */ } } while (more);
  on = false;
}
async function round() {
  const from = Date.now(); await split();
  const have = new Set((await S.fileKeys()).map(String));
  const own = new Map(H.pieces().map((p) => [fileOf(p), p.id])); saved.clear(); // saved 记的是篇的编号，不是录音的名字
  for (const k of have) { const [, kind, id] = /^(audio|read)\/(.+)$/.exec(k) || []; if (id) { if (kind === 'read' || OLD.test(id)) kept.add(id); else if (own.has(id)) saved.add(own.get(id)); } }
  if (!known) { known = true; H.seen(); }
  const books = new Map(); await Promise.all(wants().texts.map(async (id) => { const b = await book(id).catch(() => null); if (b) books.set(id, b); }));
  const w = wants(), { audio, arts, sure } = plan(w, books), ps = H.pieces();
  // 没网的时候不删：删了拿不回来
  if (sure && met >= from && ps.length && (await tidy(have, w.texts, audio).catch(() => 1))) H.seen();
  for (const n of new Set([...ps.map((p) => p.art), ...arts])) { if (more) return; const u = new URL(`../art/${n}.webp`, location.href).href; if (have.has('art|' + u)) continue; const r = await fetch(u); if (r.ok) await S.putFile('art|' + u, { type: 'image/webp', body: await r.arrayBuffer() }); }
  for (const p of H.soon()) {
    if (more) return; const { id } = p, f = fileOf(p); if (saved.has(id)) continue; const b = await fetched(f); if (!b) continue; await S.putFile('audio/' + f, b); saved.add(id); H.heard(id);
  }
  // 重录过的，旧的那条用不着了。新的存好了才删
  for (const k of have) { const m = /^audio\/([A-Z]\d+(?:-\d\d)?)(-\d+)?$/.exec(k), p = m && ps.find((x) => x.id === m[1]); if (p && saved.has(p.id) && k !== 'audio/' + fileOf(p)) await S.delFile(k).catch(() => {}); }
  for (const rec of audio) { if (more) return; if (kept.has(rec)) continue; let got; try { got = await pull(rec); } catch (e) { if (e instanceof TypeError) throw e; continue; } if (!(await got.stays)) return; }
}
