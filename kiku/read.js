// 【系统：阅读】三页：书架、一本书、读一集。跟听力是两条线：这里只记「读完一集」，不碰听力的篇数、用时、难度。
// 记录、正文、录音、页面怎么切，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as C from './core.js';
import * as S from './store.js';
import * as A from './player.js';
import { T } from './copy.js';
const { esc } = C, W = T.story, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
/** app.js 交进来的：root 画在哪，pic、ic 画图，go 换页，draw 重画，log 记一笔，text 拿一本书的正文，sound 拿录音，toast 弹一句话，events、today 现在的记录和日子，saved 存了哪些录音，known 查过没有 */
let H = {};
/** 目录。正文不在里面，翻开哪本才拿哪本 */
let books = [], kinds = [], E = null;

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
/** 一本书读过几集、读到什么地步：new 没读过，on 在读，ok 读完了。at 最后一次读是什么时候 */
export function stage(b, was) {
  const ats = b.eps.map((e) => was.get(e.id)?.at).filter((x) => x !== undefined), k = ats.length;
  return { k, how: !k ? 'new' : k < b.eps.length ? 'on' : 'ok', at: Math.max(0, ...ats) };
}
/** 书架上留下哪几本。f：{ kind, level, how }，空的就是不挑。在读的在最前面，没读过的照目录的先后（由易到难），读完的在最后；在读的、读完的，刚读过的在前 */
export function shelf(bs, was, f = {}) {
  const st = new Map(bs.map((b) => [b, stage(b, was)])), rank = { on: 0, new: 1, ok: 2 };
  return bs.filter((b) => (!f.kind || b.kind === f.kind) && (!f.level || b.level === +f.level) && (!f.how || st.get(b).how === f.how))
    .sort((a, b) => rank[st.get(a).how] - rank[st.get(b).how] || st.get(b).at - st.get(a).at);
}
/** 一集的句子照 p 分成几段。回 [{ gap: 换了时间或者地方, xs: [第几句] }] */
export const paras = (lines) => lines.reduce((ps, l, i) => { if (!i || l.p) ps.push({ gap: !!i && l.p === 2, xs: [] }); ps[ps.length - 1].xs.push(i); return ps; }, []);

/* 生词在句子里长什么样：给的是词典的样子，句子里会变形。宁可漏标，不标错：漏了的在生词表里还查得到 */
const ROW = { う: 'わいえお', く: 'かきけこ', ぐ: 'がぎげご', す: 'さしせそ', つ: 'たちてと', ぬ: 'なにねの', ぶ: 'ばびべぼ', む: 'まみめも', る: 'らりれろ' }, TE = { う: 'っ[てた]', つ: 'っ[てた]', る: 'っ[てた]', く: 'い[てた]', ぐ: 'い[でだ]', す: 'し(?:て|た(?!ち))', ぬ: 'ん[でだ]', ぶ: 'ん[でだ]', む: 'ん[でだ]' };
const POLITE = '(?:ます|まし(?:た|て|ょう)?|ませ(?:ん(?:でした)?)?)', STOP = '(?=[^ぁ-んー]|$)', rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function shape(w) {
  const last = w.slice(-1), stem = rx(w.slice(0, -1)), row = ROW[last], short = w.length < 3;
  if (/ます$/.test(w)) return rx(w.slice(0, -2)) + `(?:${POLITE}|て|た)`;
  if (row) {
    const [a, i, e, o] = row, plain = short ? `${last}(?:${STOP}|(?=[のとかよねなんだわさが]))` : `${last}(?![ゃゅょ])`; // 「る」「く」结尾的也可能是名词：けいやく、ひみつ
    const five = `${TE[last]}|${a}(?:な|れ|せ|ず)|${i}(?:${POLITE}|た[いくが]|な[がさ]|そう|に(?= [いきく])|、)|${e}(?:ば|る|ま|な|${STOP})|${o}う`;
    // 「る」前面是 い、え 那两行的，也可能是另一种变法。「きる」「しる」不算：会跟「来ました」「しました」撞上
    const one = last === 'る' && /[いきぎしじちにひびみりえけげせぜてでねへべめれ]$/.test(w.slice(0, -1)) && !/^[きし]る$/.test(w) ? `|${POLITE}|て|た|な[いかけさ]|られ|れば|よう|ろ${STOP}|ず|、|${STOP}` : '';
    return `${stem}(?:${plain}|${five}${one})`;
  }
  if (last === 'い' && !short) return `${stem}(?:い|く|かった?|け|さ|そう)`;
  // 一两个假名的，后面得是助词或者断开，不然「あなた」会被当成「あな」
  return short ? `${rx(w)}(?:${STOP}|(?=[はがをにでともへのだかじやなねよみ]))` : rx(w) + '(?![ゃゅょ])';
}
/** 一句里有哪几个生词。回 [{ w: 第几个生词, a, b: 从第几个字到第几个字 }]，照先后，不重叠 */
export function spots(words, kana) {
  const out = [];
  words.forEach(([w], k) => { const m = new RegExp(`(^|[^ぁ-んァ-ヶー一-龠0-9])(${shape(w)})`).exec(kana); if (m) { const a = m.index + m[1].length; out.push({ w: k, a, b: a + m[2].length }); } });
  out.sort((x, y) => x.a - y.a || y.b - x.b); return out.filter((x, i) => !out.slice(0, i).some((y) => x.a < y.b));
}

