/** 对话里的哪一句是谁说的、在问哪件事。小表 src/data/turns.json 由 tools/turns.mjs 生成 */
import { UNITS, unitOf } from '../content';
import data from '../data/turns.json';

const table = data as Record<string, string>, read = new Map<string, string[]>();
/** 一段对话，一句一格：m 你说的；. 不属于哪一问；别的是哪一问的编号 */
function turns(clip: string): string[] {
  let xs = read.get(clip);
  if (!xs) {
    const u = unitOf(clip), row = table[clip] ?? (table[u]?.split(' ')[UNITS[u]?.clips.findIndex((c) => c.id === clip) ?? -1]) ?? '';
    xs = (row.match(/\[[^\]]+\]|./g) ?? []).map((x) => (x[0] === '[' ? x.slice(1, -1) : /\d/.test(x) ? `${u}-Q${x}` : x)); read.set(clip, xs);
  }
  return xs;
}
/** 这一句在问哪件事（1.1-Q1）。不在问、一句里问了两件的，没有 */
export const askAt = (clip: string, line: number): string | undefined => { const x = turns(clip)[line]; return x && x.length > 1 ? x : undefined; };
/** 这一句是你说的 */
export const mineAt = (clip: string, line: number): boolean => turns(clip)[line] === 'm';
/** 这段对话里你说几句。广播是 0 */
export const minesIn = (clip: string): number => turns(clip).filter((x) => x === 'm').length;
/** 这一问在它那件事的哪几段对话里有人问过 */
export const askedIn = (ask: string): string[] => (UNITS[unitOf(ask)]?.clips ?? []).filter((c) => turns(c.id).includes(ask)).map((c) => c.id);
