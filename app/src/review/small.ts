/**
 * 谁都会的短答：「はい、わかりました」「はい、これです」。不进复习——说得再熟，也不是变强；一组里占着位子，天天来，看了就烦。
 * 规矩：照标点切开，每一截都在 data/easy.ts 那张表里。「大丈夫です」不在：它常常是「不用」，会答错；「承知しました」这类生意上的客气话也不在。
 * 自己收藏的不管：他要练，就练。练一练里也照练。
 *
 * 「你要怎么说」和各种答法里命中的，算好放在 data/small.json（内容是一件一件读的，挑这一组的时候还没有）。small.test.ts 会查；内容改了，跑 SMALL=1 npx vitest run src/review/small.test.ts 就重写好。
 */
import { EASY, PHRASES } from '../data/easy';
import data from '../data/small.json';

/** 这一句是不是谁都会 */
const all = (ja: string, ok: (x: string) => boolean): boolean => { const xs = ja.split(/[。、！？!?….,\s]+/).map((x) => x.replace(/[ー〜～]|っ$/g, '')).filter(Boolean); return xs.length > 0 && xs.every(ok); };
export const isEasy = (ja: string): boolean => all(ja, (x) => EASY.has(x));
/** 对方说的一句，从头到尾都是套话：「いらっしゃいませー」「はい、少々お待ちください」 */
export const isPhrase = (ja: string): boolean => all(ja, (x) => EASY.has(x) || PHRASES.has(x));

const small = new Map(Object.entries(data as Record<string, string>).map(([k, xs]) => [k, new Set(xs.split(' '))]));
/** 复习的键：m:1.1-Q6/r/1、m:1.7-say/3 */
export const isSmall = (key: string): boolean => { if (key[0] !== 'm') return false; const i = key.lastIndexOf('/'); return !!small.get(key.slice(2, i))?.has(key.slice(i + 1)); };
