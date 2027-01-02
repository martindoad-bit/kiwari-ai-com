// 【系统：对话】手机这一半：聊天那一页，和「设置」那一页。云端那一半是 cloud/talk.js，规矩在那边。
// 说过的话都在云上，这里只存两样：没发成的那句，汉字要不要带假名。说了几句由云上数、记进学习记录，同步回来首页就变。页面怎么切、记录，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as S from './store.js';
import * as A from './player.js';
import { ask } from './sync.js';
import { esc } from './core.js';
import { speak, pill, keepAll, meaning } from './words.js';
import { T } from './copy.js';
const W = T.chatPage, M = W.set, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
/** app.js 交进来的：root 画在哪，ic、pic 画图，go 换页，draw 重画，today 今天，said 今天说了几句，due 该复习几个，level 听力现在到几级，sync 对一次记录，toast 弹一句话 */
let H = {}; export const link = (o) => { H = o; };
/** 手里的对话：on 开没开通，ears 能不能说，lv 难度，rounds 一来一回 [{ id, day, me, ai, fix?, word?, gram?, wait?, bad? }]，more 前面还有。null 是还没拿到 */
let C = null, conf = null, text = '', here = false, trouble = '', mic = null;
const LOST = { cap: W.cap, busy: W.busy, down: W.down, empty: W.empty, closed: W.closedWhy, net: W.net };
/** 快速按钮，照这个先后。发出去的是这几个字，真正的要求在云上（cloud/talk.js 的 ACTS） */
const QUICK = ['lost', 'split', 'topic', 'easy', 'hard'];

