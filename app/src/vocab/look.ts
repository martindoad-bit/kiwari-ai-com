// 【系统：单词】一个词的样子：几截，怎么念。先读 docs/系统.md。
import type { Word } from './data';

export const hasKanji = (s: string) => /[一-鿿々〆]/.test(s);
export const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 一截：t 是写法，r 是标在上面的读音。没标的没有 r */
export interface Part { t: string; r?: string }
export const partsOf = (w: Pick<Word, 'ja' | 'ruby'>): Part[] => (w.ruby ?? w.ja).replaceAll('\u200b', '').split(/(\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).map((x) => { const m = /^\{(.+)\|(.+)\}$/.exec(x); return m ? { t: m[1], r: m[2] } : { t: x }; });
/** 写成假名。片假名、字母留着：レジぶくろ、ICカード */
export const yomi = (w: Pick<Word, 'ja' | 'ruby'>) => partsOf(w).map((p) => (p.r && /[一-鿿々〆0-9]/.test(p.t) ? p.r : p.t)).join('');
/** 写成假名以后带不带片假名：四个选项得是一路的，不然一眼看出哪个不一样 */
export const isKata = (w: Pick<Word, 'ja'>) => /[ァ-ヶA-Za-z]/.test(w.ja);
