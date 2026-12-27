/** 「添加到主屏幕」的步骤：iPhone、iPad 上有记录的，先备份、最后恢复；没记录的、安卓浏览器里的不提 */
import { expect, it } from 'vitest';
import type { Way } from '../install';
import { install } from './install';
import { settings } from './settings';

const IOS: Way[] = ['safari', 'share', 'browser'], PADS = ['iPhone', 'iPad'] as const;
const moves = (xs: string[]) => [xs[0].includes(`「${settings.save}」`), xs.at(-1)!.includes(`「${settings.restore}」`)];

it('iPhone、iPad 上有记录的：头一步备份，最后一步恢复，按钮的名字跟设置里的一样；没记录的不提', () => {
  for (const w of IOS) for (const d of PADS) {
    expect(moves(install.steps(w, d, true)), w).toEqual([true, true]);
    expect(install.steps(w, d, false).join(), w).not.toMatch(/备份/);
  }
});
it('安卓：同一个浏览器里是同一份记录，不提备份；从微信、LINE 换到浏览器是另一份，要提', () => {
  for (const w of ['prompt', 'menu'] as const) expect(install.steps(w, null, true)).toEqual(install.steps(w, null, false));
  expect(moves(install.steps('browser', null, true))).toEqual([true, true]);
});
it('iPhone、iPad 上一律先去 Safari，安卓不提 Safari', () => {
  for (const d of PADS) for (const x of [install.about('browser', d), install.steps('browser', d, false).join()]) expect(x).toContain('Safari');
  expect([install.about('browser', 'iPhone'), install.about('browser', null)]).toEqual(['先用 Safari 打开，再添加。', '先用浏览器打开，再添加。']);
  expect(install.about('browser', null) + install.steps('browser', null, true).join()).not.toContain('Safari');
});
it('一周不打开会清除，只对 iPhone、iPad 说；安卓不吓人', () => {
  for (const w of ['safari', 'share'] as const) for (const d of PADS) expect(install.about(w, d)).toBe(`一周不打开，${d} 会清除学习记录。添加后就不会了。`);
  for (const w of ['browser', 'prompt', 'menu'] as const) expect(install.about(w, null)).not.toMatch(/清除|丢/);
});
it('只有点一下就能装的写「添加」', () => {
  expect([...IOS, 'menu' as const].map(install.go)).toEqual(Array(4).fill('查看步骤'));
  expect(install.go('prompt')).toBe('添加');
});
