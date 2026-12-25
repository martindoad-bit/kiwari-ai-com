/** 「我的」页有哪几行：图鉴一直在最上面、去 /atlas；开关（src/flags.ts）关了没有这一行，别的行照旧。真画一遍页面，看画出来的链接 */
import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { common } from '../copy';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import Me from './Me';

/** 测试里拨的：图鉴的开关、谁的记录、这台设备存不存得了。开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true, learn: null as unknown, can: false }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; } } }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useCanSave: () => set.can }));

const { names } = common, NOW = new Date(2026, 11, 24, 21).getTime(), DAY = 86400000;
/** 全新的人；听过几段、熟了一件事的人 */
const fresh = (): Learn => emptyLearn();
const used = (): Learn => ({ ...emptyLearn(), clips: { '1.1-01': { heard: 2, at: NOW }, '4.1-01': { heard: 1, at: NOW - DAY } }, done: { '1.1': NOW - DAY } });
/** 画出来的每一行，从上到下：去哪、小图、名字、带不带小字 */
const rows = (learn: Learn, can = false) => {
  set.learn = learn; set.can = can;
  const html = renderToStaticMarkup(createElement(Me)), box = /<nav class="box">(.*?)<\/nav>/s.exec(html)?.[1] ?? '';
  return [...box.matchAll(/<a class="li" href="#([^"]*)">(.*?)<\/a>/gs)].map(([, to, inside]) => ({ to, icon: /<img class="pix" src="\.\/art\/i-([^"]*)\.webp"/.exec(inside)?.[1], name: /<b>([^<]*)<\/b>/.exec(inside)?.[1], sub: inside.includes('<small>') }));
};
const tos = (learn: Learn, can = false) => rows(learn, can).map((r) => r.to);
beforeEach(() => { set.atlas = true; });

it('开关开着：图鉴在最上面，去 /atlas，叫文案里那个名字，不带小字；全新的人也有', () => {
  for (const learn of [fresh(), used()]) expect(rows(learn)[0]).toMatchObject({ to: '/atlas', name: names.atlas, sub: false });
  expect(tos(fresh())).toEqual(['/atlas', '/settings']);
  expect(tos(used(), true)).toEqual(['/atlas', '/known', '/records', '/downloads', '/settings']);
});

it('开关关了：没有图鉴这一行，别的行跟开着的时候一样', () => {
  for (const [learn, can] of [[fresh(), false], [used(), false], [used(), true]] as const) {
    set.atlas = true; const on = rows(learn, can);
    set.atlas = false; const off = rows(learn, can);
    expect(off.map((r) => r.to)).not.toContain('/atlas');
    expect(off).toEqual(on.slice(1));
  }
  expect(tos(fresh())).toEqual(['/settings']);
});

it('每一行的小图是画里现成的一张，一页里不重样', () => {
  const all = rows(used(), true);
  expect(all).toHaveLength(5);
  for (const r of all) expect(existsSync(new URL(`../../site/art/i-${r.icon}.webp`, import.meta.url)), r.to).toBe(true);
  expect(new Set(all.map((r) => r.icon)).size).toBe(all.length);
});
