import * as C from './core.js';
import * as S from './store.js';
import * as Y from './sync.js';
import * as A from './player.js';
import { T } from './copy.js';
import * as B from './board.js';
const { esc, ruby, mmss } = C;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ART = '../art/', root = $('#app');
const pic = (n, c = '', alt = '') => `<img class="${c}" src="${ART}${n}.webp" alt="${alt}" decoding="async">`;
const I = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', again: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>', prev: '<path d="M18 5.5v13L9 12z" fill="currentColor"/><path d="M6 5.5v13"/>', next: '<path d="M6 5.5v13l9-6.5z" fill="currentColor"/><path d="M18 5.5v13"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"/>', ear: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="5" height="7" rx="2"/><rect x="16" y="13.5" width="5" height="7" rx="2"/>', log: '<rect x="4" y="5" width="16" height="15.5" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
};
const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- 记录 ---------- */
let pieces = [], mine = S.read('mine', []), talks = Y.talked(), events = [];
const gather = () => { events = C.merge(talks, mine, ...Object.values(S.read('others', {})).map((o) => o.events)); };
gather();
const today = () => C.dayOf(Date.now());
function log(k, more = {}) {
  const at = Date.now(); mine = [...S.read('mine', mine), { id: S.uid(), at, day: C.dayOf(at), k, ...more }];
  if (!S.write('mine', mine)) toast(T.err.full);
  gather(); if (k === 'done' || k === 'skip' || k === 'back') sync(); else soon();
}
/* 练了几秒：放着录音、录着音，或者一分钟内动过手，都算 */
let acc = 0, last = 0, touched = 0;
function beat() { const n = Date.now(), gap = (n - last) / 1000; last = n; if (!P || P.over || gap > 6 || gap <= 0) return; if (((A.playing() || busy) && n - touched < 2700000) || (!document.hidden && n - touched < 60000)) acc += gap; if (acc >= 120) bank(); }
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
async function sync() {
  clearTimeout(later); const [r, t] = await Promise.allSettled([Y.run(S.read('mine', [])), Y.talk()]);
  trouble = r.reason ? (r.reason instanceof Y.Stop ? r.reason.message : T.err.sync) : ''; let news = !!(r.value || r.reason?.fresh);
  if (t.value && JSON.stringify(t.value) !== JSON.stringify(talks)) { talks = t.value; news = true; }
  if (news) gather(); if (!trouble) met = Date.now();
  calm(news); const s = $('#sync'); if (s) s.innerHTML = Y.panel(trouble);
}
addEventListener('online', () => { check(); stock(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { bank(); keep(); sync(); return; }
  last = Date.now(); if (!P) draw(); check(); refresh();
});

/* ---------- 内容和录音 ---------- */
const urls = new Map();
const audioOf = (id) => `./audio/${id}.mp3`;
async function sound(id) {
  if (urls.has(id)) return urls.get(id);
  let b = await S.getFile('audio/' + id).catch(() => null);
  if (!b) { const r = await fetch(audioOf(id)); if (!r.ok) throw new Error(id); b = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }); S.putFile('audio/' + id, b).catch(() => {}); saved.add(id); }
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
const saved = new Set();
async function refresh() {
  try { const r = await fetch('./data/pieces.json', { cache: 'no-cache' }); const j = await r.json(); if (j.pieces?.length && JSON.stringify(j.pieces) !== JSON.stringify(pieces)) { pieces = j.pieces; if (!P) draw(); } } catch { /* 没网：用手里的 */ }
  stock();
}
/** 录音一篇一篇存进手机，没网也能听。known：手机里有哪几篇已经查过，没查之前列表上不说 */
let stocking = false, known = false;
async function stock() {
  if (stocking) return; stocking = true;
  try {
    const have = new Set(await S.fileKeys());
    for (const k of have) if (String(k).startsWith('audio/')) saved.add(String(k).slice(6));
    if (!known) { known = true; if (route().at === 'list') draw(); }
    // 配图也先存好。钥匙名跟 sw.js 里的一样，没网时由它拿出来
    for (const n of new Set(pieces.map((p) => p.art))) { const u = new URL(`${ART}${n}.webp`, location.href).href; if (have.has('art|' + u)) continue; const r = await fetch(u); if (r.ok) await S.putFile('art|' + u, { type: 'image/webp', body: await r.arrayBuffer() }); }
    for (const p of pieces) if (!saved.has(p.id)) { const r = await fetch(audioOf(p.id)); if (!r.ok) continue; await S.putFile('audio/' + p.id, new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); saved.add(p.id); stocked(p.id); }
  } catch { /* 断网了，下次接着 */ } stocking = false;
}

