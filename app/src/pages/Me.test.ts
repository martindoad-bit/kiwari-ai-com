/** 图鉴入口归外壳。「我的」只展示添加到主屏幕、个人记录、设备支持的下载和设置。 */
import { existsSync } from 'node:fs';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { common, settings } from '../copy';
import { install } from '../copy/install';
import type { Way } from '../install';
import type { Base } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import Me from './Me';
import Settings from './Settings';

/** 测试里拨的：图鉴的开关、谁的记录、课程学到哪了、这台设备存不存得了、怎么添加到主屏幕（null 是不用加）。开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true, learn: null as unknown, base: { words: {}, says: {}, lessons: {}, topics: {} } as Base, can: false, way: null as Way | null }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; } } }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useBase: () => set.base, useLost: () => false }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useCanSave: () => set.can }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: set.way, device: set.way ? 'iPhone' : null, closed: true }) }));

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
const NONE: Base = { words: {}, says: {}, lessons: {}, topics: {} };
beforeEach(() => { set.atlas = true; set.way = null; set.base = NONE; });

it('图鉴独立后，「我的」不再重复放入口。个人记录、下载和设置保持原来的条件和顺序', () => {
  expect(tos(fresh())).toEqual(['/settings']);
  expect(tos(fresh(), true)).toEqual(['/downloads', '/settings']);
  expect(tos(used())).toEqual(['/known', '/records', '/settings']);
  expect(tos(used(), true)).toEqual(['/known', '/records', '/downloads', '/settings']);
  expect(rows(used(), true).map((r) => r.name)).toEqual([names.known, names.records, names.download, names.settings]);
  expect(rows(used())[0].sub).toBe(true);
});

it('图鉴开关不影响「我的」，有无记录都不出现图鉴入口', () => {
  for (const learn of [fresh(), used()]) for (const can of [false, true]) {
    set.atlas = true; const on = rows(learn, can);
    set.atlas = false; const off = rows(learn, can);
    expect(on.map((r) => r.to)).not.toContain('/atlas');
    expect(off).toEqual(on);
  }
});

it('每一行的小图是画里现成的一张，一页里不重样', () => {
  const all = rows(used(), true);
  expect(all).toHaveLength(4);
  for (const r of all) expect(existsSync(new URL(`../../site/art/i-${r.icon}.webp`, import.meta.url)), r.to).toBe(true);
  expect(new Set(all.map((r) => r.icon)).size).toBe(all.length);
});

it('「添加到主屏幕」在第一行，关过首页的卡片也在；不用加的时候不出。设置里没有这一行', () => {
  const draw = (page: () => ReactNode) => renderToStaticMarkup(createElement(page)), first = /<nav class="box"><button type="button" class="li">.*?<b>([^<]*)<\/b>/s;
  for (const learn of [fresh(), used()]) {
    set.learn = learn; set.way = null;
    expect(draw(Me)).not.toContain(install.title);
    const before = rows(learn);
    set.way = 'safari';
    expect(first.exec(draw(Me))?.[1]).toBe(install.title);
    expect(rows(learn), '别的行不变').toEqual(before);
    const st = draw(Settings);
    expect(st).toContain(settings.backup); expect(st).not.toContain(install.title);
  }
});

it('设置：什么都没有，备份按不了，也不出「清除」；只有课程的记录也算有，哪一样都算', () => {
  const look = (learn: Learn, base: Base) => {
    set.learn = learn; set.base = base;
    const html = renderToStaticMarkup(createElement(Settings)), save = [...html.matchAll(/<button[^>]*>(?:(?!<\/button>).)*<\/button>/gs)].map((m) => m[0]).find((b) => b.endsWith(`${settings.save}</button>`))!;
    return { save: !/^<button[^>]* disabled/.test(save), clear: html.includes(settings.clear) };
  };
  expect(look(fresh(), NONE)).toEqual({ save: false, clear: false });
  expect(look(used(), NONE)).toEqual({ save: true, clear: true });
  for (const base of [{ ...NONE, words: { 袋: { sift: { yes: true, day: 1 } } } }, { ...NONE, says: { '1-03/2': { step: 0, due: 1, tried: [] } } }, { ...NONE, lessons: { '1-01': 1 } }, { ...NONE, topics: { food: 1 } }]) expect(look(fresh(), base), JSON.stringify(base)).toEqual({ save: true, clear: true });
});
