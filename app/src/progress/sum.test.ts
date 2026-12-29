/** 给人看的数：真的，不多报，也不把练过的写成没练 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNIT_ORDER, UNITS } from '../content';
import { progress as copy } from '../copy';
import { towns } from '../copy/towns';
import { hear } from '../engine';
import { dayNo } from '../engine/day';
import { due, next } from '../memory';
import { joinTime, type Base, type Grade, type Mem, type MemBox, type TimeBox } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { BUILD, build, dueOf, HOUSES, progress, type From } from './index';
import { ALL } from './sum';

/** 2026-12-24 是周四，中午 */
const NOW = new Date(2026, 11, 24, 12).getTime(), D = dayNo(NOW);
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
/** 这几天各答了几分：[哪天, 打分] */
const mem = (...ts: [number, Grade][]): Mem => ts.reduce<Mem | undefined>((m, [d, g]) => next(m, g, d, 'x'), undefined)!;
const time = (days: Record<number, number> = {}): TimeBox => ({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([d, quiz]) => [d, { a: { quiz } }])) });
const base = (topics: Record<string, number> = {}): Base => ({ words: {}, says: {}, lessons: {}, topics });
const of = (x: Partial<From> = {}, got?: Parameters<typeof progress>[2]) => progress({ learn: emptyLearn(), mem: box(), time: time(), base: base(), ...x }, NOW, got);

describe('学到哪了', () => {
  it('一共几个，跟内容里的一样多；以前课程里的词都在 2000 里，算得进去', () => {
    const read = (f: string) => JSON.parse(readFileSync(`../content/${f}.json`, 'utf8')), words = read('vocab').words as object;
    expect([Object.keys(words).length, Object.keys(read('phrases').lines).length, UNIT_ORDER.length]).toEqual([ALL.words, ALL.lines, 118]); expect(ALL.things).toBe(118);
  });
  it('每天学十个、都答对：头十七天已掌握是 0，学过的天天在涨', () => {
    const b = box(); let made = 0; const rows: [number, number][] = [];
    for (let d = D - 18; d < D; d++) { for (const id of [...due(b, 'w:', d), ...Array.from({ length: 10 }, () => `w:${made++}`)]) b.items[id] = next(b.items[id], 3, d, 'x'); const { known, seen } = of({ mem: b }).words; rows.push([known, seen]); }
    expect(rows.slice(0, 17)).toEqual(Array.from({ length: 17 }, (_, i) => [0, (i + 1) * 10])); expect(rows[17]).toEqual([10, 180]);
  });
  it('掌握了的答错：掉回学习中，学过的不少；不再复习的也还算学过。单词、句子分开，自己收来的不算进 200 句', () => {
    const good = mem([D - 60, 3], [D - 57, 3], [D - 45, 3]), bad = next(good, 1, D, 'x'), off: Mem = { ...mem([D - 1, 1]), off: true };
    expect(of({ mem: box({ 'w:a': good, 'w:b': good }) }).words).toEqual({ known: 2, learning: 0, seen: 2, all: 2000 });
    const p = of({ mem: box({ 'w:a': good, 'w:b': bad, 'w:c': off, 's:1-01': good, 'l:1.1-01/2': good, 'n:x': bad }) });
    expect(p.words).toEqual({ known: 1, learning: 1, seen: 3, all: 2000 }); expect(p.lines).toEqual({ known: 1, learning: 0, seen: 1, all: 200 });
  });
  it('会办的事：只认没听过的五句过了的。听过、答对过、开了花，都只是碰过', () => {
    const [clip] = UNITS['1.2'].clips, l: Learn = { ...emptyLearn(), done: { '1.1': NOW, '9.99': NOW }, clips: { [clip.id]: { heard: 3, at: NOW }, [UNITS['2.1'].clips[0].id]: { heard: 0, at: 0, passed: NOW } }, blooms: { '1.2-Q1': D }, bank: { '0.3-B1': { right: 1, wrong: 0, last: true, ms: 0, at: NOW } } };
    expect(of({ learn: l }).things).toEqual({ known: 1, learning: 2, seen: 3, all: 118 });
    expect(of({ learn: { ...l, done: { ...l.done, '1.2': NOW } } }).things).toEqual({ known: 2, learning: 1, seen: 3, all: 118 });
  });
});

