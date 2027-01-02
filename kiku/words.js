// 【系统：复习】存、搜、复习：单词、语法、错句三样，还有整篇重听的入口。算的在 deck.js。记录、页面怎么切，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as D from './deck.js';
import * as S from './store.js';
import { esc } from './core.js';
import { T } from './copy.js';
const W = T.words, $ = (q) => document.querySelector(q);
/** app.js 交进来的：root 画在哪，ic 画图，go 换页，draw 重画，log 记一笔，events、today 现在的记录和日子，toast 弹一句话，hear 放听力里的一句原声，replay 今天可以重听的那几篇的键 */
let H = {}; export const link = (o) => { H = o; };
/** 框里写了什么；自己写的那张表开着没有；正在复习的那一轮；词典、语法表 */
let q = '', form = false, R = null, book = null, rules = null, lastDeck = [null, null], told = false;
const kind = () => { const k = S.read('sort', 'word'); return D.SORTS.includes(k) ? k : 'word'; }, way = () => (S.read('way', 'ja') === 'zh' ? 'zh' : 'ja');
const deck = () => { const ev = H.events(); if (lastDeck[0] !== ev) lastDeck = [ev, D.deck(ev)]; return lastDeck[1]; };
/** 今天该复习几个 */
export const count = () => D.due(deck(), null, H.today()).length;

/* ---------- 词典和语法表 ---------- */
/** 用到才拿，拿过一次没网也能用（sw.js 替它存着） */
const getter = (url, put) => { let p = null; return () => (p ??= fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((x) => (put(x), x)).catch((e) => { p = null; throw e; })); };
const dict = getter('./data/dict.json', (x) => { book = x; }), table = getter('./data/grammar.json', (x) => { rules = x; });
/** 对话里点了一个带读音的词：汉字、读音、后面跟着的假名 → 词典里的那一条 */
export async function meaning(w, r, after) {
  const d = await dict().catch(() => []), same = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; }, text = w + after, sound = r + after;
  const hit = d.filter(([a, b]) => a[0] === w[0] && (b.startsWith(r) || r.startsWith(b))).map((x) => [same(x[0], text) * 2 + same(x[1], sound) - Math.abs(x[0].length - text.length) * .1, x]).filter(([, x]) => same(x[0], text) >= Math.min(w.length, x[0].length)).sort((a, b) => b[0] - a[0])[0]?.[1];
  return hit ? { p: 'word', w: hit[0], r: hit[1] === hit[0] ? '' : hit[1], zh: hit[2] } : null;
}

/* ---------- 手机念 ---------- */
let voice = null; const pick = () => { const v = globalThis.speechSynthesis?.getVoices?.().filter((x) => /^ja/i.test(x.lang)) || []; voice = v.find((x) => /Kyoko|O-ren|Hattori|Otoya|Google/i.test(x.name)) || v[0] || null; };
/** 念一句日语。手机自带的声音，没网也行。汉字后面括号里的读音不念第二遍 */
export function speak(t) {
  const s = globalThis.speechSynthesis; if (!s) return; if (!voice) pick(); s.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/（[ぁ-んァ-ヶー]+）|[*〜]/g, '')); u.lang = 'ja-JP'; u.rate = .9; if (voice) u.voice = voice; s.speak(u);
}

