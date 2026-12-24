import { expect, it } from 'vitest';
import { titleOf } from './title';

it('标签页的名字跟着页面变', () => {
  expect(titleOf('/')).toBe('波波岛日语');
  expect(titleOf('/find?q=%E9%A2%84%E7%BA%A6')).toBe('找「预约」 · 波波岛');
  expect(titleOf('/scene/1')).toBe('便利店 · 波波岛');
  expect(titleOf('/unit/1.1')).toBe('便利店和超市结账 · 波波岛');
  expect(titleOf('/unit/1.1/phrases?at=1.1-Q1%2F3')).toBe('对方会怎么说：便利店和超市结账 · 波波岛');
  expect(titleOf('/unit/1.1/phrases?ask=say')).toBe('你要说的：便利店和超市结账 · 波波岛');
  expect(titleOf('/unit/1.1/quick')).toBe('一问一答：便利店和超市结账 · 波波岛');
  expect(titleOf('/unit/1.1/test')).toBe('做题：便利店和超市结账 · 波波岛');
  expect(titleOf('/unit/0.3/bank')).toBe('做题：价格 · 波波岛');
  expect(titleOf('/book')).toBe('手帐 · 波波岛');
  expect(titleOf('/records')).toBe('听过的 · 波波岛');
  expect(titleOf('/settings')).toBe('设置 · 波波岛');
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe('便利店和超市结账 · 波波岛');
  expect(titleOf('/tell/1.1-01')).toBe('讲一遍：便利店和超市结账 · 波波岛');
  expect(titleOf('/play/5.L1')).toBe('诊所 · 波波岛');
});
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/abc']) expect(titleOf(p)).toBe('波波岛日语'); });
