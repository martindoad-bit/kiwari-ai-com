import { expect, it } from 'vitest';
import { SCENES } from '../content';
import { DAY, dayNo } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { answer, askKey, lost } from './cards';
import { pass, unitState } from './group';
import { bloomsOf, homeHint } from './home';

const T = new Date(2026, 11, 1, 12).getTime(), at = (d: number) => T + d * DAY;
const pick = (l: Learn, id: string, d: number, v: number, ok = true) => answer(l, askKey(id), { ok, how: 'pick', v, pace: 'normal' }, at(d));
/** 结账六问的花都开了（第 4 天），怎么算开了归 cards.ts 管，这里直接摆上 */
const known = (): Learn => ({ ...['1', '2', '3', '4', '5', '6'].reduce((x, q) => pick(pick(x, `1.1-Q${q}`, 0, 0), `1.1-Q${q}`, 4, 1), emptyLearn()), blooms: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`1.1-Q${n}`, dayNo(at(4))])) });

it('哪件事能试 5 句了：六成的问开了花才有；没网、放不出来的不提；熟了就不提；试过没过的隔七天', () => {
  const l = known(), unit = { to: 'try', unit: '1.1' }; expect(unitState(l, '1.1', at(12)).tryNow).toBe(true); expect(homeHint(emptyLearn(), at(0))).toBeNull(); expect([12, 13].map((d) => homeHint(l, at(d)))).toEqual([unit, unit]);
  expect(homeHint(l, at(12), () => false)).toBeNull(); expect(homeHint(pass(l, '1.1', at(12)), at(12))).toBeNull(); expect([12, 15, 18, 19].map((d) => homeHint({ ...l, tries: { '1.1': at(12) } }, at(d)))).toEqual([null, null, null, unit]);
  // 只看花和听过的，不看卡：首页给的是空的 cards
  expect(homeHint({ ...l, cards: {} }, at(12))).toEqual(unit); expect(homeHint(lost(emptyLearn(), '1.1-01', 0, at(0)), at(1))).toBeNull();
});
it('名牌上的花：有会了的问落一朵，有熟了的事一枝，件件都熟了两枝', () => {
  const l = known(), all = SCENES.find((s) => s.no === 15)!.units;
  expect(bloomsOf(emptyLearn())).toEqual({}); expect(bloomsOf(pick(emptyLearn(), '1.1-Q1', 0, 0))).toEqual({});
  expect(bloomsOf(l)).toEqual({ 1: 'petal' });
  expect(bloomsOf(all.reduce((x, u) => pass(x, u, at(20)), pass(l, '1.1', at(12))))).toEqual({ 1: 'bloom', 15: 'full' });
});
