// 【系统：对话】手机这一半：聊天那一页，和「记忆」那一页。云端那一半是 cloud/talk.js。
// 说过的话都在云上，这里只存一样：没发成的那句。说了几句由云上数、记进学习记录，同步回来首页就变。页面怎么切、记录，都由 app.js 用 link() 交进来。字从 copy.js 拿
import * as S from './store.js';
import { ask } from './sync.js';
import { esc } from './core.js';
import { speak } from './words.js';
import { T } from './copy.js';
const W = T.chatPage, M = W.mem, $ = (q) => document.querySelector(q);
/** app.js 交进来的：root 画在哪，ic、pic 画图，go 换页，today 今天，said 今天说了几句，sync 对一次记录，toast 弹一句话 */
let H = {}; export const link = (o) => { H = o; };
/** 手里的对话：on 开没开通，rounds 一来一回 [{ id, day, me, ai, wait?, bad? }]，more 前面还有。null 是还没拿到 */
let C = null, mem = null, text = '', here = false, trouble = '';
const LOST = { cap: W.cap, busy: W.busy, down: W.down, empty: W.empty, closed: W.closedWhy, net: W.net };

/* ---------- 一句怎么写出来 ---------- */
/** 今日（きょう） → 带读音的字。** 里的加粗 */
export const pretty = (s) => esc(s).replace(/([一-龯々〆ヶ0-9０-９]+)（([ぁ-んァ-ヶー]+)）/g, '<ruby>$1<rt>$2</rt></ruby>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
/** 改好的那句单独一块，旁边能听；别的一行一段 */
export function body(ai) {
  return ai.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(l); if (!m || (m[1].match(/[ぁ-んァ-ヶー]/g) || []).length < 2) return `<p>${pretty(l)}</p>`;
    return `<div class="fix"><p lang="ja">${pretty(m[1])}</p><button class="iconbtn" data-do="talkHear" data-t="${esc(m[1])}" aria-label="${W.hear}">${H.ic?.('say', 20) || ''}</button></div>${m[2] ? `<p>${pretty(m[2])}</p>` : ''}`;
  }).join('');
}
const round = (r, i, all) => `${i && all[i - 1].day === r.day ? '' : `<p class="when">${W.days(+r.day.slice(5, 7), +r.day.slice(8))}</p>`}<div class="mine"><p>${esc(r.me).replace(/\n/g, '<br>')}</p></div>
  <div class="his" data-id="${esc(r.id)}">${r.ai ? body(r.ai) : ''}${r.wait && !r.ai ? `<p class="muted">${W.wait}</p>` : ''}${r.short ? `<p class="muted small">${W.short}</p>` : ''}${r.kept ? `<p class="muted small">${W.kept(r.kept)}</p>` : ''}${r.bad ? `<p class="warn">${LOST[r.bad] || W.down}</p>${r.bad === 'cap' || r.bad === 'closed' ? '' : `<button class="btn small" data-do="talkAgain">${W.again}</button>`}` : ''}</div>`;

