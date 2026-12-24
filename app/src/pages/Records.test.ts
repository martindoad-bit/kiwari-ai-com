import { expect, it } from 'vitest';
import { heardClips } from '../engine';
import { emptyLearn } from '../store/shape';
import { byDay } from './Records';

const NOW = new Date(2026, 11, 24, 21).getTime(), HOUR = 3600000;
it('按最近一次听的那天分，新的在前；没留下日子的放最后；凌晨还算前一天', () => {
  const l = emptyLearn();
  l.clips = { '5.3-01': { heard: 1, at: NOW }, '5.L1': { heard: 2, at: NOW - HOUR }, '1.1-01': { heard: 1, at: 0 }, '1.1-02': { heard: 1, at: NOW - 18 * HOUR }, '1.1-04': { heard: 1, at: NOW - 25 * HOUR }, '1.1-03': { heard: 0, at: 0, passed: NOW }, '9.9-99': { heard: 1, at: NOW } };
  const days = byDay(l, heardClips(l));
  expect(days.map((d) => d.ids)).toEqual([['5.3-01', '5.L1'], ['1.1-02', '1.1-04'], ['1.1-01']]);
  expect(days.at(-1)!.day).toBe(0);
});