/* ---------- 存 ---------- */
const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M12 6v12M6 12h12"/><path class="v" d="M6.5 12.5l3.8 3.8 7.4-8.2"/></svg>';
const data = (x) => Object.entries(x).filter(([, v]) => typeof v === 'string' && v).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
/** 一个「＋」，存过的是「✓」，再点一下就拿掉。data 里放着要存的东西 */
export function plus(x) { const on = !!D.find(deck(), x.p, x.w); return `<button class="plus ${on ? 'on' : ''}" data-do="keep" ${data(x)} aria-pressed="${on}" aria-label="${on ? W.added : W.add}">${MARK}</button>`; }
/** 带字的：对话里值得记的词。lone：只要字「加进复习」，前面已经写了是哪个词 */
export function pill(x, lone = false) { const on = !!D.find(deck(), x.p, x.w); return `<button class="pill ${on ? 'on' : ''}" data-do="keep" ${data(x)} aria-pressed="${on}">${MARK}${lone ? W.add : `<b lang="ja">${esc(x.w)}</b><span>${esc(x.zh || '')}</span>`}</button>`; }
const cutTo = (s, n) => String(s || '').trim().slice(0, n);
/** 存一条。先照词典、语法表归成统一的写法；没网、拿不到表，就照原样存 */
async function put(x) {
  const { p, w, r, zh, ja, jz, from } = x; if (!cutTo(w, 40)) return null;
  const y = p === 'gram' ? D.tidyGram(await table().catch(() => []), { w, zh, ja, jz, from }) : D.tidyWord(await dict().catch(() => []), { w, r, zh, ja, jz, from }); if (!y || D.find(deck(), p, y.w)) return null;
  const e = Object.fromEntries(Object.entries({ w: cutTo(y.w, 40), r: cutTo(y.r, 40), zh: cutTo(y.zh, 120), how: cutTo(y.how, 80), ja: cutTo(y.ja, 200), jz: cutTo(y.jz, 200), from: y.from, as: cutTo(y.as, 40) }).filter(([, v]) => v)); H.log(p, e); return e;
}
const drop = (p, w) => H.log('gone', { p, w });
async function keep(x) { const old = D.find(deck(), x.p, x.w); if (old) return drop(x.p, old.w); if (await put(x) && !told) { told = true; H.toast(W.in); } }
/** 一次存几样，存过的不动 */
export async function keepAll(xs) { for (const x of xs) await put(x); }

/* ---------- 单子 ---------- */
const row = (x) => {
  const day = W.when(Math.round((Date.parse(x.due) - Date.parse(H.today())) / 86400000)), del = `<button class="iconbtn del" data-do="wordDrop" data-p="${x.p}" data-w="${esc(x.w)}" aria-label="${W.del}">${H.ic('bin', 18)}</button>`;
  const head = x.p === 'slip' ? `<b class="b1" lang="ja">${esc(x.w)}</b><p class="was" lang="ja">${W.was} <s>${esc(x.x)}</s></p>` : `<b lang="ja">${esc(x.w)}</b>${x.r ? `<small lang="ja">${esc(x.r)}</small>` : ''}`;
  return `<li class="wd"><button class="iconbtn" data-do="wordSay" data-w="${esc(x.r || x.w)}" aria-label="${W.say}">${H.ic('say', 18)}</button><div>${head}<p>${esc(x.zh)}</p>${x.ja ? `<p class="eg" lang="ja">${esc(x.ja)}</p>` : ''}</div><em>${day}</em>${del}</li>`;
};
const field = (k, v = '') => `<label>${typeof W.form[k] === 'string' ? W.form[k] : W.form[k][kind()]}<input name="${k}" value="${esc(v)}" autocomplete="off" ${k === 'zh' || k === 'jz' ? '' : 'lang="ja"'} ${k === 'w' ? 'required' : ''}></label>`;
/** 搜出来的：词典里的词，语法表里的说法 */
function found() {
  if (!q.trim()) return ''; if (!book) return `<p class="muted">${W.wait}</p>`; const s = q.trim().replace(/[〜～~]/g, '');
  const gs = s ? (rules || []).filter((g) => [g.w, ...g.also].some((a) => a.replace(/[〜～（）]/g, '').includes(s)) || (/[一-龯]/.test(s) && g.zh.includes(s))).slice(0, 5) : [], xs = D.look(book, q, 15);
  const one = (x, r, zh) => `<li><div><b lang="ja">${esc(x.w)}</b>${r ? `<small lang="ja">${esc(r)}</small>` : ''}<p>${esc(zh)}</p></div>${plus(x)}</li>`;
  return `<ul class="found">${xs.map(([w, r, zh]) => one({ p: 'word', w, r: r === w ? '' : r, zh }, r === w ? '' : r, zh)).join('')}${gs.map((g) => one({ p: 'gram', w: g.w, zh: g.zh }, g.how, g.zh)).join('')}</ul>${xs.length + gs.length ? '' : `<p class="muted">${W.nil}</p>`}`;
}
export function view() {
  const p = kind(), d = deck(), all = D.list(d, p), n = count(), next = D.later(d, null, H.today()), any = d.size, own = p !== 'slip';
  const seg = D.SORTS.map((k) => `<button data-do="wordSort" data-k="${k}" aria-pressed="${k === p}">${W.seg[k]} ${D.list(d, k).length}</button>`).join(''), replay = H.replay?.() || '';
  return `<main class="wordbook"><h1 class="h1">${W.title}</h1>
  ${n ? `<button class="btn primary wide" data-do="wordGo">${W.go(Math.min(n, D.ONCE), n)}</button>` : any ? `<p class="muted mid">${W.done}${next ? `。${W.next(+next.day.slice(5, 7), +next.day.slice(8), next.n)}` : ''}</p>` : ''}${replay}
  <div class="seg" role="group">${seg}</div>
  ${own ? `<input class="find" type="search" placeholder="${W.find}" value="${esc(q)}" enterkeyhint="search" autocapitalize="none" autocomplete="off"><div class="hits">${found()}</div>` : ''}
  ${all.length ? `<ul class="card wds">${all.map(row).join('')}</ul>` : `<p class="muted">${W.empty[p]}</p>`}
  ${!own ? '' : form ? `<form class="card pad own">${['w', ...(p === 'word' ? ['r'] : []), 'zh', 'ja', 'jz'].map((k) => field(k, k === 'w' ? q : '')).join('')}<div class="act"><button class="btn" type="button" data-do="wordForm">${W.form.cancel}</button><button class="btn primary" type="submit">${W.form.save}</button></div></form>` : `<button class="btn text" data-do="wordForm">${W.own}</button>`}</main>`;
}
/** 画好以后接上：打字只换搜出来的那一块，框不重画，输入法不会断 */
export function mount() {
  const f = $('.find'), ready = () => Promise.allSettled([dict(), table()]).then(hits); f?.addEventListener('focus', ready); f?.addEventListener('input', () => { q = f.value; hits(); });
  $('.own')?.addEventListener('submit', async (e) => { e.preventDefault(); const x = Object.fromEntries(new FormData(e.target)), p = kind(); if (!x.w.trim()) return; form = false; q = ''; const old = D.find(deck(), p, x.w.trim()); if (old) drop(p, old.w); await put({ p, ...x }); H.draw(); });
  if (q) ready();
}
const hits = () => { const x = $('.hits'); if (x) x.innerHTML = found(); };
/** 正在打字、正在填表：同步来了新东西也先别重画，不然写了一半的没了 */
export const busy = () => !!document.activeElement?.closest?.('.wordbook') && /INPUT/.test(document.activeElement.tagName);

