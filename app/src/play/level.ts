/** 一段放完，要不要给「容易点」「难一点」。点了就是拨那个开关（prefs.level），拨过去就留在那边。纯函数，测试在 level.test.ts */
import type { Pile } from '../types';

/**
 * 拨在哪一堆、这一段按过几次「没听懂」→ 该给拨到哪边的键；null 不给。
 * 难的那堆里按过一次，给容易的；容易的那堆里一次都没按，给难的。容易的放完了（done），不管按没按过都给难的：不给的话，他以为这件事就这些了。
 * clean：从换到这一段起一次都没按过（再来一遍以后重数的不算）
 */
export const turnFor = ({ level, misses, clean, done }: { level: Pile; misses: number; clean: boolean; done: boolean }): Pile | null => (level === 'hard' ? (misses > 0 ? 'easy' : null) : clean || done ? 'hard' : null);
