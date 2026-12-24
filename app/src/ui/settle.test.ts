import { expect, it } from 'vitest';
import { settled, SETTLE } from './settle';

it('换了以后 0.4 秒里落下的手指不算；换之前就按着的也不算', () => {
  expect([-1, 900, 1000, 1100, 1000 + SETTLE - 1].map((down) => settled(1000, down))).toEqual([false, false, false, false, false]);
  expect(settled(1000, 1000 + SETTLE)).toBe(true);
});