/* ---------- 复习 ---------- */
// 一轮：今天该复习的，三样混着来，最多 D.ONCE 个。忘了的排到最后再来一次，到记得为止。每点一下就记，随时能走
function start() { R = { todo: D.due(deck(), null, H.today()).slice(0, D.ONCE), n: 0, all: 0, missed: new Set(), open: false }; R.all = R.todo.length; }
export function review() {
  if (!R) { start(); if (!R.all) { R = null; return ''; } }
  const x = R.todo[0], top = `<header class="bar"><button class="iconbtn" data-do="wordExit" aria-label="${T.back}">${H.ic('back', 26)}</button><div><b>${W.title}</b><small>${x ? W.at(Math.min(R.n + 1, R.all), R.all) : ''}</small></div><span></span></header>`;
  if (!x) { const left = count(); return `<div class="task fit">${top}<div class="body quiz end"><div class="stamp">${H.pic('i-stamp')}</div><h1 class="h1">${W.over(R.all, R.all - R.missed.size)}</h1><p class="muted">${W.overHint}</p></div><footer class="foot"><div class="act">${left ? `<button class="btn primary wide" data-do="wordMore">${W.more(Math.min(left, D.ONCE))}</button>` : ''}<button class="btn ${left ? '' : 'primary'} wide" data-do="wordExit">${W.back}</button></div></footer></div>`; }
  const slip = x.p === 'slip', ja = slip || way() === 'ja', say = `<button class="btn small" data-do="wordSay" data-w="${esc(x.r || x.w)}">${H.ic('say', 18)}${W.say}</button>`;
  const front = slip ? `<p class="muted">${W.slipWas}</p><b class="face long" lang="ja">${esc(x.x)}</b>` : ja ? `<b class="face" lang="ja">${esc(x.w)}</b>` : `<b class="face zh">${esc(x.zh)}</b>`, ask = slip ? W.askSlip : (x.p === 'gram' ? W.askGram : W.ask)[way()];
  const back = slip ? `<div class="ans"><b class="face long" lang="ja">${esc(x.w)}</b><p class="mean">${esc(x.zh)}</p>${say}</div>`
    : `<div class="ans">${ja ? '' : `<b class="face" lang="ja">${esc(x.w)}</b>`}${x.r ? `<p class="yomi1" lang="ja">${esc(x.r)}</p>` : ''}${ja ? `<p class="mean">${esc(x.zh)}</p>` : ''}${x.how ? `<p class="muted small">${esc(x.how)}</p>` : ''}${say}${x.ja ? `<button class="row" data-do="wordEg" data-w="${esc(x.ja)}" data-from="${esc(x.from)}">${H.ic('play', 16)}<span><span lang="ja">${esc(x.ja)}</span><small>${esc(x.jz)}</small></span></button>` : ''}</div>`;
  return `<div class="task fit">${top}${slip ? '' : `<div class="seg way" role="group">${['ja', 'zh'].map((v) => `<button data-do="wordWay" data-v="${v}" aria-pressed="${v === way()}">${W.way[v]}</button>`).join('')}</div>`}<div class="body quiz"><section class="card quizcard">${front}${R.open ? back : `<p class="muted">${ask}</p>`}</section></div>
  <footer class="foot"><div class="act">${R.open ? `<button class="btn wide" data-do="wordAns" data-v="0">${W.no}</button><button class="btn primary wide" data-do="wordAns" data-v="1">${W.yes}</button>` : `<button class="btn primary wide" data-do="wordShow">${W.show}</button>`}</div></footer></div>`;
}
export const reviewing = () => !!R;
export const leave = () => { R = null; globalThis.speechSynthesis?.cancel?.(); };
const again = () => { H.root.innerHTML = review(); };

