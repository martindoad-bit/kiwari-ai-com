// 【系统：进度】练习的时间盖房子（裁决 130）。改表先看下面那条，再读 docs/系统.md。
import { TOWNS } from '../world/atlas';

/**
 * 累计练了几分钟，盖好第几栋。头两栋半小时、一小时，之后隔的分钟是 60、105、150……每栋多 45，三十小时盖满。一天二十分钟：第三天两栋，三个月盖满。
 * 只涨不掉，不另外存：累计的时间本来就不会变少。几台设备合起来、还原备份，同一台同一天取大的，只多不少；清空，是他自己要全部重来，星也一起清。
 * 所以会把盖好的拆掉的，只有改这张表：上线以后，哪个数都只许改小，不许改大。
 */
export const BUILD: readonly number[] = [30, 60, 120, 225, 375, 570, 810, 1095, 1425, 1800];
/** 照盖的先后，十栋的编号（world/atlas.ts 的 TOWNS、copy/towns.ts 的 houses） */
export const HOUSES: readonly string[] = TOWNS.flatMap((t) => t.spots.map((h) => h.id));

export interface Built {
  /** 盖到第几栋，0 是一栋都没有 */
  n: number;
  /** 盖好的，照先后 */
  houses: string[];
  /** 里头今天才盖好的 */
  fresh: string[];
  /** 下一栋是哪栋，还差几秒。盖满了是 null */
  next: { id: string; secs: number } | null;
}
const upTo = (secs: number) => BUILD.filter((min) => secs >= min * 60).length;
/** total 从开始用到现在几秒，today 里头今天的几秒 */
export function build(total: number, today = 0): Built {
  const n = upTo(total);
  return { n, houses: HOUSES.slice(0, n), fresh: HOUSES.slice(upTo(total - today), n), next: n < BUILD.length ? { id: HOUSES[n], secs: BUILD[n] * 60 - total } : null };
}