/* ---------- 内容 ---------- */
/** 拿目录。回 true：有新的了 */
export async function load(fresh) {
  try { const r = await fetch('./data/books.json', fresh ? { cache: 'no-cache' } : {}), j = await r.json(); if (fresh) bodies.clear(); if (!j.books?.length || JSON.stringify(j.books) === JSON.stringify(books)) return false; books = j.books; kinds = j.kinds || []; return true; } catch { return false; } // 没网：用手里的
}
/** 拿过的正文。have 是已经到手的，不用等；bodies 是正在拿的。看有没有新目录的时候清掉 bodies，下次翻开就是新的 */
const have = new Map(), bodies = new Map();
/** 一本书的正文。拿不到就抛 */
export function body(id) {
  if (bodies.has(id)) return bodies.get(id);
  const p = (async () => { const j = await H.text(id); if (!j?.eps?.length) throw new Error(id); have.set(id, j); return j; })();
  bodies.set(id, p); p.catch(() => { if (bodies.get(id) === p) bodies.delete(id); }); return p;
}
/** 一集的录音叫什么，写在正文里。正文还没到手，就先报集的编号，离线那边会照正文换过来 */
const recOf = (b, e) => have.get(b.id)?.eps.find((x) => x.id === e.id)?.rec || e.id;
/** 手机里该存什么，要紧的在前：正在读的那本，接下来那一本。书架要用封面，所以每本的封面都要 */
export function wants() {
  const ev = H.events(), now = E ? { b: E.b, e: E.e } : pick(books, ev, place()); if (!now) return { texts: [], audio: [], arts: [] };
  const was = past(ev), i = Math.max(0, now.b.eps.findIndex((e) => e.id === now.e.id)), rest = books.filter((b) => b.id !== now.b.id), next = rest.find((b) => b.eps.some((e) => !was.has(e.id))) || rest[0], two = [now.b, next].filter(Boolean);
  // 正在读的这集往后先存，前面读过的在后
  const audio = two.flatMap((b, k) => (k ? b.eps : [...b.eps.slice(i), ...b.eps.slice(0, i)]).map((e) => recOf(b, e))), of = (b) => { const j = have.get(b.id); return j ? [...Object.values(j.cast || {}), ...j.eps.map((e) => e.art)] : []; };
  return { texts: two.map((b) => b.id), audio, arts: [...new Set([...of(now.b), 'i-huahua', 'i-huahua-joy', ...books.map((b) => b.art), ...(next ? of(next) : [])].filter(Boolean))] };
}
const find = (id) => flat(books).find((x) => x.e.id === id), bookOf = (id) => books.find((b) => b.id === id);
const ja = (s) => `<span lang="ja">${esc(s)}</span>`, name = (e) => T.ep(e.ep, ja(e.name));
/** 数和后面的「字」「集」粘在一起，不拆成两行 */
const glue = (t) => t.replace(/(\d) (?=\D)/g, '$1\u00a0');
/** 五位数起三位一逗，跟看板一个写法 */
const num = (n) => (n < 10000 ? n : n.toLocaleString('en')), size = (b) => b.eps.reduce((n, e) => n + e.chars, 0);
const sums = () => { const d = C.daily(H.events()); return glue(W.sum(num(d[H.today()]?.read || 0), num(Object.values(d).reduce((n, v) => n + v.read, 0)))); };
const place = () => S.read('reading', null);
/** 自己画的小图标，只有这里用 */
const svg = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, DOWN = '<path d="M5 9l7 7 7-7"/>';