/* ---------- 一句怎么写出来 ---------- */
/** 汉字怎么显示：both 带假名，kanji 只有汉字，kana 只有假名 */
const show = () => { const v = S.read('yomi', 'both'); return M.yomis[v] ? v : 'both'; };
const bare = (s) => s.replace(/（[ぁ-んァ-ヶー]+）/g, '').replace(/\*\*/g, '');
/** 两段里不一样的那一截：[从第几个字, 多长, 在另一段里从第几个字, 多长]。只多了、只少了一截的，那一边给前后各一个字 */
export function diff(a, b) {
  let p = 0, s = 0; const n = Math.min(a.length, b.length); while (p < n && a[p] === b[p]) p++; while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const one = (x) => { const len = x.length - p - s; return len ? [p, len] : [Math.max(0, p - 1), Math.min(x.length, p + 1) - Math.max(0, p - 1)]; }; return [...one(a), ...one(b)];
}
/** 今日（きょう） → 带读音的字，** 里的加粗。marks：要标出来的几段字（不带读音的写法） */
export function pretty(s, marks = [], yomi = show()) {
  const bits = [...s.matchAll(/([一-龯々〆ヶ0-9０-９]+)（([ぁ-んァ-ヶー]+)）|\*\*|[\s\S]/gu)].map((m) => ({ t: m[1] || (m[0] === '**' ? '' : m[0]), r: m[2], b: m[0] === '**' })), plain = bits.map((x) => x.t).join(''), on = new Set();
  for (const [w, from, len] of marks) { const i = plain.indexOf(w); if (i < 0) continue; let at = 0; bits.forEach((x, k) => { if (x.t && at < i + from + len && at + x.t.length > i + from) on.add(k); at += x.t.length; }); }
  let bold = false, out = ''; bits.forEach((x, k) => {
    if (x.b) { bold = !bold; out += bold ? '<b>' : '</b>'; return; }
    if (on.has(k) && !on.has(k - 1)) out += '<mark>'; out += !x.r || yomi === 'kanji' ? esc(x.t) : yomi === 'kana' ? esc(x.r) : `<ruby>${esc(x.t)}<rt>${esc(x.r)}</rt></ruby>`; if (on.has(k) && !on.has(k + 1)) out += '</mark>';
  });
  return out + (bold ? '</b>' : '');
}
const hear = (t) => `<button class="iconbtn" data-do="talkHear" data-t="${esc(bare(t))}" aria-label="${W.hear}">${H.ic?.('say', 20) || ''}</button>`;
/** 一行是不是整句日语：有假名，没有只有中文才用的字 */
const isJa = (l) => (bare(l).match(/[ぁ-んァ-ヶー]/g) || []).length >= 3 && !/[的吗呢吧们这那说么没还就给让为对写语汉问话]|[，：；“”]/.test(l);
/** 例句：日语一行，中文小字跟在下面。分不开就整行照写 */
function sample(l) {
  // 最后一个假名（或者读音的括号）往后，头一个标点、括号、等号，就是日语和中文分开的地方
  const m = /^(.*[ぁ-んァ-ヶー]）?)([^ぁ-んァ-ヶ]*)$/s.exec(l), i = m ? m[2].search(/[。！？!?」／/＝=→\s（(：:]/) : -1; if (i < 0 || (m[1].match(/[ぁ-んァ-ヶー]/g) || []).length < 2) return `<p class="li">${pretty(l)}</p>`;
  const rest = m[2].slice(i), end = /^[。！？!?」]*/.exec(rest)[0], ja = m[1] + m[2].slice(0, i) + end, open = /^[\s／/＝=→：:]*[（(]/.test(rest.slice(end.length)), zh = rest.slice(end.length).replace(/^[\s／/＝=→：:（(]+/, '').replace(open ? /[）)]\s*$/ : /$^/, '').replace(/\*\*/g, '').trim();
  return `<div class="askq eg1"><p lang="ja">${pretty(ja)}${zh ? `<small>${esc(zh)}</small>` : ''}</p>${hear(ja)}</div>`;
}
/** 改好的那句单独一块，改了哪儿标出来，旁边能听；问他的那句也能听；别的一行一段 */
export function body(ai, fix = []) {
  const marks = fix.map(([a, b]) => { const d = diff(a, b); return [b, d[2], d[3]]; });
  return ai.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l, i) => {
    if (!i && /^全对[。！]?/.test(l)) { const more = l.replace(/^全对[。！]?\s*/, ''); return `<p class="ok">✓ ${W.right}</p>${more ? `<p>${pretty(more)}</p>` : ''}`; }
    const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(l); if (m && (m[1].match(/[ぁ-んァ-ヶー]/g) || []).length > 1) return `<div class="fix"><p lang="ja">${pretty(m[1], marks)}</p>${hear(m[1])}</div>${m[2] ? `<p>${pretty(m[2])}</p>` : ''}`;
    if (/^你说一遍[。！]?$/.test(l)) return `<p class="turn">${pretty(l.replace(/[。！]$/, ''))}</p>`;
    if (/^意思[：:]/.test(l)) return `<p class="muted mean1">${pretty(l)}</p>`;
    const eg = /^[-・•]\s*(.+)$/.exec(l); if (eg) return sample(eg[1]);
    return isJa(l) ? `<div class="askq"><p lang="ja">${pretty(l)}</p>${hear(l)}</div>` : `<p>${pretty(l)}</p>`;
  }).join('');
}
/** 他写的。改过的那一截划出来 */
function mine(r) { const marks = (r.fix || []).map(([a, b]) => { const d = diff(a, b); return [a, d[0], d[1]]; }); return r.act || QUICK.some((k) => W.quick[k] === r.me) ? `<div class="mine tap1"><p>${esc(r.me)}</p></div>` : `<div class="mine"><p>${pretty(r.me, marks, 'kanji').replace(/\n/g, '<br>')}</p></div>`; }
/** 值得记的词和说法：点「＋」进复习 */
const keeps = (r) => { const xs = [...(r.word || []).map((x) => ({ p: 'word', ...x })), ...(r.gram || []).map((x) => ({ p: 'gram', ...x, ja: bare(x.ja || '') }))].filter((x) => x.w); return xs.length ? `<div class="pills">${xs.map((x) => pill({ ...x, from: 'talk' })).join('')}</div>` : ''; };
const round = (r, i, all) => `${i && all[i - 1].day === r.day ? '' : `<p class="when">${W.days(+r.day.slice(5, 7), +r.day.slice(8))}</p>`}${mine(r)}
  <div class="his" data-id="${esc(r.id)}">${r.ai ? body(r.ai, r.fix) : ''}${r.wait && !r.ai ? `<p class="muted">${W.wait}</p>` : ''}${r.short ? `<p class="muted small">${W.short}</p>` : ''}${r.wait ? '' : keeps(r)}${r.bad ? `<p class="warn">${LOST[r.bad] || W.down}</p>${r.bad === 'cap' || r.bad === 'closed' ? '' : `<button class="btn small" data-do="talkAgain">${W.again}</button>`}` : ''}</div>`;

