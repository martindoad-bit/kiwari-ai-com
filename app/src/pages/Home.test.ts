/** 首页：方图一处不漏；大卡在每种记录下出什么；课程那块写什么 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENES } from '../content';
import { common, home } from '../copy';
import type { CourseHead, CourseWord } from '../course';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { pileOf, queueOf } from '../play/list';
import { answerSay, finishLesson } from '../review/words';
import type { Base } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { mixOf, nameOf, pathOf } from '../world';
import { spotName } from '../world/Town';
import Home from './Home';
import { begun, canPlay, cardOf, courseLine, GROUPS, lineOf, TEMPLE, wordsWait } from './HomeCard';

/** 测试里拨的：谁的记录、有没有网、在放什么、课程的开关 */
const set = vi.hoisted(() => ({ learn: null as unknown, base: null as unknown, online: true, deck: null as unknown, basics: true }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get basics() { return set.basics; } } }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useBase: () => set.base }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online, useSavedScenes: () => [] }));
vi.mock('../play/deck', async (real) => ({ ...(await real<typeof import('../play/deck')>()), useDeck: () => set.deck }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useSavedClips: () => new Set<string>() }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: null, device: null, closed: true }) }));

const { names } = common, T = Date.now(), none = { src: null, ids: [], at: 0, playing: false, before: null, dial: null };
const easy = pileOf('1.1', 'easy'), hard = pileOf('1.1', 'hard');
const make = (o: Partial<Learn>): Learn => ({ ...emptyLearn(), ...o }), went = [{ scene: 1, unit: '1.1' }], heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: T }]));
const stay = (clip: string, at = T) => ({ clip, line: 1, at });
const FRESH = make({}), HALF = make({ recent: went, stays: { '1.1': stay(easy[2]) }, clips: heard(easy.slice(0, 2)) }), DONE = make({ recent: went, clips: heard(easy) });
const DRILLED = make({ recent: went, clips: heard(easy), cards: { 'q:1.1-Q1': { from: 'did', at: T, due: 0, tried: [{ day: 0, ok: true, how: 'pick', pace: 'normal' }] } } as unknown as Learn['cards'] });
const mixed = queueOf({ by: 'mix', scene: 2, level: 'easy' })[3], MIX = make({ recent: [{ scene: 2, unit: null }], stays: { s2: stay(mixed) } });
/** 只点进去、没听：定食屋去过，听过的还是便利店那件 */
const LOOKED = make({ ...HALF, recent: [{ scene: 2, unit: '2.1' }, ...went] });

const html = () => renderToStaticMarkup(createElement(Home));
const NONE: Base = { words: {}, says: {}, lessons: {}, topics: {} };
beforeEach(() => { set.learn = FRESH; set.base = NONE; set.online = true; set.deck = none; set.basics = true; });

