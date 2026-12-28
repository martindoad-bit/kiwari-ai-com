/** 听力题要算的：放哪几句。纯函数，测试在 DetailKit.test.ts */
import type { Line } from '../types';

/** 这么短的，多半是在接别人的话：「はい、両方お持ちください。」光看它不知道是哪两样。291 道题一句一句看过，比这长的，跟题面一起看都看得明白 */
const SHORT = 22;
/** 答题前再听一遍：答案那句往前几句、往后几句。多带一句后面的，不然最后那句一定是答案 */
const BEFORE = 3, AFTER = 1;
const len = (l: Pick<Line, 'ja'>) => l.ja.replace(/[\s\u200b、。？！…]/g, '').length;

/** 答完放哪几句：答案那一句；短的，连前一句。给第几句到第几句，两头都算 */
export const toldAt = (lines: Pick<Line, 'ja'>[], line: number): number[] => (line > 0 && len(lines[line]) <= SHORT ? [line - 1, line] : [line]);
/** 答之前再听一遍，放哪几句 */
export function hearAt(lines: unknown[], line: number): number[] {
  const from = Math.max(0, line - BEFORE), to = Math.min(lines.length - 1, line + AFTER); return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}
