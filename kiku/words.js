// 【系统：单词本】单词本、语法本：存、搜、复习。算的在 deck.js。记录、页面怎么切，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as D from './deck.js';
import * as S from './store.js';
import { esc } from './core.js';
import { T } from './copy.js';
const W = T.words, $ = (q) => document.querySelector(q);
/** app.js 交进来的：root 画在哪，ic 画图，go 换页，draw 重画，log 记一笔，events、today 现在的记录和日子，toast 弹一句话，hear 放听力里的一句原声 */
let H = {}; export const link = (o) => { H = o; };
/** 现在看哪一种；框里写了什么；自己写的那张表开着没有；正在复习的那一轮 */
let q = '', form = false, R = null, book = null, lastDeck = [null, null];
const kind = () => (S.read('sort', 'word') === 'gram' ? 'gram' : 'word'), way = () => (S.read('way', 'ja') === 'zh' ? 'zh' : 'ja');
const deck = () => { const ev = H.events(); if (lastDeck[0] !== ev) lastDeck = [ev, D.deck(ev)]; return lastDeck[1]; };
export const has = (p, w) => deck().has(`${p}|${w}`);

/* ---------- 词典 ---------- */
let asking = null;
/** 用到才拿，拿过一次没网也能用（sw.js 替它存着） */
const dict = () => (asking ??= fetch('./data/dict.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((x) => (book = x)).catch((e) => { asking = null; throw e; }));

/* ---------- 手机念 ---------- */
let voice = null; const pick = () => { const v = globalThis.speechSynthesis?.getVoices?.().filter((x) => /^ja/i.test(x.lang)) || []; voice = v.find((x) => /Kyoko|O-ren|Hattori|Otoya|Google/i.test(x.name)) || v[0] || null; };
/** 念一句日语。手机自带的声音，没网也行。汉字后面括号里的读音不念第二遍 */
export function speak(t) {
  const s = globalThis.speechSynthesis; if (!s) return; if (!voice) pick(); s.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/（[ぁ-んァ-ヶー]+）|[*〜]/g, '')); u.lang = 'ja-JP'; u.rate = .9; if (voice) u.voice = voice; s.speak(u);
}

/* ---------- 存 ---------- */
/** 一个「＋」，存过的是「✓」，再点一下就删掉。data 里放着要存的东西 */
export function plus(x) { const on = has(x.p, x.w); return `<button class="plus ${on ? 'on' : ''}" data-do="keep" ${Object.entries(x).filter(([, v]) => v).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${on}" aria-label="${on ? W.added : W.add}">${on ? '✓' : '＋'}</button>`; }
const cutTo = (s, n) => String(s || '').trim().slice(0, n);
async function keep(x) {
  let { p, w, r = '', zh = '', ja = '', jz = '', from = '' } = x; w = cutTo(w, 40); if (!w) return; if (has(p, w)) { H.log('gone', { p, w }); return; }
  // 阅读里只有假名：照意思补上汉字，认不准就留假名
  if (p === 'word' && !r && /^[ぁ-ん]+$/.test(w)) { const k = await dict().then((d) => D.kanji(d, w, zh), () => ''); if (k) { if (has(p, k)) return; r = w; w = k; } }
  H.log(p, { w, ...(r && r !== w ? { r: cutTo(r, 40) } : {}), zh: cutTo(zh, 120), ...(ja ? { ja: cutTo(ja, 200), jz: cutTo(jz, 200) } : {}), ...(from ? { from } : {}) });
}

