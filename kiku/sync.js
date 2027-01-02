// 【系统：记录和同步】同一个账号的设备共用一本记录。两条线路都传同一份身份凭证。
import { session, current, logout } from './session.js';
import { T } from './copy.js';
import { esc } from './core.js';
import { read, write, drop } from './store.js';
const CLOUD = 'https://sync.kiwari-ai.com/sync', LEGACY = 'https://kiku-sync.martindoad.workers.dev/sync', BATCH = 200;
export class Stop extends Error { constructor(why, text) { super(text); this.why = why; } }

/* 手里的 others：cloud 是云上那份（book 哪一份，after 收到第几条，events 别的设备的，sent 这台的已经在云上的编号），old 是还没传上去的别处的记录。
   app.js 只管把每一格的 events 合起来 */
const empty = () => ({ book: '', after: 0, events: [], sent: [] });
const real = (e) => e && e.id && !/^talk-/.test(e.id); // talk-日子 是 talk.json 里的旧句数，不从云上走。App 里聊的那些（编号 t-…）是云上记的，照常收
/* 以前用 GitHub 同步留下的：钥匙扔掉；收到过的记录留着，头一次同步一起传上去 */
(() => {
  if (!current()) return;
  if (read('token', '')) drop('synced');
  for (const k of ['token', 'repo', 'sent']) drop(k);
  const o = read('others', {}), past = Object.keys(o).filter((k) => k !== 'cloud' && k !== 'old'); if (!past.length) return;
  const m = new Map([...past.flatMap((k) => o[k]?.events || []), ...(o.old?.events || [])].filter(real).map((e) => [e.id, e]));
  write('others', { ...(o.cloud ? { cloud: o.cloud } : {}), ...(m.size ? { old: { events: [...m.values()] } } : {}) });
})();

// 密码只在登录时提交。密码错误、限流不重试，断线时才换入口。
export async function login(user, password) {
  const body = JSON.stringify({ user, password });
  for (const base of [CLOUD, LEGACY]) {
    const control = new AbortController(), timer = setTimeout(() => control.abort(), base === CLOUD ? 6000 : 15000);
    try {
      const r = await fetch(new URL('/login', base), { method: 'POST', body, signal: control.signal, credentials: 'omit', cache: 'no-store', redirect: 'error' });
      if (!r.ok) throw Object.assign(new Error('login'), { status: r.status });
      const data = await r.json();
      if (data?.user !== user || !/^[0-9a-f]{64}$/.test(data.token)) throw new Error('response');
      return { user, token: data.token };
    } catch (err) {
      if ((err.status >= 400 && err.status < 500) || base === LEGACY || navigator.onLine === false) throw err;
    } finally { clearTimeout(timer); }
  }
}

let ctl = null, since = 0;
// 这一次同步的各页共用同一路径。换到旧入口后不让剩下的每一页都等一次超时。
async function post(o, route) {
  // 两个入口共用同一本记录。回信丢了也原样重发，用原编号去重，收到确认前不动游标。
  const body = JSON.stringify(o);
  for (;;) {
    const me = ctl = new AbortController(), t = setTimeout(() => me.abort(), route.url === CLOUD ? 6000 : 15000);
    since = Date.now();
    try {
      if (!current()) throw new Stop('auth', T.sync.other);
      const headers = { Authorization: 'Bearer ' + session.user + '.' + session.token };
      // keepalive 让练完马上切走的短请求也能送到。
      const r = await fetch(route.url, { headers, redirect: 'error', method: 'POST', body, cache: 'no-store', credentials: 'omit', keepalive: body.length < 20000, signal: me.signal });
      if (!current()) throw new Stop('auth', T.sync.other);
      if (r.status === 401) { logout(); throw new Stop('auth', T.sync.other); }
      if (r.status === 429) throw new Stop('busy', T.sync.many);
      if (r.status >= 400 && r.status < 500) throw new Stop('other', T.sync.other);
      if (!r.ok) throw new Error('http');
      const j = await r.json();
      if (!current() || j?.user !== session.user) throw new Stop('auth', T.sync.other);
      if (!Array.isArray(j?.events) || !Number.isSafeInteger(j.cursor) || j.cursor < 0 || !j.book) throw new Error('response');
      return j;
    } catch (e) {
      if (e instanceof Stop) throw e;
      if (me.signal.reason === 'again') continue;
      if (navigator.onLine === false) throw new Stop('net', T.sync.off);
      if (route.url === CLOUD) { route.url = LEGACY; continue; }
      throw new Stop('net', T.sync.net);
    } finally { clearTimeout(t); }
  }
}
let latest = [], fresh = false, going = null;
/** 没传过的传上去，新的收下来，收到一页存一页。传没传到只看云上给没给回来，所以断在哪儿都不丢；编号一样只留一份，所以不重 */
async function walk() {
  const route = { url: CLOUD }, o = read('others', {}), tried = new Set(); let c = o.cloud || empty(); if (!c.v) c = { ...c, after: 0, v: 1 }; // 以前的版本不认云上记的句数，收到就丢了：换上新版头一次，从头再收一遍，编号一样的只留一份
  let old = o.old?.events || [], more = true, full = false;
  const cloud = () => new Set([...c.sent, ...c.events.map((e) => e.id)]);
  const left = () => { const on = cloud(); return full ? [] : [...latest, ...old].filter((e) => real(e) && !on.has(e.id) && !tried.has(e.id)); };
  for (let todo = left(); todo.length || more; todo = left()) {
    const some = todo.slice(0, BATCH), r = await post({ events: some, after: c.after, book: c.book }, route); for (const e of some) tried.add(e.id);
    // 云上换成了一份新的（删掉重放过）：以前从云上收来的，也当没传过的传回去
    if (r.book !== c.book) { old = [...old, ...c.events]; c = { ...empty(), book: r.book, v: 1 }; }
    const mine = new Set(latest.map((e) => e.id)), on = cloud();
    for (const e of r.events) if (real(e) && !on.has(e.id)) { if (mine.has(e.id)) c.sent.push(e.id); else { c.events.push(e); fresh = true; } }
    more = r.more && r.cursor > c.after; full ||= r.full; c.after = r.cursor;
    const now = cloud(); old = old.filter((e) => !now.has(e.id));
    if (!write('others', { cloud: c, ...(old.length ? { old: { events: old } } : {}) })) throw new Stop('room', T.sync.room);
  }
  if (full) throw new Stop('full', T.sync.full);
  write('synced', Date.now()); const got = fresh; fresh = false; return got;
}
/**
 * 对一次。返回有没有收到新东西，有就重新合一遍、重画。正在对的时候再叫，不另起一次：新记的跟着这一次走，几处一起等它。
 * 不成就抛 Stop，message 是给用户看的话；fresh 是断之前已经收到了新东西，也要重画
 */
