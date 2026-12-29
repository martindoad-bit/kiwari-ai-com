/** 他拨在几档；拨的那一档没有，退到哪一档；一段放完，给不给「容易点」「难一点」。点了就是拨那个开关（prefs.grade），拨过去就留在那边。纯函数，测试在 level.test.ts */
import { STEPS, type Step } from '../grade';
import type { Pile, Prefs } from '../types';

/** 老的三堆，由易到难。【页面换完就删】 */
export const PILES: readonly Pile[] = ['easy', 'hard', 'long'];
/** 拨在哪：1 到 5 档（src/grade/）。老的三堆还有页面拿着，【页面换完就删】，只剩 Step */
export type Dial = Step | Pile;
const orderOf = <D extends Dial>(d: D) => (typeof d === 'number' ? STEPS : PILES) as readonly Dial[] as readonly D[];

/** 老的三堆算几档。没定过档的人照它猜；宁可低一点，比一进去就听不懂好 */
const GUESS: Record<Pile, Step> = { easy: 2, hard: 3, long: 5 };
/** 存着的「拨在哪」读成档：1 到 5 原样，老的 easy、hard、long 换过来，别的是 null */
export const asStep = (x: unknown): Step | null => { const p = PILES.find((v) => v === x); return STEPS.find((s) => s === x) ?? (p ? GUESS[p] : null); };
/** 他拨在几档，全 App 一个。没定过的，照老的 level 猜 */
export const stepOf = ({ grade, level }: Pick<Prefs, 'grade' | 'level'>): Step => grade ?? GUESS[level];

/**
 * 拨在 at 上，只有 has 这几档的时候。now 放哪一档：有就是它；没有，先退到容易些的里最近的，再没有才往难里找。down、up：从 now 往下、往上最近的一档，没有的跳过去。
 * 一档都没有，三个都是 null
 */
export function around<D extends Dial>(at: D, has: readonly D[]): { now: D | null; down: D | null; up: D | null } {
  const all = orderOf(at), below = (d: D) => all.slice(0, all.indexOf(d)).reverse().find((x) => has.includes(x)) ?? null, above = (d: D) => all.slice(all.indexOf(d) + 1).find((x) => has.includes(x)) ?? null;
  const now = has.includes(at) ? at : below(at) ?? above(at); return now === null ? { now, down: null, up: null } : { now, down: below(now), up: above(now) };
}

/** 这一段答得怎么样 */
export interface Went { /** 按了几次「没听懂」 */ misses: number; /** 这一档放完了 */ done: boolean; /** 连着答对了几段，没答的不算也不断 */ streak: number; /** 这一段的题刚答错 */ wrong: boolean }
/**
 * 拨在哪一档、这一段答得怎么样 → 该给拨到哪一档的键；null 不给（裁决 106、129）。一次只挪一档，这件事没有的跳过去。
 * 按过「没听懂」，或者这一段的题刚答错，给容易一档的。
 * 连着答对两段，这一段又没按过、没答错，才给难一档的。没按「没听懂」不等于听懂：什么都不碰，八段也会自己放完；答对了才算。
 * 这一档放完了（done），也给难一档的：不给的话，他以为这件事就这些了。最容易的那档放完了，不管答得怎样都给，因为没有更容易的可退。
 * 只有一样例外：他拨的那一档没有，放的已经比他要的难，又没听懂，不请他再往难里走。
 * streak 由叫的人数，只数现在放的这一档里的：在 2 档答对的，不能拿来说 3 档也听懂了。
 */
function turn<D extends Dial>(at: D, has: readonly D[], { misses, done, streak, wrong }: Went): D | null {
  const { now, down, up } = around(at, has), lost = misses > 0 || wrong, all = orderOf(at); if (now === null) return null;
  if (lost && (down !== null || all.indexOf(now) > all.indexOf(at))) return down;
  return done || (streak >= 2 && !lost) ? up : null;
}
/** step 拨在几档，steps 这件事有哪几档（list.ts 的 stepsFor） */
export const turnTo = ({ step, steps, ...went }: { step: Step; steps: readonly Step[] } & Went): Step | null => turn(step, steps, went);

/* ---------- 老的三堆【页面换完就删】 ---------- */
/** 换成 around(…).now */
export const nearest = (level: Pile, piles: readonly Pile[]): Pile | null => around(level, piles).now;
/** 换成 turnTo。piles 没写的只当有简单和稍难，不给进阶，免得给了一个点了没变化的键 */
export const turnFor = ({ level, piles = ['easy', 'hard', level], ...went }: { level: Pile; piles?: readonly Pile[] } & Went): Pile | null => turn(level, piles, went);
