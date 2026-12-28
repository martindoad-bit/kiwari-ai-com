/**
 * 底子（store/base.ts）：自己一个键，不碰学习记录和图鉴的星。
 * 最要紧的是「旧版来回」和「合起来」两组：退回旧版一条不少；备份还原，走得远的留下。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import type { Base, Lane, WordMark } from './base';
import { fixLearn15 } from './v15.fixture';

const KEY = 'kiwari.base', STARS = 'kiwari.awards', FULL = 'kiwari.17', K16 = 'kiwari.16', K15 = 'kiwari.15', LEARN = [FULL, K16, K15];
const T = 1_000_000_000_000, D = 11574;
const R = { fresh: false, order: 'mix' as const, places: ['1'], levels: [2 as const] };
const [C1] = UNITS['1.1'].clips.map((c) => c.id);
const NONE: Base = { words: {}, says: {}, lessons: {}, topics: {} };
/** 过了 step 关，最近一回是第 day 天 */
const lane = (step: number, day = D, ok = true): Lane => ({ step, due: day + 3, tried: [{ day: day - 1, ok: false }, { day, ok }] });
/** 每样都有一点 */
const ALL: Base = {
  words: { 袋: { sift: { yes: false, day: D }, ear: lane(2), say: lane(1) }, '入れる（はいれる）': { sift: { yes: true, day: D } }, 箸: { ear: lane(3), off: true } },
  says: { '1-03/2': lane(1), '1-03/0': { step: 0, due: D, tried: [] } }, lessons: { '1-01': D - 5, '1-03': D }, topics: { food: D }, at: T, on: { lesson: '1-05', at: T - 60_000 },
};
const word = (id: string, w: WordMark) => (b: Base): Base => ({ ...b, words: { ...b.words, [id]: w } });
const lesson = (id: string, day: number) => (b: Base): Base => ({ ...b, lessons: { ...b.lessons, [id]: day } });

let data: Map<string, string>, on: Record<string, ((e?: unknown) => void)[]>, visible: string;
/** 哪些键存不进去 */
let full: (k: string) => boolean;
/** 每写一次、删一次记一笔：动的是哪个键 */
let wrote: string[];
/** 重新打开一次页面 */
async function open() {
  vi.resetModules(); on = {};
  const store = await import('./index'), { award, getAwards } = await import('./awards');
  return { ...store, award, getAwards };
}
/** 浏览器发来的通知：听的人都叫到 */
const fire = (k: string, e?: unknown) => { for (const f of on[k] ?? []) f(e); };
/** 存着的样子 */
const disk = (b: unknown) => JSON.stringify({ v: 1, got: b });
const stored = (): unknown => JSON.parse(data.get(KEY)!);
const three = () => LEARN.map((k) => data.get(k));
const file = (x: unknown) => ({ text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) }) as File;