export function run(mine) {
  latest = mine;
  // 手机切走再切回来，路上那一次多半已经断了：等了 4 秒还没回，就重发，不干等
  if (going) { if (Date.now() - since > 4000) ctl?.abort('again'); return going; }
  return (going = walk().catch((e) => { if (e instanceof Stop) e.fresh = fresh; throw e; }).finally(() => { going = null; }));
}
/** 「记录」页最下面那一块，自带外框。平常只有一行小字，出了事才是一张卡 */
export function panel(trouble) {
  const at = read('synced', 0), last = at ? T.sync.last(new Date(at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : T.sync.never;
  return trouble ? `<section class="card pad sync"><p><b>${T.sync.bad}</b><br>${esc(trouble)}<br><small class="muted">${last}</small></p><button class="btn" data-do="sync">${T.sync.now}</button></section>`
    : `<div class="row2"><p class="muted small wide">${last}</p><button class="btn text small" data-do="sync">${T.sync.now}</button></div>`;
}

/** 对话用的：同一份凭证，同两条路，走通哪条记住哪条。只等回信开头，话是一段一段来的，后面不掐。换了路再发也不会说两遍，云上按编号认 */
let road = CLOUD;
export async function ask(body, wait = 15000, path = '/talk') {
  const roads = road === CLOUD ? [CLOUD, LEGACY] : [LEGACY, CLOUD];
  for (const base of roads) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
    try {
      if (!current()) throw new Stop('auth', T.sync.other);
      const r = await fetch(new URL(path, base), { method: 'POST', headers: { Authorization: 'Bearer ' + session.user + '.' + session.token }, body: body instanceof Blob ? body : JSON.stringify(body), signal: stop.signal, credentials: 'omit', cache: 'no-store', redirect: 'error' });
      if (r.status === 401) { logout(); throw new Stop('auth', T.sync.other); } road = base; return r;
    } catch (e) { if (e instanceof Stop || navigator.onLine === false || base === roads[1]) throw e; } finally { clearTimeout(t); }
  }
}

/* 以前在 Claude 里说了几句：data/talk.json，{"2027-01-01":14}，Claude 维护，只有句数 */
const said = (d) => Object.entries(d || {}).filter(([day, n]) => /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(n) && n > 0).map(([day, n]) => ({ id: 'talk-' + day, at: Date.parse(day + 'T03:00:00Z'), day, k: 'talk', n }));
/** 上次存下的，不用等网。刚打开先拿它画 */
export const talked = () => session?.user === 'bobodao001' ? said(read('talk', {})) : [];
/** 有网拿最新的，没网给上次存下的 */
export async function talk() {
  if (session?.user !== 'bobodao001') return [];
  try { const r = await fetch('./data/talk.json', { cache: 'no-cache' }), d = r.ok ? await r.json() : null; if (d && typeof d === 'object') { write('talk', d); return said(d); } } catch { /* 没网：用存下的 */ }
  return talked();
}
