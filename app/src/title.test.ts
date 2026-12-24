import { expect, it } from 'vitest';
import { titleOf } from './title';

it('标签页的名字跟着页面变', () => {
  expect(titleOf('/')).toBe('Kiwari · 生活日语');
  expect(titleOf('/listen')).toBe('听 · Kiwari');
  expect(titleOf('/stream?from=notes')).toBe('泛听 · Kiwari');
  expect(titleOf('/scenes')).toBe('场景 · Kiwari');
  expect(titleOf('/scenes?q=%E9%A2%84%E7%BA%A6')).toBe('搜索「预约」 · Kiwari');
  expect(titleOf('/scene/1')).toBe('买东西 · Kiwari');
  expect(titleOf('/unit/1.1')).toBe('便利店和超市结账 · Kiwari');
  expect(titleOf('/unit/1.1/phrases?at=1.1-Q1%2F3')).toBe('常用句：便利店和超市结账 · Kiwari');
  expect(titleOf('/unit/1.1/quick')).toBe('一问一答：便利店和超市结账 · Kiwari');
  expect(titleOf('/unit/1.1/test')).toBe('做题：便利店和超市结账 · Kiwari');
  expect(titleOf('/unit/0.3/bank')).toBe('做题：价格 · Kiwari');
  expect(titleOf('/book')).toBe('学习本 · Kiwari');
  expect(titleOf('/records')).toBe('练习记录 · Kiwari');
  expect(titleOf('/settings')).toBe('设置 · Kiwari');
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe('便利店和超市结账 · Kiwari');
  expect(titleOf('/play/1.1-01/say')).toBe('复述：便利店和超市结账 · Kiwari');
  expect(titleOf('/play/5.L1')).toBe('看病 · Kiwari');
});
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/abc']) expect(titleOf(p)).toBe('Kiwari · 生活日语'); });