/* ---------- 首页、书架 ---------- */
const cta = (x, t) => `<button class="btn primary wide" data-do="ep" data-p="${x.e.id}">${H.ic('book', 20)}<span>${t}</span></button>`;
/** 接着读的大按钮：首页那张卡、书架最上面，是同一个 */
export function foot() {
  const x = pick(books, H.events(), place()); if (!x) return `<p class="muted pad">${T.loading}</p>`;
  return cta(x, x.how === 'mid' ? W.resume(name(x.e)) : x.how === 'again' ? W.again(`${books.length > 1 ? ja(x.b.name) + ' ' : ''}${T.ep(x.e.ep)}`) : W.start(x.e.ep > 1 ? name(x.e) : ja(x.b.name)));
}
/** 封面。场景图一百本一定会重：同一张图的几本，裁的地方不一样（左、中、右），天色不一样，书脊的颜色跟着题材，签上写着中文名。先后照编号排，来了新书，老书的封面不变 */
let looks = null;
function cover(b, big = '') {
  if (looks?.of !== books) { looks = { of: books, at: new Map() }; const n = {}; for (const x of [...books].sort((p, q) => p.id.localeCompare(q.id, 'en', { numeric: true }))) { const k = (n[x.art] = (n[x.art] ?? -1) + 1); looks.at.set(x.id, [k % 3, (k + Math.floor(k / 3)) % 3]); } }
  const [cut, sky] = looks.at.get(b.id) || [0, 0];
  return `<i class="cv ${big} c${cut} t${sky} k${Math.max(0, kinds.indexOf(b.kind)) % 6}" aria-hidden="true">${H.pic(b.art).replace('<img', '<img loading="lazy"')}<u>${esc(b.zh)}</u></i>`;
}
/** 书架挑书。书不多的时候一眼看得完，不出；翻到哪了记着，从一本书回来还在那儿 */
const MANY = 8; let sift = {}, seat = 0;
const say3 = (b, st) => (st.how === 'ok' ? W.whole : st.k ? W.part(st.k) : '');
/** 书架上的一本 */
function spine(b, st) {
  return `<button class="bk" data-do="book" data-b="${esc(b.id)}">${cover(b)}<span><b lang="ja">${esc(b.name)}</b><span>${esc(b.zh)}</span><small>${glue(W.meta(esc(b.kind), b.level, num(size(b))))}</small></span><em class="${st.how}">${say3(b, st)}</em></button>`;
}
function pickers(was) {
  const ALL = { kind: kinds.filter((k) => books.some((b) => b.kind === k)).map((k) => [k, k]), level: [...new Set(books.map((b) => b.level))].sort().map((l) => [l, W.level(l)]), how: ['new', 'on', 'ok'].map((h) => [h, W.how[h]]) };
  // 每一样后面写着还有几本，一本都没有的不列：怎么挑都挑得到书
  const one = (k) => `<label class="${sift[k] ? 'on' : ''}"><select data-k="${k}" aria-label="${W.by[k]}"><option value="">${W.by[k]}</option>${ALL[k].map(([v, t]) => { const n = shelf(books, was, { ...sift, [k]: v }).length, on = String(sift[k] || '') === String(v); return n || on ? `<option value="${esc(v)}" ${on ? 'selected' : ''}>${on ? esc(t) : W.left(esc(t), n)}</option>` : ''; }).join('')}</select>${svg(DOWN, 16)}</label>`;
  return `<div class="sift">${['kind', 'level', 'how'].map(one).join('')}</div>`;
}
function rack() {
  const top = `<h1 class="h1">${T.board.read}</h1>`; if (!books.length) return `<main class="yomi">${top}<p class="muted">${W.none}</p></main>`;
  const was = past(H.events()), now = pick(books, H.events(), place()), all = now.how === 'again', st = stage(now.b, was), many = books.length > MANY, on = many && Object.values(sift).some(Boolean);
  // 正在读的已经在最上面了，下面就不再列；挑书的时候照实列全
  const xs = shelf(books, was, many ? sift : {}).filter((b) => on || all || b !== now.b);
  return `<main class="yomi shelf">${top}<p class="muted">${sums()}</p>
  <section class="card hero"><button class="bk" data-do="book" data-b="${esc(now.b.id)}">${cover(now.b)}<span><b lang="ja">${esc(now.b.name)}</b><span>${esc(now.b.zh)}</span><small>${glue(W.so(st.k, now.b.eps.length))}</small><s style="--p:${st.k / now.b.eps.length}"></s></span></button>${foot()}</section>${all ? `<p class="muted small mid">${W.all}</p>` : ''}
  ${books.length > 1 ? `<h2 class="h2">${W.more}</h2>` : ''}${many ? pickers(was) : ''}
  <div class="books">${xs.map((b) => spine(b, stage(b, was))).join('') || `<p class="muted mid">${W.nil}</p>`}${on ? `<button class="btn text" data-do="anew">${W.anew}</button>` : ''}</div></main>`;
}

