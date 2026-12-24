import { expect, it } from 'vitest';
import { emptyLearn } from '../store/shape';
import { halfOf } from './half';

it('没听完的：以前每段记的、现在每件事记的，合在一起，同一段只列一次；听完了的、停在第一句的不算', () => {
  const l = emptyLearn();
  l.clips = { '5.3-01': { heard: 0, at: 0, stop: 3, stopAt: 10 }, '1.1-02': { heard: 1, at: 50 }, '9.9-99': { heard: 0, at: 0, stop: 2, stopAt: 99 } };
  l.stays = { '1.1': { clip: '1.1-01', line: 2, at: 30 }, '5.3': { clip: '5.3-01', line: 5, at: 20 }, '2.1': { clip: '2.1-01', line: 0, at: 90 }, s1: { clip: '1.1-02', line: 1, at: 40 } };
  expect(halfOf(l)).toEqual([{ clip: '1.1-01', line: 2, at: 30 }, { clip: '5.3-01', line: 5, at: 20 }]);
});
