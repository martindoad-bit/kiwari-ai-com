// 【系统：句子】一句话怎么切、怎么挖、怎么打乱。纯函数。先读 docs/系统.md。
import type { Saying } from './data';
import { BLANK } from './q';

/* ---------- 打乱 ---------- */
/** 同一个种子，出来的先后一样 */
export function dice(seed: string): () => number {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(xs: readonly T[], seed: string): T[] {
  const out = [...xs], r = dice(seed);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/* ---------- 切 ---------- */
/** 只留字：标点、空格、看不见的换行点都不算 */
export const bare = (s: string) => s.normalize('NFKC').replace(/[\s\u200b\p{P}\p{S}ー〜～]/gu, '');
/** 一句话的记号，六个字：标点、长音写法不同的算同一句。表里存它，比存整句短（known.ts 的 LINE、SAME） */
export const markOf = (ja: string): string => { let h = 2166136261; for (const c of bare(ja)) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return (h >>> 0).toString(36).padStart(6, '0').slice(-6); };
export const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 一截一截：标了音的几个字是一截，别的一个字一截。raw 是标音里的原样 */
interface Cell { ja: string; kana: string; raw: string }
const cells = (p: Pick<Saying, 'ja' | 'ruby'>): Cell[] => [...(p.ruby ?? p.ja).matchAll(/\{([^|{}]*)\|([^{}]*)\}|([^])/gu)].map((m) => (m[1] === undefined ? { ja: m[3] === '\u200b' ? '' : m[3], kana: m[3] === '\u200b' ? '' : m[3], raw: m[3] } : { ja: m[1], kana: m[2], raw: m[0] }));
/** 第 from 到第 to 个字正好是哪几截。切在标音中间的，是 null */
function part(xs: Cell[], from: number, to: number): [number, number] | null {
  let at = 0, a = -1; for (let i = 0; i < xs.length; i++) { if (a < 0 && at === from && xs[i].ja) a = i; at += xs[i].ja.length; if (a >= 0 && at === to) return [a, i + 1]; if (at > to) return null; } return null;
}
/** 这一截怎么读，平假名。切在标音中间的、数字没标音的，说不出来 */
export function readAt(p: Pick<Saying, 'ja' | 'ruby'>, from: number, to: number): string | null {
  const xs = cells(p), k = part(xs, from, to), s = k && xs.slice(...k).map((c) => c.kana).join(''); return s && /^[ぁ-ゖァ-ヶー]+$/.test(s) ? hira(s) : null;
}
/** 把这一截挖掉。切在标音中间的，整句不标音 */
export function punch(p: Saying, from: number, to: number): Saying {
  const xs = cells(p), k = p.ruby ? part(xs, from, to) : null, { ruby: _, ...rest } = p, raw = (cs: Cell[]) => cs.map((c) => c.raw).join('');
  return { ...rest, ja: p.ja.slice(0, from) + BLANK + p.ja.slice(to), ...(k ? { ruby: raw(xs.slice(0, k[0])) + BLANK + raw(xs.slice(k[1])) } : {}) };
}

/* ---------- 听着像不像 ---------- */
const ROWS: Record<string, string> = { '': 'あいうえお', k: 'かきくけこ', g: 'がぎぐげご', s: 'さしすせそ', z: 'ざじずぜぞ', t: 'たちつてと', d: 'だぢづでど', n: 'なにぬねの', h: 'はひふへほ', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', m: 'まみむめも', r: 'らりるれろ' };
const ONE: Record<string, [string, string]> = { や: ['y', 'a'], ゆ: ['y', 'u'], よ: ['y', 'o'], わ: ['w', 'a'], を: ['', 'o'], ぢ: ['z', 'i'], づ: ['z', 'u'], ゔ: ['b', 'u'], ん: ['N', ''], っ: ['Q', ''] };
for (const [c, row] of Object.entries(ROWS)) [...row].forEach((k, i) => { ONE[k] ??= [c, 'aiueo'[i]]; });
const SMALL: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
/** 一拍一拍：[辅音, 元音]。拉长的那一拍辅音写「-」：おう、おお 听起来一样，えい、ええ 也一样 */
export function beats(kana: string): [string, string][] {
  const out: [string, string][] = [];
  for (const c of hira(kana)) {
    const last = out.at(-1);
    if (SMALL[c]) { if (last) { last[1] = SMALL[c]; if (/[ゃゅょ]/.test(c)) last[0] += 'y'; } continue; }
    if (c === 'ー') { if (last?.[1]) out.push(['-', last[1]]); continue; }
    const k = ONE[c]; if (!k) continue;
    const long = !k[0] && last?.[1] && (last[1] === k[1] || (last[1] === 'o' && k[1] === 'u') || (last[1] === 'e' && k[1] === 'i'));
    out.push(long ? ['-', last![1]] : [...k]);
  }
  return out;
}
/** 听着容易混的几对 */
const NEAR = new Set(['kg', 'sz', 'td', 'hb', 'hp', 'bp', 'mn', 'nr', 'dr', 'kt'].flatMap((x) => [x, x[1] + x[0]])), near = (a: string, b: string) => !!a && !!b && (a[0] === b[0] || NEAR.has(a[0] + b[0]));
const light = ([c]: [string, string]) => c === '-' || c === 'N' || c === 'Q';
const swap = (a: [string, string], b: [string, string]) => (a[0] === b[0] && a[1] === b[1] ? 0 : light(a) && light(b) ? 0.5 : light(a) || light(b) ? 1 : a[1] === b[1] ? (near(a[0], b[0]) ? 0.4 : 0.6) : a[0] === b[0] ? 0.6 : 1);
type Beats = readonly [string, string][];
const cost = (k: [string, string]) => (light(k) ? 0.6 : 1);
/** 两个词听起来差多少：0 一模一样，1 差一拍 */
export function apart(a: Beats, b: Beats): number {
  let row = [0]; for (const k of b) row.push(row[row.length - 1] + cost(k));
  for (const k of a) { const now = [row[0] + cost(k)]; for (let j = 0; j < b.length; j++) now.push(Math.min(row[j] + swap(k, b[j]), row[j + 1] + cost(k), now[j] + cost(b[j]))); row = now; }
  return row[b.length];
}