/* ---------- 聊天那一页 ---------- */
/** 输入框上面那一排。今天还没开口、正等着它回，就不出 */
function quick() {
  const r = C?.rounds.at(-1); if (!C?.on || !r || r.wait || r.bad || r.day !== H.today()) return ''; const n = H.due();
  return `<div class="quick">${QUICK.filter((k) => (k !== 'easy' || C.lv !== 1) && (k !== 'hard' || C.lv !== 4)).map((k) => `<button data-do="talkAct" data-k="${k}">${W.quick[k]}</button>`).join('')}${n ? `<button data-do="talkAct" data-k="review">${W.quick.review}</button>` : ''}</div>`;
}
/** 最下面：平常是框和一个键，没字的时候是话筒；录着的时候换成一条 */
function entry() {
  const wait = C?.rounds.at(-1)?.wait, off = C?.on ? '' : 'disabled';
  if (mic) return `<div class="type rec"><button class="btn small" data-do="micOff">${W.mic.cancel}</button><p class="stat you">${mic.busy ? W.mic.busy : W.mic.on(mic.secs || 0)}</p><button class="btn small primary" data-do="micEnd" ${mic.busy ? 'disabled' : ''}>${W.mic.end}</button></div>`;
  return `<form class="type"><textarea rows="1" maxlength="1500" placeholder="${W.ask}" ${off}>${esc(text)}</textarea>${C?.ears && A.canRecord() ? `<button class="send mic" type="button" data-do="micOn" aria-label="${W.mic.start}" ${text.trim() ? 'hidden' : ''}>${H.ic('mic', 24)}</button>` : ''}<button class="send go" type="submit" aria-label="${W.send}" ${wait ? 'disabled' : ''} ${C?.ears && A.canRecord() && !text.trim() ? 'hidden' : ''}>${H.ic('up', 24)}</button></form>`;
}
export function view() {
  here = true; const n = H.said(), rs = C?.rounds || [];
  const mid = !C ? `<p class="muted mid">${trouble || T.loading}</p>` : !C.on ? `<section class="card pad"><b>${W.closed}</b><p class="muted">${W.closedWhy}</p><a class="btn wide" href="https://claude.ai/recents" target="_blank" rel="noopener">${W.claude}</a></section>`
    : `${C.more ? `<button class="btn text small" data-do="talkOlder">${W.older}</button>` : ''}${rs.length ? rs.map(round).join('') : `<div class="hello">${H.pic('i-wen-speak')}${W.hello.map((t) => `<p>${t}</p>`).join('')}</div>`}`;
  const fresh = C?.on && rs.at(-1)?.day !== H.today();
  return `<div class="task fit talking"><header class="bar"><button class="iconbtn" data-do="talkExit" aria-label="${T.back}">${H.ic('back', 26)}</button><div><b>${T.talk}</b><small class="count">${W.today(n)}</small></div><a class="btn text small" href="#/talk/me">${M.title}</a></header>
  <div class="body chat">${mid}</div><footer class="foot">${fresh ? `<button class="btn primary wide" data-do="talkStart">${W.start}</button>` : ''}<div class="above">${quick()}</div>${entry()}</footer></div>`;
}
/** 键盘弹出来的时候，整页缩到键盘上面：iPhone 不会自己缩 */
function fitKeyboard() { const p = $('.talking'), v = globalThis.visualViewport; if (!p || !v) return; p.style.height = v.height + 'px'; p.style.top = v.offsetTop + 'px'; }
globalThis.visualViewport?.addEventListener('resize', () => { fitKeyboard(); if (here) end(); }); globalThis.visualViewport?.addEventListener('scroll', fitKeyboard);
const end = () => { const b = $('.chat'); if (b) b.scrollTop = b.scrollHeight; };
const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
/** 框里有字是「发送」，没字是话筒 */
const swap = () => { const m = $('.send.mic'); if (!m) return; m.hidden = !!text.trim(); $('.send.go').hidden = !text.trim(); };
export function mount() {
  fitKeyboard(); end(); if (!C) open(); const t = $('.type textarea'); if (!t) return; grow(t);
  t.addEventListener('input', () => { text = t.value; grow(t); swap(); });
  // 电脑上回车就发，Shift 加回车换行；手机上回车是换行，输入法选字的那一下不算
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && matchMedia('(hover:hover)').matches) { e.preventDefault(); send(text); } });
  $('.type').addEventListener('submit', (e) => { e.preventDefault(); send(text); });
}
const paint = () => { if (!here) return; const was = document.activeElement?.matches?.('.type textarea'); H.root.innerHTML = view(); mount(); if (was) $('.type textarea')?.focus(); };
/** 只换最后那一段和那一排按钮：正在打的字、键盘都不动 */
function last() {
  const r = C.rounds.at(-1), el = $$('.his').at(-1), me = $$('.mine').at(-1), b = $('.chat'); if (!here || !el) return; const low = b.scrollHeight - b.scrollTop - b.clientHeight < 80;
  const x = document.createElement('div'); x.innerHTML = round(r, 1, [r, r]); me.replaceWith(x.querySelector('.mine')); el.replaceWith(x.querySelector('.his')); $('.above').innerHTML = quick(); if (low) end(); const s = $('.send.go'); if (s) s.disabled = !!r.wait;
}

