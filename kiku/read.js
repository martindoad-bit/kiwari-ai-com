// 【系统：阅读】看连载小故事的那一页，和它的目录。跟听力是两条线：这里只记「读完一集」，不碰听力的篇数、用时、难度。
// 记录、录音、页面怎么切，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as C from './core.js';
import * as S from './store.js';
import * as A from './player.js';
import { T } from './copy.js';
const { esc } = C, W = T.story, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
/** app.js 交进来的：root 画在哪，pic、ic 画图，go 换页，log 记一笔，sound 拿录音，toast 弹一句话，events、today 现在的记录和日子，saved 存了哪些录音，known 查过没有 */
let H = {};
let books = [], E = null, came = '', opened = null;

/* ---------- 只算 ---------- */
/** 一秒读 10 个字，再快就是划过去了 */
const PACE = 100;
const flat = (bs) => bs.flatMap((b) => b.eps.map((e) => ({ b, e })));
/** 每一集读过几次（同一天只算一次）、最后一次是什么时候 */
export function past(events) {
  const m = new Map(), seen = new Set();
  for (const e of events) if (e.k === 'read') { const s = m.get(e.p) || { n: 0, at: 0 }; if (!seen.has(e.day + e.p)) { seen.add(e.day + e.p); s.n++; } s.at = Math.max(s.at, e.at || 0); m.set(e.p, s); }
  return m;
}
/**
 * 接着读哪一集。place 是这台设备上读到一半的地方，后来在别处读完了就不算。how：mid 读到一半，new 没读过，again 全读过了。
 * 没读过的：接着最近读完的那集往后；这本后面没有了，补这本漏下的；再没有了，换一本。全读过了，给最久没读的那一集，所以没有新书也一直有得读
 */
export function pick(bs, events, place) {
  const all = flat(bs), was = past(events), at = (x) => was.get(x.e.id)?.at || 0, todo = (xs) => xs.find((x) => !was.has(x.e.id)); if (!all.length) return null;
  const mid = place?.i > 0 && all.find((x) => x.e.id === place.p); if (mid && at(mid) <= place.at) return { ...mid, how: 'mid' };
  const last = all.reduce((a, x) => (was.has(x.e.id) && (!a || at(x) >= at(a)) ? x : a), null), mate = last ? all.filter((x) => x.b === last.b) : [];
  const next = todo(mate.slice(mate.indexOf(last) + 1)) || todo(mate) || todo(all);
  return next ? { ...next, how: 'new' } : { ...all.reduce((a, x) => (at(x) < at(a) ? x : a)), how: 'again' };
}
/** 这一集读完，下面的大按钮去哪。how：next 下一集，new 前面漏下的，book 换一本，first 都读过了，回这本的第 1 集 */
export function after(bs, events, id) {
  const all = flat(bs), was = past(events), me = all.find((x) => x.e.id === id) || all[0], next = me.b.eps[me.b.eps.indexOf(me.e) + 1]; if (next) return { b: me.b, e: next, how: 'next' };
  const todo = all.filter((x) => x !== me && !was.has(x.e.id)), x = todo.find((x) => x.b === me.b) || todo[0];
  return x ? { ...x, how: x.b === me.b ? 'new' : 'book' } : { b: me.b, e: me.b.eps[0], how: 'first' };
}

/* ---------- 内容 ---------- */
/** 回 true：有新的了 */
export async function load(fresh) {
  try { const r = await fetch('./data/read.json', fresh ? { cache: 'no-cache' } : {}), j = await r.json(); if (!j.books?.length || JSON.stringify(j.books) === JSON.stringify(books)) return false; books = j.books; return true; } catch { return false; } // 没网：用手里的
}
/** 要存进手机的：录音一集一条，配图和头像 */
export const eps = () => flat(books).map((x) => x.e);
export const arts = () => [...flat(books).map((x) => x.e.art), ...books.flatMap((b) => Object.values(b.cast || {})), 'i-huahua', 'i-huahua-joy'];
const find = (id) => flat(books).find((x) => x.e.id === id);
const ja = (s) => `<span lang="ja">${esc(s)}</span>`, name = (e) => T.ep(e.ep, ja(e.name));
/** 数和后面的「字」「集」粘在一起，不拆成两行 */
const glue = (t) => t.replace(/(\d) (?=\D)/g, '$1\u00a0');
/** 五位数起三位一逗，跟看板一个写法 */
const num = (n) => (n < 10000 ? n : n.toLocaleString('en'));
const sums = () => { const d = C.daily(H.events()); return glue(W.sum(num(d[H.today()]?.read || 0), num(Object.values(d).reduce((n, v) => n + v.read, 0)))); };
const place = () => S.read('reading', null);