describe('方图', () => {
  it('19 个地方每个正好一次，一组三个，寺子屋不在组里', () => {
    for (const g of GROUPS) { expect(g.places, g.id).toHaveLength(3); expect(home.groups[g.id]).toBeTruthy(); }
    expect(GROUPS.map((g) => g.id).sort()).toEqual(Object.keys(home.groups).sort());
    const all = [...GROUPS.flatMap((g) => g.places), TEMPLE]; expect(all).toHaveLength(19); expect([...all].sort((a, b) => a - b)).toEqual(SCENES.map((s) => s.no).sort((a, b) => a - b));
  });
  it('页面上也是：每处一个链接，去对的地方，读屏念得出名字。寺子屋从课程里进，课程关了才回到这里', () => {
    expect(html()).not.toContain(`href="#${pathOf(TEMPLE)}"`); for (const { no } of SCENES) if (no !== TEMPLE) expect(html(), spotName(no)).toContain(`href="#${pathOf(no)}"`);
    set.basics = false; const x = html(); for (const { no } of SCENES) { expect(x.split(`href="#${pathOf(no)}"`).length - 1, spotName(no)).toBe(1); expect(x).toContain(`aria-label="${spotName(no)}"`); }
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
  it('拨着稍难、停在一段长对话中间：接着它，写的也是它，稍难的都听完了也不写「练一练」', () => {
    const [long] = pileOf('1.1', 'long'), l = make({ recent: went, prefs: { ...FRESH.prefs, level: 'hard' }, clips: heard(hard), stays: { '1.1+': { ...stay(long), line: 9 } } });
    expect(cardOf(l, none)).toEqual({ k: '1.1', way: 'resume', clip: long, here: false }); expect(see(l)[2]).toBe(s(long)); expect(s(long)).toBeTruthy();
    // 停下以后自己拨过开关的，照他拨的
    expect(cardOf(l, { ...none, dial: 'long' }).way).toBe('drill');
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

describe('课程、口语', () => {
  const word = (id: string, o: Partial<CourseWord> = {}): CourseWord => ({ id, layer: 1, g: 1, set: '1-1', ja: id, zh: id, kana: id, ex: { ja: id, zh: id, kana: id }, ...o });
  const words = { a: word('a', { recording: 'a.mp3' }), b: word('b') }, lesson = (id: string, xs: string[]) => ({ id, g: 1, title: `标题 ${id}`, point: '', words: xs });
  const head: CourseHead = { sets: [{ id: '1-1', layer: 1, g: 1, name: '', words: ['a', 'b'] }], lessons: [lesson('1-01', ['a']), lesson('1-02', ['b'])], topics: [] };
  const did = (b: Base, id: string) => finishLesson(b, head.lessons.find((l) => l.id === id)!, T), ONE = did(NONE, '1-01'), ALL = did(ONE, '1-02'), DAY = 86400000;
  it('小字：没学过的写它是什么，学过的写下一节，都学完了照实说；读不到课程，写它是什么', () => {
    expect([courseLine(NONE, head), courseLine(ONE, head), courseLine(ALL, head)]).toEqual([home.course.about, home.course.next('标题 1-02'), home.course.done]);
    expect([courseLine(ONE, null), courseLine(ALL, null)]).toEqual([home.course.about, home.course.about]);
    // 跳着学的，回到前面没学的那一节
    expect(courseLine(did(NONE, '1-02'), head)).toBe(home.course.next('标题 1-01'));
    // 课程还没写齐：手上的学完了，不说「全部学完了」
    expect(courseLine(ONE, { ...head, lessons: head.lessons.slice(0, 1) })).toBe(home.course.about);
  });
  it('有没有词要复习：今天刚学的明天才来；只剩要听的，又放不出声音，不说有', () => {
    expect(wordsWait(ONE, words, T, true)).toBe(false); expect(wordsWait(ONE, words, T + DAY, false)).toBe(true);
    const b = did(NONE, '1-02'); expect([wordsWait(b, words, T + DAY, false), wordsWait(b, words, T + DAY, true)]).toEqual([false, true]);
    expect(wordsWait(answerSay(b, '1-02/0', true, T), words, T + DAY, false)).toBe(true); expect(wordsWait(NONE, words, T, true)).toBe(false);
  });
  it('学过、挑过词的才去读课程', () => {
    expect(begun(NONE)).toBe(false); expect(begun({ ...NONE, topics: { x: dayNo(T) } })).toBe(false); expect(begun(ONE)).toBe(true); expect(begun({ ...NONE, words: { a: { sift: { yes: false, day: 1 } } } })).toBe(true);
  });
  it('页面上：排在大卡后面、方图前面，不等课程读完；开关关了都不出', () => {
    for (const b of [NONE, ONE]) {
      set.base = b; const x = html().replace(/<wbr\/?>/g, ''), at = ['data-main', 'href="#/basics"', 'href="#/speak"', '<h2'].map((k) => x.indexOf(k)); expect(at.every((n) => n > 0)).toBe(true); expect([...at].sort((p, q) => p - q)).toEqual(at);
      for (const t of [names.basics, names.speak]) expect(x).toContain(`<b>${t}</b>`); expect(x).toContain(home.speak); expect(x).toContain(home.course.about); expect(x).not.toContain(names.wordReview);
    }
    set.basics = false; expect(html()).not.toMatch(/#\/(basics|speak)/);
  });
  it('没网：课程没读到的暗着；有听过的，口语亮着', () => {
    const off = () => [...html().matchAll(/hm-way ([^"]*)"/g)].map((m) => m[1].includes('off'));
    expect(off()).toEqual([false, false]); set.online = false; expect(off()).toEqual([true, true]); set.learn = HALF; expect(off()).toEqual([true, false]);
  });
});
