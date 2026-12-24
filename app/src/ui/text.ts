/** 台词和档位怎么写出来。纯函数，测试在 text.test.ts */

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


/** 能点的一截。w 是词（words.json 的键），g 是说法号；都没有的是标点、助词这些，点不了 */
export interface Seg { s: number; e: number; /** 这一截原样的字 */ ja: string; parts: (string | Marked)[]; w?: string; g?: string; /** 太常见的说法：点得开，不画线 */ quiet?: true }
/**
 * 一句台词切成一截一截，好让每个词都能点：外层是能换行的块，里层是词。
 * 读音标在整块汉字上，词的边界落在一块汉字中间时，整块归给占得多的那个词。
 */
export function segsOf(l: { ja: string; ruby?: string; w?: [number, number, string][]; g?: [number, number, string, 1?][] }): Seg[][] {
  const loud = new Set(l.g?.filter((x) => !x[3]).map((x) => x[2]));
  const at = (xs: [number, number, string, 1?][] | undefined, s: number, e: number) => { let best: string | undefined, most = 0; for (const [a, b, id] of xs ?? []) { const n = Math.min(b, e) - Math.max(a, s); if (n > most) { most = n; best = id; } } return best; };
  let pos = 0;
  return chunksOf(l.ruby ?? l.ja).map((chunk) => {
    const out: Seg[] = [];
    const add = (part: string | Marked, len: number) => {
      const s = pos, e = pos + len, w = at(l.w, s, e), g = at(l.g, s, e), last = out.at(-1), text = typeof part === 'string' ? part : part.base;
      pos = e;
      if (last && last.w === w && last.g === g) { last.e = e; last.ja += text; const tail = last.parts.at(-1); if (typeof part === 'string' && typeof tail === 'string') last.parts[last.parts.length - 1] = tail + part; else last.parts.push(part); } else out.push({ s, e, ja: text, parts: [part], ...(w ? { w } : {}), ...(g ? { g, ...(loud.has(g) ? {} : { quiet: true as const }) } : {}) });
    };
    for (const p of chunk) if (typeof p === 'string') for (const c of p) add(c, c.length); else add(p, p.base.length);
    return out;
  });
}