/* ---------- 单子 ---------- */
const row = (x) => `<li class="wd"><button class="iconbtn" data-do="wordSay" data-w="${esc(x.r || x.w)}" aria-label="${W.say}">${H.ic('say', 18)}</button><div><b lang="ja">${esc(x.w)}</b>${x.r ? `<small lang="ja">${esc(x.r)}</small>` : ''}<p>${esc(x.zh)}</p>${x.ja ? `<p class="eg" lang="ja">${esc(x.ja)}</p>` : ''}</div><em>${W.when(Math.round((Date.parse(x.due) - Date.parse(H.today())) / 86400000))}</em><button class="btn text small" data-do="wordDrop" data-p="${x.p}" data-w="${esc(x.w)}">${W.del}</button></li>`;
const field = (k, v = '') => `<label>${typeof W.form[k] === 'string' ? W.form[k] : W.form[k][kind()]}<input name="${k}" value="${esc(v)}" autocomplete="off" ${k === 'zh' || k === 'jz' ? '' : 'lang="ja"'} ${k === 'w' ? 'required' : ''}></label>`;
/** 搜出来的：自己存过的在前，再是词典里的 */
function found() {
  if (!q.trim()) return ''; if (!book) return `<p class="muted">${asking ? T.loading : W.err}</p>`;
  const xs = D.look(book, q); return `<ul class="found">${xs.map(([w, r, zh]) => `<li><div><b lang="ja">${esc(w)}</b>${r !== w ? `<small lang="ja">${esc(r)}</small>` : ''}<p>${esc(zh)}</p></div>${plus({ p: 'word', w, r: r === w ? '' : r, zh })}</li>`).join('')}</ul>${xs.length ? '' : `<p class="muted">${W.nil}</p>`}`;
}
export function view() {
  const p = kind(), d = deck(), all = D.list(d, p), n = D.due(d, p, H.today()).length, next = D.later(d, p, H.today());
  const seg = D.SORTS.map((k) => `<button data-do="wordSort" data-k="${k}" aria-pressed="${k === p}">${W.seg[k]}（${D.list(d, k).length}）</button>`).join('');
  return `<main class="wordbook"><h1 class="h1">${W.title[p]}</h1><div class="seg" role="group">${seg}</div>
  ${n ? `<button class="btn primary wide" data-do="wordGo">${W.go(n)}</button>` : all.length ? `<p class="muted mid">${W.done}${next ? `。${W.next(+next.day.slice(5, 7), +next.day.slice(8), next.n)}` : ''}</p>` : ''}
  ${p === 'word' ? `<input class="find" type="search" placeholder="${W.find}" value="${esc(q)}" enterkeyhint="search" autocapitalize="none" autocomplete="off">` : ''}<div class="hits">${p === 'word' ? found() : ''}</div>
  ${form ? `<form class="card pad own">${['w', ...(p === 'word' ? ['r'] : []), 'zh', 'ja', 'jz'].map((k) => field(k, k === 'w' && p === 'word' ? q : '')).join('')}<div class="act"><button class="btn" type="button" data-do="wordForm">${W.form.cancel}</button><button class="btn primary" type="submit">${W.form.save}</button></div></form>` : `<button class="btn text" data-do="wordForm">${W.own}</button>`}
  ${all.length ? `<ul class="card wds">${all.map(row).join('')}</ul>` : `<p class="muted">${W.empty[p]}</p>`}</main>`;
}
/** 画好以后接上：打字只换搜出来的那一块，框不重画，输入法不会断 */
export function mount() {
  const f = $('.find'); f?.addEventListener('focus', () => dict().then(hits, hits)); f?.addEventListener('input', () => { q = f.value; hits(); });
  $('.own')?.addEventListener('submit', (e) => { e.preventDefault(); const x = Object.fromEntries(new FormData(e.target)), p = kind(); if (!x.w.trim()) return; form = false; q = ''; if (has(p, x.w.trim())) H.log('gone', { p, w: x.w.trim() }); keep({ p, ...x }); H.draw(); });
  if (q) dict().then(hits, hits);
}
const hits = () => { const x = $('.hits'); if (x) x.innerHTML = found(); };
/** 正在打字、正在填表：同步来了新东西也先别重画，不然写了一半的没了 */
export const busy = () => !!document.activeElement?.closest?.('.wordbook') && /INPUT/.test(document.activeElement.tagName);

