import { common } from '../copy';

/** 「今天」「昨天」「前天」「5 天前」，再早写日期。day、today 都是第几天（早上 4 点换天） */
export function dayLabel(day: number, today: number): string {
  const n = today - day, d = new Date(day * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, x = d.getUTCDate();
  if (n <= 0) return common.day.today;
  if (n <= 7) return n === 1 ? common.day.yesterday : common.day.ago(n);
  return y === new Date(today * 86400000).getUTCFullYear() ? common.day.date(m, x) : common.day.dateYear(y, m, x);
}
