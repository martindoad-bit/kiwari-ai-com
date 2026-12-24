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

/** 一眼认得的外文名，头上不标读音：有小写字母的（Suica、PayPay、Wi-Fi），和 LINE。ATM、JR、IC 这种缩写照标，那是一个字母一个字母念的 */
const KNOWN = /^(?=.*[a-z])[A-Za-z-]+$|^LINE$/;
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
    const parts = rubyParts(chunk).map((x) => (typeof x !== 'string' && KNOWN.test(x[0]) ? x[0] : x)), ahead = c ? all[c - 1] : undefined;
    return parts.map((x, i) => {
      if (typeof x === 'string') return x;
      const [base, read] = x, before = parts[i - 1], after = parts[i + 1];
      return { base, read, n: [...read].length, w: wide(base), start: i ? typeof before === 'string' && kanaEnd.test(before) : ahead === undefined || kanaEnd.test(ahead), end: typeof after === 'string' && kanaStart.test(after) };
    });
  }).filter((c) => c.length);
}
const PUNCT = '、。，．！？!?…ー〜～「」『』（）';
const seen = (s: string) => [...s].reduce((n, c) => n + (PUNCT.includes(c) ? 0 : /[!-~]/.test(c) ? 0.6 : 1), 0);
/**
 * 一块里意思上能断的地方，先用前面的：标点后面；「〜て」后面的いただく、ください；です、でしょう、かもしれ这些前面；
 * 助词后面又接一个新的词；片假名、汉字、数字换着来的地方。
 */
const SEAMS = [
  /(?<=[、。！？…」])(?=[^、。！？…」])/g,
  /(?<=て)(?=きた|きて|きま|いけ|いく|いって|いこ|くれ|くだ)|(?<=[てで])(?=いた|いま|いる|いな|いらっ|くだ|くれ|ほし|もら|しま|おき|おり|おい|みま|みた|みて|あげ|ある|あり|よろ|いい|らっしゃ|大丈|だめ|は)/g,
  /(?=いただ[いかきくけこ]|いたし|いたす|くださ|ござい|かもしれ|でしょう|でした|なければ|(?<![一-鿿])みたい|ように|について|によって|という|けれど|お願い|よろし|いらっしゃ|なさ[いら]|どうぞ|くらい|ぐらい|かか[りっる])/g,
  /(?<=[はがをにでとものへて])(?!合|会)(?=[おご]?[一-鿿ァ-ヶ0-9])/g,
  // 「プレゼント用」「クリーニング代」是一个词
  /(?<=[ァ-ヶー])(?<!ノ)(?=[おご]?(?![茶代用中前後店駅線行様式型系券機紙品類室側])[一-鿿0-9])|(?<=[一-鿿々])(?=[0-9]|[おご][一-鿿])|(?<=[くいたなるうぐ]|[こそあど]れ)(?=[おご]?[一-鿿ァ-ヶ0-9])/g,
  /(?=です|(?<!いた)だけ|だから|だった|だと|だって|なので|なのに|じゃな|ではな|ている|ておき|てしま)|(?<=く)(?=な[くっりる])/g,
];
/** 上面的切完还是太长，才用：ます、ない、たい、けど前面；汉字后面接片假名；助词后面；两个有读音的字中间 */
const LAST = [/(?=(?<!すみ)(?:ます|ませ)|まし(?:た|ょ)|(?<!ん)なん|(?<![少危くぶな])(?:ない|なか|なく)|(?<![みい])たい|(?<!わ)たく(?!さん|し)|けど|(?<![ちわ])から|ので|(?<![さう])まで|(?<![たよ])より|(?<![もたい])しか(?!も)|ちゃ(?!ん)|とき(?!ど)|ところ|(?<=[一-鿿ァ-ヶー]{2}|[ぁ-ん])しま[すしー])/g, /(?<=[一-鿿々])(?=[ァ-ヶ])/g, /(?<=[はをに])(?=[ぁ-ん])(?![ぎちはがをにでともかのねよさ])/g];
/** 断开以后每一截最少几个字；多宽（几个字宽，标点、长音也算）还要再切 */
const LEAST = 2, MOST = 7;
/** 不能放在一行开头的字 */
const NOHEAD = /^[ーゃゅょぁぃぅぇぉっんャュョァィゥェォッンゎヮ々、。，．！？!?…〜～」』）]/;
/**
 * 数据里切好的一块，窄屏幕、大字的时候还是放不下。放不下时从哪断：返回第几个字之前。读音标在一整块汉字上，不从里面断。
 * 不给的话，浏览器会断在随便哪个有读音的字后面：「お待／ちいただく」。
 */
