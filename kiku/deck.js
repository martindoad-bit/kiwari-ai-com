// 【系统：单词本】只算，不碰屏幕：存了哪些单词、语法，今天该复习哪些，下次哪天
// 学习记录里的五种：word、gram 存一条（同一个再存，就是改它），gone 删掉（p 是 word 或 gram，w 是哪个），quiz 复习了一次（n 是 1 记得，0 忘了）
import { addDays, dayIndex } from './core.js';
/** 记得几回以后，隔几天再来。头一天存的当天就能复习；忘了，从头来，明天还有 */
export const GAP = [0, 1, 2, 4, 7, 15, 30, 60];
export const SORTS = ['word', 'gram'];
/** 存着的：'word|話す' → { p, w, r, zh, ja, jz, from, at, box 第几格, due 哪天再来, n 复习过几次 } */
export function deck(events) {
  const m = new Map();
  for (const e of [...events].sort((a, b) => (a.at || 0) - (b.at || 0))) {
    const p = SORTS.includes(e.k) ? e.k : e.p, key = p + '|' + e.w; if (!e.w) continue;
    if (SORTS.includes(e.k)) { const old = m.get(key), { w, r = '', zh = '', ja = '', jz = '', from = '' } = e; m.set(key, { box: 0, due: e.day, n: 0, at: e.at, ...old, p, w, r, zh, ja: ja || old?.ja || '', jz: jz || old?.jz || '', from: from || old?.from || '' }); }
    else if (e.k === 'gone') m.delete(key);
    else if (e.k === 'quiz' && m.has(key)) {
      const x = m.get(key); x.n++;
      // 还没到日子又翻到的，记得也不往后推：刚看过，当然记得
      if (!e.n) { x.box = 0; x.due = e.day; } else if (x.due <= e.day) { x.box = Math.min(x.box + 1, GAP.length - 1); x.due = addDays(e.day, GAP[x.box]); }
    }
  }
  return m;
}
/** 一种的单子，新存的在前 */
export const list = (d, p) => [...d.values()].filter((x) => x.p === p).sort((a, b) => b.at - a.at);
/** 今天该复习的：等得最久的先，一样久的，忘过的先 */
export const due = (d, p, today) => list(d, p).filter((x) => x.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box || a.at - b.at));
/** 今天没有了，下一次是哪天、几个 */
export function later(d, p, today) { const xs = list(d, p).filter((x) => x.due > today), day = xs.reduce((a, x) => (!a || x.due < a ? x.due : a), ''); return day ? { day, n: xs.filter((x) => x.due === day).length, in: dayIndex(day, today) } : null; }
const KANA = /^[ぁ-んァ-ヶー]+$/, hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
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
