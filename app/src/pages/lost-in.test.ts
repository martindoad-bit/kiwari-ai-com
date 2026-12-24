import { expect, it } from 'vitest';
import { emptyLearn } from '../store/shape';
import { answer, lost } from '../review';
import { lostIn } from './lost-in';

const DAY = 86400000, NOW = new Date(2026, 11, 24, 12).getTime();
it('没听懂的在哪段、第几句；同一段有几句的，算最前面那句；后来听懂了的不算', () => {
  let l = lost(lost(lost(emptyLearn(), '1.1-01', 0, NOW), '2.2-01', 3, NOW), '2.2-01', 1, NOW);
  expect([...lostIn(l)].sort()).toEqual([['1.1-01', 0], ['2.2-01', 1]]);
  const key = Object.keys(l.cards).find((k) => k.startsWith('q:1.1'))!; expect(key).toBeTruthy();
  l = answer(l, key, { ok: true, how: 'pick', pace: 'normal' }, NOW + DAY); expect(lostIn(l).has('1.1-01')).toBe(false);
  // 当天补上了的，也摘掉；整段接下来了，也是
  const same = answer(lost(emptyLearn(), '2.2-01', 3, NOW), 'm:2.2-01/3', { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW); expect(lostIn(same).size).toBe(0); const lone = lost(emptyLearn(), '2.2-01', 3, NOW); expect(lostIn(lone).get('2.2-01')).toBe(3);
  expect(lostIn(answer(lone, 'c:2.2-01', { ok: true, how: 'self', kind: 'talk', pace: 'normal' }, NOW + DAY)).size).toBe(0);
});
it('只是练过、收藏过的，不算', () => { expect(lostIn(answer(emptyLearn(), 'q:1.1-Q1', { ok: false, how: 'pick', pace: 'normal' }, NOW)).size).toBe(0); });
