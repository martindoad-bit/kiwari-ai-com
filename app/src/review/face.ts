/**
 * 词、说法怎么写。大字是眼前这一句里真的那一截（3日たっても），中文是这一截的意思；说法本身（〜ても：就算……也……）另写一行小的。
 * 两样混着写，就成了「〜ても 的意思是过了三天还」。样子跟播放页点词出来的那张是一个意思（study/WordSheet.tsx）。纯函数，测试在 face.test.ts，把每一条都对过。
 */
import { wordName } from '../engine/word';
import { pickId } from '../notes';
import { bare, cut, picksOf } from '../study/cut';
import type { Clip, Line, Note, Pick1, Say, Word } from '../types';

export type Dict = [Record<string, Word>, Record<string, Say>];
export interface Span { s: number; e: number }
export interface Face {
  ja: string; ruby?: string; read?: string;
  /** 这一截的意思。换到别的句子里，没有人写过这一截的，不写：整句的中文就在上面 */
  zh?: string;
  /** 它是什么说法、哪个词变来的，和它本来的意思 */
  of?: { ja: string; read?: string; zh?: string };
  why?: string;
}
/** 编辑在这一句里挑的就是它：那一截、那一截的中文，都是现成的 */
export const pickFor = (clip: Pick<Clip, 'picks'> | null, line: number, id: string): Pick1 | undefined => (clip ? picksOf(clip).find((p) => p.line === line && pickId(p) === id) : undefined);

const para = (s: string | undefined) => s?.split('\n\n')[0] || undefined;
type Text = Pick<Line, 'ja' | 'ruby'>;
/** 本来的意思：说法表里就是它的才用；搭着别的说法的（「〜を控える」挂在「〜てください」上），只写名字 */
function rootOf(base: string, id: string, dict: Dict | null): { zh?: string; read?: string } {
  const key = id.slice(2), g = id[0] === 'g' ? dict?.[1][key] : undefined, w = id[0] === 'w' ? dict?.[0][key] : undefined;
  if (g && bare(g.ja) === bare(base)) return { zh: g.zh }; return w && key === base ? { zh: w.zh, ...(bare(w.read) === bare(wordName(base)) ? {} : { read: w.read }) } : {};
}
const textOf = (l: Text, at: Span) => { const c = cut(l, at.s, at.e), ruby = c.ruby?.includes('{') ? c.ruby : undefined; return { ja: c.ja, ...(ruby ? { ruby } : {}), ...(c.read && bare(c.read) !== bare(c.ja) ? { read: c.read } : {}) }; };

/** 卡上：n 是收藏的那条，l 是眼前这一句（没有就是 null），on 是它在哪几个字，p 是编辑在这句里挑的 */
export function faceOf(n: Note, l: Text | null, on: Span | null, p: Pick1 | undefined, dict: Dict | null, id = n.id): Face {
  if (l && p && !n.own) {
    const { ja, zh, base, why } = p, root = bare(wordName(base)) === bare(ja) ? undefined : { ja: wordName(base), ...rootOf(base, id, dict) }; return { ...textOf(l, { s: p.s, e: p.s + ja.length }), zh, ...(root ? { of: root } : {}), why: why || undefined };
  }
  const key = id.slice(2), g = id[0] === 'g' ? dict?.[1][key] : undefined, w = id[0] === 'w' ? dict?.[0][key] : undefined, seg = l && on && l.ja.slice(on.s, on.e);
  if (l && on && !n.own && seg !== n.ja) {
    // 说法：这一截没有人单独写过中文，只写说法本来的意思；词：变了形，意思还是那个词的
    if (g) return { ...textOf(l, on), of: { ja: g.ja, zh: g.zh }, why: g.note };
    if (w) return { ...textOf(l, on), zh: w.zh, ...(bare(wordName(key)) === bare(seg!) ? {} : { of: { ja: wordName(key), ...(bare(w.read) === bare(wordName(key)) ? {} : { read: w.read }) } }), why: w.note };
  }
  return plainFace(n, dict);
}
/** 汉字上面标读音：「決まる」「きまる」→「{決|き}まる」。两头一样的假名不标；没有汉字的、不知道怎么念的，没有 */
export function rubyFor(ja: string, read: string | undefined): string | undefined {
  if (!read || !/[\u3005\u4e00-\u9fff]/.test(ja) || bare(read) === bare(ja)) return undefined;
  const same = (a: string, b: string) => a === b && !/[\u3005\u4e00-\u9fff]/.test(a); let s = 0, e = 0;
  while (s < ja.length && s < read.length && same(ja[s], read[s])) s++;
  while (e < ja.length - s && e < read.length - s && same(ja[ja.length - 1 - e], read[read.length - 1 - e])) e++;
  const mid = ja.slice(s, ja.length - e), kana = read.slice(s, read.length - e); return mid && kana ? `${ja.slice(0, s)}{${mid}|${kana}}${ja.slice(ja.length - e)}` : undefined;
}
/** 他自己收的一条，标好读音的样子：收的时候就标着的；没有的，照记它的那句切；再没有，照读音标 */
export function rubyOf(n: Pick<Note, 'ja' | 'ruby' | 'read' | 'from'>): string | undefined {
  if (n.ruby?.includes('{')) return n.ruby;
  const s = n.from.ruby?.includes('{') ? n.from.ja.indexOf(n.ja) : -1, part = s < 0 ? undefined : cut(n.from, s, s + n.ja.length).ruby; return part?.includes('{') ? part : rubyFor(n.ja, n.read);
}
/** 列表里、没有句子的：收藏时存下的那一对，日文和中文本来就是配着存的 */
export function plainFace(n: Note, dict: Dict | null = null): Face {
  const read = n.read && bare(n.read) !== bare(n.ja) ? n.read : undefined, base = n.base && bare(wordName(n.base)) !== bare(n.ja) ? n.base : undefined;
  return { ja: n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), ...(read ? { read } : {}), zh: n.zh, ...(base ? { of: { ja: wordName(base), ...rootOf(base, n.id, dict) } } : {}), why: para(n.why) };
}
