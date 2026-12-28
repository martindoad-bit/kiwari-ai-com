/** 下载页的「课程」一行：跟地方一样写多大、有进度、能停、能删，点名字去课程。 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { common, records } from '../copy';
import { COURSE, sizeOf, type Saved } from '../offline';
import Downloads from './Downloads';

/** 测试里拨的：课程的开关、有没有网、课程和地方存得怎么样、整个存好了的有哪几处 */
const NONE: Saved = { at: 'none', clips: 0, all: 183 };
const set = vi.hoisted(() => ({ basics: true, online: true, course: null as unknown, places: [] as unknown[], whole: [] as string[] }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get basics() { return set.basics; } } }; });
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useCanSave: () => true, useSaved: () => set.whole, useShelf: () => ({ places: set.places, course: set.course, loose: [] }) }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online }));
beforeEach(() => { Object.assign(set, { basics: true, online: true, course: NONE, places: [{ place: '1', saved: NONE }, { place: '5', saved: NONE }], whole: [] }); });

const { save } = records, name = common.names.basics, size = save.size(sizeOf([COURSE]).kb);
const page = () => renderToStaticMarkup(createElement(Downloads)), rows = () => page().split('<div class="li dl">').slice(1), mine = () => rows().find((r) => r.includes(`<b><span class="cn">${name}</span></b>`));

it('没下的：在最上面，写着多大，点了就下', () => {
  expect(rows()).toHaveLength(3); expect(rows()[0]).toBe(mine());
  expect(mine()).toContain(`aria-label="${save.get(name)}"`); expect(mine()).toContain(size); expect(mine()).not.toContain('progressbar'); expect(mine()).not.toContain(save.dropOf(name));
});
it('下着的：有进度，再点是停。停在一半：进度还在，能接着下，也能删', () => {
  set.course = { at: 'busy', clips: 61, all: 183 };
  expect(mine()).toContain(`aria-label="${save.stopOf(name)}"`); expect(mine()).toMatch(/role="progressbar"[^>]*aria-valuenow="61" aria-valuemax="183"/); expect(mine()).not.toContain(save.dropOf(name));
  set.course = { at: 'some', clips: 61, all: 183, own: true };
  expect(mine()).toContain(`aria-label="${save.get(name)}"`); expect(mine()).toContain('progressbar'); expect(mine()).toContain(save.dropOf(name));
});
it('下好了的：点名字去课程，能删，排在没下的前面；后来下好的地方也在前面', () => {
  set.course = { at: 'done', clips: 183, all: 183, own: true }; set.whole = [COURSE];
  expect(rows()[0]).toBe(mine()); expect(mine()).toContain('href="#/basics"'); expect(mine()).toContain(size); expect(mine()).toContain(save.dropOf(name));
  set.course = NONE; set.places = [{ place: '1', saved: NONE }, { place: '5', saved: { at: 'done', clips: 9, all: 9, own: true } }]; set.whole = ['5'];
  expect(rows()[0]).toContain('href="#/scene/5"'); expect(rows()[1]).toBe(mine());
});
it('下好以后内容换了一版：写「有更新」，不写没下', () => {
  set.course = { at: 'some', clips: 183, all: 183, own: true }; set.whole = [COURSE];
  expect(mine()).toContain(save.newer); expect(mine()).toContain(`aria-label="${save.get(name)}"`);
});
it('没网：下好了才列；没下的不列，也不说有', () => {
  set.online = false; expect(rows()).toHaveLength(0); expect(page()).toContain(save.nothing);
  set.course = { at: 'done', clips: 183, all: 183, own: true }; set.whole = [COURSE];
  expect(rows()).toHaveLength(1); expect(mine()).toContain('href="#/basics"'); expect(page()).not.toContain(save.nothing);
});
it('课程的开关关了：没有这一行，地方照旧', () => { set.basics = false; expect(mine()).toBeUndefined(); expect(rows()).toHaveLength(2); });
