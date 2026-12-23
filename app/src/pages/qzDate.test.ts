import { expect, it } from 'vitest';
import { practiceDay } from './qzDate';

const at = (d: number, h: number) => new Date(2026, 11, d, h, 30).getTime();
it('练习的日子从早上 4 点算起：夜里练的算前一天', () => {
  expect(practiceDay(at(23, 2), at(23, 9))).toBe('昨天');
  expect(practiceDay(at(22, 23), at(23, 2))).toBe('今天');
  expect(practiceDay(at(23, 5), at(23, 9))).toBe('今天');
  expect(practiceDay(at(3, 3), at(23, 9))).toBe('12 月 2 日');
});