describe('今天练了什么', () => {
  it('新学的、复习的、本来就认识的分开；昨天的、学过还没考的不算；收来的句子都算复习', () => {
    const taught: Mem = { s: 0, d: 0, due: D + 1, last: D, from: D, n: 0, tries: [] };
    const t = of({ mem: box({ 'w:a': mem([D, 3]), 'w:b': mem([D, 1]), 'w:c': mem([D, 4]), 'w:d': mem([D - 3, 3], [D, 1]), 'w:e': mem([D - 1, 3]), 'w:f': taught, 's:1-01': mem([D, 3]), 's:1-02': mem([D - 9, 3], [D, 3]), 'l:1.1-01/2': mem([D, 3]) }) }).today;
    expect(t.words).toEqual({ fresh: 2, again: 1, knew: 1 }); expect(t.lines).toEqual({ fresh: 1, again: 2, knew: 0 }); expect(t.none).toBe(false);
  });
  it('听完的几段：最近的在前，听两遍算一段；昨天听的、没听完的不算。凌晨三点还是昨天', () => {
    const [a, b, c, d] = UNITS['1.1'].clips.map((x) => x.id); let l = hear(emptyLearn(), a, 9, NOW - 3000); l = hear(l, b, 9, NOW - 2000); l = hear(l, a, 9, NOW - 1000); l = hear(l, c, 9, new Date(2026, 11, 24, 3).getTime());
    l = { ...l, clips: { ...l.clips, [d]: { heard: 0, at: 0, passed: NOW } } }; expect(of({ learn: l }).today.clips).toEqual([a, b]);
  });
  it('聊完了的话题：今天的', () => { expect(of({ base: base({ weather: D, dinner: D - 1 }) }).today.topics).toEqual(['weather']); });
  it('只跟文桑聊了几句，记录里只有时间：不说今天没练', () => { expect(of().today.none).toBe(true); expect(of({ time: time({ [D - 1]: 600 }) }).today.none).toBe(true); expect(of({ time: time({ [D]: 20 }) }).today.none).toBe(false); });
});

