/** 一段放完，要不要给「容易点」「难一点」。点了就是拨那个开关（prefs.level），拨过去就留在那边。纯函数，测试在 level.test.ts */
import type { Pile } from '../types';

/** 三堆，由易到难 */
export const PILES: readonly Pile[] = ['easy', 'hard', 'long'];
/** 拨在 level 上，只有 piles 这几堆的时候放哪一堆：有就是它；没有，先退到容易些的，再没有才往难里找。一堆都没有是 null */
export const nearest = (level: Pile, piles: readonly Pile[]): Pile | null => { const i = PILES.indexOf(level), has = (p: Pile) => piles.includes(p); return [...PILES.slice(0, i + 1)].reverse().find(has) ?? PILES.slice(i + 1).find(has) ?? null; };

/**
 * 拨在哪一堆、这一段答得怎么样 → 该给拨到哪边的键；null 不给（裁决 106、123）。一次只挪一档，没有的那一档跳过去。
 * 按过「没听懂」，或者这一段的题刚答错，给容易一档的；进阶退到稍难，稍难退到简单。
 * 连着答对两段，这一段又没按过、没答错，才给难一档的。没按「没听懂」不等于听懂：什么都不碰，八段也会自己放完；答对了才算。
 * 这一堆放完了（done），也给难一档的：不给的话，他以为这件事就这些了。简单的放完了，不管答得怎样都给，因为没有更容易的可退；稍难的没听懂，先给容易的。
 * streak：连着答对了几段。没答的那段不算，也不断：不答没有代价，也证明不了什么。由叫的人数，只数拨着的这一堆里的：在简单里答对的，不能拿来说稍难也听懂了。
 * piles：这件事有哪几堆（list.ts 的 pilesFor）。没写的只当有简单和稍难，不给进阶，免得给了一个点了没变化的键。
 */
export const turnFor = ({ level, piles = ['easy', 'hard', level], misses, done, streak, wrong }: { level: Pile; piles?: readonly Pile[]; misses: number; done: boolean; /** 连着答对了几段，没答的不算也不断 */ streak: number; /** 这一段的题刚答错 */ wrong: boolean }): Pile | null => {
  const now = nearest(level, piles), lost = misses > 0 || wrong; if (!now) return null;
  const i = PILES.indexOf(now), has = (p: Pile) => piles.includes(p), down = [...PILES.slice(0, i)].reverse().find(has) ?? null, up = PILES.slice(i + 1).find(has) ?? null;
  if (lost && down) return down;
  return done || (streak >= 2 && !lost) ? up : null;
};
