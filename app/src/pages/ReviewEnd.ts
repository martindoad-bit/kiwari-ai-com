/** 练完那一页，图下面写哪一句。纯函数，测试在 ReviewEnd.test.ts */
import { review as words } from '../copy';
import type { Ending, Run } from '../review/run';
import type { Shown } from '../review/show';

/** 一组走下来，run 里没记的几样 */
export interface Went extends Run { /** 有一段点了「跳过」 */ skipped?: boolean; /** 点了「不再复习」、没撤销的 */ out?: string[]; /** 没练成的几张是什么样的：跳过的、不再复习的。练完那页什么都没有的时候，列出来 */ missed?: Shown[] }

/** 一张都没排出来，没什么可摆的：回复习页。都点了「不再复习」的不算，照常到练完那页，还能撤销 */
export const isBlank = (run: Went): boolean => !run.keys.length && !run.done.length && !run.out?.length;
/**
 * 都答过、都对，才说「都听懂了」。
 * 跳过了一段的、一张都没练就都「不再复习」的，没练的说不上听懂，也说不上练完：null，这一句不摆，只留下面列着的。
 * 走完了、可是有没答的（不方便出声、在心里说的，点了「不再复习」的），还有错过的：只写练完了
 */
export function titleOf(run: Went, all: Ending['all']): string | null {
  if (run.skipped || !run.at) return null;
  const whole = run.done.length === run.at && !run.out?.length;
  return all && whole ? allRight(all, run.done.some((d) => d.picked)) : words.done;
}
/** 一句都没错：听的、说的，有哪样写哪样。只有几个词的，就写练完了。picked：有三句里选的，没都说出口：全是选的写都答对了，掺着自己说的，只写练完了 */
const allRight = ({ ear, say }: { ear: boolean; say: boolean }, picked: boolean): string => (picked && say ? words.done : ear && say ? words.allRight.both : ear ? words.allRight.ear : say ? words.allRight.say : picked ? words.allRight.read : words.done);
/** 没练成的，分两堆，一样只列一回：点了「跳过」的，点了「不再复习」的 */
export function missedOf(run: Went): { skipped: Shown[]; out: Shown[] } {
  const xs = (run.missed ?? []).filter((x, i, all) => all.findIndex((y) => y.key === x.key) === i), off = new Set(run.out); return { skipped: xs.filter((x) => !off.has(x.key)), out: xs.filter((x) => off.has(x.key)) };
}