beforeEach(() => {
  data = new Map(); full = () => false; wrote = []; visible = 'visible';
  vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { wrote.push(k); data.delete(k); },
    setItem: (k: string, v: string) => { wrote.push(k); if (full(k)) throw new Error('QuotaExceededError'); data.set(k, v); },
  });
  const listen = (k: string, f: (e?: unknown) => void) => { (on[k] ??= []).push(f); };
  vi.stubGlobal('window', {}); vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('document', { addEventListener: listen, get visibilityState() { return visible; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('react'); });

describe('存取', () => {
  it('改了马上写，不等；关了再开，一样都不少，接着改', async () => {
    const s = await open(); expect(s.getBase()).toEqual(NONE); expect(data.has(KEY)).toBe(false);
    s.updateBase(() => ALL);
    expect(stored()).toEqual({ v: 1, got: ALL });
    const t = await open(); expect(t.getBase()).toEqual(ALL);
    t.updateBase(lesson('1-04', D + 1)); expect((await open()).getBase()).toEqual({ ...ALL, lessons: { ...ALL.lessons, '1-04': D + 1 } });
  });
  it('给回原来那份就是没改：还是那个对象，存储一次都没写', async () => {
    const s = await open(); s.updateBase(() => ALL); const was = s.getBase(); wrote = [];
    s.updateBase((b) => b); expect(s.getBase()).toBe(was); expect(wrote).toEqual([]);
  });
  it('打开的时候只读不写：没学过，就没有这个键', async () => {
    const s = await open(); s.getBase(); fire('pagehide'); fire('visibilitychange'); vi.advanceTimersByTime(60_000);
    expect(data.has(KEY)).toBe(false); expect(wrote).toEqual([]);
  });
  it('存不进去：不报错，这次打开期间照样记着；又存得进去了，切走时、下一次改动时补上', async () => {
    const s = await open(); full = (k) => k === KEY;
    expect(() => s.updateBase(lesson('1-01', D))).not.toThrow(); s.updateBase(lesson('1-02', D));
    expect(s.getBase().lessons).toEqual({ '1-01': D, '1-02': D }); expect(data.has(KEY)).toBe(false);
    full = () => false; fire('pagehide'); expect(stored()).toEqual({ v: 1, got: { ...NONE, lessons: { '1-01': D, '1-02': D } } });
    full = (k) => k === KEY; s.updateBase(lesson('1-03', D)); full = () => false; s.updateBase(lesson('1-04', D));
    expect(Object.keys((await open()).getBase().lessons)).toEqual(['1-01', '1-02', '1-03', '1-04']);
  });
  it('整个存储都用不了：照样能改、能看、能清', async () => {
    vi.stubGlobal('localStorage', undefined);
    const s = await open(); expect(() => s.updateBase(() => ALL)).not.toThrow();
    fire('pagehide'); fire('visibilitychange'); fire('storage', { key: KEY }); expect(s.getBase()).toEqual(ALL);
    expect(() => s.clearAll()).not.toThrow(); expect(s.getBase()).toEqual(NONE);
  });
  it('1500 个词、两条线都记满 12 次，也存得下、读得回', async () => {
    const tried = Array.from({ length: 12 }, (_, i) => ({ day: D + i, ok: i % 2 > 0 })), l: Lane = { step: 3, due: D, tried }, b: Base = { ...NONE, words: Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [`言葉${i}`, { sift: { yes: false, day: D }, ear: l, say: l }])) };
    const s = await open(); s.updateBase(() => b); expect((await open()).getBase()).toEqual(b);
    // 浏览器一个网站约给 500 万字，学习记录还要用
    expect(data.get(KEY)!.length).toBeLessThan(1_300_000);
  });
});