let gone = null;
export const DO = {
  // 存了就当场换成「✓」，不重画整页：听一篇、读一集的时候位置不能动
  keep: async (b) => { const x = { ...b.dataset }, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); if (b.classList.contains('plus')) b.setAttribute('aria-label', on ? W.added : W.add); await keep(x); },
  wordSort: (b) => { S.write('sort', b.dataset.k); form = false; H.draw(); }, wordGo: () => { start(); H.go('words/go'); }, wordMore: () => { start(); again(); }, wordForm: () => { form = !form; H.draw(); },
  wordSay: (b) => speak(b.dataset.w),
  wordDrop: (b) => { const { p, w } = b.dataset; gone = deck().get(`${p}|${w}`); drop(p, w); H.draw(); H.toast(W.gone(w), `<button data-do="wordUndo">${W.undo}</button>`, 4000); },
  // 撤销：再存一次，以前复习到哪一格就没了，从头来
  wordUndo: () => { if (gone) { const { p, w, r, zh, how, x, ja, jz, from } = gone; H.log(p, Object.fromEntries(Object.entries({ w, r, zh, how, x, ja, jz, from }).filter(([, v]) => v))); } gone = null; H.hush(); H.draw(); },
  wordWay: (b) => { S.write('way', b.dataset.v); R.open = false; again(); }, wordShow: () => { R.open = true; again(); },
  wordAns: (b) => { const x = R.todo.shift(), ok = b.dataset.v === '1'; H.log('quiz', { p: x.p, w: x.w, n: ok ? 1 : 0 }); if (ok) { R.n++; } else { R.missed.add(x.p + x.w); R.todo.push(x); } R.open = false; again(); },
  // 例句是听力里的，放原声；别的手机念
  wordEg: (b) => { const m = /^([A-Z]?\d+(?:-\d+)?)\/(\d+)$/.exec(b.dataset.from || ''); if (!m || !H.hear(m[1], +m[2], b)) speak(b.dataset.w); },
  wordExit: () => { leave(); H.go('words', true); },
};
