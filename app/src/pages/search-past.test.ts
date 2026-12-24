import { expect, it } from 'vitest';
import { join } from './search-past';

const NOW = 1_000_000;
it('新的在前，一样的不列两遍；打着打着变长的，只留最后那个', () => {
  const a = join(join([], 'ふく', NOW), 'ふくろ', NOW + 2000);
  expect(a.map((p) => p.q)).toEqual(['ふくろ']);
  expect(join(a, '袋子', NOW + 5000).map((p) => p.q)).toEqual(['袋子', 'ふくろ']);
  expect(join(join(a, '袋子', NOW + 5000), 'ふくろ', NOW + 9000).map((p) => p.q)).toEqual(['ふくろ', '袋子']);
  // 过了一会儿再搜，是两回事
  expect(join(a, 'ふくろう', NOW + 600_000).map((p) => p.q)).toEqual(['ふくろう', 'ふくろ']);
});
