// 【系统：复习】只算，不碰屏幕、不碰网：复习里存着什么，今天该复习哪些，下次哪天。手机和云（cloud/talk.js）用的是同一份
//
// 存三样，格式固定：
//   word 单词：w 词典形（話す），r 读音（はなす），zh 中文
//   gram 语法：w 说法，照语法表（data/grammar.json）的统一写法（〜てしまう），zh 中文，how 怎么接
//   slip 错句：w 该写的，x 他写的，zh 为什么
//   三样都可以带：ja、jz 例句和中文，from 从哪儿来的（S01/3 是听力第几句，R2-01 是阅读哪一集，talk 是对话）
// 同一个东西，从听力、阅读、对话里存进来，都归成一条：单词照词典，语法照语法表（tidyWord、tidyGram）。所以 w 就是它的身份，别的是写给人看的。
// 归过以后跟原来写的不一样的，原来的写法记在 as 里：那一页上的「＋」还认得出自己存过
//
// 学习记录里的五种：word、gram、slip 存一条（同一个再存，就是补全它；错句再存，就是又错了），gone 删掉（p 是哪一样，w），quiz 复习了一次（p、w，n 是 1 记得、0 忘了）
import { addDays, dayIndex } from './core.js';
/** 一次复习最多几个：再多就坐不住了，做完还能接着来 */
export const ONCE = 20;
/** 记得几回以后，隔几天再来。单词、语法存的当天就能复习，错句第二天才考；忘了，从头来 */
export const GAP = [0, 1, 2, 4, 7, 15, 30, 60];
export const SORTS = ['word', 'gram', 'slip'];
/** 存着的：'word|話す' → { p, w, r, zh, how, x, ja, jz, from, as 别的写法, at, box 第几格, due 哪天再来, n 复习过几次, bad 错句错过几次, last 上次复习哪天 } */
export function deck(events) {
  const m = new Map();
  for (const e of [...events].sort((a, b) => (a.at || 0) - (b.at || 0))) {
    const add = SORTS.includes(e.k), p = add ? e.k : e.p, key = p + '|' + e.w; if (!e.w) continue;
    if (add) {
      const old = m.get(key), keep = (k) => e[k] || old?.[k] || ''; m.set(key, { box: 0, due: p === 'slip' ? addDays(e.day, 1) : e.day, n: 0, at: e.at, bad: 0, last: '', ...old, p, w: e.w, as: [...new Set([...(old?.as || []), ...(e.as ? [e.as] : [])])], ...Object.fromEntries(['r', 'zh', 'how', 'x', 'ja', 'jz', 'from'].map((k) => [k, keep(k)])) });
      if (p === 'slip') { const x = m.get(key); x.bad++; x.box = 0; x.due = addDays(e.day, 1); }
    } else if (e.k === 'gone') m.delete(key);
    else if (e.k === 'quiz' && m.has(key)) {
      const x = m.get(key); x.n++; x.last = e.day;
      // 还没到日子又翻到的，记得也不往后推：刚看过，当然记得
      if (!e.n) { x.box = 0; x.due = e.day; } else if (x.due <= e.day) { x.box = Math.min(x.box + 1, GAP.length - 1); x.due = addDays(e.day, GAP[x.box]); }
    }
  }
  return m;
}
/** 这个写法存过没有：照原样找，再照归之前的写法找 */
export const find = (d, p, w) => d.get(`${p}|${w}`) || [...d.values()].find((x) => x.p === p && x.as.includes(w)) || null;
/** 一种的单子，新存的在前。p 不给就是三种一起 */
export const list = (d, p) => [...d.values()].filter((x) => !p || x.p === p).sort((a, b) => b.at - a.at);
/** 今天该复习的：等得最久的先，一样久的，忘过的先 */
export const due = (d, p, today) => list(d, p).filter((x) => x.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box || a.at - b.at));
/** 今天没有了，下一次是哪天、几个 */
export function later(d, p, today) { const xs = list(d, p).filter((x) => x.due > today), day = xs.reduce((a, x) => (!a || x.due < a ? x.due : a), ''); return day ? { day, n: xs.filter((x) => x.due === day).length, in: dayIndex(day, today) } : null; }

