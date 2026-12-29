import { expect, it } from 'vitest';
import { DAY, dayNo } from '../engine/day';
import type { Base } from '../store/base';
import { saidTopic } from './words';

const NOW = new Date(2027, 0, 5, 20).getTime(), T = dayNo(NOW), on = (d: number) => NOW + d * DAY;
/** 原样冻上：哪个函数偷偷改了手上那份，当场报错 */
const ice = <V,>(x: V): V => { if (typeof x === 'object' && x) { Object.values(x).forEach(ice); Object.freeze(x); } return x; };
/** 记录里已经有别的东西 */
const had = (): Base => ice({ words: { a1: { ear: { step: 0, due: T + 1, tried: [] } } }, says: {}, lessons: { '1-01': T }, topics: {} });

it('说过三句的话题：记最近一回是哪天；一天说几遍，还是原来那份，不用再存；别的不动', () => {
  const a = ice(saidTopic(had(), 'eat', NOW)); expect(a).toEqual({ ...had(), topics: { eat: T } }); expect(saidTopic(a, 'eat', NOW)).toBe(a); expect(a).not.toHaveProperty('at');
  const b = ice(saidTopic(saidTopic(a, 'rain', NOW), 'eat', on(3))); expect(b).toEqual({ ...had(), topics: { eat: T + 3, rain: T } });
});