describe('坏数据', () => {
  it('整份读不懂：当空的，不报错，也不动它；再改，存下的是好的一份', async () => {
    for (const bad of ['{坏的', '', '3', '"x"', 'null', '[]', '{"v":1}', '{"v":1,"got":[1]}', '{"got":"x"}', JSON.stringify(ALL)]) {
      data.set(KEY, bad);
      const s = await open(); expect(s.getBase(), bad).toEqual(NONE); expect(data.get(KEY), bad).toBe(bad);
      s.updateBase(lesson('1-01', D)); expect((await open()).getBase(), bad).toEqual({ ...NONE, lessons: { '1-01': D } });
    }
  });
  it('四张表有坏的、缺的：那一张当空的，别的照样在', async () => {
    data.set(KEY, disk({ words: [1], says: 'x', lessons: ALL.lessons })); expect((await open()).getBase()).toEqual({ ...NONE, lessons: ALL.lessons });
    data.set(KEY, disk({})); expect((await open()).getBase()).toEqual(NONE);
  });
  it('里面有几条坏的：好的留下，坏的扔掉，缺的补上', async () => {
    data.set(KEY, disk({
      words: { 袋: ALL.words.袋, a: 3, b: null, c: {}, d: { sift: { yes: 'x', day: 1 }, ear: 5, off: 'yes' }, e: { sift: { yes: true }, say: { step: 'x', due: -4, tried: 'x' } }, f: { ear: { step: 2.7, due: 9, tried: [{ day: 1, ok: true }, 3, { ok: true }, { day: 'x', ok: true }, { day: 2 }] } }, g: { off: true } },
      says: { x: 1, '1-03/2': lane(1) }, lessons: { '1-01': '5', '1-02': 7, '1-03': null }, topics: { food: {}, rain: 8 },
    }));
    expect((await open()).getBase()).toEqual({
      words: { 袋: ALL.words.袋, e: { say: { step: 0, due: 0, tried: [] } }, f: { ear: { step: 2, due: 9, tried: [{ day: 1, ok: true }, { day: 2, ok: false }] } }, g: { off: true } },
      says: { '1-03/2': lane(1) }, lessons: { '1-02': 7 }, topics: { rain: 8 },
    });
  });
  it('一条线上只留最近 12 次', async () => {
    const tried = Array.from({ length: 20 }, (_, i) => ({ day: i, ok: true })); data.set(KEY, disk({ words: { 袋: { ear: { step: 1, due: 2, tried } } } }));
    expect((await open()).getBase().words.袋.ear!.tried).toEqual(tried.slice(8));
  });
  it('做事的时刻、学到一半的那一节坏了：当没有，别的照样在', async () => {
    const rest = { ...NONE, lessons: ALL.lessons };
    for (const at of ['5', null, 0, -1, {}, [T], true]) { data.set(KEY, disk({ ...rest, at, on: ALL.on })); const b = (await open()).getBase(); expect(b, JSON.stringify(at)).toEqual({ ...rest, on: ALL.on }); expect(b).not.toHaveProperty('at'); }
    for (const on of ['1-05', null, 3, [], {}, { lesson: '1-05' }, { at: T }, { lesson: 5, at: T }, { lesson: '', at: T }, { lesson: '1-05', at: 'x' }, { lesson: '1-05', at: 0 }]) { data.set(KEY, disk({ ...rest, at: T, on })); const b = (await open()).getBase(); expect(b, JSON.stringify(on)).toEqual({ ...rest, at: T }); expect(b).not.toHaveProperty('on'); }
  });
  it('以后的版本加的字段，这一版不认识也留着：每一层都是，改了别的、存回去都还在', async () => {
    const later = { ...NONE, words: { 袋: { ear: { ...lane(1), pace: 'slow', tried: [{ day: D, ok: true, how: 'pick' }] }, sift: { yes: true, day: D, by: 'x' }, star: 2 }, 箸: { star: 1 } }, streaks: { a: 1 }, at: T, on: { lesson: '1-05', at: T, step: 2 } };
    data.set(KEY, disk(later)); const s = await open(); s.updateBase(lesson('1-01', D));
    expect(stored()).toEqual({ v: 1, got: { ...later, lessons: { '1-01': D } } });
  });
  it('词的写法跟对象自带的名字撞了也不出事', async () => {
    const s = await open(), ks = ['constructor', '__proto__', 'toString'], w: WordMark = { off: true };
    for (const k of ks) s.updateBase((b) => ({ ...b, words: { ...b.words, ...Object.fromEntries([[k, w]]) } }));
    const text = await s.exportBackup().text(), t = await open(); expect(Object.keys(t.getBase().words).sort()).toEqual([...ks].sort());
    t.clearAll(); t.restoreBackup((await t.readBackup(file(text))).learn); expect(Object.keys(t.getBase().words).sort()).toEqual([...ks].sort()); expect(Object.values(t.getBase().words)).toEqual([w, w, w]);
  });
});

describe('不碰学习记录和图鉴的星', () => {
  it('改底子前后：记录和星还是同一个对象，那几份一个字都没变，看记录的页面也没被叫', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R, clips: { [C1]: { heard: 2, at: 5 } } })); s.flush(); s.award('1', 2, 1, T);
    const learn = s.getLearn(), stars = s.getAwards(), was = [...three(), data.get(STARS)], told = vi.fn(); s.sub(told); wrote = [];
    s.updateBase(() => ALL); s.updateBase(lesson('1-04', D)); vi.advanceTimersByTime(60_000); fire('pagehide');
    expect(s.getLearn()).toBe(learn); expect(s.getAwards()).toBe(stars); expect([...three(), data.get(STARS)]).toEqual(was); expect(told).not.toHaveBeenCalled(); expect(wrote).toEqual([KEY, KEY]);
  });
  it('改学习记录、给星，不碰底子；那三份里没有底子', async () => {
    const s = await open(); s.updateBase(() => ALL); const was = s.getBase(), text = data.get(KEY); wrote = [];
    s.setPrefs({ speed: 0.9, level: 'long' }); s.flush(); s.award('1', 1, 1, T);
    expect(s.getBase()).toBe(was); expect(data.get(KEY)).toBe(text); expect(wrote).not.toContain(KEY); for (const k of LEARN) expect(data.get(k)).not.toMatch(/"(got|says|lessons|topics|base|on)"/);
  });
});