const json = async (o) => { const r = await ask({ ...o, day: H.today(), lv: H.level() }, 9000); if (r.status === 404) return { on: false, rounds: [], more: false }; const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error('http'), { why: j?.error }); return j; };
/** 拿最近说过的。没发成的那句，云上其实收到了，就不留 */
export async function open() {
  trouble = ''; try {
    const j = await json({ do: 'open' }), un = S.read('unsent', null), had = C?.rounds.filter((r) => r.wait) || []; if (had.length) return; C = j; if (un) { if (j.rounds.some((r) => r.id === un.id)) S.drop('unsent'); else C.rounds.push({ ...un, ai: '', bad: 'net' }); }
  } catch { trouble = navigator.onLine === false ? W.off : T.err.closed; }
  if (!mic) paint();
}
async function send(t, { id = S.uid(), act } = {}) {
  t = t.trim(); if (!t || !C?.on || C.rounds.at(-1)?.wait) return; if (!act) text = ''; C.rounds = C.rounds.filter((r) => !r.bad || (r.id !== id && r.bad !== 'cap'));
  const r = { id, day: H.today(), me: t, ai: '', wait: true, ...(act ? { act } : {}) }; C.rounds.push(r); S.write('unsent', { id, day: r.day, me: t, ...(act ? { act } : {}) }); paint(); end();
  try {
    const a = await ask({ do: 'say', id, text: t, day: r.day, lv: H.level(), ...(act ? { act } : {}) }, 60000); if (!a.ok) { const j = await a.json().catch(() => ({})); throw Object.assign(new Error('said'), { why: j.error || (a.status === 404 ? 'closed' : 'down') }); }
    const d = new TextDecoder(), rd = a.body.getReader(); let s = ''; for (;;) { const { done, value } = await rd.read(); if (done) break; s += d.decode(value, { stream: true }); r.ai = s.split('\u001e')[0]; last(); }
    const meta = s.includes('\u001e') ? JSON.parse(s.split('\u001e')[1]) : null; if (!meta) throw new Error('cut'); if (meta.error) throw Object.assign(new Error('said'), { why: meta.error });
    Object.assign(r, { wait: false, short: meta.short, fix: meta.fix, word: meta.word, gram: meta.gram, ai: meta.text || meta.ai || r.ai }); if (meta.lv) C.lv = meta.lv; S.drop('unsent');
    if (meta.save) { await keepAll([...(r.word || []).map((x) => ({ p: 'word', ...x })), ...(r.gram || []).map((x) => ({ p: 'gram', ...x, ja: bare(x.ja || '') }))].map((x) => ({ ...x, from: 'talk' }))); H.toast(T.words.in); } last();
    if (meta.said || meta.slips || meta.kept || act === 'review') { await H.sync(); tell(); }
  } catch (e) {
    r.wait = false; if (e.why) { r.ai = ''; r.bad = e.why; if (e.why === 'cap') S.drop('unsent'); return last(); }
    // 路上断了：云上多半照样写完了，过一会儿去拿
    for (let i = 0; i < 3; i++) { await new Promise((f) => setTimeout(f, 2500)); try { const j = await json({ do: 'open' }), got = j.rounds.find((x) => x.id === id); if (got) { Object.assign(r, got); S.drop('unsent'); H.sync().then(tell); return last(); } } catch { /* 还没连上 */ } }
    r.ai = ''; r.bad = 'net'; last();
  }
}
/** 今天几句、该复习几个，同步完换一下 */
export const tell = () => { const s = $('.talking .count'); if (!s) return; s.textContent = W.today(H.said()); const q = $('.above'); if (q) q.innerHTML = quick(); };
/** 在这一页上，同步来了新东西只换数，不重画：正在打字 */
export const stay = (r) => { if (r.at !== 'talk' || r.id || !here || !$('.talking')) return false; tell(); return true; };
export const busy = () => here && (!!text.trim() || !!mic || !!C?.rounds.at(-1)?.wait);
export const leave = () => { here = false; conf = null; trouble = ''; micOff(); globalThis.speechSynthesis?.cancel?.(); };