/* ---------- 聊天那一页 ---------- */
export function view() {
  here = true; const n = H.said(), rs = C?.rounds || [], wait = rs.at(-1)?.wait;
  const mid = !C ? `<p class="muted mid">${trouble || T.loading}</p>` : !C.on ? `<section class="card pad"><b>${W.closed}</b><p class="muted">${W.closedWhy}</p><a class="btn wide" href="https://claude.ai/recents" target="_blank" rel="noopener">${W.claude}</a></section>`
    : `${C.more ? `<button class="btn text small" data-do="talkOlder">${W.older}</button>` : ''}${rs.length ? rs.map(round).join('') : `<div class="hello">${H.pic('i-wen-speak')}${W.hello.map((t) => `<p>${t}</p>`).join('')}</div>`}`;
  const fresh = C?.on && rs.at(-1)?.day !== H.today();
  return `<div class="task fit talking"><header class="bar"><button class="iconbtn" data-do="talkExit" aria-label="${T.back}">${H.ic('back', 26)}</button><div><b>${T.talk}</b><small class="count">${W.today(n)}</small></div><a class="btn text small" href="#/talk/me">${W.memory}</a></header>
  <div class="body chat">${mid}</div><footer class="foot">${fresh ? `<button class="btn primary wide" data-do="talkStart">${W.start}</button>` : ''}<form class="type"><textarea rows="1" maxlength="1500" placeholder="${W.ask}" ${C?.on ? '' : 'disabled'}>${esc(text)}</textarea><button class="send" type="submit" aria-label="${W.send}" ${wait ? 'disabled' : ''}>${H.ic('up', 24)}</button></form></footer></div>`;
}
/** 键盘弹出来的时候，整页缩到键盘上面：iPhone 不会自己缩 */
function fitKeyboard() { const p = $('.talking'), v = globalThis.visualViewport; if (!p || !v) return; p.style.height = v.height + 'px'; p.style.top = v.offsetTop + 'px'; }
globalThis.visualViewport?.addEventListener('resize', () => { fitKeyboard(); if (here) end(); }); globalThis.visualViewport?.addEventListener('scroll', fitKeyboard);
const end = () => { const b = $('.chat'); if (b) b.scrollTop = b.scrollHeight; };
const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
export function mount() {
  const t = $('.type textarea'), f = $('.type'); if (!t) return; fitKeyboard(); grow(t); end();
  t.addEventListener('input', () => { text = t.value; grow(t); });
  // 电脑上回车就发，Shift 加回车换行；手机上回车是换行，输入法选字的那一下不算
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && matchMedia('(hover:hover)').matches) { e.preventDefault(); send(text); } });
  f.addEventListener('submit', (e) => { e.preventDefault(); send(text); }); if (!C) open();
}
const paint = () => { if (!here) return; const was = document.activeElement?.matches?.('.type textarea'), t = $('.type textarea'); H.root.innerHTML = view(); mount(); if (was && t) $('.type textarea').focus(); };
/** 只换最后那一段：正在打的字、键盘都不动 */
function last() { const r = C.rounds.at(-1), el = [...document.querySelectorAll('.his')].at(-1), b = $('.chat'); if (!here || !el) return; const low = b.scrollHeight - b.scrollTop - b.clientHeight < 80; el.outerHTML = round(r, 1, [r, r]).replace(/^<div class="mine">[\s\S]*?<\/div>/, ''); if (low) end(); const s = $('.send'); if (s) s.disabled = !!r.wait; }

const json = async (o) => { const r = await ask({ ...o, day: H.today() }, 9000); if (r.status === 404) return { on: false, rounds: [], more: false }; const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error('http'), { why: j?.error }); return j; };
/** 拿最近说过的。没发成的那句，云上其实收到了，就不留 */
export async function open() {
  trouble = ''; try {
    const j = await json({ do: 'open' }), un = S.read('unsent', null), had = C?.rounds.filter((r) => r.wait) || []; if (had.length) return; C = j; if (un) { if (j.rounds.some((r) => r.id === un.id)) S.drop('unsent'); else C.rounds.push({ ...un, ai: '', bad: 'net' }); }
  } catch { trouble = navigator.onLine === false ? W.off : T.err.closed; }
  paint();
}
async function send(t, id = S.uid()) {
  t = t.trim(); if (!t || !C?.on || C.rounds.at(-1)?.wait) return; text = ''; C.rounds = C.rounds.filter((r) => !r.bad || (r.id !== id && r.bad !== 'cap'));
  const r = { id, day: H.today(), me: t, ai: '', wait: true }; C.rounds.push(r); S.write('unsent', { id, day: r.day, me: t }); const box = $('.type textarea'); paint(); if (box) $('.type textarea')?.focus(); end();
  try {
    const a = await ask({ do: 'say', id, text: t, day: r.day }, 60000); if (!a.ok) { const j = await a.json().catch(() => ({})); throw Object.assign(new Error('said'), { why: j.error || (a.status === 404 ? 'closed' : 'down') }); }
    const d = new TextDecoder(), rd = a.body.getReader(); let s = ''; for (;;) { const { done, value } = await rd.read(); if (done) break; s += d.decode(value, { stream: true }); r.ai = s.split('\u001e')[0]; last(); }
    const meta = s.includes('\u001e') ? JSON.parse(s.split('\u001e')[1]) : null; if (!meta) throw new Error('cut'); if (meta.error) throw Object.assign(new Error('said'), { why: meta.error });
    Object.assign(r, { wait: false, short: meta.short, kept: meta.kept, ...(meta.text ? { ai: meta.text } : {}) }); S.drop('unsent'); last(); if (meta.said || meta.kept) { await H.sync(); tell(); }
  } catch (e) {
    r.wait = false; if (e.why) { r.ai = ''; r.bad = e.why; if (e.why === 'cap') S.drop('unsent'); return last(); }
    // 路上断了：云上多半照样写完了，过一会儿去拿
    for (let i = 0; i < 3; i++) { await new Promise((f) => setTimeout(f, 2500)); try { const j = await json({ do: 'open' }), got = j.rounds.find((x) => x.id === id); if (got) { Object.assign(r, got); S.drop('unsent'); H.sync().then(tell); return last(); } } catch { /* 还没连上 */ } }
    r.ai = ''; r.bad = 'net'; last();
  }
}
/** 今天几句，同步完换一下 */
export const tell = () => { const s = $('.talking .count'); if (s) s.textContent = W.today(H.said()); };
/** 在这一页上，同步来了新东西只换数，不重画：正在打字 */
export const stay = (r) => { if (r.at !== 'talk' || r.id || !here || !$('.talking')) return false; tell(); return true; };
export const busy = () => here && (!!text.trim() || !!C?.rounds.at(-1)?.wait);
export const leave = () => { here = false; mem = null; trouble = ''; globalThis.speechSynthesis?.cancel?.(); };

