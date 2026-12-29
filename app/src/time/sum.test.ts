import { describe, expect, it } from 'vitest';
import type { TimeBox } from '../store';
import { summary } from './sum';

/** 2026 年 12 月 20 日是周日，21 日是周一 */
const at = (d: number, h = 12, m = 0) => new Date(2026, 11, d, h, m).getTime(), SUN = 20807, MON = 20808;
const box = (days: TimeBox['days']): TimeBox => ({ me: 'a', days });

describe('加起来', () => {
  it('今天三样各多少；几台设备、以前听的，都相加', () => {
    const s = summary(box({ [MON]: { a: { hear: 100, quiz: 30.5 }, b: { hear: 20, say: 5 }, 'a-old': { hear: 1 } }, [SUN]: { a: { say: 7 } } }), at(21));
    expect(s.today).toEqual({ hear: 121, say: 5, quiz: 30.5, all: 156.5 }); expect(s.total).toEqual({ hear: 121, say: 12, quiz: 30.5, all: 163.5 });
  });
  it('这周七天，周一开头；周日还是这一周，上周的不算进来', () => {
    const b = box({ [MON - 1]: { a: { quiz: 500 } }, [MON]: { a: { quiz: 60 } }, [MON + 2]: { a: { hear: 90 } }, [MON + 6]: { a: { say: 70 } } });
    for (const d of [21, 24, 27]) { const s = summary(b, at(d)); expect(s.week.map((x) => [x.day - MON, x.all])).toEqual([[0, 60], [1, 0], [2, 90], [3, 0], [4, 0], [5, 0], [6, 70]]); expect(s.days).toBe(3); expect(s.total.all).toBe(720); }
    expect(summary(b, at(20)).week.at(-1)).toMatchObject({ day: SUN, all: 500 });
  });
  it('早上四点换天、换周：周一凌晨三点还是上周日', () => {
    const b = box({ [SUN]: { a: { quiz: 80 } }, [MON]: { a: { quiz: 90 } } }); expect(summary(b, at(21, 3, 59))).toMatchObject({ today: { all: 80 }, days: 1 }); expect(summary(b, at(21, 4))).toMatchObject({ today: { all: 90 }, days: 1 }); expect(summary(b, at(21, 4)).week[0].day).toBe(MON);
  });
  it('满一分钟才算一天：几样、几台凑起来满的也算；差一点的不算', () => {
    const b = box({ [MON]: { a: { quiz: 59.999 } }, [MON + 1]: { a: { quiz: 20, say: 20 }, b: { hear: 20 } }, [MON + 2]: { a: { hear: 59.7, quiz: 0.1, say: 0.2 } } }); expect(summary(b, at(23)).days).toBe(2);
  });
  it('什么都没有：都是 0', () => { const s = summary(box({}), at(21)); expect(s).toMatchObject({ today: { all: 0 }, days: 0, total: { all: 0 } }); expect(s.week).toHaveLength(7); });
});
