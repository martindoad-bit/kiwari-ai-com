/** 一段放完，要不要给「容易点」「难一点」。点了就是拨那个开关（prefs.level），拨过去就留在那边。纯函数，测试在 level.test.ts */
import type { Pile } from '../types';

/**
 * 拨在哪一堆、这一段答得怎么样 → 该给拨到哪边的键；null 不给（裁决 106）。
 * 难的那堆里按过「没听懂」，或者这一段的题刚答错，给容易的。
 * 容易的那堆里连着答对两段，这一段又没按过、没答错，才给难的。没按「没听懂」不等于听懂：什么都不碰，八段也会自己放完；答对了才算。
 * 容易的放完了（done），不管答得怎样都给难的：不给的话，他以为这件事就这些了。
 * streak：连着答对了几段。没答的那段不算，也不断：不答没有代价，也证明不了什么。由叫的人数。
 */
export const turnFor = ({ level, misses, done, streak, wrong }: { level: Pile; misses: number; done: boolean; /** 连着答对了几段，没答的不算也不断 */ streak: number; /** 这一段的题刚答错 */ wrong: boolean }): Pile | null => {
  const lost = misses > 0 || wrong;
  if (level === 'hard') return lost ? 'easy' : null;
  return done || (streak >= 2 && !lost) ? 'hard' : null;
};