/* ---------- 首页、目录 ---------- */
/** 接着读的大按钮：首页那张卡、目录最上面，是同一个 */
export function foot() {
  const x = pick(books, H.events(), place()); if (!x) return `<p class="muted pad">${T.loading}</p>`;
  const t = x.how === 'mid' ? W.resume(name(x.e)) : x.how === 'again' ? W.again(`${books.length > 1 ? ja(x.b.name) + ' ' : ''}${T.ep(x.e.ep)}`) : W.start(x.e.ep > 1 ? name(x.e) : ja(x.b.name));
  return `<button class="btn primary wide" data-do="ep" data-p="${x.e.id}">${H.ic('book', 20)}<span>${t}</span></button>`;
}
const savedText = () => { const all = eps(), k = all.filter((e) => H.saved.has(e.id)).length; return !H.known() ? '' : k === all.length ? W.saved : W.some(all.length, k); };
export function list() {
  const top = `<h1 class="h1">${T.board.read}</h1>`; if (!books.length) return `<main class="yomi">${top}<p class="muted">${W.none}</p></main>`;
  const was = past(H.events()), now = pick(books, H.events(), place()), all = now.how === 'again', show = opened ?? now.b.id, left = (b) => b.eps.some((e) => !was.has(e.id));
  // 正在读的那本在最上面，然后是没读完的，读完的在最后
  const shelf = [...books].sort((a, b) => (b === now.b) - (a === now.b) || left(b) - left(a));
  const row = (b, e) => {
    // 还没读到的集只写第几集：名字会漏剧情。跟听力的连续剧一样
    const s = was.get(e.id), here = now.how === 'mid' && now.e === e, seen = s || now.e === e, off = H.known() && !H.saved.has(e.id);
    return `<button class="ep" data-do="ep" data-p="${e.id}"><i class="nth-ep ${s ? 'ok' : ''}">${e.ep}</i><span><b>${seen ? ja(e.name) : T.ep(e.ep)}</b><small>${W.chars(e.chars)}${off ? `<i class="off">${W.away}</i>` : ''}</small></span><em>${here ? W.half : s ? W.times(s.n) : ''}</em></button>`;
  };
  const book = (b) => {
    const k = b.eps.filter((e) => was.has(e.id)).length, on = books.length === 1 || b.id === show, head = `${H.pic(b.eps[0].art, 'th')}<span><b lang="ja">${esc(b.name)}</b><small>${glue(W.book(esc(b.zh), b.eps.length, num(b.eps.reduce((n, e) => n + e.chars, 0))))}</small></span><em class="${k === b.eps.length ? 'ok' : ''}">${k === b.eps.length ? W.whole : k ? W.part(k) : ''}</em>`;
    return `<section class="card bk">${books.length === 1 ? `<div class="bk-h">${head}</div>` : `<button class="bk-h" data-do="book" data-b="${esc(b.id)}" aria-expanded="${on}">${head}</button>`}${on ? b.eps.map((e) => row(b, e)).join('') : ''}</section>`;
  };
  return `<main class="yomi">${top}<p class="muted">${sums()}<br><span class="rd-saved">${savedText()}</span></p>${foot()}${all ? `<p class="muted small mid">${W.all}</p>` : ''}${shelf.map(book).join('')}</main>`;
}
/** 又存好了一集的录音 */
export function stocked(id) { const s = $('.rd-saved'); if (!s) return; s.textContent = savedText(); $(`.ep[data-p="${id}"] .off`)?.remove(); }