/* ---------- 复习 ---------- */
// 一轮：今天该复习的。忘了的排到最后再来一次，到记得为止。每点一下就记，随时能走
function start() { const p = kind(); R = { p, todo: D.due(deck(), p, H.today()), n: 0, all: 0, yes: 0, missed: new Set(), open: false }; R.all = R.todo.length; }
export function review() {
  if (!R) { start(); if (!R.all) { R = null; return ''; } }
  const x = R.todo[0], ja = way() === 'ja', top = `<header class="bar"><button class="iconbtn" data-do="wordExit" aria-label="${T.back}">${H.ic('back', 26)}</button><div><b>${W.title[R.p]}</b><small>${x ? W.at(Math.min(R.n + 1, R.all), R.all) : ''}</small></div><span></span></header>`;
  if (!x) return `<div class="task fit">${top}<div class="body quiz end"><div class="stamp">${H.pic('i-stamp')}</div><h1 class="h1">${W.over(R.all, R.all - R.missed.size)}</h1><p class="muted">${W.overHint}</p></div><footer class="foot"><div class="act"><button class="btn primary wide" data-do="wordExit">${W.back}</button></div></footer></div>`;
  const front = ja ? `<b class="face" lang="ja">${esc(x.w)}</b>` : `<b class="face zh">${esc(x.zh)}</b>`, ask = (R.p === 'gram' ? W.askGram : W.ask)[way()];
  const back = `<div class="ans">${ja ? '' : `<b class="face" lang="ja">${esc(x.w)}</b>`}${x.r ? `<p class="yomi1" lang="ja">${esc(x.r)}</p>` : ''}${ja ? `<p class="mean">${esc(x.zh)}</p>` : ''}<button class="btn small" data-do="wordSay" data-w="${esc(x.r || x.w)}">${H.ic('say', 18)}${W.say}</button>${x.ja ? `<button class="row" data-do="wordEg" data-w="${esc(x.ja)}" data-from="${esc(x.from)}">${H.ic('play', 16)}<span><span lang="ja">${esc(x.ja)}</span><small>${esc(x.jz)}</small></span></button>` : ''}</div>`;
  return `<div class="task fit">${top}<div class="seg way" role="group">${['ja', 'zh'].map((v) => `<button data-do="wordWay" data-v="${v}" aria-pressed="${v === way()}">${W.way[v]}</button>`).join('')}</div><div class="body quiz"><section class="card quizcard">${front}${R.open ? back : `<p class="muted">${ask}</p>`}</section></div>
  <footer class="foot"><div class="act">${R.open ? `<button class="btn wide" data-do="wordAns" data-v="0">${W.no}</button><button class="btn primary wide" data-do="wordAns" data-v="1">${W.yes}</button>` : `<button class="btn primary wide" data-do="wordShow">${W.show}</button>`}</div></footer></div>`;
}
export const reviewing = () => !!R;
export const leave = () => { R = null; globalThis.speechSynthesis?.cancel?.(); };
const again = () => { H.root.innerHTML = review(); };

export const DO = {
  // 存了就当场换成「✓」，不重画整页：听一篇、读一集的时候位置不能动
  keep: async (b) => { const x = { ...b.dataset }, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); b.textContent = on ? '✓' : '＋'; await keep(x); },
  wordSort: (b) => { S.write('sort', b.dataset.k); form = false; H.draw(); }, wordGo: () => { start(); H.go('words/go'); }, wordForm: () => { form = !form; H.draw(); },
  wordSay: (b) => speak(b.dataset.w),
  wordDrop: (b) => { const { p, w } = b.dataset, x = deck().get(`${p}|${w}`); gone = x; H.log('gone', { p, w }); H.draw(); H.toast(W.gone(w), `<button data-do="wordUndo">${W.undo}</button>`, 4000); },
  // 撤销：再存一次，以前复习到哪一格就没了，从头来
  wordUndo: () => { if (gone) keep(gone); gone = null; H.hush(); H.draw(); },
  wordWay: (b) => { S.write('way', b.dataset.v); R.open = false; again(); }, wordShow: () => { R.open = true; again(); },
  wordAns: (b) => { const x = R.todo.shift(), ok = b.dataset.v === '1'; H.log('quiz', { p: x.p, w: x.w, n: ok ? 1 : 0 }); if (ok) { R.n++; } else { R.missed.add(x.w); R.todo.push(x); } R.open = false; again(); },
  // 例句是听力里的，放原声；别的手机念
  wordEg: (b) => { const m = /^([A-Z]?\d+)\/(\d+)$/.exec(b.dataset.from || ''); if (!m || !H.hear(m[1], +m[2], b)) speak(b.dataset.w); },
  wordExit: () => { leave(); H.go('words', true); },
};
let gone = null;
