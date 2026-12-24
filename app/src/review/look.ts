/** 自己加的一条，程序替他判断：是词、说法还是句子，词典里怎么说，对话里有没有一模一样的一句。纯函数，测试在 look.test.ts */
import type { SearchRow } from '../content';
import { plain } from '../pages/ca-sound';
import { wordName } from '../engine/word';
import type { Note, Say, Word } from '../types';
import { readingOf } from '../ui/text';

type Kind = Note['kind'];
/** 查到的一条。line：对话里有一模一样的一句，在哪段、第几句 */
export interface Hit { kind: Kind; ja: string; read?: string; zh: string; why?: string; line?: { id: string; i: number } }
const tail = (s: string) => plain(s.replace(/[〜~…]/g, ''));
/** 说法表里写成「〜ておく／〜とく」的，哪一种写法都算 */
const forms = (s: string) => s.split(/[／/、]/).map(tail).filter(Boolean);
const KANA = /^[ぁ-ゖー]+$/;
/** 写法一样的在前；只写了假名的，读音一样的也算 */
export function lookUp(q: string, words: Record<string, Word>, says: Record<string, Say>): Hit | null {
  const s = plain(q); if (!s) return null;
  const keys = Object.keys(words), k = keys.find((x) => plain(x) === s) ?? keys.find((x) => plain(wordName(x)) === s); if (k) return word(k, words[k]);
  const g = Object.values(says).find((x) => forms(x.ja).includes(tail(q))); if (g) return { kind: 'say', ja: g.ja, zh: g.zh, why: g.note };
  const r = KANA.test(s) ? keys.find((x) => plain(words[x].read) === s) : undefined; return r ? word(r, words[r]) : null;
}
const word = (ja: string, w: Word): Hit => ({ kind: 'word', ja: wordName(ja), read: w.read, zh: w.zh, ...(w.note ? { why: w.note } : {}) });
/** 对话里一模一样的一句。太短的不找：「はい」到处都是 */
export function lineLike(q: string, rows: SearchRow[]): Hit | null {
  const s = plain(q); if (s.length < 5) return null;
  // 只要对话里的（「1.1-01」），那些有录音、能去听
  const r = rows.find((r) => /-\d+$/.test(r[0]) && (plain(r[2]) === s || plain(readingOf(r[4])) === s));
  return r ? { kind: 'line', ja: r[2], read: readingOf(r[4]), zh: r[3], line: { id: r[0], i: r[1] } } : null;
}
/** 这一条在反查表里的键（w:書く、g:teoku）。自己加的、照句子里的写法记的，按写法去对 */
export function keyFor(n: Pick<Note, 'id' | 'kind' | 'ja' | 'base'>, words: Record<string, Word>, says: Record<string, Say>): string | null {
  if (/^[wg]:/.test(n.id)) return n.id;
  if (n.kind === 'line') return null;
  const all = [n.ja, n.base ?? ''].filter(Boolean), w = all.find((x) => Object.hasOwn(words, x)); if (w) return `w:${w}`;
  const g = Object.keys(says).find((k) => all.some((x) => forms(says[k].ja).includes(tail(x)))); return g ? `g:${g}` : null;
}
/** 带「〜」的是说法；有句号问号、比较长的是句子；别的是词 */
export const guess = (ja: string): Kind => (/[〜~]/.test(ja) ? 'say' : /[。？！?!、]/.test(ja) || plain(ja).length > 9 ? 'line' : 'word');