describe('旧版来回', () => {
  it('退回旧版用一圈、存一次再回来：旧版只认它那几份，底子一个字都没变', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R })); s.flush(); s.updateBase(() => ALL); const text = data.get(KEY);
    const old = fixLearn15(JSON.parse(data.get(K15)!)); data.set(K15, JSON.stringify({ ...old, prefs: { ...old.prefs, noise: !old.prefs.noise } }));
    const t = await open(); expect(t.getLearn().prefs.noise).toBe(!s.getLearn().prefs.noise); expect(t.getBase()).toEqual(ALL); expect(data.get(KEY)).toBe(text);
  });
  it('旧版里清空过：它不认识这个键，底子还在（回来再清一次就没了）', async () => {
    const s = await open(); s.updateBase(() => ALL); s.update((l) => ({ ...l, filter: R })); s.flush();
    for (const k of [...LEARN, STARS]) data.delete(k);
    const t = await open(); expect(t.getLearn()).toEqual(t.emptyLearn()); expect(t.getBase()).toEqual(ALL); t.clearAll(); expect((await open()).getBase()).toEqual(NONE);
  });
});

describe('备份、清空', () => {
  it('导出再导入：清空以后还原，一样都不少；学习记录里没有它', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R })); s.updateBase(() => ALL); s.award('1', 2, 1, T);
    const text = await s.exportBackup().text(), x = JSON.parse(text); expect(x.base).toEqual(ALL); expect(x.version).toBe(17); expect(x.learn).not.toHaveProperty('base');
    s.clearAll(); const back = await s.readBackup(file(text));
    // 只是读，还没还原
    expect(s.getBase()).toEqual(NONE); s.restoreBackup(back.learn);
    expect(s.getBase()).toEqual(ALL); expect(s.getLearn().filter).toEqual(R); expect(Object.keys(s.getAwards())).toEqual(['1']); expect((await open()).getBase()).toEqual(ALL);
    // 再还原一次什么都不变，连存储都不写
    const now = s.getBase(); wrote = []; s.restoreBackup(back.learn); expect(s.getBase()).toBe(now); expect(wrote).not.toContain(KEY);
  });
  /** 手上是 mine，还原一份带着 other 的备份 */
  const joined = async (mine: Partial<Base>, other: unknown) => {
    data.clear(); const s = await open(), x = JSON.parse(await s.exportBackup().text()); s.updateBase((b) => ({ ...b, ...mine })); const was = s.getBase();
    s.restoreBackup((await s.readBackup(file({ ...x, base: other }))).learn); expect((await open()).getBase()).toEqual(s.getBase()); return { now: s.getBase(), was };
  };
  it('合起来，走得远的留下：听和说各比各的，整条留，不拆开拼', async () => {
    const { now } = await joined({ words: { 甲: { ear: lane(3), say: lane(0) }, 乙: { ear: lane(1) }, 只有这边: { ear: lane(0) } }, says: { a: lane(2), b: lane(0) } }, { ...NONE, words: { 甲: { ear: lane(1, D + 9), say: lane(2, D - 9) }, 乙: { say: lane(1) }, 只有那边: { off: true } }, says: { a: lane(1), b: lane(4), c: lane(1) } });
    expect(now).toEqual({ ...NONE, words: { 甲: { ear: lane(3), say: lane(2, D - 9) }, 乙: { ear: lane(1), say: lane(1) }, 只有这边: { ear: lane(0) }, 只有那边: { off: true } }, says: { a: lane(2), b: lane(4), c: lane(1) } });
  });
  it('过的关一样多：用最近答过的；再一样，用手上的', async () => {
    const { now, was } = await joined({ says: { a: lane(2, D), b: lane(2, D + 5), c: lane(2, D) } }, { ...NONE, says: { a: lane(2, D + 5), b: lane(2, D), c: lane(2, D, false) } });
    expect(now.says).toEqual({ a: lane(2, D + 5), b: lane(2, D + 5), c: lane(2, D) }); expect(now.says.c).toBe(was.says.c);
  });
  it('筛的用后说的那回；哪边点过「不再复习」都算；小节用早的那天，话题用晚的那天', async () => {
    const yes = { yes: true, day: D }, no = { yes: false, day: D + 1 };
    const { now } = await joined({ words: { a: { sift: yes }, b: { sift: no }, c: { ear: lane(1) }, d: { ear: lane(1), off: true } }, lessons: { x: 5, y: 5 }, topics: { x: 5, y: 5 } }, { ...NONE, words: { a: { sift: no }, b: { sift: yes }, c: { off: true }, d: { ear: lane(2) } }, lessons: { x: 3, y: 8, z: 1 }, topics: { x: 3, y: 8, z: 1 } });
    expect(now).toEqual({ ...NONE, words: { a: { sift: no }, b: { sift: no }, c: { ear: lane(1), off: true }, d: { ear: lane(2), off: true } }, lessons: { x: 3, y: 5, z: 1 }, topics: { x: 5, y: 8, z: 1 } });
  });
  it('做事的时刻用晚的；只有一边有，用有的那边；都没有，就没有', async () => {
    expect((await joined({ at: T }, { ...NONE, at: T + 5 })).now).toEqual({ ...NONE, at: T + 5 }); expect((await joined({ at: T + 5 }, { ...NONE, at: T })).now).toEqual({ ...NONE, at: T + 5 });
    expect((await joined({}, { ...NONE, at: T })).now).toEqual({ ...NONE, at: T }); expect((await joined({ at: T }, NONE)).now).toEqual({ ...NONE, at: T });
    const { now, was } = await joined({}, { ...NONE, at: 'x', on: 'x' }); expect(now).toBe(was); expect(Object.keys(now)).toHaveLength(4);
  });
  it('学到一半的那一节用晚的，整个留；哪边学完过的都不要，另一边还学着的就用另一边的', async () => {
    const a = { lesson: '1-05', at: T }, b = { lesson: '1-06', at: T + 5 }, on = async (mine: Partial<Base>, other: Partial<Base>) => (await joined(mine, { ...NONE, ...other })).now.on;
    expect(await on({ on: a }, { on: b })).toEqual(b); expect(await on({ on: b }, { on: a })).toEqual(b); expect(await on({}, { on: a })).toEqual(a); expect(await on({ on: a }, {})).toEqual(a);
    // 一样晚：用手上的
    expect(await on({ on: a }, { on: { ...b, at: T } })).toEqual(a);
    // 学完的：自己这边、那边，记在哪边都算；第 0 天学完的也算
    expect(await on({ lessons: { '1-05': D } }, { on: a })).toBeUndefined(); expect(await on({ on: a }, { lessons: { '1-05': 0 } })).toBeUndefined();
    expect(await on({ on: a, lessons: { '1-06': D } }, { on: b })).toEqual(a); expect(await on({ on: b }, { on: a, lessons: { '1-06': D } })).toEqual(a);
    const { now } = await joined({ on: a }, { ...NONE, lessons: { '1-05': D } }); expect(now).not.toHaveProperty('on');
  });
  it('备份里的都没有手上的远：还是同一个对象', async () => {
    const { now, was } = await joined(ALL, { ...NONE, words: { 袋: { ear: lane(0) } }, lessons: { '1-01': D }, at: T - 9, on: { lesson: '1-04', at: T - 90_000 } }); expect(now).toBe(was);
    // 学完了写成 on: undefined 的，也算没有
    const x = await joined({ at: T, on: undefined }, { ...NONE, at: T }); expect(x.now).toBe(x.was);
  });
  it('老备份没有这一项、这一项读不懂：记录照样还原，手上的底子不动；有几条坏的，只收好的', async () => {
    const s = await open(); s.updateBase(() => ALL); const was = s.getBase(), text = data.get(KEY), x = JSON.parse(await s.exportBackup().text()); x.learn.filter = R; delete x.base;
    for (const base of [undefined, 'x', 3, null, [1], {}]) {
      s.setPrefs({ size: 1 }); s.restoreBackup((await s.readBackup(file({ ...x, base }))).learn);
      expect(s.getLearn()).toMatchObject({ filter: R, prefs: { size: 0 } }); expect(s.getBase(), JSON.stringify(base)).toBe(was); expect(data.get(KEY)).toBe(text);
    }
    s.restoreBackup((await s.readBackup(file({ type: 'kiwari-learning', history: { heard: [C1] } }))).learn); expect(s.getBase()).toBe(was);
    s.restoreBackup((await s.readBackup(file({ ...x, base: { words: { 袋: 3, 新: { off: true } }, lessons: 'x' } }))).learn); expect(s.getBase()).toEqual({ ...ALL, words: { ...ALL.words, 新: { off: true } } });
  });
  it('清空全部记录：一起清，关了再开也没有；本来没有，就不多写一个键', async () => {
    const s = await open(); s.clearAll(); expect(data.has(KEY)).toBe(false);
    s.updateBase(() => ALL); s.clearAll(); expect(s.getBase()).toEqual(NONE); expect(stored()).toEqual({ v: 1, got: NONE });
    const t = await open(); expect(t.getBase()).toEqual(NONE); t.updateBase(lesson('1-01', D)); expect(t.getBase()).toEqual({ ...NONE, lessons: { '1-01': D } });
  });
  it('只有时刻、只有学到一半的，也算有东西：清空一起清', async () => {
    for (const x of [{ at: T }, { on: ALL.on }]) { data.clear(); const s = await open(); s.updateBase((b) => ({ ...b, ...x })); expect((await open()).getBase()).toEqual({ ...NONE, ...x }); s.clearAll(); expect(s.getBase()).toEqual(NONE); expect(stored()).toEqual({ v: 1, got: NONE }); }
  });
  it('清空的时候存不进去：不报错，照样清掉；没存进去的改动也不会再冒出来', async () => {
    const s = await open(); s.updateBase(() => ALL); full = (k) => k === KEY; s.updateBase(lesson('1-09', D));
    expect(() => s.clearAll()).not.toThrow(); expect(s.getBase()).toEqual(NONE); expect(data.has(KEY)).toBe(false);
    full = () => false; fire('pagehide'); expect((await open()).getBase()).toEqual(NONE);
  });
});

