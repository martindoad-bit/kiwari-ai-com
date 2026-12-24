import { expect, it } from 'vitest';
import type { Filter } from '../types';
import { groupName, sameFilter } from './find-kit';

const f = (places: string[], x: Partial<Filter> = {}): Filter => ({ places, levels: [4], fresh: false, order: 'mix', ...x });
it('存下的一组自己起名字：写在哪儿、哪种难度', () => {
  expect(groupName(f(['14', '7', '13']))).toBe('公司、会议室、总机 · 实战');
  expect(groupName(f(['5'], { levels: [1, 'long'], fresh: true }))).toBe('诊所 · 基础、长对话 · 没听过的');
  expect(groupName(f(['1.7', '14'], { levels: [] }))).toBe('退换货、总机');
  expect(groupName(f([]))).toBe('全部地方 · 实战');
  expect(groupName(f(['1', '2', '3', '4']))).toBe('4 个地方 · 实战');
  expect(groupName(f(['7.1', '7.2', '7.3', '14.1']))).toBe('公司、总机里的 4 件事 · 实战');
  // 存进记录时最多 40 个字，再长会对不上
  expect(groupName(f(['7.1', '7.2', '7.3'], { levels: [1, 2, 3, 4, 'long'], fresh: true })).length).toBeLessThanOrEqual(40);
});
it('先后不一样，也是同一组', () => { expect(sameFilter(f(['7', '14']), f(['14', '7']))).toBe(true); expect(sameFilter(f(['7']), f(['7'], { fresh: true }))).toBe(false); });
