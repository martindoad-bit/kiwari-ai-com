/** 和文桑聊：地址里的是短对话、长对话、一件事，聊完都回得到来的地方；从一件事进来的，认得他刚听的长对话；配的图是这一段的 */
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LONGS, UNITS } from '../content';
import { homeOf } from '../play/list';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { artOf } from '../world/art';
import { clipFor, lookOf, outOf } from './TalkFrom';

describe('直接打开的，聊完回哪儿', () => {
  it('一件事回「我想说的」，短对话、长对话回它那件事；没有的才回首页', () => {
    expect(['1.1', '1.1-03', '1.L51', '1.L1', '1.L99', 'x', 'constructor'].map(outOf)).toEqual(['/say/1.1', '/unit/1.1', '/unit/1.5', '/unit/1.4', '/', '/', '/']);
  });
  it('每一段长对话都有地方回', () => { for (const { id } of LONGS) { const to = outOf(id); expect(to, id).toMatch(/^\/unit\//); expect(UNITS[to.slice(6)], id).toBeTruthy(); } });
});

describe('从别的页点进来的，回来的那一页', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  /** 假的浏览器：只有地址和返回记录 */
  async function open(first: string) {
    const all: { hash: string; state: unknown }[] = [{ hash: `#${first}`, state: null }]; let at = 0;
    const put = (state: unknown, url?: string) => { all[at] = { hash: url ?? all[at].hash, state }; };
    vi.stubGlobal('location', { get hash() { return all[at].hash; }, set hash(x: string) { all.splice(++at, all.length, { hash: `#${x.replace(/^#/, '')}`, state: null }); } });
    vi.stubGlobal('history', { get state() { return all[at].state; }, replaceState: (s: unknown, _: string, url?: string) => put(s, url), pushState: (s: unknown, _: string, url?: string) => { all.splice(++at, all.length, { hash: url ?? all[at - 1].hash, state: s }); }, back: () => { at = Math.max(0, at - 1); } });
    vi.stubGlobal('dispatchEvent', () => true); vi.stubGlobal('HashChangeEvent', class {}); vi.stubGlobal('addEventListener', () => {});
    vi.resetModules(); return import('../router');
  }
  it('口语页、播放页、长对话、短的，都一样', async () => {
    for (const from of ['/speak', '/play', '/unit/1.5', '/say/1.5']) for (const id of ['1.L51', '1.5', '1.1-03']) { const r = await open(from); r.go(`/talk/${id}`); expect(r.here()).toBe(`/talk/${id}`); r.back(outOf(id)); expect(r.here(), `${from} ${id}`).toBe(from); }
  });
  it('直接打开的长对话，不回首页', async () => { const r = await open('/talk/1.L51'); r.back(outOf('1.L51')); expect(r.here()).toBe('/unit/1.5'); });
});

describe('从一件事进来（口语页也是），照哪一段聊', () => {
  const DAY = 20000, by = (o: Partial<Learn>): Learn => ({ ...emptyLearn(), ...o }), heard = (...ids: string[]) => Object.fromEntries(ids.map((id, i) => [id, { heard: 1, at: 100 - i }]));
  const easy = [...UNITS['1.5'].clips].sort((a, b) => a.lv - b.lv)[0].id, last = UNITS['1.5'].clips.at(-1)!.id;
  it('什么都没听过，是最容易的一段短的', () => expect(clipFor('1.5', by({}), [], DAY)).toBe(easy));
  it('刚听的是长对话，就照它聊', () => {
    expect(clipFor('1.5', by({ clips: heard('1.L51', last) }), [], DAY)).toBe('1.L51'); expect(clipFor('1.5', by({ clips: heard(last, '1.L51') }), [], DAY)).toBe(last);
    expect(clipFor('1.5', by({ stays: { '1.5+': { clip: '1.L51', line: 3, at: 5 } } }), [], DAY)).toBe('1.L51');
  });
  it('今天聊过的长对话，接着聊；昨天的不算', () => { expect(clipFor('1.5', by({ clips: heard(last) }), [{ id: '1.L51', day: DAY }], DAY)).toBe('1.L51'); expect(clipFor('1.5', by({ clips: heard(last) }), [{ id: '1.L51', day: DAY - 1 }], DAY)).toBe(last); });
  it('别的事的长对话不算：1.L1 串着结账，可它从楼下碰见邻居说起', () => { expect(homeOf('1.L1')).not.toBe('1.1'); expect(UNITS['1.1'].clips.map((c) => c.id)).toContain(clipFor('1.1', by({ clips: heard('1.L1') }), [], DAY)); });
});

describe('配的图', () => {
  it('短的不管；长的有对得上的画就放画，没有就放它自己的小图：买洗衣机的不放一条街', () => {
    expect([lookOf('1.1-03'), lookOf('1.L51'), lookOf('5.L53')]).toEqual([null, { pix: 'parcel' }, { clip: '5.L53' }]);
  });
  it('每一段长的都有，图都在', () => {
    const there = (name: string | undefined) => !!name && existsSync(new URL(`../../site/art/${name}.webp`, import.meta.url));
    for (const { id } of LONGS) { const x = lookOf(id)!; expect(there('pix' in x ? `i-${x.pix}` : artOf(x.clip)), `${id} ${JSON.stringify(x)}`).toBe(true); }
  });
});