/* ---------- 说 ---------- */
// 录 → 手机上变成 WAV → 云上转成字 → 放进框里，他看过、改过再发。不自动发：认错一个字，AI 就会照错的改
const foot = () => { const el = $('.type'); if (!el) return; el.outerHTML = entry(); const t = $('.type textarea'); if (t) mount(); };
function micOff() { if (!mic) return; clearInterval(mic.clock); mic.gone = true; mic = null; A.hangUp(); }
async function micOn() {
  if (mic) return; globalThis.speechSynthesis?.cancel?.(); const me = mic = { secs: 0 };
  try { me.rec = await A.record(); } catch (e) { if (mic !== me) return; micOff(); return H.toast(e?.name === 'NotAllowedError' ? W.mic.denied : W.mic.broken); } if (mic !== me || !me.rec) return;
  me.clock = setInterval(() => { me.secs++; const s = $('.type.rec .stat'); if (s) s.textContent = W.mic.on(me.secs); if (me.secs >= 60) micEnd(); }, 1000); foot();
}
async function micEnd() {
  const me = mic; if (!me?.rec || me.busy) return; clearInterval(me.clock); me.busy = true; foot(); let why = '', got = '';
  try {
    const { pieces } = await import('./wav.js'), b = await me.rec.stop(), xs = b ? await pieces(b) : []; if (!xs.length) why = W.mic.none;
    for (const x of xs) { const r = await ask(x, 40000, '/hear'), j = await r.json().catch(() => ({})); if (!r.ok) { why = W.mic[j.error] || W.mic.down; break; } got += j.text || ''; } if (!why && !got) why = W.mic.none;
  } catch { why = navigator.onLine === false ? W.off : W.mic.down; }
  if (me.gone) return; mic = null; if (got) text = (text ? text + ' ' : '') + got; foot(); if (why) H.toast(why); else $('.type textarea')?.focus();
}

/* ---------- 点词看意思 ---------- */
document.addEventListener('click', async (e) => {
  const x = here && e.target.closest?.('.his ruby'); if (!x || e.target.closest('button')) return; const rt = x.querySelector('rt').textContent, w = x.firstChild.textContent, after = (x.nextSibling?.nodeType === 3 ? x.nextSibling.textContent : x.nextElementSibling?.tagName === 'RUBY' ? '' : '').match(/^[ぁ-ん]*/)[0];
  const hit = await meaning(w, rt, after); H.toast(hit ? `${hit.w}${hit.r ? `（${hit.r}）` : ''}：${hit.zh}` : W.nil(w, rt), hit ? pill({ ...hit, from: 'talk' }, true) : '', 3000);
});