describe('今天要复习几个', () => {
  /** n 个今天到日子的 */
  const many = (n: number, p: string, m = mem([D - 3, 3])) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${p}${i}`, m]));
  it('单词、句子各几个，自己收来的算句子；大约几分钟，答错重来的也算', () => {
    const d = dueOf(box({ ...many(40, 'w:'), ...many(8, 's:'), ...many(2, 'l:1.1-01/') }), D); expect([d.words, d.lines, d.state]).toEqual([40, 10, 'due']);
    // 40 × 5 + 10 × 12 = 320 秒，多两成不到
    expect(d.mins).toBe(6); expect(dueOf(box(many(40, 'w:')), D).mins).toBe(4); expect(dueOf(box(many(1, 'w:')), D).mins).toBe(1);
  });
  it('老答错的人，写的时间长一些，最多两倍出头', () => {
    const at = (g: Grade) => dueOf(box(many(120, 'w:', mem([D - 9, 3], [D - 7, g], [D - 5, g], [D - 2, g]))), D, { words: 120 }).mins; expect([at(3), at(1)]).toEqual([10, 21]);
  });
  it('照规则数好的传进来，就用它的：收来了还没考过的句子，记录里没有', () => { const d = dueOf(box(many(3, 'w:')), D, { words: 2, lines: 4 }); expect([d.words, d.lines]).toEqual([2, 4]); expect(dueOf(box(), D, { lines: 1 })).toMatchObject({ state: 'due', mins: 1 }); });
  it('没有要复习的：做完了 ／ 没到日子 ／ 什么都没学过。最早哪天来，不看不再复习的', () => {
    const later = mem([D - 1, 3]), off: Mem = { ...later, due: D + 1, off: true };
    expect(dueOf(box({ 'w:a': mem([D - 2, 3], [D, 1]), 'w:b': later }), D)).toMatchObject({ state: 'done', mins: 0, next: 1 });
    expect(dueOf(box({ 'w:b': later, 'w:c': off }), D)).toMatchObject({ state: 'none', next: later.due - D });
    // 今天只学了新的：不算复习过
    expect(dueOf(box({ 'w:a': mem([D, 3]) }), D).state).toBe('none'); expect(dueOf(box(), D)).toEqual({ words: 0, lines: 0, mins: 0, state: 'empty', next: null });
  });
});

describe('这周练了几天', () => {
  it('一秒没练 ／ 练过，哪天都不满一分钟 ／ 练了几天', () => {
    expect(of({ time: time({ [D - 4]: 900 }) }).week).toEqual({ state: 'none', days: 0, secs: 0 });
    expect(of({ time: time({ [D - 1]: 40, [D]: 30 }) }).week).toEqual({ state: 'short', days: 0, secs: 70 });
    expect(of({ time: time({ [D - 2]: 600, [D - 1]: 40, [D]: 60 }) }).week).toEqual({ state: 'days', days: 2, secs: 700 });
  });
});

describe('盖房子', () => {
  it('这张表上线以后只许改小：改大了，会把盖好的拆掉。跟画好的一样多，每一栋都有名字', () => {
    expect(BUILD).toEqual([30, 60, 120, 225, 375, 570, 810, 1095, 1425, 1800]); expect(HOUSES).toHaveLength(BUILD.length); expect(HOUSES.filter((h) => !towns.houses[h])).toEqual([]);
    const gaps = BUILD.map((x, i) => x - (BUILD[i - 1] ?? 0)); expect(gaps.every((g, i) => !i || g >= gaps[i - 1])).toBe(true);
  });
  it('盖到第几栋，下一栋还差几秒；盖满了没有下一栋', () => {
    expect(build(0)).toEqual({ n: 0, houses: [], fresh: [], next: { id: 'tram', secs: 1800 } }); expect(build(1799.5).next?.secs).toBe(0.5);
    expect(build(1800)).toMatchObject({ n: 1, houses: ['tram'], next: { id: 'hotel', secs: 1800 } }); expect(build(375 * 60).next?.id).toBe('onsen');
    expect(build(30 * 3600)).toMatchObject({ n: 10, next: null }); expect(build(99 * 3600).houses).toEqual(HOUSES); expect(copy.left(build(1799.5).next!.secs)).toBe('1 分钟');
  });
  it('今天盖好的是哪几栋', () => { expect(of({ time: time({ [D - 1]: 1700, [D]: 1900 }) }).town).toMatchObject({ n: 2, fresh: ['tram', 'hotel'] }); expect(of({ time: time({ [D - 1]: 3600, [D]: 10 }) }).town.fresh).toEqual([]); });
  it('两台设备合起来，盖好的不会少', () => {
    const a = time({ [D - 1]: 2000, [D]: 100 }), b: TimeBox = { me: 'b', days: { [D - 1]: { a: { quiz: 500 }, b: { hear: 1700 } } } }, n = (t: TimeBox) => of({ time: t }).town.n;
    expect([n(a), n(b), n(joinTime(a, b)), n(joinTime(b, a)), n(joinTime(a, a))]).toEqual([1, 1, 2, 2, 1]);
  });
});

describe('useProgress', () => {
  afterEach(() => { vi.doUnmock('react'); vi.resetModules(); });
  it('拿的是存着的记录；传进来的照用；页面放了一夜，切回来看是不是换了一天', async () => {
    const subs: ((f: () => void) => () => void)[] = [], doc = new EventTarget(); vi.stubGlobal('document', doc);
    vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (sub: (f: () => void) => () => void, get: () => unknown) => { subs.push(sub); return get(); }, useMemo: (f: () => unknown) => f() }));
    vi.resetModules(); const { useProgress } = await import('./index'), { updateMem } = await import('../store');
    updateMem(() => box({ 'w:a': mem([D - 1, 3]) })); const p = useProgress({ lines: 3 }); expect([p.words.seen, p.due.lines]).toEqual([1, 3]);
    const f = vi.fn(), off = subs.at(-1)!(f); doc.dispatchEvent(new Event('visibilitychange')); off(); doc.dispatchEvent(new Event('visibilitychange')); expect(f).toHaveBeenCalledTimes(1); vi.unstubAllGlobals();
  });
});
