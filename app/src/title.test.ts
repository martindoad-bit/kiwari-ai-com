import { expect, it } from 'vitest';
import { titleOf } from './title';

it('标签页的名字跟着页面变', () => {
  expect(titleOf('/', '1.1')).toBe('Kiwari · 生活日语');
  expect(titleOf('/unit/1.1', null)).toBe('便利店和超市结账 · Kiwari');
  expect(titleOf('/unit/1.1/phrases?at=1.1-Q1%2F3', null)).toBe('常用说法：便利店和超市结账 · Kiwari');
  expect(titleOf('/go', '1.1')).toBe('便利店和超市结账 · Kiwari');
  expect(titleOf('/scene/1', null)).toBe('买东西 · Kiwari');
  expect(titleOf('/scenes', null)).toBe('场景 · Kiwari');
  expect(titleOf('/scenes?q=%E9%A2%84%E7%BA%A6', null)).toBe('搜索「预约」 · Kiwari');
  expect(titleOf('/saved?practice=saved', null)).toBe('收藏 · Kiwari');
});
it('单独听一段时只写小节名，标题可能就是答案', () => { expect(titleOf('/play/1.1-01/3', null)).toBe('便利店和超市结账 · Kiwari'); });
it('打不开的地址写 App 的名字', () => { expect(titleOf('/unit/99.9', null)).toBe('Kiwari · 生活日语'); expect(titleOf('/abc', null)).toBe('Kiwari · 生活日语'); });
