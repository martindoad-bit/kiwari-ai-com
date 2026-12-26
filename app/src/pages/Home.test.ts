/** 首页：方图一处不漏；大卡在每种记录下出什么 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENES } from '../content';
import { common, home } from '../copy';
import { headOf } from '../engine';
import { pileOf, queueOf } from '../play/list';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { mixOf, nameOf, pathOf } from '../world';
import { spotName } from '../world/Town';
import Home from './Home';
import { canPlay, cardOf, GROUPS, lineOf, TEMPLE } from './HomeCard';

/** 测试里拨的：谁的记录、有没有网、在放什么 */
const set = vi.hoisted(() => ({ learn: null as unknown, online: true, deck: null as unknown }));
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online, useSavedScenes: () => [] }));
vi.mock('../play/deck', async (real) => ({ ...(await real<typeof import('../play/deck')>()), useDeck: () => set.deck }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useSavedClips: () => new Set<string>() }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: null, device: null, closed: true }) }));

const { names } = common, T = Date.now(), none = { src: null, ids: [], at: 0, playing: false, before: null };
const easy = pileOf('1.1', 'easy'), hard = pileOf('1.1', 'hard');
const make = (o: Partial<Learn>): Learn => ({ ...emptyLearn(), ...o }), went = [{ scene: 1, unit: '1.1' }], heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: T }]));
const stay = (clip: string, at = T) => ({ clip, line: 1, at });
const FRESH = make({}), HALF = make({ recent: went, stays: { '1.1': stay(easy[2]) }, clips: heard(easy.slice(0, 2)) }), DONE = make({ recent: went, clips: heard(easy) });
const DRILLED = make({ recent: went, clips: heard(easy), cards: { 'q:1.1-Q1': { from: 'did', at: T, due: 0, tried: [{ day: 0, ok: true, how: 'pick', pace: 'normal' }] } } as unknown as Learn['cards'] });
const mixed = queueOf({ by: 'mix', scene: 2, level: 'easy' })[3], MIX = make({ recent: [{ scene: 2, unit: null }], stays: { s2: stay(mixed) } });
/** 只点进去、没听：定食屋去过，听过的还是便利店那件 */
const LOOKED = make({ ...HALF, recent: [{ scene: 2, unit: '2.1' }, ...went] });

const html = () => renderToStaticMarkup(createElement(Home));
beforeEach(() => { set.learn = FRESH; set.online = true; set.deck = none; });

describe('方图', () => {
  it('19 个地方每个正好一次，一组三个，寺子屋单独一条', () => {
    for (const g of GROUPS) { expect(g.places, g.id).toHaveLength(3); expect(home.groups[g.id]).toBeTruthy(); }
    expect(GROUPS.map((g) => g.id).sort()).toEqual(Object.keys(home.groups).sort());
    const all = [...GROUPS.flatMap((g) => g.places), TEMPLE]; expect(all).toHaveLength(19); expect([...all].sort((a, b) => a - b)).toEqual(SCENES.map((s) => s.no).sort((a, b) => a - b));
  });
  it('页面上也是：每处一个链接，去对的地方，读屏念得出名字', () => {
    const x = html(); for (const { no } of SCENES) { expect(x.split(`href="#${pathOf(no)}"`).length - 1, spotName(no)).toBe(1); expect(x).toContain(`aria-label="${spotName(no)}"`); }
    expect(x.match(/<h2/g)).toHaveLength(6);
  });
});

describe('大卡', () => {
  const see = (l: Learn) => { const c = cardOf(l, none); return [c.k, c.way, lineOf(c)]; }, s = (id: string) => headOf(id)!.s;
  it('六种记录下各出什么', () => {
    expect(see(FRESH)).toEqual(['1.1', 'start', home.first]);
    expect(see(HALF)).toEqual(['1.1', 'resume', s(easy[2])]); expect(s(easy[2])).toBeTruthy();
    expect(see(DONE)).toEqual(['1.1', 'drill', undefined]);
    expect(see(DRILLED)).toEqual(['1.1', 'again', undefined]);
    expect(see(MIX)).toEqual(['s2', 'resume', s(mixed)]);
    expect(see(LOOKED)).toEqual(['1.1', 'resume', s(easy[2])]);
    // 一段都没听过，只点进去看了看：还是头一次的样子
    expect(see(make({ recent: [{ scene: 2, unit: '2.1' }] }))).toEqual(['1.1', 'start', home.first]);
  });
  it('停在哪一段，只看拨着的那一堆；这一堆没停过，不写', () => {
    const l = { ...HALF, prefs: { ...HALF.prefs, level: 'hard' as const } }; expect(see(l)).toEqual(['1.1', 'resume', undefined]);
    expect(see({ ...l, stays: { ...l.stays, '1.1+': stay(hard[1]) } })).toEqual(['1.1', 'resume', s(hard[1])]);
  });
  it('正放着的就是它：继续听，点了回播放页；放着别的、停着、从播放页点出去听的，都不算', () => {
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const, ids = queueOf(src), v = { ...none, src, ids, at: 1, playing: true };
    for (const l of [HALF, DONE, DRILLED]) expect(cardOf(l, v)).toEqual({ k: '1.1', way: 'resume', clip: ids[1], here: true });
    expect(cardOf(HALF, { ...v, at: easy.length })).toMatchObject({ k: '1.1', here: false }); expect(cardOf(HALF, { ...v, playing: false }).here).toBe(false); expect(cardOf(HALF, { ...v, before: { src, ids, at: 0, line: 0 } }).here).toBe(false); expect(cardOf(MIX, v)).toMatchObject({ k: 's2', here: false });
  });
  it('页面上：名字、键对得上；正在放的时候也在', () => {
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const;
    for (const [l, name, go] of [[FRESH, nameOf('1.1'), names.start], [HALF, nameOf('1.1'), names.resume], [DONE, nameOf('1.1'), names.drill], [DRILLED, nameOf('1.1'), common.replay], [MIX, mixOf(2), names.resume]] as const) {
      set.learn = l; const x = html().replace(/<wbr\/?>/g, ''); expect(x.match(/data-main/g)).toHaveLength(1); expect(x).toContain(name); expect(x).toContain(`>${go}</span>`);
    }
    set.learn = HALF; set.deck = { ...none, src, ids: queueOf(src), at: 2, playing: true }; expect(html()).toContain('data-main');
  });
  it('没网：听过、下载过的才出；放不出来的不出，提示行在', () => {
    set.online = false; expect(html()).not.toContain('data-main'); expect(html()).toContain(home.off);
    // 放得出来的那件亮着，下面的方图都暗着：不能写「连上再听」
    set.learn = HALF; expect(html()).toContain('data-main'); expect(html()).toContain(home.lit); expect(html()).not.toContain(home.off);
    expect([canPlay('1.1', new Set(), FRESH), canPlay('1.1', new Set([easy[0]]), FRESH), canPlay('s2', new Set(), FRESH), canPlay('s2', new Set([mixed]), FRESH)]).toEqual([false, true, false, true]);
  });
});
