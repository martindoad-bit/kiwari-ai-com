/** 点词要的东西：一句话切好词、放进一段「对话」里，词卡和文桑才认得。纯函数，测试在 home.test.ts */
import type { Clip, Line, Phrase, Word } from '../types';
import { wordsIn } from '../study/cut';
import { BREAK } from '../ui/text';

/** 题库的句子只有整句假名，没有标在汉字上。拿假名当尺子，量出每块汉字念什么；量不准就不标 */
export function rubyFrom(ja: string, kana: string): string | null {
  const flat = (s: string) => s.normalize('NFKC').replace(/[\s\u200b、。？?！!・…「」〜～,，.]/g, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const parts = ja.replaceAll(BREAK, '').match(/[\u4e00-\u9fff々〆ヶ0-9０-９,.:]+|[^\u4e00-\u9fff々〆ヶ0-9０-９,.:]+/g) ?? [], hard = (s: string) => /[\u4e00-\u9fff々0-9０-９]/.test(s);
  if (!parts.some(hard)) return null;
  const esc = (s: string) => flat(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), read = flat(kana);
  const lazy = new RegExp(`^${parts.map((x) => (hard(x) ? '(.+?)' : esc(x))).join('')}$`).exec(read); if (!lazy) return null;
  // 短着量、长着量，量出来不一样的，是有两种切法：不猜
  const long = new RegExp(`^${parts.map((x) => (hard(x) ? '(.+)' : esc(x))).join('')}$`).exec(read)!;
  let i = 0; return parts.map((x) => { if (!hard(x)) return x; i++; return lazy[i] === long[i] ? `{${x}|${lazy[i]}}` : x; }).join('');
}
/** 切好词的一句。本来就切好的照用；没有的从词典里找 */
export function lineOf(p: Phrase & Partial<Pick<Line, 'w' | 'g'>>, isMe: boolean, words: Record<string, Word> | null): Line {
  const ruby = p.ruby?.includes('{') ? p.ruby : rubyFrom(p.ja, p.kana) ?? p.ruby, l: Line = { speaker: '', isMe, ja: p.ja, zh: p.zh, kana: p.kana, ...(ruby ? { ruby } : {}), recording: p.recording ?? '', ...(p.g ? { g: p.g } : {}) };
  return p.w || words ? { ...l, w: p.w ?? wordsIn(l, words!) } : l;
}
/** 问法、答法、题，都不在哪段对话里。各自凑成一段：编号跟记进手帐时的一样，以后找得回来 */
export interface Home { clip: Clip; line: number }
export const homeOf = (id: string, scene: string, lines: Line[], line: number): Home => ({ clip: { id, title: '', use: 'main', scene, note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' }, line });

/** 说明里「」括着的日文：在原句里的，指到原句那一截；不在的，单独当一句 */
export interface Bit { s: string; /** 是日文，能点词 */ ja?: true }
export const bitsOf = (why: string): Bit[] => why.split(/(「[^「」]+」)/).filter(Boolean).map((s): Bit => (/^「.*[ぁ-んァ-ヶ\u4e00-\u9fff].*」$/.test(s) ? { s: s.slice(1, -1), ja: true } : { s }));
