/** 下载页：单词和句子一行，一个地方一行，写多大、有进度、能停、能删，点名字去那儿 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { records } from '../copy';
import { sizeOf, WORDS, type Saved } from '../offline';
import { signOf } from '../world';
import Downloads from './Downloads';

/** 测试里拨的：有没有网、单词和句子、几个地方存得怎么样、整个存好了的有哪几处 */
const NONE: Saved = { at: 'none', clips: 0, all: 60 };
const set = vi.hoisted(() => ({ online: true, words: null as unknown, places: [] as unknown[], whole: [] as string[], loose: [] as string[] }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useCanSave: () => true, useSaved: () => set.whole, useShelf: () => ({ words: set.words, places: set.places, loose: set.loose }) }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online }));
const two = (one: Saved) => [{ place: '1', saved: NONE }, { place: '5', saved: one }];
beforeEach(() => { Object.assign(set, { online: true, words: NONE, places: two(NONE), whole: [], loose: [] }); });

const { save } = records, name = signOf(5), size = save.size(sizeOf(['5']).kb);
const page = () => renderToStaticMarkup(createElement(Downloads)), rows = () => page().split('<div class="li dl">').slice(1), mine = () => rows().find((r) => r.includes(`<b><span class="cn">${name}</span></b>`));

it('没下的：写着多大，点了就下', () => {
  expect(rows()).toHaveLength(3);
  expect(mine()).toContain(`aria-label="${save.get(name)}"`); expect(mine()).toContain(size); expect(mine()).not.toContain('progressbar'); expect(mine()).not.toContain(save.dropOf(name));
});
it('下着的：有进度，再点是停。停在一半：进度还在，能接着下，也能删', () => {
  set.places = two({ at: 'busy', clips: 20, all: 60 });
  expect(mine()).toContain(`aria-label="${save.stopOf(name)}"`); expect(mine()).toMatch(/role="progressbar"[^>]*aria-valuenow="20" aria-valuemax="60"/); expect(mine()).not.toContain(save.dropOf(name));
  set.places = two({ at: 'some', clips: 20, all: 60, own: true });
  expect(mine()).toContain(`aria-label="${save.get(name)}"`); expect(mine()).toContain('progressbar'); expect(mine()).toContain(save.dropOf(name));
});
it('下好了的：点名字去那儿，能删，排在没下的前面', () => {
  set.places = two({ at: 'done', clips: 60, all: 60, own: true }); set.whole = ['5'];
  expect(rows()[0]).toBe(mine()); expect(mine()).toContain('href="#/scene/5"'); expect(mine()).toContain(size); expect(mine()).toContain(save.dropOf(name));
});
it('下好以后内容换了一版：写「有更新」，不写没下', () => {
  set.places = two({ at: 'some', clips: 60, all: 60, own: true }); set.whole = ['5'];
  expect(mine()).toContain(save.newer); expect(mine()).toContain(`aria-label="${save.get(name)}"`);
});
it('没网：下好了才列；没下的不列，也不说有。以前挑着存的几段照样在', () => {
  set.online = false; expect(rows()).toHaveLength(0); expect(page()).toContain(save.nothing);
  set.places = two({ at: 'done', clips: 60, all: 60, own: true }); set.whole = ['5'];
  expect(rows()).toHaveLength(1); expect(mine()).toContain('href="#/scene/5"'); expect(page()).not.toContain(save.nothing);
  set.places = two(NONE); set.whole = []; set.loose = ['1.1-01'];
  expect(rows()).toHaveLength(1); expect(page()).toContain(save.loose); expect(page()).not.toContain(save.nothing);
});
it('单词和句子：没下的在最上面，写多大；下好了点名字去单词；停在一半能接着下、能删；没网、没下全的不列', () => {
  const its = () => rows().find((r) => r.includes(save.words))!; expect(rows()[0]).toBe(its()); expect(its()).toContain(save.size(sizeOf([WORDS]).kb)); expect(its()).toContain(`aria-label="${save.get(save.words)}"`);
  set.words = { at: 'some', clips: 90, all: 135, own: true }; expect(its()).toMatch(/aria-valuenow="90" aria-valuemax="135"/); expect(its()).toContain(save.dropOf(save.words)); set.online = false; expect(its()).toBeUndefined();
  set.words = { at: 'done', clips: 135, all: 135, own: true }; set.whole = [WORDS]; expect(its()).toContain('href="#/words"');
});
