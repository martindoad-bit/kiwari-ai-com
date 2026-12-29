// 【系统：播放｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 老的三堆那时候的「接着听」，只剩首页那张卡片（pages/HomeCard.ts）还拿着。【页·首页换成 list.ts 的 resumeAt 就删】。
 * 点下去放的已经是 resumeAt 算的（open.ts 的 resumeLast）：没换之前，卡片上写的和放出来的可能不是同一段
 */
import { isLong } from '../engine';
import type { Learn, Pile } from '../types';
import type { DeckView } from './deck';
import { asStep, PILES, stepOf } from './level';
import { lastIn, lastStay, lastWay, stayOf } from './list';

const [, HARD, LONG] = PILES;
export interface Resume { k: string; way: ReturnType<typeof lastWay>; level: Pile; clip?: string }
export function resumeOf(learn: Learn, { dial }: Pick<DeckView, 'dial'>): Resume | null {
  const k = lastStay(learn), { prefs } = learn; if (!k) return null;
  const last = lastIn(learn, k), guest = prefs.level === HARD && !!last?.line && isLong(last.clip) && (dial === null || asStep(dial) === stepOf(prefs)), level = guest ? LONG : prefs.level;
  const way = lastWay({ ...learn, prefs: { ...prefs, level } }, k), clip = way === 'resume' ? stayOf(learn, k, level)?.clip : undefined;
  return { k, way, level, ...(clip ? { clip } : {}) };
}
