import { beforeEach, expect, it, vi } from 'vitest';
import { common, title } from './copy';
import { signs } from './copy/place';
import { things } from './copy/things';
import { titleOf } from './title';

/** 图鉴的开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true }));
vi.mock('./flags', async (real) => { const m = await real<typeof import('./flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; } } }; });
beforeEach(() => { set.atlas = true; });

/** 期望的字全从 copy 里拿：这里只管「哪个地址用哪个名字」，文案改字不用改这里 */
const { names } = common;
/** 地方 · 事；两个一样的只写一遍（邮局） */
const at = (scene: number, unit: string) => { const [sign, name] = [signs[scene]!, things[unit]!]; return sign === name ? name : title.at(sign, name); };
const till = at(1, '1.1'), drug = at(17, '1.6'), post = at(18, '6.3');

it('标签页的名字跟着页面变', () => {
  for (const [path, name] of [
    ['/search?q=%E9%A2%84%E7%BA%A6', '预约'], ['/search', names.search], ['/scene/1', signs[1]!], ['/unit/1.1', till], ['/play', names.listen],
    ['/unit/6.3', post], ['/unit/11.6', at(16, '11.6')], ['/unit/1.6', drug], ['/unit/11.8', at(16, '11.8')], ['/scene/16', signs[16]!], ['/scene/11', signs[11]!], ['/play/6.3-02', post], ['/drill/1.6', title.of(names.drill, drug)],
    ['/ask/1.1-Q1', title.of(names.phrases, till)], ['/say/1.4', title.of(names.mine, at(1, '1.4'))], ['/drill/1.1?ask=1.1-Q1', title.of(names.drill, till)], ['/try/1.1', title.of(names.drill, till)], ['/unit/0.3/bank?of=*', title.of(names.drill, at(0, '0.3'))],
    ['/review', names.review], ['/review/go?more=1', names.review], ['/me', names.me], ['/atlas', names.atlas], ['/downloads', names.download], ['/records', names.heard], ['/settings', names.settings],
  ] as const) expect(titleOf(path), path).toBe(title.page(name));
  expect(titleOf('/')).toBe(title.home);
});
it('图鉴的开关关了：网址进不去，标题写 App 的名字；别的页照旧', () => {
  set.atlas = false;
  expect(titleOf('/atlas')).toBe(title.home);
  expect(titleOf('/me')).toBe(title.page(names.me));
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe(title.page(till));
  expect(titleOf('/tell/1.1-01')).toBe(title.page(title.of(names.retell, till)));
  expect(titleOf('/play/5.L1')).toBe(title.page(signs[5]!));
});
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/ask/99.9-Q1', '/ask', '/abc']) expect(titleOf(p)).toBe(title.home); });