/* ---------- 设置那一页 ---------- */
export function settings() {
  const day = (d) => W.days(+d.slice(5, 7), +d.slice(8)), del = (k, id) => `<button class="btn text small" data-do="setDrop" data-k="${k}" data-id="${id}">${M.del}</button>`, seg = (act, xs, on) => `<div class="seg" role="group">${xs.map(([v, t]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${String(v) === String(on)}">${t}</button>`).join('')}</div>`;
  const head = `<header class="uphead"><a class="iconbtn" href="#/talk" aria-label="${T.back}">‹</a><h1 class="h1">${M.title}</h1></header>`, yomi = `<section class="card pad"><b>${M.yomi}</b>${seg('setYomi', Object.entries(M.yomis), show())}</section>`; if (!conf) return `<main class="memo">${head}<p class="muted">${trouble || T.loading}</p>${yomi}</main>`;
  const fold = (t, xs) => (xs.length ? `<details class="card pad fold"><summary>${t(xs.length)}</summary><ul class="wds">${xs.join('')}</ul></details>` : '');
  return `<main class="memo">${head}<section class="card pad"><b>${M.level}</b>${seg('setLevel', [1, 2, 3, 4].map((n) => [n, n]), conf.lv)}<p class="muted small">${M.levels[conf.lv]}</p></section>${yomi}
  <section class="card pad"><label><b>${M.me}</b><span class="muted small">${M.meHint}</span><textarea class="me" rows="4" maxlength="2000">${esc(conf.me)}</textarea></label><button class="btn wide" data-do="setSave">${M.save}</button></section>
  ${fold(M.facts, conf.facts.map((f) => `<li class="wd"><div><p>${esc(f.body)}</p></div>${del('fact', f.id)}</li>`))}
  ${fold(M.gists, conf.gists.map((g) => `<li class="wd"><div><small>${day(g.day)}</small><p>${esc(g.gist)}</p></div>${del('gist', g.id)}</li>`))}<p class="muted small">${M.cost(conf.yuan.toFixed(2), conf.cap)}</p></main>`;
}
/** 进来才去拿一次。拿到重画的时候不再拿 */
export const recall1 = () => { if (!conf && !trouble) recall(); };
async function recall() { trouble = ''; try { conf = await json({ do: 'settings' }); if (!conf.facts) { conf = null; trouble = conf?.on === false ? W.closed : M.old; } } catch { trouble = navigator.onLine === false ? W.off : T.err.closed; } if ($('.memo')) H.draw(); }
/** 改一样，正在写的「关于我」不丢 */
async function change(o, said) { const me = $('.me')?.value; try { conf = await json({ do: 'change', ...o }); if (o.me === undefined && me !== undefined) conf.me = me; if (C) C.lv = conf.lv; if (said) H.toast(said); H.draw(); } catch { H.toast(T.err.closed); } }

export const DO = {
  talkStart: () => send('始めましょう'), talkAgain: () => { const r = C.rounds.at(-1); send(r.me, { id: r.id, act: r.act }); }, talkHear: (b) => speak(b.dataset.t), talkAct: (b) => send(W.quick[b.dataset.k], { act: b.dataset.k }),
  talkOlder: async (b) => { b.disabled = true; try { const j = await json({ do: 'open', before: C.rounds[0].seq }), box = $('.chat'), h = box.scrollHeight; C.rounds.unshift(...j.rounds); C.more = j.more; paint(); const x = $('.chat'); x.scrollTop = x.scrollHeight - h; } catch { b.disabled = false; } },
  talkExit: () => { leave(); H.go('home', true); }, micOn, micEnd, micOff: () => { micOff(); foot(); },
  setLevel: (b) => change({ level: +b.dataset.v }), setYomi: (b) => { S.write('yomi', b.dataset.v); const me = $('.me')?.value; if (conf && me !== undefined) conf.me = me; H.draw(); }, setSave: (b) => { b.disabled = true; change({ me: $('.me').value }, M.saved); }, setDrop: (b) => { b.disabled = true; change({ drop: [b.dataset.k, +b.dataset.id] }); },
};
