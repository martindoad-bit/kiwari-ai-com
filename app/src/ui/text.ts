/** 台词和档位怎么写出来。纯函数，测试在 text.test.ts */
import { LEVEL_NAME, type Level } from '../types';

/** 「{袋|ふくろ}ご{利用|りよう}」→ [['袋','ふくろ'], 'ご', ['利用','りよう']] */
export const rubyParts = (s: string): (string | [string, string])[] =>
  s.split(/(\{[^|{}]+\|[^{}]+\})/).filter(Boolean).map((x) => { const m = /^\{([^|]+)\|(.+)\}$/.exec(x); return m ? [m[1], m[2]] : x; });
/** 标了读音的写法 → 整句假名（搜索用） */
export const readingOf = (s: string) => rubyParts(s).map((x) => (typeof x === 'string' ? x : x[1])).join('').replaceAll(BREAK, '');

/** 可以换行的地方：数据里按文节切好，放的是零宽空格 */
export const BREAK = '\u200b';
/** 只要日文、不要读音，换行点留着 */
export const plainOf = (ruby: string) => rubyParts(ruby).map((x) => (typeof x === 'string' ? x : x[0])).join('');

/** 有读音的一块。n：读音几个假名；w：字有几个字宽；start、end：读音比字宽时，能不能往左、往右的假名上搭 */
export interface Marked { base: string; read: string; n: number; w: number; start: boolean; end: boolean }
/** 半角的数字、字母大约半个多字宽 */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[!-~]/.test(c) ? 0.58 : 1), 0);
/** 前面能搭：假名；或者标点，标点再往前不是有读音的字（两边的读音不能在一个逗号上碰头） */
const kanaEnd = /[ぁ-んァ-ヶー]$|[^}][、。！？…]$/;
/** 后面能搭：假名、标点 */
const kanaStart = /^[ぁ-んァ-ヶー、。！？…]/;
/**
 * 按换行点切成几块，每一块里是普通的字和有读音的字。
 * 旁边是假名、标点才搭；旁边是别的有读音的块，不搭；隔着一个标点挨着的，只有前一块搭。一句的开头往左边的留白里伸，字才跟下一行的中文对得齐。
 */
export function chunksOf(ruby: string): (string | Marked)[][] {
  return ruby.split(BREAK).map((chunk, c, all) => {
    const parts = rubyParts(chunk), ahead = c ? all[c - 1] : undefined;
    return parts.map((x, i) => {
      if (typeof x === 'string') return x;
      const [base, read] = x, before = parts[i - 1], after = parts[i + 1];
      return { base, read, n: [...read].length, w: wide(base), start: i ? typeof before === 'string' && kanaEnd.test(before) : ahead === undefined || kanaEnd.test(ahead), end: typeof after === 'string' && kanaStart.test(after) };
    });
  }).filter((c) => c.length);
}
/** 往一边搭多少（像素）：多出来的一半，最多半个字。样式里（base.css 的 ruby）是同一条算式 */
export const lapOf = (m: Pick<Marked, 'n' | 'w'>, size: number, rt = 11) => Math.min(size / 2, Math.max(0, (m.n * rt + 2 - m.w * size) / 2));

const bare = (s: string) => s.replace(/[\s\u200b、。？！?!・…ー〜]/g, '');
/**
 * 读音怎么给。mark：标在汉字上；line：整句假名放在上面一行；null：不给。
 * kana 是 'line' 的（题库）一直用整句一行；没有标好的（以前收藏的），句子里又有汉字、数字，也退回整句一行。
 * 没有「{」的 ruby 只是带着换行点，没有汉字要标。
 */
export function readingStyle(p: { ja: string; kana?: string; ruby?: string }, kana: boolean | 'line' | undefined): 'mark' | 'line' | null {
  if (!kana) return null;
  if (kana === 'line') return p.kana && bare(p.kana) !== bare(p.ja) ? 'line' : null;
  return p.ruby ? (p.ruby.includes('{') ? 'mark' : null) : p.kana && /[\u4e00-\u9fff々0-9]/.test(p.ja) ? 'line' : null;
}

/** 档位条右边写什么。tried：开过口，但还没有自己说出来过 */
export const levelWord = (value: Level | 0, tried = false) => (value ? LEVEL_NAME[value] : tried ? '刚开始' : '还没开始');
