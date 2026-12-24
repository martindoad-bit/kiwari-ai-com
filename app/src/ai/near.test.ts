import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SearchRow } from '../content';
import { nearIndex, varied } from './near';

const rows = (JSON.parse(fs.readFileSync('site/content/search.json', 'utf8')) as SearchRow[]).filter(([id]) => /-say$|\/r$|-\d\d$/.test(id)), near = nearIndex(rows);
const zh = (q: string, n = 3) => near.find(q, n).map((x) => x.row[3]);
describe('打一句中文，找意思相近的现成说法', () => {
  it('一模一样的在最前面，客套话有没有都行', () => { expect(zh('我想取消预约')[0]).toBe('我想取消预约。'); expect(zh('不好意思，我想退货')[0]).toBe('我想退货。'); expect(zh('厕所在哪')[0]).toContain('厕所在哪'); });
  it('写法差一点也找得到', () => { expect(zh('能便宜点吗')).toContain('能再便宜一点吗？'); expect(zh('我点的菜还没来').join()).toContain('还没来'); });
  it('意思反过来的、只撞了几个字的，不给', () => { expect(zh('不要袋子').some((x) => /要袋子/.test(x) && !/不/.test(x))).toBe(false); expect(zh('今天有点累')).toEqual([]); expect(zh('好')).toEqual([]); });
  it('差不多的只留一句', () => { const xs = near.find('我想取消预约', 14).map((x) => x.row); expect(varied(xs, 3).length).toBeLessThan(xs.length); expect(varied(xs, 3)[0]).toEqual(xs[0]); });
});
