/** 「今天」「昨天」「两天前」「5 天前」，7 天以前写日期：「12 月 3 日」 */
export function dayText(at: number, now = Date.now()): string {
  const d = new Date(at); const n = new Date(now);
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  if (days <= 0) return '今天';
  if (days <= 7) return days === 1 ? '昨天' : days === 2 ? '两天前' : `${days} 天前`;
  return `${d.getFullYear() !== n.getFullYear() ? `${d.getFullYear()} 年 ` : ''}${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
/** 练习的日子：一天从早上 4 点算起，和引擎一样。夜里两点练的，还算前一天 */
const NIGHT = 4 * 3600000;
export const practiceDay = (at: number, now = Date.now()) => dayText(at - NIGHT, now - NIGHT);
