// 【系统：练习时间】
/** 练了多久，加起来。几台设备的相加；同一台设备同一刻只算过一样，所以三样加起来就是总数 */
import { dayNo } from '../engine/day';
import type { TimeBox, What } from '../store';

/** 三样各几秒，all 是加起来 */
export type Spent = Record<What | 'all', number>;
export interface Summary {
  today: Spent;
  /** 这周七天，周一开头。还没到的那几天是 0 */
  week: (Spent & { day: number })[];
  /** 这周练了几天。一天满一分钟才算 */
  days: number;
  /** 从开始用到现在 */
  total: Spent;
}
/** 满这么多秒，才算练了一天 */
export const ENOUGH = 60;
const WHATS = ['hear', 'say', 'quiz'] as const;

/** 按毫秒加：小数一路加下来，刚好一分钟会变成 59.999 */
function sum(days: TimeBox['days'][string][]): Spent {
  const ms = { hear: 0, say: 0, quiz: 0 };
  for (const d of days) for (const one of Object.values(d)) for (const w of WHATS) ms[w] += Math.round((one[w] ?? 0) * 1000);
  return { hear: ms.hear / 1000, say: ms.say / 1000, quiz: ms.quiz / 1000, all: (ms.hear + ms.say + ms.quiz) / 1000 };
}
/** 今天、这周、一共。早上四点换天。只算，不改 box */
export function summary(box: TimeBox, now: number): Summary {
  const today = dayNo(now), monday = today - ((today + 3) % 7), on = (d: number) => sum([box.days[d] ?? {}]);
  const week = Array.from({ length: 7 }, (_, i) => ({ day: monday + i, ...on(monday + i) }));
  return { today: on(today), week, days: week.filter((d) => d.all >= ENOUGH).length, total: sum(Object.values(box.days)) };
}
