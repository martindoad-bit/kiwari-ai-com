/** 从一句台词里切出一截，读音跟着走。纯函数，测试在 cut.test.ts */
import { BREAK, chunksOf } from '../ui/text';
import { pickNote, type NewNote } from '../notes';
import type { Clip, Line, Pick1, Say, Word } from '../types';

type Text = Pick<Line, 'ja' | 'ruby'>;
/** 第 s 到第 e 个字。read：这一截的读音；切在一块汉字中间、不知道怎么念的，是 null */
export function cut(l: Text, s: number, e: number): Text & { read: string | null } {
  let pos = 0, ruby = '', read: string | null = '';
  for (const chunk of chunksOf(l.ruby ?? l.ja)) {
    if (ruby && pos < e) ruby += BREAK;
    for (const p of chunk) {
      const text = typeof p === 'string' ? p : p.base, a = Math.max(s, pos), b = Math.min(e, pos + text.length), bit = b > a ? text.slice(a - pos, b - pos) : '';
      pos += text.length;
      if (!bit) continue;
      if (typeof p !== 'string' && bit === text) { ruby += `{${p.base}|${p.read}}`; if (read !== null) read += p.read; continue; }
      ruby += bit;
      if (typeof p !== 'string' || /[\u4e00-\u9fff々0-9]/.test(bit)) read = null; else if (read !== null) read += bit;
    }
  }
  return { ja: l.ja.slice(s, e), ...(ruby.includes('{') || ruby.includes(BREAK) ? { ruby } : {}), read };
}
/** 编辑挑的几条。写法不是那个词本身的（「〜ててください」挂在「待つ」上），按说法记，不占那个词的位置 */
export const picksOf = (clip: Pick<Clip, 'picks'>): Pick1[] => (clip.picks ?? []).map((p) => (p.w && p.w !== p.base ? { ...p, w: undefined } : p));
/** 跟这一截搭着的 */
export const picksAt = (clip: Pick<Clip, 'picks'>, line: number, s: number, e: number): Pick1[] => picksOf(clip).filter((p) => p.line === line && p.s < e && s < p.s + p.ja.length);
/** 比写法时不看「〜」、空格、大小写 */
export const bare = (s: string) => s.replace(/[〜~\s]/g, '').toLowerCase();
/** 编辑挑的跟说法表里的是不是同一个。有的只是搭着：「〜を控える」挂在「〜てください」上，意思不能用表里的 */
export const sameSay = (p: Pick1, g?: Say) => !!g && bare(g.ja) === bare(p.base);
/** 记编辑挑的一条：记句子里的那一截，中文也是这一截的，两边才对得上 */
export const noteOf = (clip: Clip, p: Pick1): NewNote => { const l = clip.lines[p.line]; return pickNote(clip.id, l, p, cut(l, p.s, p.s + p.ja.length)); };

const KANJI = /[\u4e00-\u9fff々]/, WORDY = /[\u4e00-\u9fff々ァ-ヶー]/;
/** 动词、形容词变形以后，汉字后面可能是哪些字 */
const TURNS: Record<string, string> = { う: 'わいうえおっ', く: 'かきくけこいっ', ぐ: 'がぎぐげごい', す: 'さしすせそ', つ: 'たちつてとっ', ぬ: 'なにぬねのん', ぶ: 'ばびぶべぼん', む: 'まみむめもん', る: 'らりるれろっまてたなよ', い: 'いくかけさそ' };
/** 词典按头一个字排好，长的在前。同一本词典只排一次 */
const sorted = new WeakMap<Record<string, Word>, Map<string, string[]>>();
const byHead = (words: Record<string, Word>) => {
  let m = sorted.get(words); if (m) return m;
  sorted.set(words, (m = new Map()));
  for (const k of Object.keys(words)) if (WORDY.test(k[0]) && !/[（\d]/.test(k) && (k.length > 1 || KANJI.test(k))) m.set(k[0], [...m.get(k[0]) ?? [], k]);
  for (const xs of m.values()) xs.sort((a, b) => b.length - a.length);
  return m;
};
/**
 * 问法、自己加的句子没有切好词，从词典里找，好让里面的词也能点。只找有汉字、片假名开头的；动词变了形，汉字对得上、读音对得上就算（付けします → 付ける）。
 * 拿不准的不给：点出来一个不相干的词，比点不开更糟。
 */
export function wordsIn(l: Text, words: Record<string, Word>): [number, number, string][] {
  const heads = byHead(words), out: [number, number, string][] = [];
  for (let i = 0; i < l.ja.length;) {
    if (/[ァ-ヶー]/.test(l.ja[i]) && /[ァ-ヶー]/.test(l.ja[i - 1] ?? '') && out.at(-1)?.[1] !== i) { i++; continue; }
    let best: [number, string] | null = null;
    for (const k of heads.get(l.ja[i]) ?? []) {
      let n = 0; while (n < k.length && l.ja[i + n] === k[n]) n++;
      const need = Math.max(...[...k].map((c, x) => (WORDY.test(c) ? x + 1 : 0)));
      if (n < need || (best && n <= best[0])) continue;
      // 汉字后面还连着汉字、片假名后面还连着片假名：是一个更长的词，词典里没有
      const next = l.ja[i + n] ?? '', last = l.ja[i + n - 1];
      // 開きます 不是 開ける：假名多的只许少最后一个，只有一个的要接得上
      if (n < k.length && (k.length - n > 1 || (n === need && !TURNS[k[n]]?.includes(next || '-')))) continue;
      if (/[ァ-ヶー]/.test(last) && /[ァ-ヶー]/.test(next)) continue;
      const read = cut(l, i, i + n).read; if (read !== null && KANJI.test(k) && !words[k].read.startsWith(read)) continue;
      if (read === null && KANJI.test(k)) continue;
      best = [n, k];
    }
    if (best) { out.push([i, i + best[0], best[1]]); i += best[0]; } else i++;
  }
  return out;
}