/* ---------- 页面 ---------- */
const route = () => { const [at = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { at: at || 'home', id }; };
const go = (h, swap) => { if (swap) { history.replaceState(null, '', '#/' + h); draw(); } else location.hash = '#/' + h; };
let P = null, shown = '', renew = false;
function draw() {
  const r = route();
  if (r.at === 'piece') { if (!P || P.p.id !== r.id) { const p = pieces.find((x) => x.id === r.id); if (!p) { if (pieces.length) go('home', true); return; } open(p); } return piece(); }
  if (P) leave(); if (renew) return location.reload();
  const views = { home, list, log: logs }, y = shown === r.at ? scrollY : 0;
  root.innerHTML = (views[r.at] || home)() + tabs(r.at); shown = r.at; scrollTo(0, y);
}
addEventListener('hashchange', draw);
const tabs = (at) => `<nav class="tabs">${[['home', 'home'], ['list', 'ear'], ['log', 'log']].map(([h, i]) => `<a href="#/${h}" ${at === h ? 'aria-current="page"' : ''}>${ic(i, 23)}<span>${T.tabs[h]}</span></a>`).join('')}</nav>`;
/* 弹一句话。停多久看字数；听一篇的时候出在最上面，下面的东西让开，不盖住键。点一下就收 */
let toasting = 0;
const hush = () => { clearTimeout(toasting); $('#toast').hidden = true; root.style.removeProperty('--toast'); };
function toast(t, act = '', more = 0) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${act}`; el.className = P && !P.over ? 'top' : ''; el.hidden = false;
  if (el.className) root.style.setProperty('--toast', el.offsetHeight + 8 + 'px');
  clearTimeout(toasting); toasting = setTimeout(hush, Math.max(3500, 1500 + t.length * 170) + more);
}

/** 一篇叫什么。连续剧前面带第几集 */
const name = (p) => esc(p.ep ? T.ep(p.ep, p.name) : p.name);
const card = (kind, foot) => B.card(C.daily(events), kind, today(), foot);
/** 这台设备上听到一半的那篇。后来在别的设备上听完了，就不接着听了 */
const draft = () => { const d = S.read('draft', null), p = d && pieces.find((x) => x.id === d.p); return p && (d.step > 0 || d.t > 5) && !events.some((e) => e.k === 'done' && e.p === d.p && e.at > (d.at || 0)) ? p : null; };
const day = () => { const m = Math.round((C.daily(events)[today()]?.sec || 0) / 60), [, mo, da] = today().split('-'); return T.date(+mo, +da, C.dayIndex(today()) + 1) + (stale ? T.stale : m ? T.minutes(m) : ''); };
function home() {
  const w = draft(), n = w || (pieces.length ? C.next(pieces, events) : null);
  return `<main class="home ${stale ? 'stale' : ''}"><div class="sky"><h1>${T.app}</h1><p>${day()}</p></div><div class="two">
  ${card('listen', n ? `<button class="btn primary wide" data-do="start" data-p="${n.id}">${ic('play', 20)}<span>${w ? T.resume(name(n)) : T.start(name(n))}</span></button>` : `<p class="muted pad">${T.loading}</p>`)}
  ${card('talk', `<a class="btn wide" href="https://claude.ai/recents" target="_blank" rel="noopener">${T.claude}</a>`)}</div>${install()}</main>`;
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const install = () => (standalone() || S.read('noinstall', false) || !/iPhone|iPad|Android/.test(navigator.userAgent) ? '' : `<section class="card tip"><p><b>${T.install.title}</b><br>${/Android/.test(navigator.userAgent) ? T.install.android : T.install.ios}</p><button class="btn small" data-do="noinstall">${T.install.ok}</button></section>`);

/* 听力：一次看一类。最早那十篇收在最下面 */
let older = false;
const kindNow = () => { const k = S.read('kind', ''); return T.kinds.includes(k) ? k : T.kinds[0]; };
/** 连续剧该听第几集了：最远听到的那集的下一集 */
const upto = (st) => Math.max(0, ...pieces.filter((p) => p.ep && ((s) => s.done || s.blind || s.skip)(st.get(p.id))).map((p) => p.ep)) + 1;
const stockText = () => { const n = pieces.length, k = pieces.filter((p) => saved.has(p.id)).length; return !known ? T.list.count(n) : k === n ? T.list.all(n) : T.list.some(n, k); };
const stocked = (id) => { if (route().at !== 'list') return; $('.stock').textContent = stockText(); $(`.item[data-p="${id}"]`)?.classList.remove('away'); $(`.item[data-p="${id}"] .off`)?.remove(); };
function list() {
  const st = C.states(pieces, events), kind = kindNow(), old = pieces.filter((p) => p.old), ep = upto(st);
  const item = (p) => {
    // 还没听到的集只写第几集：名字、图、场合都会漏剧情
    const s = st.get(p.id), off = known && !saved.has(p.id), veil = p.ep > ep;
    return `<button class="item ${veil ? 'slim' : ''} ${off ? 'away' : ''}" data-do="start" data-p="${p.id}">${veil ? '' : pic(p.art, 'th')}<span><b>${veil ? T.ep(p.ep) : name(p)}</b><small>${T.list.meta(p.level, mmss(p.sec))}${off ? `<i class="off">${T.list.away}</i>` : ''}</small></span><em class="${s.done ? 'ok' : ''}">${s.done ? T.list.done(s.done) : s.skip ? T.list.skipped : s.blind ? T.list.heard : ''}</em></button>`;
  };
  return `<main><h1 class="h1">${T.listen}</h1><p class="muted stock">${stockText()}</p>
  <div class="kinds" role="group">${T.kinds.map((k) => `<button data-do="kind" data-k="${k}" aria-pressed="${k === kind}">${k}</button>`).join('')}</div>
  <button class="btn wide" data-do="stream">${ic('ear', 20)}${T.list.stream}</button>
  ${pieces.filter((p) => !p.old && p.type === kind).map(item).join('')}
  ${old.length ? `<button class="btn text" data-do="older" aria-expanded="${older}">${T.list.older(old.length, older)}</button>${older ? old.map(item).join('') : ''}` : ''}</main>`;
}
function logs() {
  const d = C.daily(events), n = C.dayIndex(today()), days = Array.from({ length: Math.min(14, n + 1) }, (_, i) => C.addDays(today(), -i));
  // 没听懂的句子，按篇放在一起
  const un = new Map(); for (const u of C.unclear(pieces, events).slice(0, 40)) un.set(u.p, [...(un.get(u.p) || []), u]);
  return `<main><h1 class="h1">${T.log.title}</h1><section class="card pad"><div class="heats">${B.heat(d, 'listen', today())}${B.heat(d, 'talk', today())}</div><table><thead><tr>${T.log.cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${days.map((k) => { const v = d[k] || {}; return `<tr><td>${+k.slice(5, 7)}/${+k.slice(8)}</td><td>${v.listen || '–'}</td><td>${v.blind || '–'}</td><td>${v.sec ? T.log.min(Math.max(1, Math.round(v.sec / 60))) : '–'}</td><td>${v.talk || '–'}</td></tr>`; }).join('')}</tbody></table></section>
  <h2 class="h2">${T.log.unclear}</h2>${un.size ? [...un].map(([p, xs]) => `<section class="card lines"><button class="from" data-do="start" data-p="${p.id}"><b>${name(p)}</b><span>${T.log.open}</span></button>${xs.sort((a, b) => a.i - b.i).map((u) => { const l = p.lines[u.i]; return `<button class="row" data-do="say" data-p="${p.id}" data-i="${u.i}">${ic('play', 16)}<span><span lang="ja">${said(l, u.miss)}</span><small>${esc(l.zh)}</small></span></button>`; }).join('')}</section>`).join('') : `<p class="muted">${T.log.none}</p>`}
  <div id="sync">${Y.panel(trouble)}</div>
  <p class="muted small">${T.log.voices}</p></main>`;
}

/* ---------- 听一篇 ---------- */
// 五步都是同一个架子：上面是步骤，中间是这一步要看、要点的，最下面固定是播放和一个主要的键。
// 主要的键放完整篇才变深绿（看懂、跟读没有「放完」，一直是深绿）
let busy = false, run = 0, gone = null;
const ls = () => P.p.lines, last1 = () => ls().length - 1;
const sorted = (set) => [...set].sort((a, b) => a - b);
const state = () => ({ p: P.p.id, at: Date.now(), step: P.step, t: P.t, hard: [...P.hard], miss: P.miss, still: [...P.still], sure: P.sure });
/** d：上次走到哪（draft 的样子），没有就从头 */
function open(p, d = draft() === p ? S.read('draft', null) : null) {
  A.stop(); const end = d?.t > p.sec - .5; // 上次已经放到头：停在放完的样子，不重放
  P = { p, step: d?.step ?? 0, t: d?.t ?? 0, hard: new Set(d?.hard), miss: { ...d?.miss }, still: new Set(d?.still), sure: !!d && (d.sure ?? true), look: null, unfold: new Set(), heard: end, ended: end, rate: 1, auto: '', over: false,
    mode: 'all', role: (p.lines.find((l) => l.me) || p.lines[0]).who, at: 0, text: false, rec: S.read('recOn', false), tape: new Map() };
  P.look = sorted(P.hard); last = Date.now(); touched = last; sound(p.id).catch(() => {});
}
function keep() { if (P && !P.over && (P.step > 0 || (P.t > 5 && !P.auto))) S.write('draft', state()); }
function leave() { run++; busy = false; A.stop(); A.hangUp(); beat(); bank(); keep(); for (const u of P.tape.values()) URL.revokeObjectURL(u); P = null; acc = 0; media(); hush(); }
function setStep(n, look = sorted(P.hard)) { run++; busy = false; A.stop(); A.hangUp(); P.step = n; P.t = 0; P.heard = P.ended = false; P.at = 0; P.auto = ''; P.look = look; P.unfold.clear(); if (n === 2) P.sure = true; if (n === 3) P.still = new Set(); keep(); piece(); scrollTo(0, 0); roll(); }
/** 进到要出声的一步就开始放。只能由点击叫到这里 */
const roll = () => { if (P.step === 4) shadow(); else if (P.step !== 2 && !P.ended) whole(P.t); };
async function whole(from = 0) {
  const me = ++run, p = P.p; P.ended = false;
  let u; try { u = await sound(p.id); } catch { toast(T.err.noAudio); return; }
  if (me !== run || !P) return;
  media(); paint();
  const ok = await A.play(u, { from, rate: P.rate, tick: (t) => { P && (P.t = t); beat(); paint(); }, state: paint });
  if (me !== run || !P) return;
  if (!ok) { paint(); return; }
  P.heard = P.ended = true; P.t = p.sec;
  if (P.step === 1) { P.sure = true; keep(); }
  if (P.step === 0) { log('blind', { p: p.id }); if (P.auto) return stream(P.auto, p.id); }
  foot(); paint();
}
/** 连续播放：这一类里一篇接一篇，照原来的先后。from 是刚放完的那篇；没有就从还没听过的开始，连续剧从该听的那一集开始 */
function stream(kind, from) {
  const st = C.states(pieces, events), xs = pieces.filter((p) => !p.old && p.type === kind && !st.get(p.id).skip), i = pieces.findIndex((p) => p.id === from), ep = upto(st);
  const p = xs.find((x) => (from ? pieces.indexOf(x) > i : x.ep ? x.ep >= ep : !st.get(x.id).blind && !st.get(x.id).done)) || xs[0];
  if (!p) return toast(T.err.allSkipped);
  if (from && Date.now() - touched > 3600000) { foot(); paint(); return; } // 一小时没动过，多半睡着了
  const was = touched; if (P) { beat(); bank(); } else go('piece/' + p.id);
  run++; open(p, null); if (from) touched = was; P.auto = kind; history.replaceState(null, '', '#/piece/' + p.id); piece(); whole();
  const n = xs[(xs.indexOf(p) + 1) % xs.length]; if (n) sound(n.id).catch(() => {});
}
function media() {
  const ms = navigator.mediaSession; if (!ms) return;
  if (!P) { ms.metadata = null; return; }
  try {
    ms.metadata = new MediaMetadata({ title: P.p.ep ? T.ep(P.p.ep, P.p.name) : P.p.name, artist: T.app, artwork: [{ src: new URL(ART + P.p.art + '.webp', location.href).href, sizes: '615x406', type: 'image/webp' }] });
    const hit = (f) => () => { touched = Date.now(); f(); };
    // 连续播放时，锁屏和耳机上的「下一首」只是换下一篇，不算跳过
    ms.setActionHandler('play', hit(toggle)); ms.setActionHandler('pause', hit(toggle)); ms.setActionHandler('nexttrack', hit(() => P && (P.auto ? stream(P.auto, P.p.id) : jump(1)))); ms.setActionHandler('previoustrack', hit(() => P && P.step < 4 && whole()));
  } catch { /* 老浏览器 */ }
}
function toggle() { if (!P) return; if (P.step === 4) return busy ? halt() : shadow(); if (A.playing()) A.pause(); else if (A.active()) A.resume(); else whole(P.ended ? 0 : P.t); paint(); }
/** 跳过：直接换下一篇，不问理由。gone 记着刚才那篇走到哪，「撤销」就回到那儿 */
function skip() {
  const { p, auto } = P; gone = { ...state(), auto }; log('skip', { p: p.id }); S.drop('draft');
  if (auto) stream(auto, p.id); else { const n = C.next(pieces, events, p.id); beat(); bank(); run++; busy = false; A.stop(); A.hangUp(); open(n, null); history.replaceState(null, '', '#/piece/' + n.id); piece(); scrollTo(0, 0); whole(); }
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
/** 这句的词和语法。点了的词不在单子里，就加在最前面 */
function words(l, miss) {
  const has = new Set(l.w.map(([w]) => w)), more = l.seg.filter(([, w, , z], k) => z && miss.includes(w) && !has.has(w) && l.seg.findIndex((s) => s[1] === w) === k).map(([, w, r, z]) => [w, r, z]), all = [...more, ...l.w];
  return `${all.length ? `<dl>${all.map(([w, r, z]) => `<div class="${miss.includes(w) ? 'on' : ''}"><dt lang="ja">${esc(w)}${r !== w ? `<small>${esc(r)}</small>` : ''}</dt><dd>${esc(z)}</dd></div>`).join('')}</dl>` : ''}${l.g.map(([j, z, n]) => `<p class="gram"><b lang="ja">${esc(j)}</b> ${esc(z)}${n ? `<small>${esc(n)}</small>` : ''}</p>`).join('')}`;
}
/** 第几句。没懂整个橙，只漏了词橙一半 */
const no = (i) => `<span class="no ${P.hard.has(i) ? (missed(i).length ? 'half' : 'on') : ''}">${i + 1}</span>`;
/** 「看懂」里的一句。没标的只有字，点一下才打开；打开只是看，不算没听懂 */
function line(i) {
  const l = ls()[i], on = P.hard.has(i), m = missed(i);
  if (!P.look.includes(i) && !P.unfold.has(i)) return `<button class="row" data-l="${i}" data-do="unfold" data-i="${i}">${no(i)}<span><span lang="ja">${ruby(l.ruby)}</span><small>${esc(l.zh)}</small></span></button>`;
  return `<article class="study ${P.look.includes(i) ? 'card' : ''}" data-l="${i}"><header>${no(i)}<span class="muted">${esc(l.who)}</span><button class="key" data-do="hear" data-i="${i}" data-r="1" aria-label="${T.study.play}">${ic('play', 18)}</button><button class="key" data-do="hear" data-i="${i}" data-r="0.7">${T.study.slow}</button></header><p class="ja" lang="ja">${on ? said(l, m, i) : ruby(l.ruby)}</p><p class="zh">${esc(l.zh)}</p>${words(l, m)}<button class="btn text small" data-do="flag" data-i="${i}">${on ? T.study.unmark : T.study.mark}</button></article>`;
}
const redo = (i) => { const el = $(`[data-l="${i}"]`); if (el) el.outerHTML = line(i); keep(); foot(); };

function piece() {
  const { p, step } = P; shown = 'piece';
  if (P.over) { root.innerHTML = over(); return; }
  const top = `<header class="bar"><button class="iconbtn" data-do="exit" aria-label="${T.back}">${ic('back', 26)}</button><div><b>${esc(p.name)}</b><small>${T.sub(p.ep ? T.ep(p.ep) : p.type, p.level)}</small></div><button class="btn text small" data-do="skip">${T.other}</button></header><ol class="steps">${T.steps.map((s, i) => `<li><button data-do="step" data-i="${i}" ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'past' : ''}">${s}</button></li>`).join('')}</ol>`;
  let body;
  if (step === 0) body = `<figure class="scene">${pic(p.art)}<figcaption>${esc(p.scene)}</figcaption></figure><p class="muted mid">${T.blind.tip}</p>`;
  else if (step === 2) {
    const rest = ls().map((_, i) => i).filter((i) => !P.look.includes(i));
    body = `${P.look.length ? `<p class="muted">${T.study.tip}</p>${P.look.map(line).join('')}${rest.length ? `<h2 class="h2">${T.study.rest(rest.length)}</h2>` : ''}` : `<p class="muted">${T.study.none}</p>`}${rest.length ? `<section class="card lines">${rest.map(line).join('')}</section>` : ''}`;
  } else if (step === 4) body = shadowBody();
  else body = `${pic(p.art, 'pic')}<div class="marks"></div><button class="tap" data-do="mark">${step === 1 ? T.mark.tap : T.mark.still}<small></small></button>`;
  const key = (d, t) => `<button class="key" data-do="${d}">${ic(d, 20)}<small>${t}</small></button>`;
  const deck = step === 2 ? '' : `${step === 4 ? '' : `<div class="seek"><div class="rail"><i></i></div><div class="time"><span class="now"></span><span>${mmss(p.sec)}</span></div></div>`}<div class="keys"><button class="key" data-do="rate"><b>${P.rate}×</b><small>${T.speed}</small></button>${key('prev', T.prev)}<button class="key big" data-do="toggle" aria-label="${T.toggle}"></button>${key('next', T.next)}</div>`;
  root.innerHTML = `<div class="task ${step === 2 ? '' : 'fit'}">${top}<div class="body s${step}">${body}</div><footer class="foot">${deck}<div class="act"></div></footer></div>`;
  foot(); paint();
}
function paint() {
  if (!P || P.over) return;
  const on = P.step === 4 ? busy : A.playing(), look = on ? 'pause' : P.ended ? 'again' : 'play', b = $('.key.big'); if (b && b.dataset.on !== look) { b.dataset.on = look; b.innerHTML = ic(look, 34); }
  const s = $('.rail i'); if (s) { s.style.width = Math.min(100, P.t / P.p.sec * 100) + '%'; $('.time .now').textContent = mmss(P.t); }
  const tip = $('.tap small'); if (tip && Date.now() > mark.until) { const t = P.step === 3 && A.active() && P.hard.has(C.lineAt(ls(), P.t)) ? T.mark.was : T.mark.tip; if (tip.textContent !== t) tip.textContent = t; }
}
/** 最下面的键，和标了哪几句。只换这些，不打断正在放的 */
function foot() {
  const el = $('.foot .act'); if (!el) return;
  const { step, heard } = P, set = step === 3 ? P.still : P.hard, n = set.size;
  const main = (t, d, green = heard) => `<button class="btn wide ${green ? 'primary' : ''}" ${d}>${t}</button>`, to = (i) => `data-do="step" data-i="${i}"`;
  el.innerHTML = [
    () => main(heard ? T.blind.next : T.blind.go, to(1)),
    () => main(n ? T.mark.look(n) : T.mark.full, to(2)),
    () => (n ? main(T.study.next, to(3), true) + (P.again ? main(T.shadow.go, to(4), false) : '') : main(T.shadow.go, to(4), true)), // 再听以后回来看的，可以直接跟读
    () => (n ? main(T.mark.relook(n), 'data-do="relook"') + main(T.shadow.go, to(4), false) : main(T.shadow.go, to(4))),
    () => main(T.shadow.finish, 'data-do="finish"', true),
  ][step]();
  const m = $('.marks'); if (!m) return;
  m.innerHTML = n ? `<span class="muted">${T.mark.undo}</span>${sorted(set).reverse().map((i) => `<button data-do="unmark" data-i="${i}">${i + 1}</button>`).join('')}` : ''; // 只占一行，后标的在前：多了往右滑，大按钮不会挪
  $$('.rail b').forEach((x) => x.remove());
  const at = (i, c) => { const l = ls()[i]; return `<b class="${c}" style="left:${l.a / P.p.sec * 100}%;width:${(l.b - l.a) / P.p.sec * 100}%"></b>`; };
  $('.rail').insertAdjacentHTML('beforeend', (step === 3 ? sorted(P.hard).filter((i) => !set.has(i)).map((i) => at(i, 'was')).join('') : '') + sorted(set).map((i) => at(i, '')).join(''));
}
function mark() {
  const tell = (t) => { mark.until = Date.now() + 1600; $('.tap small').textContent = t; setTimeout(paint, 1650); };
  if (!A.active() && !P.ended && !P.t) return tell(T.mark.idle);
  // 放完了才点，说的是最后一句
  const i = P.ended ? last1() : C.meant(ls(), P.t); (P.step === 1 ? P.hard : P.still).add(i); P.sure = true; keep(); foot();
  if (navigator.vibrate) navigator.vibrate(12); tell(T.mark.marked(i + 1));
}
mark.until = 0;
/** 上一句、下一句。刚开口就点上一句，回到再前面一句 */
function jump(d) {
  const i = C.lineAt(ls(), P.t), k = d > 0 ? i + 1 : P.ended ? last1() : P.t - ls()[i].a > 1.2 ? i : Math.max(0, i - 1); if (k > last1() || (P.ended && d > 0)) return;
  P.t = ls()[k].a; if (A.active()) A.seek(P.t); else if (P.ended) whole(P.t); paint();
}
async function hear(id, i, rate, el) {
  const p = pieces.find((x) => x.id === id), l = p?.lines[i]; if (!l) return;
  run++; $$('.playing').forEach((x) => x.classList.remove('playing')); el?.classList.add('playing');
  try { await A.play(await sound(id), { from: l.a, to: l.b, rate, tick: beat }); } catch { toast(T.err.noAudioLine); }
  el?.classList.remove('playing');
}

/* 跟读。放一句，停下来等他说；一句接一句是全篇，停在这一句是单句，扮演就不放他那个人的 */
const recOn = () => P.mode !== 'act' && P.rec;
const myTurn = (i) => P.mode === 'act' && ls()[i].who === P.role;
function shadowBody() {
  const modes = ['all', 'one', ...(P.p.act ? ['act'] : [])], seg = (d, xs, on) => `<div class="seg" role="group">${xs.map(([v, t]) => `<button data-do="${d}" data-v="${esc(v)}" aria-pressed="${v === on}">${esc(t)}</button>`).join('')}</div>`, sw = (d, t, on) => `<button class="sw" role="switch" data-do="${d}" aria-checked="${on}">${t}<i></i></button>`;
  return `${seg('mode', modes.map((m) => [m, T.shadow.modes[m]]), P.mode)}${P.mode === 'act' ? `<div class="role"><span>${T.shadow.role}</span>${seg('role', [...new Set(ls().map((l) => l.who))].map((w) => [w, w]), P.role)}</div>` : ''}
  <section class="card pad say"><header>${sayHead()}</header><p class="stat">${T.shadow.idle[P.mode]}</p><div class="meter"><i></i></div><div class="txt">${sayText()}</div></section>
  <div class="sws">${sw('text', T.shadow.text, P.text)}${P.mode === 'act' ? '' : sw('rec', T.shadow.rec, recOn())}</div>`;
}
const sayHead = () => `<span>${esc(ls()[P.at].who)}</span><span class="cnt">${P.at + 1} / ${ls().length}</span>`;
// 轮到他演的那句：不显示字的时候也给中文，不然不知道该说什么
const sayText = () => { const l = ls()[P.at]; return P.text ? `<p class="ja" lang="ja">${ruby(l.ruby)}</p><p class="zh">${esc(l.zh)}</p>` : busy && myTurn(P.at) ? `<p class="cue">${esc(l.zh)}</p>` : ''; };
const sayNow = () => { const s = $('.say'); if (s) { $('header', s).innerHTML = sayHead(); $('.txt', s).innerHTML = sayText(); } };
const halt = () => { run++; busy = false; A.stop(); A.hangUp(); phase(-1); sayNow(); paint(); };
/** 正在做哪件：0 听原声，1 他说，2 对比时的原声，3 他的录音，-1 停着 */
function phase(k, sec = 0) {
  const s = $('.stat'), m = $('.meter i'); if (!s) return;
  s.textContent = k < 0 ? T.shadow.idle[P.mode] : k === 1 && P.mode === 'act' ? T.shadow.turn : T.shadow.phases[k]; s.className = `stat ${k < 0 ? '' : k === 1 ? 'you' : 'hear'}`;
  m.style.transition = 'none'; m.style.width = '0'; if (sec) { void m.offsetWidth; m.style.transition = `width ${sec}s linear`; m.style.width = '100%'; }
}
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
async function shadow() {
  const me = ++run, live = () => me === run && P && P.step === 4; busy = true; paint();
  let u; try { u = await sound(P.p.id); } catch { toast(T.err.noAudioLine); return halt(); }
  const say = (l) => A.play(u, { from: l.a, to: l.b, rate: P.rate, tick: beat });
  /** 空着等他说。开了录音就录下来，录到了回 true */
  const turn = async (i) => {
    const l = ls()[i], act = P.mode === 'act', room = (l.b - l.a) / P.rate * (act ? 1.5 : 1.25) + (act ? 1.5 : .9); let r = null;
    if (recOn()) try { r = await A.record(); } catch (e) { if (!live()) return; P.rec = false; $('.sw[data-do=rec]')?.setAttribute('aria-checked', 'false'); toast(e?.name === 'NotAllowedError' ? T.err.micDenied : T.err.micBroken); }
    if (!live()) { if (r) A.hangUp(); return; }
    phase(1, room); await wait(room); if (!live() || !r) return;
    const b = await r.stop(); if (!b || !live()) return; if (P.tape.has(i)) URL.revokeObjectURL(P.tape.get(i)); P.tape.set(i, URL.createObjectURL(b)); return true;
  };
  while (live()) {
    const i = P.at, l = ls()[i], mine = myTurn(i); sayNow();
    if (!mine) { phase(0); if (!(await say(l)) && live()) return halt(); if (!live()) return; }
    if (mine || P.mode !== 'act') {
      const got = await turn(i); if (!live()) return;
      if (got) { phase(2); await say(l); if (!live()) return; await wait(.15); if (!live()) return; phase(3); await A.play(P.tape.get(i)); if (!live()) return; }
    }
    await wait(.4); if (!live()) return;
    if (P.mode !== 'one') { P.at = (i + 1) % ls().length; if (!P.at) { if (P.mode === 'act') return halt(); await wait(1); if (!live()) return; } }
  }
}
/** 换了要从头来的东西：停下，换，刚才在放就接着放 */
const swap = (f) => { const was = busy; halt(); f(); $('.body').innerHTML = shadowBody(); if (was) shadow(); };
const move = (d) => swap(() => { P.at = (P.at + d + ls().length) % ls().length; });
function finish() {
  run++; busy = false; A.stop(); A.hangUp(); beat(); bank();
  const hard = sorted(new Set([...P.hard, ...P.still])), miss = Object.fromEntries(hard.filter((i) => missed(i).length).map((i) => [i, missed(i)]));
  log('done', { p: P.p.id, hard, ...(Object.keys(miss).length ? { miss } : {}), still: sorted(P.still), ...(P.sure ? {} : { quick: 1 }) }); P.over = true; S.drop('draft'); media(); hush(); piece(); scrollTo(0, 0);
}
function over() {
  const d = C.daily(events), n = C.next(pieces, events, P.p.id), v = C.verdict(pieces, events, P.p.id);
  // 连续剧听完一集，正想知道后面：下一篇轮到别的，也给他一个接着听的键
  const ep = P.p.ep && !n.ep ? pieces.find((p) => p.type === P.p.type && p.ep === P.p.ep + 1 && !C.states(pieces, events).get(p.id).done) : null;
  // 没走过「标记」和「看懂」就点了完成：不知道他听懂多少，不说。下一篇是连续剧，键上写着第几集，不说难易：轮到哪集是哪集
  const said = [P.sure && v.total ? T.over.got(v.got, v.total) : '', n.ep || !v.total ? '' : T.over.move[Math.sign(v.move) + 1]].filter(Boolean);
  return `<main class="over"><div class="stamp">${pic('i-stamp')}</div><h1 class="h1">${T.over.title(d[today()].listen)}</h1>${said.length ? `<p>${said.join('')}</p>` : ''}${B.brief(d, 'listen', today())}<button class="btn primary wide" data-do="start" data-p="${n.id}">${T.over.next(name(n))}</button>${ep ? `<button class="btn wide" data-do="start" data-p="${ep.id}">${T.over.ep(ep.ep)}</button>` : ''}<a class="btn wide" href="#/home">${T.over.home}</a></main>`;
}

/* ---------- 点了什么 ---------- */
const RATES = [1, .75, .6, 1.25];
const DO = {
  start: (b) => { const p = pieces.find((x) => x.id === b.dataset.p), in_ = route().at === 'piece'; if (P) leave(); open(p); if (in_) history.replaceState(null, '', '#/piece/' + p.id); else go('piece/' + p.id); piece(); scrollTo(0, 0); roll(); },
  kind: (b) => { S.write('kind', b.dataset.k); draw(); }, older: () => { older = !older; draw(); }, stream: () => stream(kindNow()),
  exit: () => { if (history.length > 1 && shownFrom) history.back(); else go('home', true); },
  step: (b) => setStep(+b.dataset.i), relook: () => { const xs = sorted(P.still); for (const i of xs) P.hard.add(i); P.again = true; setStep(2, xs); }, toggle, skip, unskip, mark, finish,
  prev: () => (P.step === 4 ? move(-1) : jump(-1)), next: () => (P.step === 4 ? move(1) : jump(1)),
  rate: (b) => { P.rate = RATES[(RATES.indexOf(P.rate) + 1) % RATES.length]; A.setRate(P.rate); $('b', b).textContent = P.rate + '×'; },
  unmark: (b) => { const i = +b.dataset.i; (P.step === 1 ? P.hard : P.still).delete(i); if (P.step === 1) delete P.miss[i]; keep(); foot(); },
  hear: (b) => hear(P.p.id, +b.dataset.i, +b.dataset.r, b), say: (b) => hear(b.dataset.p, +b.dataset.i, 1, b),
  unfold: (b) => { const i = +b.dataset.i; P.unfold.add(i); redo(i); hear(P.p.id, i, 1, $(`[data-l="${i}"] .key`)); },
  flag: (b) => { const i = +b.dataset.i; if (!P.hard.delete(i)) P.hard.add(i); delete P.miss[i]; redo(i); },
  word: (b) => { const i = +b.dataset.i, w = b.dataset.w, xs = missed(i), ys = xs.includes(w) ? xs.filter((x) => x !== w) : [...xs, w]; if (ys.length) P.miss[i] = ys; else delete P.miss[i]; redo(i); },
  mode: (b) => { const v = b.dataset.v; if (v === P.mode) return; if (v === 'act') halt(); swap(() => { P.mode = v; if (v === 'act') P.at = 0; }); }, // 扮演先停下：还没选演谁，不催他开口
  role: (b) => swap(() => { P.role = b.dataset.v; P.at = 0; }),
  rec: () => { if (!recOn() && !A.canRecord()) return toast(T.err.micNone); swap(() => { P.rec = !P.rec; S.write('recOn', P.rec); }); },
  text: (b) => { P.text = !P.text; b.setAttribute('aria-checked', P.text); sayNow(); },
  noinstall: () => { S.write('noinstall', true); draw(); }, sync: (b) => { b.disabled = true; b.textContent = T.sync.busy; sync(); },
};
let shownFrom = false; addEventListener('hashchange', () => { shownFrom = true; });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do]?.(b); else if (!b && e.target.closest('#toast')) hush(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.w')) e.target.click(); });
$('#app').addEventListener('pointerdown', (e) => { const s = e.target.closest('.seek'); if (!s || !P) return; const r = s.getBoundingClientRect(), t = Math.max(0, Math.min(.995, (e.clientX - r.left) / r.width)) * P.p.sec; P.t = t; P.ended = false; if (A.active()) A.seek(t); paint(); });

/* ---------- 开始 ---------- */
(async () => {
  try { const r = await fetch('./data/pieces.json'); pieces = (await r.json()).pieces || []; } catch { root.innerHTML = `<main><h1 class="h1">${T.err.closed}</h1><p>${T.err.first}</p></main>`; }
  if (pieces.length) draw();
  check(); navigator.storage?.persist?.().catch(() => {});
  const sw = navigator.serviceWorker, had = !!sw?.controller;
  // 新版装好了：没在听就重新载入一次，在听就等他离开这一篇
  sw?.addEventListener('controllerchange', () => { if (had) { renew = true; if (!P) location.reload(); } }); sw?.register('./sw.js', { scope: './' }).catch(() => {});
  stock(); setInterval(() => { if (!document.hidden) sync(); }, 300000);
})();