/* ---------- 一本书 ---------- */
/** 从哪来的：ep 读一集，book 一本书（of 是哪一本）。从上一层来的，返回就是真的退一步，书架还停在原来的地方 */
const came = { ep: '', book: '', of: '' };
const isEp = (from) => from.startsWith('read/') && !!find(from.slice(5));
function cardOf(b) {
  const ev = H.events(), was = past(ev), st = stage(b, was), x = pick([b], ev, place()), here = place()?.p;
  const row = (e) => {
    // 还没读到的集只写第几集：名字会漏剧情。跟听力的连续剧一样
    const s = was.get(e.id), mid = x.how === 'mid' && x.e === e, seen = s || x.e === e, now = x.e === e && x.how !== 'again';
    return `<button class="ep ${seen ? '' : 'veil'}" data-do="ep" data-p="${e.id}" ${now ? 'aria-current="true"' : ''}><i class="${s ? 'ok' : ''}">${e.ep}</i><span>${seen ? `<b lang="ja">${esc(e.name)}</b><small>${esc(e.zh)}</small>` : `<b>${T.ep(e.ep)}</b>`}</span><em>${glue(W.chars(e.chars))}<small>${mid ? W.half : s ? W.times(s.n) : ''}</small></em></button>`;
  };
  return `<main class="yomi one"><header class="up"><button class="btn text" data-do="up">${H.ic('back', 24)}${W.shelf}</button></header>
  <section class="face1">${cover(b, 'big')}<div><h1 class="h1" lang="ja">${esc(b.name)}</h1><p>${esc(b.zh)}</p><p class="muted small">${glue(W.meta(esc(b.kind), b.level, num(size(b))))}</p><p class="muted small">${glue(W.so(st.k, b.eps.length))}</p></div></section>
  <p class="intro">${esc(b.intro || '')}</p>
  ${cta(x, x.how === 'mid' ? W.resume(name(x.e)) : x.how === 'again' ? W.again(T.ep(x.e.ep)) : W.start(name(x.e)))}
  <p class="muted small net"></p>
  <section class="card">${b.eps.map(row).join('')}</section></main>`;
}
/** 一本书那一页：录音下载了没有；正文拿不到（没网，又没存过）就说清楚 */
function net(id, lost) {
  const el = $('.net'), b = bookOf(id); if (!el || !b || el.dataset.b !== id) return; if (lost) { el.textContent = W.lost; return; } if (!H.known() || !have.has(id)) return;
  const k = b.eps.filter((e) => H.saved.has(recOf(b, e))).length, n = b.eps.length; el.textContent = glue(W.net(k, n));
}
/** 又存好了一条录音 */
export function stocked() { const el = $('.net'); if (el) net(el.dataset.b); }

/** 书架，或者一本书。没有这本书就回空的。from 是从哪一页来的 */
export function view(id, from = '') {
  if (!id) return rack(); const b = bookOf(id); if (!b) return '';
  if (from !== 'read/' + id && (!isEp(from) || came.of !== id)) { came.book = isEp(from) ? '' : from; came.of = id; }
  body(id).then(() => net(id), () => net(id, true)); return cardOf(b).replace('class="muted small net"', `$& data-b="${esc(id)}"`);
}
/** 画好以后翻到哪：从一本书、一集回到书架，还在原来的地方 */
export const spot = (id, from) => (!id && from.startsWith('read/') ? seat : 0);

