import { beforeEach, expect, it, vi } from 'vitest';
import { titleOf } from './title';

/** 图鉴的开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true }));
vi.mock('./flags', async (real) => { const m = await real<typeof import('./flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; } } }; });
beforeEach(() => { set.atlas = true; });

it('标签页的名字跟着页面变', () => {
  for (const [path, name] of [
    ['/search?q=%E9%A2%84%E7%BA%A6', '预约'], ['/search', '搜索'], ['/scene/1', '便利店'], ['/unit/1.1', '便利店 · 结账'], ['/play', '听'],
    ['/unit/6.3', '邮局'], ['/unit/11.6', '银行 · 开户'], ['/unit/1.6', '药店 · 买药'], ['/unit/11.8', '银行 · 改地址'], ['/scene/16', '银行'], ['/scene/11', '役所'], ['/play/6.3-02', '邮局'], ['/drill/1.6', '练一练：药店 · 买药'],
    ['/ask/1.1-Q1', '对方会怎么说：便利店 · 结账'], ['/say/1.4', '你要怎么说：便利店 · 问有没有货'], ['/drill/1.1?ask=1.1-Q1', '练一练：便利店 · 结账'], ['/try/1.1', '练一练：便利店 · 结账'], ['/unit/0.3/bank?of=*', '练一练：寺子屋 · 价格'],
    ['/review', '复习'], ['/review/go?more=1', '复习'], ['/me', '我的'], ['/atlas', '图鉴'], ['/downloads', '下载'], ['/records', '听过的'], ['/settings', '设置'],
  ]) expect(titleOf(path), path).toBe(`${name} · 波波岛`);
  expect(titleOf('/')).toBe('波波岛日语');
});
it('图鉴的开关关了：网址进不去，标题写 App 的名字；别的页照旧', () => {
  set.atlas = false;
  expect(titleOf('/atlas')).toBe('波波岛日语');
  expect(titleOf('/me')).toBe('我的 · 波波岛');
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe('便利店 · 结账 · 波波岛');
  expect(titleOf('/tell/1.1-01')).toBe('复述：便利店 · 结账 · 波波岛');
  expect(titleOf('/play/5.L1')).toBe('诊所 · 波波岛');
});
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/ask/99.9-Q1', '/ask', '/abc']) expect(titleOf(p)).toBe('波波岛日语'); });
