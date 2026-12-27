import { expect, it } from 'vitest';
import { answer, lost } from '../review';
import { itemsIn } from '../review/list';
import { emptyLearn } from '../store/shape';
import { knownIn, wonIn } from './known-in';

const DAY = 86400000, NOW = new Date(2026, 11, 24, 12).getTime(), D = Math.floor((NOW - 4 * 3600000) / DAY);
it('按地方摆，最近开的地方、事、问在最前；没有人问话的事熟了也在；对不上的编号不要', () => {
  const l = emptyLearn(); l.blooms = { '2.1-Q1': D - 9, '1.1-Q1': D - 5, '1.1-Q2': D - 1, '1.4-Q1': D - 3, '99.9-Q1': D }; l.done = { '2.1': NOW - 2 * DAY, '0.3': NOW - 8 * DAY };
  const xs = knownIn(l);
  expect(xs.map((p) => [p.scene, p.units.map((u) => u.unit)])).toEqual([[1, ['1.1', '1.4']], [2, ['2.1']], [0, ['0.3']]]);
  expect(xs[0].units[0].asks.map((a) => a.id)).toEqual(['1.1-Q2', '1.1-Q1']); expect(xs[1].units[0].done).toBe(true); expect(xs[2].units[0].asks).toEqual([]);
  expect(knownIn(emptyLearn())).toEqual([]); expect(wonIn(emptyLearn())).toEqual([]);
});
const ear = { how: 'self' as const, kind: 'hear' as const, pace: 'normal' as const }, say = { ...ear, kind: 'say' as const };
it('以前没听懂、没说出来，换一天会了的：就是那一句，写会了的那天；不用等开花', () => {
  let l = lost(emptyLearn(), '1.1-01', 0, NOW); const k = 'q:1.1-Q1'; expect(wonIn(l)).toEqual([]);
  // 当天补对的不算
  l = answer(l, k, { ...ear, ok: true, at: '1.1-01/0' }, NOW); expect(wonIn(l)).toEqual([]);
  // 换了一种说法听懂的，说的不是那一句
  l = answer(l, k, { ...ear, how: 'pick', kind: 'intent', ok: true, v: 3 }, NOW + DAY); expect(wonIn(l)).toEqual([]);
  l = answer(l, k, { ...ear, ok: true, at: '1.1-01/0' }, NOW + 4 * DAY); expect(wonIn(l)).toEqual([{ at: '1.1-01/0', how: 'ear', day: D + 4 }]); expect(l.blooms).toEqual({});
  const r = 'm:1.4-say/0'; l = answer(answer(l, r, { ...say, ok: false }, NOW), r, { ...say, ok: true }, NOW + 5 * DAY); expect(wonIn(l)).toEqual([{ at: '1.4-say/0', how: 'say', day: D + 5 }, { at: '1.1-01/0', how: 'ear', day: D + 4 }]);
  // 后来又没听懂了，先不写
  expect(wonIn(lost(l, '1.1-01', 0, NOW + 9 * DAY)).map((x) => x.at)).toEqual(['1.4-say/0']);
});
it('从来没错过的，不写；听懂了、只是没答对的，写「以前没答对」，不说没听懂', () => {
  const pick = { how: 'pick' as const, pace: 'normal' as const }, go = (kind: 'reply' | 'intent') => answer(answer(emptyLearn(), 'q:1.1-Q1', { ...pick, kind, v: 4, ok: false }, NOW), 'q:1.1-Q1', { ...pick, kind, v: 4, ok: true }, NOW + DAY);
  expect(wonIn(answer(emptyLearn(), 'q:1.1-Q1', { ...pick, kind: 'intent', v: 4, ok: true }, NOW))).toEqual([]); expect(wonIn(go('reply'))).toEqual([{ at: '1.1-Q1/4', how: 'wrong', day: D + 1 }]); expect(wonIn(go('intent'))).toEqual([{ at: '1.1-Q1/4', how: 'ear', day: D + 1 }]);
});
it('说的那句：过的那次是自己说的，写说出来了；三句里选对的，写答对了；跟复习本当天的小签一个说法', () => {
  const k = 'm:1.4-say/0', go = (...xs: [ok: boolean, how: 'pick' | 'self', d: number][]) => xs.reduce((l, [ok, how, d]) => answer(l, k, { ...say, ok, how }, NOW + d * DAY), emptyLearn()), won = (l: ReturnType<typeof go>) => wonIn(l).map((x) => [x.how, x.day - D]), tag = (l: ReturnType<typeof go>, d: number) => itemsIn(l, NOW + d * DAY).map((x) => [x.missed, x.mended]);
  for (const [xs, how] of [[go([false, 'pick', 0], [true, 'pick', 1]), 'wrong'], [go([false, 'pick', 0], [true, 'self', 1]), 'say'], [go([false, 'self', 0], [true, 'self', 1]), 'say']] as const) { expect(won(xs)).toEqual([[how, 1]]); expect(tag(xs, 1)).toEqual([[how, true]]); }
  // 没说出来的，选对了还不算过；以后说出来了才进来
  expect(won(go([false, 'self', 0], [true, 'pick', 1]))).toEqual([]); expect(won(go([false, 'self', 0], [true, 'pick', 1], [true, 'self', 4]))).toEqual([['say', 4]]);
  // 过了以后又说出来：还是写过的那次
  expect(won(go([false, 'pick', 0], [true, 'pick', 1], [true, 'self', 4]))).toEqual([['wrong', 1]]);
});
