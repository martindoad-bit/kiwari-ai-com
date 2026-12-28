/**
 * 学到一半停在哪。关掉 App 再进来，接着原来那一张。只是页面翻到第几张，不是学习记录：没了也只是从头翻，词和句子答过什么都在 kiwari.base 里。
 * 所以自己一个键，不进备份；一节学完就删掉。读坏了、存不进去，当没有。
 */
import type { Left } from './plan';

const KEY = 'kiwari.lesson';
const isList = (x: unknown, type: string) => Array.isArray(x) && x.every((y) => typeof y === type);
const fine = (x: unknown): x is Left => {
  const l = x as Left | null; return !!l && typeof l === 'object' && [0, 1, 2, 3].includes(l.at?.step) && Number.isInteger(l.at.n) && l.at.n >= 0 && isList(l.ids, 'string') && isList(l.again, 'number');
};
const read = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {}; } catch { return {}; } };
const write = (x: Record<string, unknown>) => { try { if (Object.keys(x).length) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY); } catch { /* 存不进去，下次从头翻 */ } };

export const leftAt = (id: string): Left | null => { const x = read()[id]; return fine(x) ? x : null; };
export const leaveAt = (id: string, l: Left): void => write({ ...read(), [id]: l });
export const forget = (id: string): void => { const { [id]: gone, ...rest } = read(); if (gone !== undefined) write(rest); };
