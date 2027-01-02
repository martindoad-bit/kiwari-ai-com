import * as C from './core.js';
import * as S from './store.js';
import { session, watchSession, signIn, logout } from './session.js';
import * as Y from './sync.js';
import * as A from './player.js';
import { T } from './copy.js';
import * as B from './board.js';
import * as U from './update.js';
import * as R from './read.js';
import * as K from './stock.js';
import * as L from './talk.js';
import * as V from './words.js';
import { sound, stock, saved, known } from './stock.js';
const { esc, ruby, mmss } = C;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ART = '../art/', root = $('#app');
const pic = (n, c = '', alt = '') => `<img class="${c}" src="${ART}${n}.webp" alt="${alt}" decoding="async">`;
const I = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', again: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>', prev: '<path d="M18 5.5v13L9 12z" fill="currentColor"/><path d="M6 5.5v13"/>', next: '<path d="M6 5.5v13l9-6.5z" fill="currentColor"/><path d="M18 5.5v13"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"/>', ear: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="5" height="7" rx="2"/><rect x="16" y="13.5" width="5" height="7" rx="2"/>', log: '<rect x="4" y="5" width="16" height="15.5" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  up: '<path d="M12 19V6M6 11.5L12 5.5l6 6"/>', card: '<rect x="3.5" y="6.5" width="13" height="13.5" rx="2.2"/><path d="M8 3.5h10.3A2.2 2.2 0 0 1 20.5 5.7V16M6.8 13.4l2.3 2.3 4.2-4.6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5"/>', bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>',
  book: '<path d="M12 6.5C10 5 7.2 4.5 3.5 4.5v13.6c3.7 0 6.5.5 8.5 2 2-1.5 4.8-2 8.5-2V4.5c-3.7 0-6.5.5-8.5 2zM12 6.5v13.6"/>', say: '<path d="M4 9.5v5h3.5l4.5 4v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
};
const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- 登录 ---------- */
function loginPage() {
  const a = T.account;
  root.innerHTML = `<main class="login"><div class="sky"><h1>${T.app}</h1></div>
    <form class="card" method="post">
      <p class="muted small">${a.hint}</p>
      <label>${a.user}<input name="user" autocomplete="username" required autocapitalize="none" spellcheck="false" enterkeyhint="next"></label>
      <label>${a.password}<input type="password" name="password" autocomplete="current-password" required enterkeyhint="go"></label>
      <p role="alert"></p><button class="btn primary wide" type="submit">${a.login}</button>
    </form></main>`;
  const form = $('form', root), error = $('[role=alert]', form), button = $('button', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (button.disabled) return;
    const { user, password } = form.elements, name = user.value.trim().toLowerCase();
    error.textContent = ''; button.disabled = true; button.textContent = a.busy;
    user.readOnly = password.readOnly = true;
    try {
      const s = await Y.login(name, password.value);
      if (s?.user !== name) throw new Error();
      if (!signIn(s)) error.textContent = a.storage;
    } catch (err) {
      error.textContent = err.status === 401 ? a.wrong : err.status === 429 ? a.busyLater : a.network;
    } finally {
      user.readOnly = password.readOnly = false; button.disabled = false; button.textContent = a.login;
    }
  });
  U.watch(() => !button.disabled && !form.elements.password.value);
}
watchSession();
if (!session) loginPage();
else startApp();

// 没登录时不启动课程，不挂同步、计时、路由监听。
function startApp() {
/* ---------- 记录 ---------- */
let pieces = [], shows = [], mine = S.read('mine', []), talks = Y.talked(), events = [];
const gather = () => { events = C.merge(talks, mine, ...Object.values(S.read('others', {})).map((o) => o.events)); };
gather();
const today = () => C.dayOf(Date.now());
/** 每一样现在的目标。001 没改过的，用从单人版带过来的那份 */
const first = session.user === 'bobodao001' ? C.FIRST : {}, goals = () => C.goals(events, today(), first);
/** 「第几天」从哪天数：001 从 1 月 1 日，别人从自己头一条记录 */
const since = () => (session.user === 'bobodao001' ? C.PLAN.start : events.reduce((d, e) => (e.day < d ? e.day : d), today()));
function log(k, more = {}) {
  const at = Date.now(); mine = [...S.read('mine', mine), { id: S.uid(), at, day: C.dayOf(at), k, ...more }];
  if (!S.write('mine', mine)) toast(T.err.full);
  gather(); if (k === 'done' || k === 'skip' || k === 'back') sync(); else soon();
}
/* 练了几秒：放着录音、录着音，或者一分钟内动过手，都算 */
let acc = 0, last = 0, touched = 0;
function beat() { const n = Date.now(), gap = (n - last) / 1000; last = n; if (!P || P.over || gap > 6 || gap <= 0) return; if (((A.playing() || P.now === 'rec') && n - touched < 2700000) || (!document.hidden && n - touched < 60000)) acc += gap; if (acc >= 120) bank(); }
function bank() { const n = Math.round(acc); if (n >= 5) { acc = 0; log('sec', { n, p: P?.p.id }); } }
setInterval(beat, 1000);
addEventListener('pointerdown', () => { touched = Date.now(); }, true);
addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true); // 没网又没存过的图：空着，不留破图

/* ---------- 同步 ---------- */
// 打开、切回来、切走、来网、练完、跳过，都马上对一次；别的记录攒一会儿。没对上不弹东西，只在记录页写明
// stale：以前对上过（或者是一台新设备，什么都没有），这次还没对上，首页的数不能当真，先调淡。没网、没对上，或者等了 6 秒，就照常用手里的
let trouble = '', later = 0, met = 0, stale = false, waits = [];
const soon = () => { clearTimeout(later); later = setTimeout(sync, 1500); };
function calm(news) {
  waits.forEach(clearTimeout); const was = stale; stale = false; if (P) return;
  if (news) draw(); else if (was) tell();
}
/** 首页的数是不是先调淡 */
const tell = () => { if (route().at !== 'home' || P) return; $('.home')?.classList.toggle('stale', stale); const d = $('.sky p'); if (d) d.textContent = day(); };
function check() {
  waits.forEach(clearTimeout); if (Date.now() - met > 60000 && (S.read('synced', 0) || !mine.length) && navigator.onLine !== false) waits = [setTimeout(() => { stale = true; tell(); }, 400), setTimeout(calm, 6000)];
  return sync();
}
async function sync(manual = false) {
  clearTimeout(later); const [r, t] = await Promise.allSettled([Y.run(S.read('mine', [])), Y.talk()]);
  trouble = r.reason ? (r.reason instanceof Y.Stop ? r.reason.message : T.err.sync) : ''; let news = !!(r.value || r.reason?.fresh);
  if (t.value && JSON.stringify(t.value) !== JSON.stringify(talks)) { talks = t.value; news = true; }
  if (news) gather(); if (!trouble) met = Date.now();
  calm(news); const s = $('#sync'); if (s) s.innerHTML = Y.panel(trouble);
  if (manual === true && s && r.status === 'fulfilled') toast(T.sync.done);
}
addEventListener('online', () => { check(); stock(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (P?.now === 'rec') { run++; A.hangUp(); show('turn'); } bank(); keep(); sync(); return; }
  last = Date.now(); if (!P) draw(); check(); refresh();
});