/* ---------- 读一集 ---------- */
// E：开着的这一集。b、e 是目录里的，x 是正文（还没到手是空的）。ms 开了多久（只算看得见的时候），fresh 这一遍还没记过，gone 第一句滚出去过，again 打开的时候今天已经记过了，
// run 放到第几次，on 正在放第几句，at 点了第几句，done 这一句放过了，dock 下面开着哪一块，hold 自己在滚（到什么时候），old 上次画的数
const SIZES = [16, 18, 20, 23, 27, 32], look = () => ({ kanji: false, zh: false, slow: false, size: 1, quiet: false, met: false, ...S.read('read', {}) });
const set = (o) => S.write('read', { ...look(), ...o });
/** 记下读到哪。只是翻开看一眼、没往下读的，不顶掉别的集读到的地方 */
const keep = () => { if (E?.x && E.fresh && !counted() && (E.i || place()?.p === E.e.id)) S.write('reading', { p: E.e.id, i: E.i, ms: E.ms, at: Date.now() }); };
const counted = (id = E.e.id) => H.events().some((e) => e.k === 'read' && e.p === id && e.day === H.today());
const lines = () => $$('.st'), box = (el) => el.getBoundingClientRect(), under = () => box($('.rd-bar')).bottom;
/** 看得见正文的下边：下面开着一块的时候，到那一块为止 */
const floor = () => { const d = $('.rd-dock'); return d && !d.hidden ? box(d).top : innerHeight; };
/** 屏幕上第一句是第几句。一句跨两行的，第一行滚上去了也还是它 */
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
  if (!isEp(from)) { came.ep = from; if (from !== 'read/' + x.b.id) came.of = ''; } // 一集接一集往下读，返回还是回到最开始来的那一页
  E = { ...x, x: null, cast: {}, ms: on?.ms || 0, i: on?.i || 0, fresh: true, gone: false, again: counted(id), run: 0, on: -1, at: -1, done: false, dock: '', hold: 0, old: '', last: Date.now() };
  try { history.scrollRestoration = 'manual'; } catch { /* 老浏览器 */ }
  H.root.innerHTML = frame(`<p class="muted wait">${T.loading}</p>`); scrollTo(0, 0); const j = have.get(x.b.id); if (j && bodies.has(x.b.id)) fill(j); else fetchIt(); return true;
}
async function fetchIt() { const me = E; let j = null; try { j = await body(me.b.id); } catch { /* 下面说 */ } if (E === me) fill(j); }
/** 正文到手，画出来，翻到上次那一句。拿不到：说清楚，能再试，能回去 */
function fill(j) {
  const x = j?.eps.find((y) => y.id === E.e.id);
  if (!x?.lines?.length) { bodies.delete(E.b.id); $('.rd main').innerHTML = `${head()}<p class="wait">${W.lost}</p><button class="btn primary wide" data-do="retry">${W.retry}</button><button class="btn wide" data-do="up">${W.back}</button>`; return; }
  E.x = x; E.cast = j.cast || {}; E.i = Math.min(E.i, x.lines.length - 1); E.last = Date.now(); $('.rd main').innerHTML = page(); for (const b of $$('.rd-bar [disabled]')) b.disabled = b.dataset.do === 'words' && !x.words?.length; tell(); fit();
  scrollTo(0, E.i ? lines()[E.i].getClientRects()[0].top + scrollY - under() - 14 : 0); along(); if (E.i && !look().met) dock('hint'); H.sound(recOf(E.b, E.e)).catch(() => {});
}
/** 谁在说：一段话头上一个头像。名字会漏剧情（「妈妈」「女儿」），画面上、读屏的字里都不写。两个人同一张脸的，底色不一样；图没有的时候露出他是第几个出来的 */
function speaker(who) {
  const all = [...new Set(E.x.lines.map((l) => l.who).filter(Boolean))], f = E.cast[who], twin = all.filter((w) => E.cast[w] === f).indexOf(who);
  return `<i class="sp w${twin % 3}" data-n="${all.indexOf(who) + 1}">${f ? H.pic(f) : ''}</i>`;
}
/** 一句里的生词，底下画一道点。汉字版里照读音找到同一处 */
const dot = (t) => `<u>${t}</u>`;
function kana(l, xs) { let out = '', at = 0; for (const x of xs) { out += esc(l.kana.slice(at, x.a)) + dot(esc(l.kana.slice(x.a, x.b))); at = x.b; } return out + esc(l.kana.slice(at)); }
/** 一个词连同后面的标点绑在一起，不拆成两行：「お」和带注音的字之间，浏览器自己会拆。太长的（far）字小、放得下的时候才绑，不然会出框 */
function bind(bits) {
  const out = []; let now = [];
  for (const [i, t] of bits.entries()) { if (/[\s\u200b]/.test(t)) { out.push(now, [t]); now = []; continue; } now.push(t); if (/[、。！？…」』]/.test(t) && !/[、。！？…」』—]/.test(bits[i + 1] || '')) { out.push(now); now = []; } }
  const wide = (x) => x.reduce((n, t) => n + (t[0] === '{' ? Math.max(t.indexOf('|') - 1, (t.length - t.indexOf('|') - 2) * .57) : 1), 0);
  return [...out, now].filter((x) => x.length).map((x) => [x, x.some((t) => t[0] === '{') ? (wide(x) <= 10.5 ? 'tie' : 'far') : '']);
}
function kanji(l, xs) {
  const bits = l.ruby.match(/\{[^{}]*\}|[^{}]/gu) || [], sound = (t) => (t[0] === '{' ? t.slice(t.indexOf('|') + 1, -1) : /[\s\u200b]/.test(t) ? '' : t); let all = ''; const from = bits.map((t) => { const n = all.length; all += sound(t); return n; });
  const open = new Set(), shut = new Set(); let low = 0;
  for (const x of xs) {
    const w = l.kana.slice(x.a, x.b).replace(/\s/g, ''), a = all.indexOf(w, low); if (a < 0) continue; const b = low = a + w.length;
    const s = from.findLastIndex((n, i) => n <= a && sound(bits[i])), e = from.findIndex((n, i) => n >= b && i > s); open.add(s); shut.add((e < 0 ? bits.length : e) - 1);
  }
  // 生词可能跨两个词，所以一个字一个字地画，再接起来
  let i = 0, on = false; return bind(bits).map(([x, tie]) => { let t = ''; for (const c of x) { if (open.has(i)) on = true; t += on && sound(c) ? dot(C.ruby(c)) : C.ruby(c); if (shut.has(i)) on = false; i++; } t = t.replace(/<\/u><u>/g, ''); return tie ? `<span class="${tie}">${t}</span>` : t; }).join('');
}
/** 上面一排键，一直在 */
function frame(main) {
  const v = look(), on = (x) => `aria-pressed="${!!x}"`, tog = (k, t) => `<button class="tog" data-do="${k}" disabled aria-pressed="false">${t}</button>`;
  return `<div class="rd yomi ${v.kanji ? 'kanji' : ''} ${v.zh ? 'cn' : ''}" style="--fs:${SIZES[v.size]}px">
  <header class="rd-bar"><button class="iconbtn" data-do="up" aria-label="${W.back}">${H.ic('back', 26)}</button><div class="seg" role="group"><button data-do="script" data-v="" ${on(!v.kanji)}>${W.kana}</button><button data-do="script" data-v="1" ${on(v.kanji)}>${W.kanji}</button></div><button class="tog" data-do="zh" ${on(v.zh)}>${W.zh}</button>${tog('words', W.words)}${tog('setup', W.setup)}<s></s></header>
  <main>${main}</main><section class="rd-dock" hidden></section></div>`;
}
const head = () => `<header class="rd-head"><div><p>${ja(E.b.name)} ${T.ep(E.e.ep)}</p><h1 lang="ja">${esc(E.e.name)}</h1><p class="zh">${esc(E.e.zh)}</p></div>${E.x ? H.pic(E.x.art, 'th') : ''}</header>`;
function page() {
  const { x, e } = E, one = (i) => {
    const l = x.lines[i], xs = spots(x.words || [], l.kana), turn = l.who && (l.p || x.lines[i - 1]?.who !== l.who);
    return `${turn ? speaker(l.who) : ''}<span class="st" role="button" tabindex="0" data-do="line" data-i="${i}"><span class="k" lang="ja">${kana(l, xs)}</span><span class="j" lang="ja">${kanji(l, xs)}</span></span>`;
  };
  return `${head()}<p class="muted small lead">${glue(W.lead(e.chars))}</p>
  <article class="rd-text">${paras(x.lines).map((p) => `<div class="pa ${p.gap ? 'gap' : ''} ${x.lines[p.xs[0]].who ? 'by' : ''}"><p>${p.xs.map(one).join('\u200b')}</p><p class="zh">${p.xs.map((i) => esc(x.lines[i].zh)).join('')}</p></div>`).join('')}</article>
  <section class="card pad rd-done"></section><div class="rd-keys"></div>`;
}
/** 会变的数：这一集算上了没有，累计多少，下面的键 */
function tell(just) {
  if (!E.x) return; const { e, x } = E, b = find(e.id)?.b || E.b, ev = H.events(), was = past(ev), ok = counted(), n = after(books, ev, e.id), i = b.eps.findIndex((y) => y.id === e.id), up = b.eps[i - 1];
  const whole = ok && i === b.eps.length - 1 && b.eps.every((y) => was.has(y.id)), note = whole ? glue(W.end(b.eps.length, num(size(b)))) : ok && E.again ? W.once : '';
  const go = { next: () => W.next(ja(n.e.name)), new: () => W.start(name(n.e)), book: () => W.other(ja(n.b.name)), first: () => W.first }[n.how]();
  const done = `${H.pic(ok ? 'i-huahua-joy' : 'i-huahua')}<div><b>${ok ? W.done(e.chars) : W.todo(e.chars)}</b><p class="muted">${ok ? sums() : W.auto}${note ? `<br>${note}` : ''}</p></div>${x.tip ? `<p class="gram">${esc(x.tip)}</p>` : ''}`;
  // 换一本：先去那本书的一页，看看讲什么再决定
  const keys = `<button class="btn wide ${ok ? 'primary' : ''}" ${n.how === 'book' ? `data-do="book" data-b="${esc(n.b.id)}"` : `data-do="ep" data-p="${n.e.id}"`}><span>${go}</span></button><div>${up ? `<button class="btn small" data-do="ep" data-p="${up.id}">${W.prev}</button>` : ''}<button class="btn small" data-do="top">${W.redo}</button><button class="btn small" data-do="up">${W.back}</button></div>`;
  const now = done + keys; if (now === E.old) return; E.old = now;
  $('.rd-done').innerHTML = done; $('.rd-keys').innerHTML = keys; $('.rd-done').classList.toggle('just', !!just);
}