/* ---------- 归成一条 ---------- */
const KANA = /^[ぁ-んァ-ヶー]+$/, hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
const bare = (s) => String(s || '').replace(/（[ぁ-んァ-ヶー]+）/g, '').replace(/\s+/g, '').trim();
/** 翻词典。dict：[[词, 读音, 中文]]。写假名查读音，写汉字两边都查：既可能是日语，也可能是中文。最像的在前 */
export function look(dict, q, most = 20) {
  q = q.trim(); if (!q) return []; const h = hira(q), kana = KANA.test(q), out = [];
  for (const x of dict) {
    const [w, r, zh] = x, means = zh.split(/[；，、。（）\s]/); let s = 0;
    if (w === q || (kana && hira(r) === h)) s = 100; else if (w.startsWith(q) || (kana && hira(r).startsWith(h))) s = 60 - w.length; else if (!kana && means.includes(q)) s = 90 - w.length; else if (!kana && zh.includes(q)) s = 40 - zh.length / 2;
    if (s) out.push([s, x]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, most).map(([, x]) => x);
}
/** 只有假名的词，照中文的意思找它的汉字写法。找不准就不找，假名也能用 */
export function kanji(dict, w, zh) { const xs = dict.filter(([a, r]) => r === w && a !== w), mine = new Set(zh.replace(/[，、（）；\s的不了一个]/g, '')); const hit = xs.map((x) => [[...x[2]].filter((c) => mine.has(c)).length, x]).sort((a, b) => b[0] - a[0])[0]; return hit?.[0] ? hit[1][0] : ''; }
/** 变了形的 → 可能的词典形，照先后一个个去词典里对 */
const ROW = { し: 'す', き: 'く', ぎ: 'ぐ', ち: 'つ', に: 'ぬ', び: 'ぶ', み: 'む', り: 'る', い: 'う' }, TAIL = [['って', ['う', 'つ', 'る']], ['った', ['う', 'つ', 'る']], ['んで', ['む', 'ぶ', 'ぬ']], ['んだ', ['む', 'ぶ', 'ぬ']], ['いて', ['く']], ['いた', ['く']], ['いで', ['ぐ']], ['して', ['す', 'する']], ['した', ['す', 'する']], ['くて', ['い']], ['かった', ['い']], ['くない', ['い']], ['て', ['る']], ['た', ['る']], ['です', ['']], ['な', ['']]];
function plain(w) {
  const out = [], m = /^(.+?)(?:ます|ました|ません|ませんでした|ましょう)$/.exec(w); if (m) { const s = m[1], k = s.at(-1); if (k === 'し') out.push(s.slice(0, -1) + 'する'); if (ROW[k]) out.push(s.slice(0, -1) + ROW[k]); out.push(s + 'る', s); }
  const x = w.replace(/(いる|います|ました|いました|いた)$/, ''); for (const t of new Set([w, x])) for (const [a, bs] of TAIL) if (t.endsWith(a) && t.length > a.length) for (const b of bs) out.push(t.slice(0, -a.length) + b); return out;
}
/** 一个词 → 词典里的那一条。词典里没有，就照原样。中文用他看到的那个意思，没给才用词典的 */
export function tidyWord(dict, { w, r = '', zh = '', ...more }) {
  const from = w; const out = word1(dict, { w, r, zh, ...more }); return out && out.w !== from ? { ...out, as: from } : out;
}
function word1(dict, { w, r = '', zh = '', ...more }) {
  w = bare(w).replace(/[「」。、]/g, ''); r = bare(r); if (!w) return null; const same = r === w ? '' : r, hit = dict.find((x) => x[0] === w) || (KANA.test(w) && zh ? dict.find((x) => x[0] === kanji(dict, w, zh) && x[1] === hira(w)) : null);
  if (hit) return { p: 'word', w: hit[0], r: hit[1] === hit[0] ? '' : hit[1], zh: zh || hit[2], ...more };
  for (const y of plain(w)) { const x = dict.find((d) => d[0] === y); if (x) return { p: 'word', w: x[0], r: x[1] === x[0] ? '' : x[1], zh: zh || x[2], ...more }; }
  return { p: 'word', w, r: same, zh, ...more };
}
const form = (s) => bare(s).replace(/[〜～~「」…・。、]/g, '').replace(/[（(].*?[)）]/g, '');
/** 一条语法 → 语法表里的那一条。table：[{ id, w, zh, how, lv, ja, jz, also }]。认不出来就照原样存。例句用他看到的那句，没有才用表里的 */
export function tidyGram(table, { w, zh = '', ja = '', jz = '', ...more }) {
  const q = form(w); if (!q) return null;
  // 写法一样、意思不一样的（〜が 谁、〜が 可是），照中文看哪条最像
  const near = (x) => [...new Set(x.zh + x.w)].filter((c) => /[一-龯]/.test(c) && zh.includes(c)).length, best = (xs) => xs.map((x) => [near(x), x]).sort((a, b) => b[0] - a[0])[0]?.[1];
  const g = table.find((x) => x.w === w) || best(table.filter((x) => form(x.w) === q)) || best(table.filter((x) => x.also?.some((a) => form(a) === q))) || null;
  const as = (to) => (to === w ? {} : { as: w }); if (!g) return { p: 'gram', w: bare(w), zh, ja, jz, ...as(bare(w)), ...more };
  const own = ja && jz; return { p: 'gram', w: g.w, zh: g.zh, how: g.how, ja: own ? ja : g.ja, jz: own ? jz : g.jz, ...as(g.w), ...more };
}