/* ---------- 内容和录音 ---------- */
// 怎么存、怎么删在 stock.js。sound 只给听力用，阅读用 K.story
K.link({ pieces: () => pieces, soon: ahead, wants: () => R.wants?.(), seen: () => { if (/^(list|read)$/.test(route().at)) draw(); }, heard: (id) => stocked(id), told: (rec) => R.stocked(rec) });
/** 手机里先存哪些：正听着的那部连续剧，再是他现在这一级的，再往上下各走；没听过的先存 SOON 篇，够听两三个星期 */
const SOON = 60;
function ahead() {
  const st = C.states(pieces, events), lv = C.level(pieces, events), fresh = pieces.filter((p) => { const s = st.get(p.id); return !s.done && !s.skip && !p.old; }), log = events.filter((e) => e.k === 'done' || e.k === 'skip').map((e) => ({ skip: e.k === 'skip', p: pieces.find((p) => p.id === e.p) })).filter((r) => r.p), now = C.follow(fresh.filter((p) => p.ep), log, lv);
  const far = (p) => (p.ep && p.show === now ? -1 : Math.abs(p.level - lv)); return fresh.map((p, i) => [far(p), i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, SOON).map((x) => x[2]);
}
async function refresh() {
  try { const r = await fetch('./data/pieces.json', { cache: 'no-cache' }); const j = await r.json(); if (j.pieces?.length && JSON.stringify(j.pieces) !== JSON.stringify(pieces)) { pieces = j.pieces; shows = j.shows || []; if (!P) draw(); } } catch { /* 没网：用手里的 */ }
  if (await R.load(true) && !P) draw();
  stock();
}

/* ---------- 页面 ---------- */
const route = () => { const [at = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { at: at || 'home', id }; };
const go = (h, swap) => { if (swap) { history.replaceState(null, '', '#/' + h); draw(); } else location.hash = '#/' + h; };
let P = null, shown = '';
function draw() {
  const r = route(); if (R.stay(r) || L.stay(r)) return; // 还在读这一集、还在聊：只换数字
  if (V.busy() && r.at === shown) return; // 正在打字
  if (r.at === 'piece') { if (!P || P.p.id !== r.id) { const p = pieces.find((x) => x.id === r.id); if (!p) { if (pieces.length) go('home', true); return; } open(p); } return piece(); }
  if (P) leave(); if (shown.startsWith('talk') && r.at !== 'talk') L.leave(); if (V.reviewing() && r.at !== 'words') V.leave(); if (U.due() && r.at !== 'talk') return location.reload();
  if (r.at === 'talk') { shown = r.id ? 'talk/me' : 'talk'; root.innerHTML = r.id ? L.settings() + tabs('home') : L.view(); scrollTo(0, 0); return r.id ? L.recall1() : L.mount(); }
  if (r.at === 'words' && r.id === 'go') { const h = V.review(); if (!h) return go('words', true); shown = 'words/go'; root.innerHTML = h; return; }
  if (r.at !== 'goal') aim = null;
  const at = /^(read|list)$/.test(r.at) && r.id ? r.at + '/' + r.id : r.at; if (r.at === 'read' && at !== r.at && R.open(r.id, shown)) { shown = at; return; }
  const views = { home, list, read: () => R.view(r.id, shown), log: logs, words: V.view, goal: goalView }, html = (views[r.at] || home)(); if (!html) return go(r.at, true); // 没有这本书、这部剧
  const y = shown === at ? scrollY : r.at === 'read' ? R.spot(r.id, shown) : 0; root.innerHTML = html + tabs(r.at); shown = at; scrollTo(0, y); if (r.at === 'words') V.mount();
}
addEventListener('hashchange', draw);
const tabs = (at) => `<nav class="tabs">${[['home', 'home'], ['list', 'ear'], ['read', 'book'], ['words', 'card'], ['log', 'log']].map(([h, i]) => `<a href="#/${h}" ${at === h || (at === 'goal' && h === 'home') ? 'aria-current="page"' : ''}>${ic(i, 23)}<span>${T.tabs[h] || T.board[h]}</span></a>`).join('')}</nav>`;
/* 弹一句话。停多久看字数；听一篇的时候出在最上面，下面的东西让开，不盖住键。点一下就收 */
let toasting = 0;
const hush = () => { clearTimeout(toasting); $('#toast').hidden = true; root.style.removeProperty('--toast'); };
function toast(t, act = '', more = 0) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${act}`; el.className = P && !P.over ? 'top' : ''; el.hidden = false;
  if (el.className) root.style.setProperty('--toast', el.offsetHeight + 8 + 'px');
  clearTimeout(toasting); toasting = setTimeout(hush, Math.max(3500, 1500 + t.length * 170) + more);
}

/** 一部连续剧。一篇叫什么：连续剧写哪部、第几集，集名留到听的时候再看 */
const showOf = (p) => shows.find((x) => x.id === p.show), title = (p) => (p.ep ? T.ep(p.ep, showOf(p)?.name) : p.name), name = (p) => esc(title(p));
const card = (kind, foot) => B.card(C.daily(events), kind, today(), goals()[kind], foot);
/** 这台设备上听到一半的那篇。后来在别的设备上听完了，就不接着听了 */
const draft = () => { const d = S.read('draft', null), p = d && pieces.find((x) => x.id === d.p); return p && (d.step > 0 || d.t > 5) && !events.some((e) => e.k === 'done' && e.p === d.p && e.at > (d.at || 0)) ? p : null; };
const day = () => { const m = Math.round((C.daily(events)[today()]?.sec || 0) / 60), [, mo, da] = today().split('-'); return T.date(+mo, +da, C.dayIndex(today(), since()) + 1) + (stale ? T.stale : m ? T.minutes(m) : ''); };
function home() {
  const w = draft(), n = w || (pieces.length ? C.next(pieces, events) : null), old = due();
  return `<main class="home ${stale ? 'stale' : ''}"><div class="sky">${U.key()}<h1>${T.app}</h1><p>${day()}</p></div><div class="two">
  ${card('listen', n ? `<button class="btn primary wide" data-do="start" data-p="${n.id}">${ic('play', 20)}<span>${w ? T.resume(name(n)) : T.start(name(n))}</span></button>${replayKey(old)}` : `<p class="muted pad">${T.loading}</p>`)}
  ${card('talk', `<a class="btn wide" href="#/talk">${C.daily(events)[today()]?.talk ? T.chatOn : T.chat}</a>`)}${card('read', R.foot())}</div>${install()}</main>`;
}
/* 设目标。aim 是正在改、还没保存的 */
let aim = null;
function goalView() { const gs = goals(); aim ??= B.draft(gs, today()); return B.goalPage(aim, today(), B.changes(gs, aim).length > 0, C.daily(events)); }
root.addEventListener('change', (e) => { const x = e.target, { k, w } = x.dataset; if (!aim?.[k] || !w) return; if (w === 'all') B.total(aim, k, +x.value); else B.date(aim, k, w, x.value, today()); draw(); });
/** 今天可以重听的那几篇，和它的键：首页听力那张卡、「复习」页上都有 */
const due = () => C.again?.(pieces, events, today()) || [];
const replayKey = (xs = due()) => (xs.length ? `<button class="btn wide" data-do="replay">${T.replay.start(xs.length, Math.max(1, Math.round(xs.reduce((a, p) => a + p.sec, 0) / 60)))}</button>` : '');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const install = () => (standalone() || S.read('noinstall', false) || !/iPhone|iPad|Android/.test(navigator.userAgent) ? '' : `<section class="card tip"><p><b>${T.install.title}</b><br>${/Android/.test(navigator.userAgent) ? T.install.android : T.install.ios}</p><button class="btn small" data-do="noinstall">${T.install.ok}</button></section>`);

/* 听力：先选难度，下面是这一级的连续剧和单篇。最早那十篇收在最下面 */
let older = false;
/** 在看哪一级。没选过，就是他现在那一级 */
const levels = () => [...new Set(pieces.filter((p) => !p.old).map((p) => p.level))].sort((a, b) => a - b), levelNow = () => { const v = S.read('level', 0), xs = levels(); return xs.includes(v) ? v : xs.includes(C.level(pieces, events)) ? C.level(pieces, events) : xs[0]; };
const epsOf = (id) => pieces.filter((p) => p.ep && p.show === id).sort((a, b) => a.ep - b.ep), past = (s) => s.done || s.blind || s.skip;
/** 一部该听第几集了：最远听到的那集的下一集 */
const upto = (st, id) => Math.max(0, ...epsOf(id).filter((p) => past(st.get(p.id))).map((p) => p.ep)) + 1;
const stockText = () => { const n = pieces.length, k = pieces.filter((p) => saved.has(p.id)).length; return !known ? T.list.count(n) : k === n ? T.list.all(n) : T.list.some(n, k); };
const stocked = (id) => { R.stocked(id); if (route().at !== 'list') return; const t = $('.stock'); if (t) t.textContent = stockText(); $(`.item[data-p="${id}"]`)?.classList.remove('away'); $(`.item[data-p="${id}"] .off`)?.remove(); };
const how = (s) => `<em class="${s.done ? 'ok' : ''}">${s.done ? T.list.done(C.times(s)) : s.skip ? T.list.skipped : s.blind ? T.list.heard(C.times(s)) : ''}</em>`;
/** 一篇一行。veil：还没听到的集，只写第几集，名字、图、场合都会漏剧情 */
function item(p, st, veil = false) {
  const off = known && !saved.has(p.id); return `<button class="item ${veil ? 'slim' : ''} ${off ? 'away' : ''}" data-do="start" data-p="${p.id}">${veil ? '' : pic(p.art, 'th')}<span><b>${p.ep ? `<span class="nb">${T.ep(p.ep)}</span>${veil ? '' : ' ' + esc(p.name)}` : esc(p.name)}</b><small>${mmss(p.sec)}${off ? `<i class="off">${T.list.away}</i>` : ''}${veil || p.ep ? '' : `　${esc(p.scene)}`}</small></span>${how(st.get(p.id))}</button>`;
}
function list() {
  const { id } = route(); if (id) return serial(id); const st = C.states(pieces, events), lv = levelNow(), old = pieces.filter((p) => p.old && p.level === lv), here = pieces.filter((p) => !p.old && p.level === lv);
  const book = (x) => { const eps = epsOf(x.id), k = eps.filter((p) => st.get(p.id).done || st.get(p.id).blind).length; return `<a class="item book1" href="#/list/${x.id}">${pic(x.art, 'th')}<span><b>${esc(x.name)}</b><small>${esc(x.intro)}</small></span><em class="${k === eps.length ? 'ok' : ''}">${T.list.eps(k, eps.length)}</em></a>`; };
  return `<main class="lis"><h1 class="h1">${T.listen}</h1><p class="muted stock">${stockText()}</p>
  <div class="kinds lv" role="group">${levels().map((n) => `<button data-do="level" data-v="${n}" aria-pressed="${n === lv}">${n}</button>`).join('')}</div><p class="muted small">${T.list.level(lv, T.jlpt[lv])}</p>
  ${shows.some((x) => x.level === lv) ? `<h2 class="h2">${T.kinds[0]}</h2>${shows.filter((x) => x.level === lv).map(book).join('')}` : ''}
  ${T.kinds.slice(1).map((k) => { const xs = here.filter((p) => p.type === k); return xs.length ? `<div class="kh"><h2 class="h2">${k}</h2><button class="btn text small" data-do="stream" data-k="${k}">${T.list.stream}</button></div>${xs.map((p) => item(p, st)).join('')}` : ''; }).join('')}
  ${old.length ? `<button class="btn text" data-do="older" aria-expanded="${older}">${T.list.older(old.length, older)}</button>${older ? old.map((p) => item(p, st)).join('') : ''}` : ''}</main>`;
}
/** 一部连续剧：封面、讲什么、一集一行 */
function serial(id) {
  const x = shows.find((y) => y.id === id), eps = epsOf(id); if (!x || !eps.length) return ''; const st = C.states(pieces, events), ep = upto(st, id), next = eps.find((p) => p.ep >= ep && !st.get(p.id).skip) || eps[0];
  return `<main class="lis"><header class="uphead"><a class="iconbtn" href="#/list" aria-label="${T.back}">‹</a><h1 class="h1">${esc(x.name)}</h1></header><figure class="scene">${pic(x.art)}<figcaption>${esc(x.intro)}</figcaption></figure>
  <button class="btn primary wide" data-do="start" data-p="${next.id}">${ic('play', 20)}<span>${ep > eps.length ? T.list.first : ep > 1 ? T.list.go(next.ep) : T.list.begin}</span></button><button class="btn wide" data-do="stream" data-s="${id}">${ic('ear', 20)}${T.list.stream}</button>
  ${eps.map((p) => item(p, st, p.ep > ep)).join('')}</main>`;
}
/** 这台设备上有以前那个 App（波波岛日语，现在在 /old/）的学习记录。手机桌面上以前那个图标，打开的也是这里了，里头的老记录只能从这儿过去看 */
const before = () => { try { return ['kiwari.17', 'kiwari.16', 'kiwari.15', 'kiwari.14'].some((k) => localStorage.getItem(k)); } catch { return false; } };
function logs() {
  const d = C.daily(events), n = C.dayIndex(today()), days = Array.from({ length: Math.min(14, n + 1) }, (_, i) => C.addDays(today(), -i));
  // 没听懂的句子，按篇放在一起
  const un = new Map(); for (const u of C.unclear(pieces, events).slice(0, 40)) un.set(u.p, [...(un.get(u.p) || []), u]);
  return `<main><h1 class="h1">${T.log.title}</h1><section class="card pad"><div class="heats">${B.heat(d, 'listen', today())}${B.heat(d, 'talk', today())}${B.heat(d, 'read', today())}</div><table><thead><tr>${[...T.log.cols, T.board.read].map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${days.map((k) => { const v = d[k] || {}; return `<tr><td>${+k.slice(5, 7)}/${+k.slice(8)}</td><td>${v.listen || '–'}</td><td>${v.blind || '–'}</td><td>${v.sec ? T.log.min(Math.max(1, Math.round(v.sec / 60))) : '–'}</td><td>${v.talk || '–'}</td><td>${v.read ? T.log.chars(v.read) : '–'}</td></tr>`; }).join('')}</tbody></table></section>
  ${B.steps(C.stairs(pieces, events))}
  <h2 class="h2">${T.log.unclear}</h2>${un.size ? [...un].map(([p, xs]) => `<section class="card lines"><button class="from" data-do="start" data-p="${p.id}"><b>${name(p)}</b><span>${T.log.open}</span></button>${xs.sort((a, b) => a.i - b.i).map((u) => { const l = p.lines[u.i]; return `<button class="row" data-do="say" data-p="${p.id}" data-i="${u.i}">${ic('play', 16)}<span><span lang="ja">${said(l, u.miss)}</span><small>${esc(l.zh)}</small></span></button>`; }).join('')}</section>`).join('') : `<p class="muted">${T.log.none}</p>`}
  <div class="row2"><b class="wide">${esc(session.user)}</b><button class="btn text small" data-do="logout">${T.account.logout}</button></div>
  <div id="sync">${Y.panel(trouble)}</div>${U.panel()}${before() ? `<a class="btn text small" href="/old/">${T.old}</a>` : ''}
  <p class="muted small">${T.log.voices}</p></main>`;
}

/* ---------- 听一篇 ---------- */
// 五步都是同一个架子：上面是步骤，中间是这一步要看、要点的，最下面固定是播放和一个主要的键。
// 主要的键放完整篇才变深绿（看懂、跟读没有「放完」，一直是深绿）
let run = 0, gone = null;
const ls = () => P.p.lines, last1 = () => ls().length - 1;
const sorted = (set) => [...set].sort((a, b) => a - b);
const state = () => ({ p: P.p.id, at: Date.now(), step: P.step, t: P.t, hard: [...P.hard], miss: P.miss, still: [...P.still], sure: P.sure, soft: [...P.soft], mode: P.mode, role: P.role, redo: P.redo });
/** d：上次走到哪（draft 的样子），没有就从头 */
function open(p, d = draft() === p ? S.read('draft', null) : null) {
  A.stop(); const end = d?.step !== 4 && d?.t > p.sec - .5; // 上次已经放到头：停在放完的样子，不重放
  P = { p, step: d?.step ?? 0, t: d?.t ?? 0, hard: new Set(d?.hard), miss: { ...d?.miss }, still: new Set(d?.still), soft: new Set(d?.soft), list: null, sure: !!d && (d.sure ?? true), look: null, unfold: new Set(), redo: d?.redo ?? 0, heard: end, ended: end, rate: 1, auto: '', over: false,
    mode: d?.mode === 'one' || (d?.mode === 'act' && p.act) ? d.mode : 'all', role: p.lines.some((l) => l.who === d?.role) ? d.role : (p.lines.find((l) => l.me) || p.lines[0]).who, at: C.lineAt(p.lines, d?.t ?? 0), now: '', from: 0, text: false, rec: null, tape: new Map() };
  P.look = sorted(P.hard); last = Date.now(); touched = last; sound(p.id).catch(() => {});
}
function keep() { if (P && !P.list && !P.over && (P.step > 0 || (P.t > 5 && !P.auto))) S.write('draft', state()); }
function leave() { run++; A.stop(); A.hangUp(); beat(); bank(); keep(); for (const u of P.tape.values()) URL.revokeObjectURL(u); P = null; acc = 0; media(); hush(); }
function setStep(n, look = sorted(P.hard), t = 0) { run++; A.stop(); A.hangUp(); P.step = n; P.t = P.from = t; P.heard = P.ended = false; P.at = 0; P.now = ''; P.auto = ''; own = false; P.look = look; P.unfold.clear(); if (n === 2) P.sure = true; if (n === 3) P.still = new Set(); keep(); piece(); scrollTo(0, 0); roll(); }
/** 进到要出声的一步就开始放。只能由点击叫到这里 */
const roll = () => { if (P.step === 4) speak(); else if (P.step !== 2 && !P.ended) whole(P.t); };
async function whole(from = 0) {
  const me = ++run, p = P.p; P.ended = false; P.t = P.from = from; P.now = 'all';
  let u; try { u = await sound(p.id); } catch { toast(T.err.noAudio); return; }
  if (me !== run || !P) return;
  media(); paint();
  const ok = await A.play(u, { from, rate: P.rate, tick: (t) => { P && (P.t = t); beat(); paint(); }, state: paint });
  if (me !== run || !P) return;
  if (!ok) { paint(); return; }
  P.heard = P.ended = true; P.t = p.sec;
  if (P.step === 1) { P.sure = true; keep(); }
  if (P.step === 0) { log('blind', { p: p.id }); if (P.auto) return stream(P.auto, p.id); if (P.list) { if (P.list.xs[P.list.k + 1]) return replay(P.list.xs, P.list.k + 1); P.list.over = true; } }
  foot(); paint();
}
/** 连续播放：一部连续剧，或者这一级里的一类，一篇接一篇，照原来的先后。by 是 { s: 哪一部 } 或者 { k: 哪一类, lv }；from 是刚放完的那篇，没有就从还没听过的开始，连续剧从该听的那一集开始 */
function stream(by, from) {
  const st = C.states(pieces, events), xs = (by.s ? epsOf(by.s) : pieces.filter((p) => !p.old && p.type === by.k && p.level === by.lv)).filter((p) => !st.get(p.id).skip), i = xs.findIndex((p) => p.id === from), ep = by.s ? upto(st, by.s) : 0;
  const p = (from ? xs.slice(i + 1)[0] : xs.find((x) => (by.s ? x.ep >= ep : !past(st.get(x.id))))) || xs[0];
  if (!p) return toast(T.err.allSkipped);
  if (from && Date.now() - touched > 3600000) { foot(); paint(); return; } // 一小时没动过，多半睡着了
  const was = touched; if (P) { beat(); bank(); } else go('piece/' + p.id);
  run++; open(p, null); if (from) touched = was; P.auto = by; history.replaceState(null, '', '#/piece/' + p.id); piece(); whole();
  const n = xs[(xs.indexOf(p) + 1) % xs.length]; if (n) sound(n.id).catch(() => {});
}
/** 重听：一篇接一篇，放完最后一篇停下。只记听过一遍，不算新的篇数，也不碰他听到一半的那篇。标着的是上次没听懂的 */
function replay(xs, k = 0) {
  const p = xs[k], was = touched, e = events.filter((x) => x.k === 'done' && x.p === p.id).pop(); if (P) { beat(); bank(); } else go('piece/' + p.id);
  run++; open(p, null); if (k) touched = was; P.list = { xs, k }; P.hard = new Set(e?.hard); P.miss = { ...e?.miss }; history.replaceState(null, '', '#/piece/' + p.id); piece(); scrollTo(0, 0); whole();
  if (xs[k + 1]) sound(xs[k + 1].id).catch(() => {});
}
function media() {
  const ms = navigator.mediaSession; if (!ms) return;
  if (!P) { ms.metadata = null; return; }
  try {
    ms.metadata = new MediaMetadata({ title: title(P.p), artist: T.app, artwork: [{ src: new URL(ART + P.p.art + '.webp', location.href).href, sizes: '615x406', type: 'image/webp' }] });
    const hit = (f) => () => { touched = Date.now(); f(); };
    // 连续播放时，锁屏和耳机上的「下一首」只是换下一篇，不算跳过
    ms.setActionHandler('play', hit(toggle)); ms.setActionHandler('pause', hit(toggle)); ms.setActionHandler('nexttrack', hit(() => P && (P.auto ? stream(P.auto, P.p.id) : P.list ? DO.ahead() : jump(1)))); ms.setActionHandler('previoustrack', hit(() => P && (P.step === 4 ? jump(-1) : whole())));
  } catch { /* 老浏览器 */ }
}
function toggle() { if (!P) return; if (A.playing()) { A.pause(); return paint(); } own = false; if (A.active() && !(P.step < 4 && P.now === 'line')) A.resume(); else if (P.step === 4) speak(sample()); else whole(P.ended ? 0 : P.t); paint(); light(); }
/** 跳过：直接换下一篇，不问理由。gone 记着刚才那篇走到哪，「撤销」就回到那儿 */
function skip() {
  const { p, auto } = P; gone = { ...state(), auto }; log('skip', { p: p.id }); S.drop('draft');
  if (auto) stream(auto, p.id); else { const n = C.next(pieces, events, p.id); beat(); bank(); run++; A.stop(); A.hangUp(); open(n, null); history.replaceState(null, '', '#/piece/' + n.id); piece(); scrollTo(0, 0); whole(); }
  toast(T.skip.said(p.name), `<button data-do="unskip">${T.skip.undo}</button>`, 7000);
}
function unskip() {
  const p = pieces.find((x) => x.id === gone?.p); if (!p) return hush(); log('back', { p: p.id });
  if (P) leave(); open(p, gone); P.auto = gone.auto; gone = null; hush();
  if (route().at === 'piece') history.replaceState(null, '', '#/piece/' + p.id); else go('piece/' + p.id);
  keep(); piece(); scrollTo(0, 0); roll();
}

/* 一句怎么写出来 */
const missed = (i) => P.miss[i] || [];
/** 日语。miss 里的词标出来；给了 tap（第几句），能点的词就能点 */
const said = (l, miss = [], tap = null) => l.seg.map(([t, w]) => {
  const on = miss.includes(w); if (w === undefined || (tap === null && !on)) return ruby(t);
  return tap === null ? `<mark>${ruby(t)}</mark>` : `<span class="w" role="button" tabindex="0" data-do="word" data-i="${tap}" data-w="${esc(w)}" aria-pressed="${on}">${ruby(t)}</span>`;
}).join('');
/** 这句的词和语法。点了的词不在单子里，就加在最前面。brief：只要点了的那几个词。at：第几句，右边的「＋」加进复习时带上这一句当例句 */
function words(l, miss, brief, at) {
  const save = (p, w, zh, r1) => V.plus({ p, w, r: r1 === w ? '' : r1, zh, ja: l.ja, jz: l.zh, from: `${P.p.id}/${at}` });
  const has = new Set(l.w.map(([w]) => w)), more = l.seg.filter(([, w, , z], k) => z && miss.includes(w) && !has.has(w) && l.seg.findIndex((s) => s[1] === w) === k).map(([, w, r, z]) => [w, r, z]), all = [...more, ...l.w].filter(([w]) => !brief || miss.includes(w));
  return `${all.length ? `<dl>${all.map(([w, r, z]) => `<div class="${miss.includes(w) ? 'on' : ''}"><dt lang="ja">${esc(w)}${r !== w ? `<small>${esc(r)}</small>` : ''}</dt><dd>${esc(z)}</dd>${save('word', w, z, r)}</div>`).join('')}</dl>` : ''}${brief ? '' : l.g.map(([j, z, n]) => `<p class="gram"><b lang="ja">${esc(j)}</b> ${esc(z)}${n ? `<small>${esc(n)}</small>` : ''}${save('gram', j, z)}</p>`).join('')}`;
}
/** 「看懂」里的一句。标过的、点过的摊开词和语法；别的只有日文和中文，点了词就多出那个词。数字：没懂整个橙，只漏了词橙一半 */
function line(i) {
  const l = ls()[i], m = missed(i), on = P.hard.has(i), no = `class="no ${on ? (m.length ? 'half' : 'on') : ''}"`;
  return `<article class="ln ${on ? 'on' : ''} ${i === here() ? 'now' : ''}" data-do="read" data-i="${i}">${P.list ? `<span ${no}>${i + 1}</span>` : `<button ${no} data-do="flag" data-i="${i}" aria-pressed="${on}">${i + 1}</button>`}<div><p class="ja" lang="ja"><small>${esc(l.who)}</small>${said(l, m, i)}</p><p class="zh">${esc(l.zh)}</p>${words(l, m, !P.look.includes(i) && !P.unfold.has(i), i)}</div></article>`;
}
const redo = (i) => { const el = $(`.ln[data-i="${i}"]`); if (el) el.outerHTML = line(i); keep(); foot(); };
/** 标过的是哪几句。从「再听」回来，只算还没懂的那几句 */
const spots = () => sorted(P.hard).filter((i) => !P.again || P.look.includes(i));
/* 放到哪句，哪句亮着，滚到看得见的地方。own：他自己翻开了，正在放的那句已经看不见，就不抢；他翻回来了，或者点了哪句，再接着跟 */
let own = false, moved = 0, rolling = 0;
root.addEventListener('scroll', () => { if (Date.now() > rolling) { own = true; moved = Date.now(); } }, true);
for (const e of ['wheel', 'touchmove']) root.addEventListener(e, () => { rolling = 0; }, { passive: true });
function light(smooth = true) {
  const box = $('.read'); if (!box) return; const i = here(), was = $('.ln.now', box), el = box.children[i], view = $('.body').getBoundingClientRect(), at = (x) => x.getBoundingClientRect(), seen = (r) => r.bottom > view.top && r.top < view.bottom;
  box.dataset.i = i; was?.classList.remove('now'); el.classList.add('now');
  if (own && (Date.now() - moved < 1000 || !(was && seen(at(was))))) return; own = false;
  const r = at(el); if (r.top >= view.top && r.bottom <= view.top + view.height * .85) return;
  rolling = Date.now() + 900; $('.body').scrollBy({ top: r.top - view.top - (r.height < view.height * .7 ? view.height * .2 : 8), behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' });
}

function piece() {
  const { p, step } = P; shown = 'piece';
  if (P.over) { root.innerHTML = over(); return; }
  const { list } = P, top = `<header class="bar"><button class="iconbtn" data-do="exit" aria-label="${T.back}">${ic('back', 26)}</button><div><b>${esc(p.name)}</b><small>${T.sub(p.ep ? name(p) : p.type, p.level)}</small></div>${list ? '' : `<button class="btn text small" data-do="skip">${T.other}</button>`}</header>${list ? `<p class="nth">${T.replay.at(list.k + 1, list.xs.length)}</p>` : `<ol class="steps">${T.steps.map((s, i) => `<li><button data-do="step" data-i="${i}" ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'past' : ''}">${s}</button></li>`).join('')}</ol>`}${step === 2 ? `<div class="cap tips"><p class="muted">${(list ? T.study.old : T.study.tip).join('<br>')}</p><button class="btn small" data-do="spot">${T.study.spot}</button></div>` : ''}`;
  let body;
  if (step === 0) body = `<figure class="scene">${pic(p.art)}<figcaption>${esc(p.scene)}</figcaption></figure><p class="muted mid">${T.blind.tip}</p>`;
  else if (step === 2) body = `<section class="card read">${ls().map((_, i) => line(i)).join('')}</section>`;
  else if (step === 4) body = shadowBody();
  else body = `<div class="view">${pic(p.art)}</div><div class="cap"><p class="who"></p><span class="muted">${step === 3 && P.hard.size ? T.mark.box : T.mark.dots}</span></div><div class="dots" role="group">${ls().map((_, i) => `<button data-do="dot" data-i="${i}">${i + 1}</button>`).join('')}</div><button class="tap" data-do="mark">${step === 1 ? T.mark.tap : T.mark.still}<small></small></button>`;
  const key = (d, t) => `<button class="key" data-do="${d}">${ic(d, 20)}<small>${t}</small></button>`;
  const deck = `${step === 4 || step === 2 ? '' : `<div class="seek"><span class="now"></span><div class="rail"><i></i></div><span>${mmss(p.sec)}</span></div>`}<div class="keys"><button class="key" data-do="rate"><b>${P.rate}×</b><small>${T.speed}</small></button>${key('prev', T.prev)}<button class="key big" data-do="toggle" aria-label="${T.toggle}"></button>${key('next', T.next)}${key('again', T.again)}</div>`;
  root.innerHTML = `<div class="task fit">${top}<div class="body s${step}">${body}</div><footer class="foot">${deck}<div class="act"></div></footer></div>`;
  foot(); paint(); sayNow(); if (step === 2 && P.t) { own = false; light(false); }
}
function paint() {
  if (!P || P.over) return;
  const on = A.playing(), look = on ? 'pause' : P.ended ? 'again' : 'play', b = $('.key.big'); if (b && b.dataset.on !== look) { b.dataset.on = look; b.innerHTML = ic(on ? 'pause' : 'play', 34); }
  const i = here(); { $('[data-do=prev]').disabled = !i; $('[data-do=next]').disabled = i === last1(); }
  const s = $('.rail i'); if (s) { s.style.width = Math.min(100, P.t / P.p.sec * 100) + '%'; $('.seek .now').textContent = mmss(P.t); }
  const g = $('.dots'); if (g && g.dataset.i !== String(i)) dots();
  const r = $('.read'); if (r && r.dataset.i !== String(i)) light();
  const tip = $('.tap small'); if (tip && Date.now() > mark.until) { const t = P.step === 3 && A.active() && P.hard.has(i) ? T.mark.was : T.mark.tip; if (tip.textContent !== t) tip.textContent = t; }
}
/** 现在是第几句 */
const here = () => (P.step === 4 ? P.at : C.lineAt(ls(), P.t));
/** 他说的是哪一句：刚开口就点，说的是上一句；可要是从这一句才开始放的，就是这一句 */
const meant = () => { const k = C.meant(ls(), P.t); return ls()[k].b <= P.from ? here() : k; };
const who = (i) => `<b>${esc(ls()[i].who)}</b> ${i + 1} / ${ls().length}`;
/** 一句一个数字：放过的深一点，正在放的有圈，标了的橙色；再听时，刚才没听懂的有橙框 */
function dots() {
  const g = $('.dots'); if (!g) return; const at = here(), set = P.step === 3 ? P.still : P.hard; g.dataset.i = at; $('.who').innerHTML = who(at);
  [...g.children].forEach((x, i) => { x.className = `${i < at ? 'past' : i === at ? 'now' : ''} ${P.step === 3 && P.hard.has(i) ? 'was' : ''} ${set.has(i) ? 'on' : ''}`; x.setAttribute('aria-pressed', set.has(i)); });
}
/** 最下面的键，和标了哪几句。只换这些，不打断正在放的 */
function foot() {
  const el = $('.foot .act'); if (!el) return;
  const { step, heard } = P, set = step === 3 ? P.still : P.hard, n = set.size;
  const spot = $('[data-do=spot]'); if (spot) spot.style.visibility = spots().length ? '' : 'hidden';
  const main = (t, d, green = heard) => `<button class="btn wide ${green ? 'primary' : ''}" ${d}>${t}</button>`, to = (i) => `data-do="step" data-i="${i}"`;
  const back = P.list ? '' : `<button class="btn rew" data-do="rewind">${T.rewind}</button>`;
  const home = (green) => `<a class="btn wide ${green ? 'primary' : ''}" href="#/home">${T.over.home}</a>`, { list } = P;
  el.innerHTML = list ? (step ? (list.over ? home(true) : main(T.replay.back, 'data-do="resume"', true)) : main(T.mark.full, 'data-do="text0"', false) + (list.xs[list.k + 1] ? main(T.replay.next, 'data-do="ahead"', false) : home(heard))) : [
    () => back + main(heard ? T.blind.next : T.blind.go, to(1)),
    () => back + main(n ? T.mark.look(n) : T.mark.full, to(2)),
    () => (n ? main(T.study.next, to(3), true) + (P.again ? main(T.shadow.go, to(4), false) : '') : main(T.shadow.go, to(4), true)), // 再听以后回来看的，可以直接跟读
    () => back + (n ? main(T.mark.relook(n), 'data-do="relook"') + main(T.shadow.go, to(4), false) : main(T.shadow.go, to(4))),
    () => main(T.shadow.finish, 'data-do="finish"', true),
  ][step]();
  dots();
}
function mark() {
  const tell = (t) => { mark.until = Date.now() + 1600; $('.tap small').textContent = t; setTimeout(paint, 1650); };
  if (!A.active() && !P.ended && !P.t) return tell(T.mark.idle);
  const i = meant(); (P.step === 1 ? P.hard : P.still).add(i); P.soft.delete(i); P.sure = true; keep(); foot();
  if (navigator.vibrate) navigator.vibrate(12); tell(T.mark.marked(i + 1));
}
mark.until = 0;
/** 上一句、下一句，点了就放 */
function jump(d) { const k = here() + d; if (k < 0 || k > last1()) return; if (P.step === 4) { put(k); speak(); } else from(k); }
/** 这一句再放一遍，放完就停：没听懂，就是想反复听这一句。点大的播放键才接着往下放 */
function again() { const i = meant(); own = false; if (P.step < 4) return one(i); if (P.now === 'all') put(i); speak(sample()); }
/** 上一句、下一句。看懂那一步只放这一句；别的步接着往下放 */
const from = (i) => { own = false; if (P.step === 2) one(i); else { whole(ls()[i].a); light(); } };
/** 从头再放一遍整篇。点到第 4 遍提醒一句，不拦 */
function rewind() { P.redo++; keep(); whole(0); if (P.redo === 4 && T.enough[P.step]) toast(T.enough[P.step]); }
/** 只放这一句。放完停在句尾，再点播放就从下一句接着 */
async function one(i) {
  const me = ++run, l = ls()[i]; A.stop(); P.ended = false; P.t = P.from = l.a; P.now = 'line'; paint(); light();
  let u; try { u = await sound(P.p.id); } catch { toast(T.err.noAudioLine); return; } if (me !== run) return; media();
  const ok = await A.play(u, { from: l.a, to: l.b, rate: P.rate, tick: (t) => { P.t = Math.min(t, l.b); beat(); paint(); }, state: paint }); if (me !== run) return;
  if (ok && i === last1()) P.ended = true; paint();
}
async function hear(id, i, rate, el) {
  const p = pieces.find((x) => x.id === id), l = p?.lines[i]; if (!l) return;
  run++; $$('.playing').forEach((x) => x.classList.remove('playing')); el?.classList.add('playing');
  try { await A.play(await sound(id), { from: l.a, to: l.b, rate, tick: beat }); } catch { toast(T.err.noAudioLine); }
  el?.classList.remove('playing');
}

/* 跟读。没有一处替他算时间：轮到他，就停着等他点 */
// 全篇：原声连着放，他一起说，放完从头。单句：放一句就停，录不录、什么时候下一句，他自己点。扮演：别人的话连着放，到他那句停下
// P.now：all、act 一路放着，line 放这一句，both 对照的原声，both2 对照的自己，mine 听自己，open 在开麦克风，rec 录着，turn 等他；空的是还没开始
const myTurn = (i) => P.mode === 'act' && ls()[i].who === P.role;
const put = (i) => { P.at = i; P.t = ls()[i].a; };
const show = (now) => { P.now = now; sayNow(); paint(); };
/** 扮演时轮到他：「播放」和「重播这句」放的是这一句的示范，别的时候照 speak 自己定 */
const sample = () => (P.now && myTurn(P.at) ? 'line' : undefined);
function shadowBody() {
  const seg = (v, t, w = '') => `<button data-do="mode" data-v="${v}" data-w="${esc(w)}" aria-pressed="${v === P.mode && (!w || w === P.role)}">${esc(t)}</button>`, roles = P.p.act ? [...new Set([...ls()].sort((a, b) => !!b.me - !!a.me).map((l) => l.who))] : [];
  return `<div class="seg" role="group">${seg('all', T.shadow.all)}${seg('one', T.shadow.one)}${roles.map((w) => seg('act', T.shadow.act(w), w)).join('')}</div>
  <section class="card say"><div class="cap"><p class="who"></p><button class="sw" role="switch" data-do="text" aria-checked="${P.text}">${T.shadow.text}<i></i></button></div><p class="stat"></p><div class="txt"></div></section>
  ${P.mode === 'one' ? `<div class="mic"><button class="tap" data-do="rec"></button>${['both', 'mine'].map((k) => `<button class="key" data-do="${k}">${ic('play', 20)}<small>${T.shadow[k]}</small></button>`).join('')}</div>` : P.mode === 'act' ? `<div class="mic"><button class="tap" data-do="said">${T.shadow.pass}</button></div>` : ''}`;
}
/** 照 P.now 把跟读这一步的字和键换一遍 */
function sayNow() {
  const s = $('.say'); if (!s) return; const { at, now, mode } = P, l = ls()[at], my = myTurn(at) && !!now, had = P.tape.has(at), N = T.shadow.now;
  $('.who', s).innerHTML = who(at); $('.stat', s).textContent = A.active() && !A.playing() ? N.pause : !now ? (P.ended ? T.shadow.over : T.shadow.idle[mode]) : my && now === 'line' ? N.demo : now === 'turn' && had && mode === 'one' ? N.done : N[now]; $('.stat', s).className = `stat ${/turn|rec/.test(now) ? 'you' : ''}`;
  // 不显示字的时候放图；轮到他演的那句给中文，不然不知道该说什么
  const k = P.text ? 'ja' + at : my ? 'zh' + at : '', box = $('.txt', s), zh = `<p class="zh">${esc(l.zh)}</p>`;
  if (box.dataset.k !== k) { box.dataset.k = k; box.innerHTML = k ? (P.text ? `<p class="ja ${l.ja.length > 28 ? 'long' : ''}" lang="ja">${ruby(l.ruby)}</p>${zh}` : zh) : pic(P.p.art); box.scrollTop = 0; }
  $('[data-do=again] small').textContent = my ? T.shadow.demo : T.again;
  const tap = $('.mic .tap'); if (!tap) return; if (mode === 'act') { tap.disabled = !my; return; }
  tap.textContent = now === 'rec' ? T.shadow.said : had ? T.shadow.redo : T.shadow.rec; tap.disabled = now === 'open'; tap.classList.toggle('on', now === 'rec');
  for (const x of ['both', 'mine']) { const b = $(`.mic [data-do=${x}]`); b.disabled = !had || /rec|open/.test(now); b.classList.toggle('playing', now.startsWith(x)); }
}
async function speak(now = P.mode === 'one' ? 'line' : P.mode) {
  const me = ++run, lines = ls(); A.stop(); A.hangUp(); P.ended = false; P.from = P.t; if (now === 'act' && myTurn(P.at)) return show('turn'); show(now);
  let u; try { u = await sound(P.p.id); } catch { if (me === run) { show(''); toast(T.err.noAudioLine); } return; }
  if (me !== run) return; media();
  const state = () => { sayNow(); paint(); }, follow = (t) => { P.t = t; beat(); const i = C.lineAt(lines, t); if (i !== P.at) { P.at = i; state(); } };
  /** 放完了、还轮得到自己往下做，回 true */
  const play = async (url, o) => { const ok = await A.play(url, { state, tick: beat, ...o }); if (me !== run) return false; if (!ok) show(''); return ok; };
  const line = () => play(u, { from: lines[P.at].a, to: lines[P.at].b, rate: P.rate });
  if (now === 'all') { while (await play(u, { from: P.t, rate: P.rate, tick: follow })) { put(0); P.t = P.from = 0; sayNow(); } return; }
  if (now === 'act') {
    let j = P.at; while (j <= last1() && !myTurn(j)) j++; // 他的下一句
    if (!(await play(u, { from: lines[P.at].a, to: lines[j - 1].b, rate: P.rate, tick: follow }))) return;
    if (j > last1()) return curtain(); put(j); return show('turn');
  }
  if (now !== 'mine' && !(await line())) return;
  if (now === 'both') show('both2');
  if (now !== 'line' && !(await play(P.tape.get(P.at)))) return;
  show('turn');
}
/** 扮演走到头了：停在开头，要不要再来一遍他自己点 */
const curtain = () => { run++; A.stop(); put(0); P.ended = true; show(''); };
/** 录音；录着的时候再点，就是说完了：停下，放开麦克风，把原声和他的接着放一遍 */
async function record() {
  const i = P.at, me = P.now === 'rec' ? run : ++run;
  if (P.now === 'rec') {
    const r = P.rec; P.rec = null; const b = await r?.stop(); if (me !== run || !r) return; if (!b) { show('turn'); return toast(T.err.micBroken); }
    if (P.tape.has(i)) URL.revokeObjectURL(P.tape.get(i)); P.tape.set(i, URL.createObjectURL(b)); return speak('both');
  }
  A.stop(); A.hangUp(); if (!A.canRecord()) { show('turn'); return toast(T.err.micNone); }
  show('open'); let r; try { r = await A.record(); } catch (e) { if (me === run) { A.hangUp(); show('turn'); toast(e?.name === 'NotAllowedError' ? T.err.micDenied : T.err.micBroken); } return; }
  if (me === run) { P.rec = r; show('rec'); }
}
function finish() {
  run++; A.stop(); A.hangUp(); beat(); bank();
  const hard = sorted(new Set([...P.hard, ...P.still])), miss = Object.fromEntries(hard.filter((i) => missed(i).length).map((i) => [i, missed(i)]));
  log('done', { p: P.p.id, hard, ...(Object.keys(miss).length ? { miss } : {}), still: sorted(P.still), ...(P.sure ? {} : { quick: 1 }) }); P.over = true; S.drop('draft'); media(); hush(); piece(); scrollTo(0, 0);
}
function over() {
  const d = C.daily(events), n = C.next(pieces, events, P.p.id), v = C.verdict(pieces, events, P.p.id), st = C.states(pieces, events).get(P.p.id), re = st.done > 1;
  // 连续剧听完一集，正想知道后面：下一篇轮到别的，也给他一个接着听的键
  const ep = P.p.ep && !n.ep ? epsOf(P.p.show).find((p) => p.ep === P.p.ep + 1 && !C.states(pieces, events).get(p.id).done) : null;
  // 没走过「标记」和「看懂」就点了完成：不知道他听懂多少，不说。下一篇是连续剧，键上写着第几集，不说难易：轮到哪集是哪集
  const said = [P.sure && v.total ? T.over.got(v.got, v.total) : '', n.ep || !v.total ? '' : T.over.move[Math.sign(v.move) + 1]].filter(Boolean);
  return `<main class="over"><div class="stamp">${pic('i-stamp')}</div><h1 class="h1">${re ? T.over.re(C.times(st)) : T.over.title(d[today()].listen)}</h1>${re ? `<p class="muted">${T.over.reHint}</p>` : ''}${said.length ? `<p>${said.join('')}</p>` : ''}${re ? '' : B.brief(d, 'listen', today(), goals().listen)}<button class="btn primary wide" data-do="start" data-p="${n.id}">${T.over.next(name(n))}</button>${ep ? `<button class="btn wide" data-do="start" data-p="${ep.id}">${T.over.ep(ep.ep)}</button>` : ''}<a class="btn wide" href="#/home">${T.over.home}</a></main>`;
}

/* ---------- 点了什么 ---------- */
const RATES = [1, .75, .6, 1.25];
const DO = {
  logout: () => { if (!logout()) toast(T.account.storage); },
  start: (b) => { const p = pieces.find((x) => x.id === b.dataset.p), in_ = route().at === 'piece'; if (P) leave(); open(p); if (in_) history.replaceState(null, '', '#/piece/' + p.id); else go('piece/' + p.id); piece(); scrollTo(0, 0); roll(); },
  level: (b) => { S.write('level', +b.dataset.v); older = false; draw(); }, older: () => { older = !older; draw(); }, stream: (b) => stream(b.dataset.s ? { s: b.dataset.s } : { k: b.dataset.k, lv: levelNow() }),
  exit: () => { if (history.length > 1 && shownFrom) history.back(); else go('home', true); },
  step: (b) => setStep(+b.dataset.i), relook: () => { const xs = sorted(P.still); for (const i of xs) { P.hard.add(i); P.soft.delete(i); } P.again = true; setStep(2, xs, ls()[xs[0]].a); }, toggle, skip, unskip, mark, finish, again, rewind,
  prev: () => jump(-1), next: () => jump(1),
  rate: (b) => { P.rate = RATES[(RATES.indexOf(P.rate) + 1) % RATES.length]; if (!/mine|both2/.test(P.now)) A.setRate(P.rate); $('b', b).textContent = P.rate + '×'; },
  dot: (b) => { const i = +b.dataset.i, set = P.step === 1 ? P.hard : P.still; if (!set.delete(i)) set.add(i); else if (P.step === 1) { delete P.miss[i]; P.soft.delete(i); } P.sure = true; keep(); foot(); },
  say: (b) => hear(b.dataset.p, +b.dataset.i, 1, b),
  read: (b) => { const i = +b.dataset.i; P.unfold.add(i); redo(i); own = false; one(i); },
  spot: () => { const xs = spots(), i = here(), fresh = !P.now && !P.t; own = false; one(xs.find((x) => x > i || (fresh && x === i)) ?? xs[0]); },
  // 整句没懂：没标的标上，只漏了词的改成整句，再点取消
  flag: (b) => { const i = +b.dataset.i; P.soft.delete(i); if (P.hard.has(i) && !missed(i).length) P.hard.delete(i); else { P.hard.add(i); if (!P.look.includes(i)) P.look.push(i); } delete P.miss[i]; redo(i); },
  // 点词：看意思，也记成漏了它。soft 是只因为点了词才算进来的句子，词都取消了，这句也就不算了
  word: (b) => { const i = +b.dataset.i, w = b.dataset.w, xs = missed(i), ys = xs.includes(w) ? xs.filter((x) => x !== w) : [...xs, w]; if (!P.hard.has(i)) { P.hard.add(i); P.soft.add(i); } if (ys.length) P.miss[i] = ys; else { delete P.miss[i]; if (P.soft.delete(i)) P.hard.delete(i); } redo(i); },
  replay: () => replay(due()), ahead: () => { const { xs, k } = P.list; if (xs[k + 1]) replay(xs, k + 1); }, text0: () => setStep(2, undefined, P.ended ? 0 : P.t), resume: () => setStep(0, undefined, P.t),
  mode: (b) => { const { v, w } = b.dataset; if (v === P.mode && (!w || w === P.role)) return; P.mode = v; if (w) P.role = w; put(w ? 0 : P.at); $('.body').innerHTML = shadowBody(); speak(); },
  text: (b) => { P.text = !P.text; b.setAttribute('aria-checked', P.text); sayNow(); }, rec: record, both: () => speak('both'), mine: () => speak('mine'), said: () => (P.at === last1() ? curtain() : jump(1)),
  goalOn: (b) => { const x = aim[b.dataset.k]; x.on = !x.on; draw(); }, goalBy: (b) => { B.move(aim, b.dataset.k, +b.dataset.v); draw(); }, goalFrom: (b) => { B.date(aim, b.dataset.k, 'start', b.dataset.v, today()); draw(); },
  goalSave: () => { for (const c of B.changes(goals(), aim)) log('goal', c); aim = null; go('home'); toast(T.board.goalPage.saved); },
  update: (b) => U.check(b, toast), noinstall: () => { S.write('noinstall', true); draw(); }, sync: (b) => { b.disabled = true; b.textContent = T.sync.busy; sync(true); }, ...R.DO, ...L.DO, ...V.DO,
};
let shownFrom = false; addEventListener('hashchange', () => { shownFrom = true; });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do]?.(b); else if (!b && e.target.closest('#toast')) hush(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.w')) e.target.click(); });
$('#app').addEventListener('pointerdown', (e) => { const s = e.target.closest('.seek'); if (!s || !P) return; const r = $('.rail', s).getBoundingClientRect(), t = Math.max(0, Math.min(.995, (e.clientX - r.left) / r.width)) * P.p.sec; P.t = P.from = t; P.ended = false; if (A.active()) A.seek(t); paint(); });

/* ---------- 开始 ---------- */
R.link({ root, pic, ic, go, draw, log: (k, more) => { log(k, more); if (k === 'read') stock(); }, text: K.text, sound: K.story, toast, plus: V.plus, today, saved: K.kept, known: () => known, events: () => events });
L.link({ root, pic, ic, go, draw, toast, today, sync, due: V.count, level: () => C.level(pieces, events), said: () => C.daily(events)[today()]?.talk || 0 });
V.link({ root, pic, ic, go, draw, log, toast, hush, today, events: () => events, replay: replayKey, hear: (id, i, el) => { const p = pieces.find((x) => x.id === id); if (!p?.lines[i]) return false; hear(id, i, 1, el); return true; } });
(async () => {
  const books = R.load();
  try { const r = await fetch('./data/pieces.json'); const j = await r.json(); pieces = j.pieces || []; shows = j.shows || []; } catch { root.innerHTML = `<main><h1 class="h1">${T.err.closed}</h1><p>${T.err.first}</p></main>`; }
  await books; if (pieces.length) draw();
  const synced = check(); navigator.storage?.persist?.().catch(() => {});
  // 新版装好了：没在听、没在读就重新载入一次，不然就等他离开这一篇
  U.watch(() => !P && !R.reading() && !L.busy() && !V.reviewing() && !V.busy() && !aim); U.hello(toast);
  // 新设备先对上记录，才知道他在读哪本，不然会先存错一本
  if (S.read('synced', 0)) stock(); synced.finally(stock); setInterval(() => { if (!document.hidden) sync(); }, 300000);
})();
}