/* 下面那一块。点了一句：这一句的意思、汉字、生词，和听的键；也放生词表、设置。一次只开一样，他不收就不收 */
const shut = `<button class="btn text small" data-do="shut">${W.shut}</button>`;
const list = (xs) => `<ul class="words">${xs.map(([k, z]) => `<li><b lang="ja">${esc(k)}</b> ${esc(z)}</li>`).join('')}</ul>`;
const BLOCK = {
  hint: () => `<div class="dk-h"><p>${W.hint}</p>${shut}</div>`,
  words: () => `<div class="dk-h"><b>${W.words}</b>${shut}</div><div class="dk-b">${list(E.x.words)}</div>`,
  setup: () => { const v = look(); return `<div class="dk-h"><b>${W.setup}</b>${shut}</div><div class="dk-b"><div class="dk-r"><span>${W.size}</span>${[-1, 1].map((d) => `<button class="btn small" data-do="size" data-d="${d}" ${SIZES[v.size + d] ? '' : 'disabled'}>${d < 0 ? W.less : W.larger}</button>`).join('')}</div><button class="sw" role="switch" data-do="quiet" aria-checked="${!v.quiet}">${W.aloud}<i></i></button></div>`; },
  line: () => {
    const l = E.x.lines[E.at], xs = spots(E.x.words || [], l.kana).map((s) => E.x.words[s.w]), key = (d, i, t, more = '') => `<button class="key" data-do="${d}" ${more}>${i}<small>${t}</small></button>`, n = E.x.lines.length - 1;
    return `<div class="dk-b"><p class="dk-z">${l.who ? speaker(l.who) : ''}${esc(l.zh)}</p><p class="dk-j" lang="ja">${C.ruby(l.ruby)}</p>${xs.length ? list(xs) : ''}<p class="dk-e" hidden>${T.err.noAudioLine}</p></div>
    <div class="keys"><button class="key" data-do="slow" aria-pressed="${look().slow}"><b>${look().slow ? SLOW : 1}×</b><small>${T.speed}</small></button>${key('near', H.ic('prev', 20), T.prev, `data-d="-1" ${E.at ? '' : 'disabled'}`)}<button class="key big" data-do="hear">${H.ic('say', 28)}<small></small></button>${key('near', H.ic('next', 20), T.next, `data-d="1" ${E.at < n ? '' : 'disabled'}`)}${key('shut', svg(DOWN, 20), W.shut)}</div>`;
  },
};
/** 开一块，空的就是收起来 */
function dock(k) {
  const d = $('.rd-dock'); if (!d) return; E.dock = k; if (k !== 'line') { if (E.on >= 0) { E.run++; E.on = -1; A.stop(); } E.at = -1; }
   d.innerHTML = k ? BLOCK[k]() : ''; d.hidden = !k; $('.rd').style.setProperty('--dock', k ? d.offsetHeight + 'px' : '0px'); paint();
}
/** 点的是哪句、正在放哪句、上面的键亮不亮 */
function paint() {
  lines().forEach((x, i) => { x.classList.toggle('at', i === E.at); x.classList.toggle('on', i === E.on); });
  for (const k of ['words', 'setup']) $(`.rd-bar [data-do=${k}]`).setAttribute('aria-pressed', E.dock === k);
  const b = $('.rd-dock .big'); if (b) { b.classList.toggle('on', E.on >= 0); b.lastElementChild.textContent = E.done ? T.again : W.hear; }
}
/** 点的那句挡住了，就露出来 */
function reveal(i) {
  const rs = lines()[i].getClientRects(), top = rs[0].top, bottom = rs[rs.length - 1].bottom, lo = under() + 10, hi = floor() - 12, y = top < lo || bottom - top > hi - lo ? top - lo : bottom > hi ? bottom - hi : 0; if (!y) return;
  E.hold = Date.now() + 900; scrollBy({ top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' });
}
/** 点了第 i 句：看意思，放这一句，放完就停，不往下放。正放着再点，从头再来；点了别的句，这一句马上停。loud：设置里关了声音，只看意思，点喇叭才放 */
async function say(i, loud = !look().quiet) {
  const me = ++E.run, l = E.x.lines[i], still = () => E?.run === me; A.stop(); E.done = E.at === i && E.done; E.at = i; E.on = loud ? i : -1; if (!look().met) set({ met: true }); dock('line'); reveal(i); if (!loud) return;
  let u; try { u = await H.sound(recOf(E.b, E.e)); } catch { if (still()) { E.on = -1; paint(); $('.dk-e').hidden = false; $('.rd').style.setProperty('--dock', $('.rd-dock').offsetHeight + 'px'); reveal(i); } return; }
  if (!still()) return; await A.play(u, { from: Math.max(0, l.a - .04), to: l.b + .08, rate: look().slow ? SLOW : 1 }); if (still()) { E.on = -1; E.done = true; paint(); }
}
const SLOW = .75;
/** 换假名、汉字、中文、字号：行高变了，把他正看着的那一句留在原来的高度 */
function turn(o) {
  const at = innerHeight * .4, xs = lines(), top = (x) => x.getClientRects()[0].top, el = xs[E.at] || (xs.length ? xs.reduce((a, x) => (Math.abs(top(x) - at) < Math.abs(top(a) - at) ? x : a)) : null), y = el && top(el), stuck = scrollY > 40;
  set(o); const w = look(), r = $('.rd'); r.classList.toggle('kanji', w.kanji); r.classList.toggle('cn', w.zh); r.style.setProperty('--fs', SIZES[w.size] + 'px');
  $$('[data-do=script]').forEach((b) => b.setAttribute('aria-pressed', !!b.dataset.v === w.kanji)); $('.rd-bar [data-do=zh]').setAttribute('aria-pressed', w.zh); fit();
  if (el && stuck) { E.hold = Date.now() + 300; scrollBy(0, top(el) - y); } along();
}
/** 手机把字放得特别大的时候，绑着的词会顶出框：那就松开，让它换行 */
function fit() { const c = $('.rd').classList; c.remove('loose'); c.toggle('loose', document.documentElement.scrollWidth > innerWidth); }
/** 上面那条细线：这一集读到哪了 */
function along() { const t = $('.rd-text'), s = $('.rd-bar s'); if (!t || !s) return; const r = box(t), h = r.height - innerHeight + under(); s.style.setProperty('--p', h > 0 ? Math.max(0, Math.min(1, (under() - r.top) / h)) : 1); }
/** 读完：最后一句露出来了，而且开着的时间够读完。自动记，同一集一天只记一次 */
function end() {
  if (!E?.x || document.hidden || !E.fresh || E.ms < E.e.chars * PACE || box(lines()[E.x.lines.length - 1]).bottom > floor()) return;
  E.fresh = false; E.gone = false; if (counted()) return; S.drop('reading'); H.log('read', { p: E.e.id, n: E.e.chars }); tell(true);
}
function tick() { if (!E?.x) return; const n = Date.now(), gap = n - E.last; E.last = n; if (document.hidden || gap > 5000 || gap < 0) return; E.ms += gap; end(); }
let saving = 0;
function scrolled() {
  if (!E) { if ($('.shelf')) seat = scrollY; return; } if (!E.x) return; E.i = first(); along();
  // 点的那句整个滚出去了，也没在放：那一块跟着收
  if (E.dock === 'line' && E.on < 0 && Date.now() > E.hold) { const r = box(lines()[E.at]); if (r.bottom < under() || r.top > innerHeight) dock(''); }
  // 记过以后，从后面回到第一句，才算又从头读：开着不关过了夜，不会自己再记一次
  if (E.i) E.gone = true; else if (E.gone && !E.fresh) { E.fresh = true; E.ms = 0; }
  end(); clearTimeout(saving); saving = setTimeout(keep, 400);
}
/** 点了什么 */
export const DO = {
  ep: (b) => { const id = b.dataset.p; if (E?.e.id === id) return DO.top(); H.go('read/' + id, !!E); },
  top: () => { if (counted()) E.again = true; dock(''); scrollTo({ top: 0, behavior: 'instant' }); tell(); },
  book: (b) => H.go('read/' + b.dataset.b, !!E),
  // 读一集 → 这本书 → 书架。从那儿来的就真的退一步，别的地方来的就换过去
  up: () => { const to = E ? 'read/' + E.b.id : 'read'; if ((E ? came.ep : came.book) === to) history.back(); else H.go(to, true); },
  retry: () => { if (!E) return; $('.rd main').innerHTML = `<p class="muted wait">${T.loading}</p>`; fetchIt(); },
  anew: () => { sift = {}; H.draw(); },
  script: (b) => turn({ kanji: !!b.dataset.v }), zh: () => turn({ zh: !look().zh }), size: (b) => { turn({ size: Math.max(0, Math.min(SIZES.length - 1, look().size + +b.dataset.d)) }); dock('setup'); },
  words: () => dock(E.dock === 'words' ? '' : 'words'), setup: () => dock(E.dock === 'setup' ? '' : 'setup'), shut: () => { if (E.dock === 'hint') set({ met: true }); dock(''); },
  quiet: (b) => { set({ quiet: !look().quiet }); b.setAttribute('aria-checked', !look().quiet); },
  slow: (b) => { const slow = !look().slow; set({ slow }); b.setAttribute('aria-pressed', slow); b.firstElementChild.textContent = (slow ? SLOW : 1) + '×'; if (E.on >= 0) A.setRate(slow ? SLOW : 1); },
  line: (b) => say(+b.dataset.i), near: (b) => say(E.at + +b.dataset.d), hear: () => say(E.at, true),
};
export function link(o) {
  H = o; setInterval(tick, 1000); addEventListener('scroll', scrolled, { passive: true }); addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (!E) return; if (document.hidden) { tick(); keep(); } E.last = Date.now(); });
  // 点了正文空着的地方：收起来
  document.addEventListener('click', (e) => { if (E?.dock === 'line' && e.target.closest('.rd main') && !e.target.closest('[data-do]')) dock(''); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.st')) e.target.click(); });
  document.addEventListener('change', (e) => { const s = e.target.closest('.sift select'); if (!s) return; const { k } = s.dataset; sift = { ...sift, [k]: s.value }; H.draw(); const f = $('.sift'), y = box(f).top; if (y <= 1) scrollTo(0, Math.max(0, box($('.books')).top + scrollY - f.offsetHeight)); $(`.sift [data-k=${k}]`)?.focus({ preventScroll: true }); });
}