export function seams(parts: (string | Marked)[]): number[] {
  const text = parts.map((p) => (typeof p === 'string' ? p : p.base)).join(''); if (wide(text) <= MOST) return [];
  const inside = new Set<number>(), edges: number[] = []; let n = 0;
  parts.forEach((p, i) => { const len = typeof p === 'string' ? p.length : p.base.length; if (typeof p !== 'string') { for (let k = 1; k < len; k++) inside.add(n + k); if (i && typeof parts[i - 1] !== 'string') edges.push(n); } n += len; });
  const cut: number[] = [], ends = (q: number) => { const a = Math.max(0, ...cut.filter((x) => x < q)), b = Math.min(text.length, ...cut.filter((x) => x > q)); return [a, b]; };
  const fits = (q: number, least: number) => { if (q <= 0 || q >= text.length || inside.has(q) || NOHEAD.test(text.slice(q))) return false; const [a, b] = ends(q); return seen(text.slice(a, q)) >= least && seen(text.slice(q, b)) >= least; };
  for (const re of SEAMS) for (const m of text.matchAll(re)) if (fits(m.index, LEAST)) cut.push(m.index);
  // 还太长的一截：在最靠中间的地方再断一次
  for (let i = 0, a = 0; i < 12 && a < text.length; i++) {
    const [, b] = ends(a + 0.5); if (wide(text.slice(a, b)) <= MOST) { a = b; continue; }
    const mid = (a + b) / 2, near = (qs: number[]) => qs.filter((q) => q > a && q < b && fits(q, LEAST)).sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0];
    const q = [...LAST.map((re) => () => [...text.matchAll(re)].map((m) => m.index)), () => edges].reduce<number | undefined>((hit, get) => hit ?? near(get()), undefined);
    if (q === undefined) a = b; else cut.push(q);
  }
  return cut.sort((a, b) => a - b);
}
/** 这么长的一块，一行多半放不下：几截各走各的，后面的字能接着往下排。短的几截包在一起，放得下就不拆 */
export const loose = (parts: (string | Marked)[]) => parts.reduce((n, p) => n + wide(typeof p === 'string' ? p : p.base), 0) > 11;
/** 在这几个地方切开 */
export function splitParts(parts: (string | Marked)[], cuts: number[]): (string | Marked)[][] {
  const out: (string | Marked)[][] = [[]]; let n = 0;
  for (const p of parts) {
    if (typeof p !== 'string') { if (cuts.includes(n) && n) out.push([]); out.at(-1)!.push(p); n += p.base.length; continue; }
    let from = 0; for (let k = 0; k < p.length; k++) if (n + k && cuts.includes(n + k)) { if (k > from) out.at(-1)!.push(p.slice(from, k)); out.push([]); from = k; }
    out.at(-1)!.push(p.slice(from)); n += p.length;
  }
  return out.map((c, i) => (i < out.length - 1 ? tidyEnd(c) : c));
}
/** 切开以后，最后一个字右边没有假名了：读音不能再往右搭，不然宽度算少了，这一截自己又断开 */
const tidyEnd = (c: (string | Marked)[]) => { const x = c.at(-1); return x && typeof x !== 'string' && x.end ? [...c.slice(0, -1), { ...x, end: false }] : c; };
/** 数字念出来，一个一个的头：两行读音在这里断才好认 */
const HEADS = /(?=ぜろ|いち|いっ|に(?!ち)|さん|よん|ご|ろく|ろっ|なな|しち|はち|はっ|きゅう|(?<=ゃく|[せぜ]ん)じゅう)/;
/** 读音比字长太多（3690円、电话号码）：分成两行写，不然字被撑开一大块。多出来三个多字宽才分，在离中间最近的数字前面断 */
export function splitRead(m: Pick<Marked, 'read' | 'n' | 'w'>): [string, string] | null {
  if (m.n * 0.61 - m.w < 3.3) return null;
  const xs = m.read.split(HEADS); if (xs.length < 2) return null;
  let at = 0, best = 0; for (const x of xs.slice(0, -1)) { at += x.length; if (Math.abs(at - m.read.length / 2) < Math.abs(best - m.read.length / 2)) best = at; }
  return [m.read.slice(0, best), m.read.slice(best)];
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
/** 一块里的几截（seams）：词跨在两截上的，拆成两半，点哪一半都是它 */
export function splitSegs(chunk: Seg[]): Seg[][] {
  const base = chunk[0]?.s ?? 0, cuts = seams(chunk.flatMap((x) => x.parts)); if (!cuts.length) return [chunk];
  const out: Seg[][] = [[]];
  for (const x of chunk) splitParts(x.parts, cuts.map((c) => c + base - x.s)).reduce((s, parts, i) => {
    const ja = parts.map((p) => (typeof p === 'string' ? p : p.base)).join(''), e = s + ja.length;
    if (i || cuts.includes(s - base)) out.push([]);
    out.at(-1)!.push({ ...x, s, e, ja, parts }); return e;
  }, x.s);
  const ps = out.filter((c) => c.length);
  return ps.map((c, i) => (i < ps.length - 1 ? [...c.slice(0, -1), { ...c.at(-1)!, parts: tidyEnd(c.at(-1)!.parts) }] : c));
}