/* ---------- 记忆那一页 ---------- */
export function memory() {
  const del = (k, id) => `<button class="btn text small" data-do="memDrop" data-k="${k}" data-id="${id}">${M.del}</button>`, block = (t, xs, hint = '') => `<h2 class="h2">${t}</h2>${hint ? `<p class="muted small">${hint}</p>` : ''}${xs.length ? `<ul class="card wds">${xs.join('')}</ul>` : `<p class="muted">${M.none}</p>`}`;
  const head = `<header class="uphead"><a class="iconbtn" href="#/talk" aria-label="${T.back}">‹</a><h1 class="h1">${M.title}</h1></header>`; if (!mem) return `<main class="memo">${head}<p class="muted">${trouble || T.loading}</p></main>`;
  return `<main class="memo">${head}<p class="muted">${M.hint}</p><section class="card pad"><label><b>${M.me}</b><span class="muted small">${M.meHint}</span><textarea class="me" rows="5" maxlength="2000">${esc(mem.me)}</textarea></label><button class="btn wide" data-do="memSave">${M.save}</button></section>
  ${block(M.facts, mem.facts.map((f) => `<li class="wd"><div><p>${esc(f.body)}</p></div>${del('fact', f.id)}</li>`))}
  ${block(M.slips, mem.slips.map((s) => `<li class="wd"><div><p lang="ja"><s>${pretty(s.wrong)}</s> → <b>${pretty(s.right)}</b></p><p>${esc(s.why)}</p><small>${M.slip(s.bad, s.ok)}</small></div>${del('slip', s.id)}</li>`), M.slipHint)}
  ${block(M.gists, mem.gists.map((g) => `<li class="wd"><div><small>${W.days(+g.day.slice(5, 7), +g.day.slice(8))}</small><p>${esc(g.gist)}</p></div>${del('gist', g.id)}</li>`))}<p class="muted small">${M.cost(mem.yuan.toFixed(2), mem.cap)}</p></main>`;
}
/** 进来才去拿一次。拿到重画的时候不再拿 */
export const recall1 = () => { if (!mem && !trouble) recall(); };
export async function recall() { trouble = ''; try { mem = await json({ do: 'memory' }); if (!mem.facts) { mem = null; trouble = W.closed; } } catch { trouble = navigator.onLine === false ? W.off : T.err.closed; } if ($('.memo')) H.draw(); }

export const DO = {
  talkStart: () => send('始めましょう'), talkAgain: () => { const r = C.rounds.at(-1); send(r.me, r.id); }, talkHear: (b) => speak(b.dataset.t),
  talkOlder: async (b) => { b.disabled = true; try { const j = await json({ do: 'open', before: C.rounds[0].seq }), box = $('.chat'), h = box.scrollHeight; C.rounds.unshift(...j.rounds); C.more = j.more; paint(); const x = $('.chat'); x.scrollTop = x.scrollHeight - h; } catch { b.disabled = false; } },
  talkExit: () => { leave(); H.go('home', true); },
  memSave: async (b) => { b.disabled = true; try { mem = await json({ do: 'change', me: $('.me').value }); H.toast(M.saved); } catch { H.toast(T.err.closed); } b.disabled = false; },
  memDrop: async (b) => { b.disabled = true; try { const me = $('.me').value, j = await json({ do: 'change', drop: [b.dataset.k, +b.dataset.id] }); mem = { ...j, me }; H.draw(); } catch { b.disabled = false; H.toast(T.err.closed); } },
};