describe('多个标签页', () => {
  it('别的标签页改了：这边跟着有；通知还没到这边就改，也不盖掉它的', async () => {
    const s = await open(); s.updateBase(lesson('1-01', D));
    data.set(KEY, disk(ALL)); fire('storage', { key: KEY }); expect(s.getBase()).toEqual(ALL);
    data.set(KEY, disk({ ...ALL, topics: { food: D, rain: D } })); s.updateBase(word('新', { off: true }));
    expect(stored()).toEqual({ v: 1, got: { ...ALL, topics: { food: D, rain: D }, words: { ...ALL.words, 新: { off: true } } } });
    const was = s.getBase(); fire('storage', { key: FULL }); expect(s.getBase()).toBe(was);
  });
  it('这边有没存进去的，别的标签页又写了：在它的上面重做一遍，两边的都在', async () => {
    const s = await open(); full = (k) => k === KEY; s.updateBase(lesson('1-01', D)); s.updateBase((b) => ({ ...b, topics: { ...b.topics, food: (b.topics.food ?? 0) + 1 } }));
    data.set(KEY, disk({ ...NONE, lessons: { '1-02': D }, topics: { food: 5 } })); fire('storage', { key: KEY });
    const both = { ...NONE, lessons: { '1-01': D, '1-02': D }, topics: { food: 6 } }; expect(s.getBase()).toEqual(both);
    full = () => false; visible = 'hidden'; fire('visibilitychange'); expect(stored()).toEqual({ v: 1, got: both });
  });
  it('别的标签页清空了：这边也空；整个存储被清掉、切走时清的没收到通知，也是', async () => {
    const s = await open(); s.updateBase(() => ALL); data.set(KEY, disk(NONE)); fire('storage', { key: KEY }); expect(s.getBase()).toEqual(NONE);
    s.updateBase(() => ALL); data.clear(); fire('storage', { key: null }); expect(s.getBase()).toEqual(NONE);
    s.updateBase(() => ALL); data.set(KEY, disk(NONE)); fire('visibilitychange'); expect(s.getBase()).toEqual(NONE);
  });
  it('这台设备一时读不出来、被写乱了：眼前的留着，下次改动把好的写回去', async () => {
    const s = await open(); s.updateBase(() => ALL); data.delete(KEY); fire('visibilitychange'); expect(s.getBase()).toEqual(ALL);
    data.set(KEY, '{坏的'); fire('visibilitychange'); fire('storage', { key: KEY }); expect(s.getBase()).toEqual(ALL);
    s.updateBase(lesson('1-04', D)); expect(stored()).toEqual({ v: 1, got: { ...ALL, lessons: { ...ALL.lessons, '1-04': D } } });
  });
});

describe('页面上', () => {
  it('useBase：变了叫一次，没变不叫；跟看学习记录的各叫各的', async () => {
    let hook: { sub: (f: () => void) => () => void; get: () => unknown } | undefined;
    vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (sub: (f: () => void) => () => void, get: () => unknown) => { hook = { sub, get }; return get(); } }));
    const s = await open(), told = vi.fn(); expect(s.useBase()).toBe(s.getBase()); const stop = hook!.sub(told);
    s.updateBase(() => ALL); expect(told).toHaveBeenCalledTimes(1); expect(hook!.get()).toBe(s.getBase());
    s.updateBase((b) => b); s.setPrefs({ speed: 0.9 }); s.flush(); expect(told).toHaveBeenCalledTimes(1);
    s.clearAll(); expect(told).toHaveBeenCalledTimes(2); s.clearAll(); expect(told).toHaveBeenCalledTimes(2);
    stop(); s.updateBase(() => ALL); expect(told).toHaveBeenCalledTimes(2);
  });
});