/* ---------- 读一集 ---------- */
// E：开着的这一集。ms 开了多久（只算看得见的时候），fresh 这一遍还没记过，gone 第一句滚出去过，again 打开的时候今天已经记过了，run 放到第几次，on 正在放第几句，old 上次画的数
const look = () => ({ kanji: false, zh: false, slow: false, ...S.read('read', {}) });
/** 记下读到哪。只是翻开看一眼、没往下读的，不顶掉别的集读到的地方 */
const keep = () => { if (E?.fresh && !counted() && (E.i || place()?.p === E.e.id)) S.write('reading', { p: E.e.id, i: E.i, ms: E.ms, at: Date.now() }); };
const counted = (id = E.e.id) => H.events().some((e) => e.k === 'read' && e.p === id && e.day === H.today());
const lines = () => $$('.rl'), under = () => $('.rd-bar').getBoundingClientRect().bottom, box = (el) => el.getBoundingClientRect();
/** 屏幕上第一句是第几句 */
const first = () => { const y = under() + 12; return Math.max(0, lines().findIndex((l) => box(l).bottom > y)); };
export const reading = () => !!E;
/** 还是这一集：同步、切回来、有新版的时候都会叫到这里，只换数字，不动他读到的地方，也不停正在放的那句。换了别的页，就收好这一集 */
export function stay(r) {
  if (!E) return false; if (r.at === 'read' && r.id === E.e.id) { tell(); return true; }
  keep(); if (E.on >= 0) A.stop(); E = null; return false; // 没在放就不叫停：可能是别的页刚开始放
}
/** 开这一集。from 是从哪一页来的。没有这一集回 false */
export function open(id, from = '') {
  const x = find(id); if (!x) return false; const p = place(), on = p?.p === id ? p : null;
  if (!from.startsWith('read/')) came = from; opened = null; // 一集接一集往下读，返回还是回到最开始来的那一页
  E = { ...x, ms: on?.ms || 0, i: Math.min(on?.i || 0, x.e.lines.length - 1), fresh: true, gone: false, again: counted(id), run: 0, on: -1, old: '', last: Date.now() };
  H.root.innerHTML = page(); tell(); try { history.scrollRestoration = 'manual'; } catch { /* 老浏览器 */ }
  scrollTo(0, E.i ? box(lines()[E.i]).top + scrollY - under() - 8 : 0); H.sound(id).catch(() => {}); return true;
}
function page() {
  const { b, e } = E, v = look(), on = (k, x = v[k]) => `aria-pressed="${!!x}"`;
  const line = (l, i) => { const f = l.who && b.cast?.[l.who]; return `<div class="rl ${f ? 'by' : ''}">${f ? H.pic(f, 'face', esc(l.who)) : ''}<div><p class="k" lang="ja">${esc(l.kana)}</p><p class="j" lang="ja">${C.ruby(l.ruby)}</p><p class="zh">${esc(l.zh)}</p></div><button class="hear" data-do="line" data-i="${i}" aria-label="${W.hear}">${H.ic('say', 23)}</button></div>`; };
  return `<div class="rd yomi ${v.kanji ? 'kanji' : ''} ${v.zh ? 'cn' : ''}">
  <header class="rd-bar"><button class="iconbtn" data-do="shelf" aria-label="${W.shelf}">${H.ic('back', 26)}</button><div class="seg" role="group"><button data-do="script" data-v="" ${on('', !v.kanji)}>${W.kana}</button><button data-do="script" data-v="1" ${on('kanji')}>${W.kanji}</button></div><button class="tog" data-do="zh" ${on('zh')}>${W.zh}</button><button class="tog" data-do="slow" ${on('slow')}>${W.slow}</button></header>
  <main><section class="rd-top">${H.pic(e.art)}<div><p>${ja(b.name)} ${T.ep(e.ep)}</p><h1 lang="ja">${esc(e.name)}</h1><p class="zh">${esc(e.zh)}</p></div></section>
  <nav class="eps"></nav>
  ${e.words?.length ? `<ul class="words">${e.words.map(([k, z]) => `<li><b lang="ja">${esc(k)}</b> ${esc(z)}</li>`).join('')}</ul>` : ''}
  <section class="rd-text">${e.lines.map(line).join('')}</section>
  <section class="card pad rd-done"></section><div class="rd-keys"></div></main></div>`;
}
/** 会变的数：哪几集读过，这一集算上了没有，累计多少，下面的键 */
function tell(just) {
  const { e } = E, b = find(e.id)?.b || E.b, ev = H.events(), was = past(ev), ok = counted(), n = after(books, ev, e.id), i = b.eps.findIndex((x) => x.id === e.id), up = b.eps[i - 1];
  const whole = ok && i === b.eps.length - 1 && b.eps.every((x) => was.has(x.id)), note = whole ? glue(W.end(b.eps.length, num(b.eps.reduce((k, x) => k + x.chars, 0)))) : ok && E.again ? W.once : '';
  const go = { next: () => W.next(ja(n.e.name)), new: () => W.start(name(n.e)), book: () => W.other(ja(n.b.name)), first: () => W.first }[n.how]();
  const strip = b.eps.map((x) => `<button data-do="ep" data-p="${x.id}" class="${was.has(x.id) ? 'ok' : ''}" ${x.id === e.id ? 'aria-current="true"' : ''} aria-label="${T.ep(x.ep)}">${x.ep}</button>`).join('');
  const done = `${H.pic(ok ? 'i-huahua-joy' : 'i-huahua')}<div><b>${ok ? W.done(e.chars) : W.todo(e.chars)}</b><p class="muted">${ok ? sums() : W.auto}${note ? `<br>${note}` : ''}</p></div>${e.tip ? `<p class="gram">${esc(e.tip)}</p>` : ''}`;
  const keys = `<button class="btn wide ${ok ? 'primary' : ''}" data-do="ep" data-p="${n.e.id}"><span>${go}</span></button><div>${up ? `<button class="btn small" data-do="ep" data-p="${up.id}">${W.prev}</button>` : ''}<button class="btn small" data-do="top">${W.redo}</button><button class="btn small" data-do="shelf">${W.shelf}</button></div>`;
  const now = strip + done + keys; if (now === E.old) return; E.old = now;
  $('.eps').innerHTML = strip; $('.rd-done').innerHTML = done; $('.rd-keys').innerHTML = keys; $('.rd-done').classList.toggle('just', !!just);
}
/** 只放第 i 句，放完就停。正放着再点，从头再来；点了别的句，这一句马上停 */
async function say(i) {
  const me = ++E.run, l = E.e.lines[i], mark = (k) => { E.on = k; lines().forEach((x, j) => x.classList.toggle('on', j === k)); }, still = () => E?.run === me;
  A.stop(); mark(i); let u; try { u = await H.sound(E.e.id); } catch { if (still()) { mark(-1); H.toast(T.err.noAudioLine); } return; }
  if (!still()) return; await A.play(u, { from: Math.max(0, l.a - .04), to: l.b + .08, rate: look().slow ? SLOW : 1 }); if (still()) mark(-1);
}
const SLOW = .75;
/** 换假名、汉字、中文：行高变了，把他正看着的那一句留在原来的高度 */
function turn(k, v) {
  const at = innerHeight * .4, xs = lines(), el = xs[E.on] || xs.reduce((a, x) => (Math.abs(box(x).top - at) < Math.abs(box(a).top - at) ? x : a)), y = box(el).top, stuck = scrollY > 40;
  S.write('read', { ...look(), [k]: v }); const w = look(); $('.rd').classList.toggle('kanji', w.kanji); $('.rd').classList.toggle('cn', w.zh);
  $$('[data-do=script]').forEach((b) => b.setAttribute('aria-pressed', !!b.dataset.v === w.kanji)); for (const x of ['zh', 'slow']) $(`.rd-bar [data-do=${x}]`).setAttribute('aria-pressed', w[x]);
  if (stuck) scrollBy(0, box(el).top - y);
}
/** 读完：最后一句露出来了，而且开着的时间够读完。自动记，同一集一天只记一次 */
function end() {
  if (!E || document.hidden || !E.fresh || E.ms < E.e.chars * PACE || box(lines()[E.e.lines.length - 1]).bottom > innerHeight) return;
  E.fresh = false; E.gone = false; if (counted()) return; S.drop('reading'); H.log('read', { p: E.e.id, n: E.e.chars }); tell(true);
}
function tick() { if (!E) return; const n = Date.now(), gap = n - E.last; E.last = n; if (document.hidden || gap > 5000 || gap < 0) return; E.ms += gap; end(); }
let saving = 0;
function scrolled() {
  if (!E) return; E.i = first();
  // 记过以后，从后面回到第一句，才算又从头读：开着不关过了夜，不会自己再记一次
  if (E.i) E.gone = true; else if (E.gone && !E.fresh) { E.fresh = true; E.ms = 0; }
  end(); clearTimeout(saving); saving = setTimeout(keep, 400);
}
/** 点了什么 */
export const DO = {
  ep: (b) => { const id = b.dataset.p; if (E?.e.id === id) return DO.top(); H.go('read/' + id, !!E); },
  top: () => { if (counted()) E.again = true; scrollTo({ top: 0, behavior: 'instant' }); tell(); },
  shelf: () => { if (came === 'read') history.back(); else H.go('read', true); },
  book: (b) => { opened = b.getAttribute('aria-expanded') === 'true' ? '' : b.dataset.b; H.draw(); },
  script: (b) => turn('kanji', !!b.dataset.v), zh: () => turn('zh', !look().zh),
  slow: () => { turn('slow', !look().slow); if (E.on >= 0) A.setRate(look().slow ? SLOW : 1); },
  line: (b) => say(+b.dataset.i),
};
export function link(o) {
  H = o; setInterval(tick, 1000); addEventListener('scroll', scrolled, { passive: true }); addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (!E) return; if (document.hidden) { tick(); keep(); } E.last = Date.now(); });
}
