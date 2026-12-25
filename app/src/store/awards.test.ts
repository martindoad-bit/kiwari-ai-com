/**
 * 图鉴得过的星（store/awards.ts）：只升不降，自己一个键，不碰学习记录。
 * 最要紧的是「图鉴不改学习记录」那一组：给星前后，kiwari.17、16、15 三份一个字都不变。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import type { Awards } from './awards';
import { fixLearn15 } from './v15.fixture';

const KEY = 'kiwari.awards', FULL = 'kiwari.17', K16 = 'kiwari.16', K15 = 'kiwari.15', LEARN = [FULL, K16, K15];
const T = 1_000_000_000_000, DAY = 86400000;
const R = { fresh: false, order: 'mix' as const, places: ['1'], levels: [2 as const] };
const [C1] = UNITS['1.1'].clips.map((c) => c.id);
/** 一星、二星，都是 T 那时候按第 1 版规矩给的 */
const A = { lv: 1 as const, rule: 1, at: [T] }, B = { lv: 2 as const, rule: 1, at: [T, T] };

let data: Map<string, string>, on: Record<string, ((e?: unknown) => void)[]>, visible: string;
/** 哪些键存不进去 */
let full: (k: string) => boolean;
/** 每写一次、删一次记一笔：动的是哪个键 */
let wrote: string[];
/** 重新打开一次页面 */
async function open() {
  vi.resetModules(); on = {};
  const store = await import('./index'), awards = await import('./awards');
  return { ...store, ...awards };
}
/** 浏览器发来的通知：听的人都叫到 */
const fire = (k: string, e?: unknown) => { for (const f of on[k] ?? []) f(e); };
const stored = (): unknown => JSON.parse(data.get(KEY)!);
/** 存着的样子 */
const disk = (a: Awards) => JSON.stringify({ v: 1, got: a });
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

describe('给星', () => {
  it('只升不降：到过三星，再给一星、二星、三星都不动，规矩换了版本也不动', async () => {
    const s = await open();
    s.award('1', 2, 1, T);
    expect(s.getAwards()).toEqual({ 1: { lv: 2, rule: 1, at: [T, T] } });
    s.award('1', 3, 2, T + DAY);
    const top = { lv: 3, rule: 2, at: [T, T, T + DAY] };
    expect(s.getAwards()).toEqual({ 1: top });
    s.award('1', 1, 3, T + 2 * DAY); s.award('1', 2, 3, T + 2 * DAY); s.award('1', 3, 3, T + 2 * DAY);
    expect(s.getAwards()).toEqual({ 1: top }); expect(stored()).toEqual({ v: 1, got: { 1: top } });
  });
  it('已经有这一级再给一次：还是原来那个对象，存储一次都没再写', async () => {
    const s = await open(); s.award('1', 2, 1, T); s.award('2', 1, 1, T);
    const was = s.getAwards(), one = was['1'], text = data.get(KEY); wrote = [];
    s.award('1', 2, 1, T + 5); s.award('1', 1, 1, T + 5); s.award('1', 2, 9, T + 5); s.award('2', 1, 1, T + 5);
    expect(s.getAwards()).toBe(was); expect(s.getAwards()['1']).toBe(one); expect(wrote).toEqual([]); expect(data.get(KEY)).toBe(text);
    // 别的地方升了，这个地方还是原来那个对象
    s.award('2', 2, 1, T + 5); expect(s.getAwards()['1']).toBe(one);
  });
  it('一次跳级：中间那几级的时间补成同一个；一级一级来的，各是各的时间', async () => {
    const s = await open();
    s.award('2', 3, 1, T); s.award('3', 1, 1, T); s.award('3', 3, 1, T + DAY); s.award('4', 1, 1, T); s.award('4', 2, 1, T + DAY); s.award('4', 3, 2, T + 2 * DAY);
    expect(s.getAwards()).toEqual({ 2: { lv: 3, rule: 1, at: [T, T, T] }, 3: { lv: 3, rule: 1, at: [T, T + DAY, T + DAY] }, 4: { lv: 3, rule: 2, at: [T, T + DAY, T + 2 * DAY] } });
  });
  it('给了马上写，不等；关了再开还在，接着升', async () => {
    const s = await open(); expect(data.has(KEY)).toBe(false);
    s.award('1', 1, 1, T);
    expect(stored()).toEqual({ v: 1, got: { 1: A } });
    s.award('2', 2, 1, T);
    const t = await open(); expect(t.getAwards()).toEqual({ 1: A, 2: B });
    t.award('1', 2, 2, T + DAY); expect((await open()).getAwards()).toEqual({ 1: { lv: 2, rule: 2, at: [T, T + DAY] }, 2: B });
  });
  it('打开的时候只读不写：没得过星，就没有这个键', async () => {
    const s = await open(); s.getAwards(); fire('pagehide'); fire('visibilitychange'); vi.advanceTimersByTime(60_000);
    expect(data.has(KEY)).toBe(false); expect(wrote).toEqual([]);
  });
  it('存着的读不懂：当空的，不报错，也不动它；再给星，存下的是好的一份', async () => {
    for (const bad of ['{坏的', '', '3', '"x"', 'null', '[]', '{"v":1}', '{"v":1,"got":[1]}', '{"got":"x"}', JSON.stringify({ 1: A })]) {
      data.set(KEY, bad);
      const s = await open(); expect(s.getAwards(), bad).toEqual({}); expect(data.get(KEY), bad).toBe(bad);
      s.award('1', 1, 1, T); expect((await open()).getAwards(), bad).toEqual({ 1: A });
    }
  });
  it('里面有几条坏的：好的留下，坏的扔掉；星数在、时间缺了的补上，多了的不要', async () => {
    data.set(KEY, JSON.stringify({ v: 1, got: { 1: { lv: 2, rule: 1, at: [5, 6] }, 2: { lv: 9, rule: 1, at: [1] }, 3: 'x', 4: { lv: 3, rule: 'x', at: [7] }, 5: { lv: 1, rule: 2, at: [8, 9, 10] }, 6: null, 7: { lv: 2 }, 8: [1], 9: { lv: '2', rule: 1, at: [1, 2] } } }));
    expect((await open()).getAwards()).toEqual({ 1: { lv: 2, rule: 1, at: [5, 6] }, 4: { lv: 3, rule: 0, at: [7, 7, 7] }, 5: { lv: 1, rule: 2, at: [8] }, 7: { lv: 2, rule: 0, at: [0, 0] } });
  });
  it('以后的版本加的字段，这一版不认识也留着：升了星、存回去都还在', async () => {
    data.set(KEY, JSON.stringify({ v: 1, got: { 1: { lv: 1, rule: 1, at: [5], look: 'a' } } }));
    const s = await open(); s.award('1', 2, 1, T); s.award('2', 1, 1, T);
    expect(stored()).toEqual({ v: 1, got: { 1: { lv: 2, rule: 1, at: [5, T], look: 'a' }, 2: A } });
  });
  it('存不进去：不报错，这次打开期间照样记着；又存得进去了，切走时、下一次给星时补上', async () => {
    const s = await open(); full = (k) => k === KEY;
    expect(() => s.award('1', 2, 1, T)).not.toThrow();
    expect(s.getAwards()).toEqual({ 1: B }); expect(data.has(KEY)).toBe(false);
    const was = s.getAwards(); s.award('1', 2, 1, T); expect(s.getAwards()).toBe(was);
    full = () => false; fire('pagehide'); expect(stored()).toEqual({ v: 1, got: { 1: B } });
    full = (k) => k === KEY; s.award('2', 1, 1, T); full = () => false; s.award('3', 1, 1, T);
    expect((await open()).getAwards()).toEqual({ 1: B, 2: A, 3: A });
  });
  it('整个存储都用不了：照样能给、能看、能清', async () => {
    vi.stubGlobal('localStorage', undefined);
    const s = await open(); expect(() => s.award('1', 1, 1, T)).not.toThrow();
    fire('pagehide'); fire('visibilitychange'); fire('storage', { key: KEY });
    expect(s.getAwards()).toEqual({ 1: A });
    expect(() => s.clearAll()).not.toThrow(); expect(s.getAwards()).toEqual({});
  });
  it('传错了的不记：没有的星数、空的地方、不是数的时间和版本', async () => {
    const s = await open(), was = s.getAwards();
    s.award('1', 0 as 1, 1, T); s.award('1', 4 as 3, 1, T); s.award('1', 1.5 as 1, 1, T); s.award('', 1, 1, T); s.award('1', 1, NaN, T); s.award('1', 1, 1, Infinity); s.award(1 as unknown as string, 1, 1, T);
    expect(s.getAwards()).toBe(was); expect(wrote).toEqual([]);
  });
  it('地方的号跟对象自带的名字撞了也不出事', async () => {
    const s = await open(); for (const k of ['constructor', '__proto__', 'toString']) { s.award(k, 1, 1, T); s.award(k, 2, 1, T); s.award(k, 1, 1, T); }
    const got = (await open()).getAwards(); expect(Object.keys(got).sort()).toEqual(['__proto__', 'constructor', 'toString']); expect(Object.values(got)).toEqual([B, B, B]);
  });
});

describe('图鉴不改学习记录', () => {
  it('给星前后：学习记录还是同一个对象，kiwari.17、16、15 三份一个字都没变，看记录的页面也没被叫', async () => {
    const s = await open();
    s.update((l) => ({ ...l, filter: R, clips: { [C1]: { heard: 2, at: 5, later: 6 } } })); s.setPrefs({ speed: 0.9 }); s.flush();
    const learn = s.getLearn(), was = three(), told = vi.fn(); s.sub(told); wrote = [];
    expect(was.every((x) => typeof x === 'string' && x.length > 100)).toBe(true);
    s.award('1', 1, 1, T); s.award('1', 3, 1, T + 1); s.award('1', 3, 1, T + 2); s.award('2', 2, 2, T + 3); s.award('1', 1, 5, T + 4);
    vi.advanceTimersByTime(60_000); fire('pagehide'); visible = 'hidden'; fire('visibilitychange'); visible = 'visible'; fire('visibilitychange'); fire('storage', { key: KEY });
    expect(s.getLearn()).toBe(learn); expect(three()).toEqual(was); expect(told).not.toHaveBeenCalled();
    // 写过的只有自己那个键，升一次写一次
    expect(wrote).toEqual([KEY, KEY, KEY]);
    expect((await open()).getLearn()).toEqual(learn); expect(three()).toEqual(was);
  });
  it('学习记录有还没写的改动时给星：不替它提前写，也不耽误它照常写；那三份里没有星', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R }));
    const learn = s.getLearn(); s.award('1', 1, 1, T);
    expect(s.getLearn()).toBe(learn); expect(LEARN.some((k) => data.has(k))).toBe(false); expect(stored()).toEqual({ v: 1, got: { 1: A } });
    vi.advanceTimersByTime(500); expect(JSON.parse(data.get(FULL)!).filter).toEqual(R);
    for (const k of LEARN) expect(data.get(k)).not.toMatch(/awards|"got"/);
    expect(s.getLearn()).not.toHaveProperty('awards');
  });
  it('改学习记录不碰星：那个键一个字没变，星还是同一个对象', async () => {
    const s = await open(); s.award('1', 2, 1, T); const was = s.getAwards(), text = data.get(KEY); wrote = [];
    s.update((l) => ({ ...l, filter: R, clips: { [C1]: { heard: 1, at: 5 } } })); s.setPrefs({ speed: 0.9 }); s.flush(); vi.advanceTimersByTime(60_000);
    expect(s.getAwards()).toBe(was); expect(data.get(KEY)).toBe(text); expect(wrote).not.toContain(KEY); expect(wrote).toContain(FULL);
  });
  it('程序退回旧版用一圈再回来：旧版只认它那几份，星原样在', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R })); s.flush(); s.award('1', 2, 1, T); const text = data.get(KEY);
    // V15 读进来、改一样、存回去：只剩它认识的字段
    const old = fixLearn15(JSON.parse(data.get(K15)!)); data.set(K15, JSON.stringify({ ...old, prefs: { ...old.prefs, noise: !old.prefs.noise } }));
    const t = await open(); expect(t.getLearn().prefs.noise).toBe(!s.getLearn().prefs.noise);
    expect(t.getAwards()).toEqual({ 1: B }); expect(data.get(KEY)).toBe(text);
  });
});

describe('备份、清空', () => {
  it('新备份带着星走：清空以后还原，星回来；学习记录里没有星', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R })); s.award('1', 2, 1, T); s.award('2', 1, 1, T);
    const was = s.getAwards(), text = await s.exportBackup().text(), x = JSON.parse(text);
    expect(x.awards).toEqual({ 1: B, 2: A }); expect(x.version).toBe(17); expect(x.learn).not.toHaveProperty('awards');
    s.clearAll(); expect(s.getAwards()).toEqual({});
    // 只是读，还没还原
    const back = await s.readBackup(file(text)); expect(s.getAwards()).toEqual({}); expect(back.learn).not.toHaveProperty('awards');
    s.restoreBackup(back.learn);
    expect(s.getAwards()).toEqual(was); expect(s.getLearn().filter).toEqual(R); expect((await open()).getAwards()).toEqual(was);
  });
  it('还原时每个地方取星多的：手上高的不降，备份里高的升上来，一样多用手上的；再还原一次什么都不变', async () => {
    const s = await open(); s.award('1', 1, 1, T); s.award('2', 2, 1, T); s.award('3', 1, 1, T);
    const text = await s.exportBackup().text();
    s.clearAll(); s.award('1', 3, 2, T + DAY); s.award('2', 1, 2, T + DAY); s.award('3', 1, 2, T + DAY); s.award('5', 1, 2, T + DAY);
    const mine = s.getAwards();
    s.restoreBackup((await s.readBackup(file(text))).learn);
    const now = s.getAwards(), late = { lv: 1, rule: 2, at: [T + DAY] };
    expect(now).toEqual({ 1: { lv: 3, rule: 2, at: [T + DAY, T + DAY, T + DAY] }, 2: B, 3: late, 5: late });
    expect([now['1'], now['3'], now['5']]).toEqual([mine['1'], mine['3'], mine['5']]); expect(now['1']).toBe(mine['1']); expect(now['3']).toBe(mine['3']);
    expect((await open()).getAwards()).toEqual(now);
    wrote = []; s.restoreBackup((await s.readBackup(file(text))).learn);
    expect(s.getAwards()).toBe(now); expect(wrote).not.toContain(KEY);
  });
  it('老备份（没有星这一项）照样能还原，手上的星不动', async () => {
    const s = await open(); s.award('1', 2, 1, T); const was = s.getAwards(), text = data.get(KEY);
    // 上一版导出的 V17 备份
    const v17 = JSON.parse(await s.exportBackup().text()); delete v17.awards; v17.learn.filter = R;
    s.restoreBackup((await s.readBackup(file(v17))).learn); expect(s.getLearn().filter).toEqual(R);
    expect(s.getAwards()).toBe(was); expect(data.get(KEY)).toBe(text);
    // 再往前两版的
    s.restoreBackup((await s.readBackup(file({ app: 'kiwari', version: 14, at: 3, learn: { v: 14, unit: '5.3', clips: { [C1]: { heard: 1 } }, saved: [] } }))).learn); expect(s.getLearn().filter.places).toEqual(['5']);
    s.restoreBackup((await s.readBackup(file({ type: 'kiwari-learning', history: { heard: [C1] } }))).learn); expect(s.heardCount()).toBe(1);
    expect(s.getAwards()).toBe(was); expect(data.get(KEY)).toBe(text); expect((await open()).getAwards()).toEqual({ 1: B });
  });
  it('备份里的星读不懂、有几条坏的：记录照样还原，星只收好的', async () => {
    const s = await open(); s.award('1', 1, 1, T); const base = JSON.parse(await s.exportBackup().text()); base.learn.filter = R;
    for (const awards of ['x', 3, null, [1], { 1: 'x', 2: { lv: 7 } }]) {
      s.clearAll(); s.award('1', 1, 1, T); s.restoreBackup((await s.readBackup(file({ ...base, awards }))).learn);
      expect(s.getLearn().filter, JSON.stringify(awards)).toEqual(R); expect(s.getAwards(), JSON.stringify(awards)).toEqual({ 1: A });
    }
    s.restoreBackup((await s.readBackup(file({ ...base, awards: { 1: { lv: 9 }, 2: { lv: 2, rule: 1, at: [T, T] }, 3: 'x' } }))).learn);
    expect(s.getAwards()).toEqual({ 1: A, 2: B });
  });
  it('清空全部记录：星一起清，关了再开也没有，重新从一星来；本来没有星，就不多写一个键', async () => {
    const s = await open(); s.clearAll(); expect(data.has(KEY)).toBe(false);
    s.update((l) => ({ ...l, filter: R })); s.award('1', 3, 1, T); s.clearAll();
    expect(s.getAwards()).toEqual({}); expect(s.getLearn()).toEqual(s.emptyLearn()); expect(stored()).toEqual({ v: 1, got: {} });
    const t = await open(); expect(t.getAwards()).toEqual({}); expect(t.getLearn()).toEqual(t.emptyLearn());
    t.award('1', 1, 1, T + DAY); expect(t.getAwards()).toEqual({ 1: { lv: 1, rule: 1, at: [T + DAY] } });
  });
  it('清空的时候存不进去：不报错，星照样清掉', async () => {
    const s = await open(); s.award('1', 1, 1, T); full = (k) => k === KEY;
    expect(() => s.clearAll()).not.toThrow(); expect(s.getAwards()).toEqual({}); expect(data.has(KEY)).toBe(false);
    full = () => false; expect((await open()).getAwards()).toEqual({});
  });
});

describe('多个标签页', () => {
  it('别的标签页给了星：这边跟着有；通知还没到这边就给星，也不盖掉它的', async () => {
    const s = await open(); s.award('1', 1, 1, T);
    data.set(KEY, disk({ 1: A, 2: B })); fire('storage', { key: KEY });
    expect(s.getAwards()).toEqual({ 1: A, 2: B });
    data.set(KEY, disk({ 1: A, 2: B, 3: A })); s.award('4', 1, 1, T);
    expect(stored()).toEqual({ v: 1, got: { 1: A, 2: B, 3: A, 4: A } });
    // 别处已经给到二星了，这边再给一星：不降
    data.set(KEY, disk({ 1: B })); s.award('1', 1, 1, T + DAY); expect(s.getAwards()).toEqual({ 1: B }); expect(stored()).toEqual({ v: 1, got: { 1: B } });
    // 别的键的通知不管
    const was = s.getAwards(); fire('storage', { key: FULL }); expect(s.getAwards()).toBe(was);
  });
  it('别的标签页清空了：这边也空；整个存储被清掉、切走时清的没收到通知，也是', async () => {
    const s = await open(); s.award('1', 1, 1, T);
    data.set(KEY, disk({})); fire('storage', { key: KEY }); expect(s.getAwards()).toEqual({});
    s.award('1', 1, 1, T); data.clear(); fire('storage', { key: null }); expect(s.getAwards()).toEqual({});
    s.award('1', 1, 1, T); data.set(KEY, disk({})); fire('visibilitychange'); expect(s.getAwards()).toEqual({});
    s.award('2', 1, 1, T); expect(stored()).toEqual({ v: 1, got: { 2: A } });
  });
  it('这台设备一时读不出来、被写乱了：眼前的星留着，下次给星把好的写回去', async () => {
    const s = await open(); s.award('1', 1, 1, T);
    data.delete(KEY); fire('visibilitychange'); expect(s.getAwards()).toEqual({ 1: A });
    data.set(KEY, '{坏的'); fire('visibilitychange'); fire('storage', { key: KEY }); expect(s.getAwards()).toEqual({ 1: A });
    s.award('2', 1, 1, T); expect(stored()).toEqual({ v: 1, got: { 1: A, 2: A } });
  });
  it('这边有没存进去的，别的标签页又写了：两边的都在，每个地方取星多的', async () => {
    const s = await open(); full = (k) => k === KEY; s.award('1', 2, 1, T); s.award('2', 1, 1, T);
    data.set(KEY, disk({ 1: A, 2: B, 3: A })); fire('storage', { key: KEY });
    expect(s.getAwards()).toEqual({ 1: B, 2: B, 3: A });
    full = () => false; visible = 'hidden'; fire('visibilitychange');
    expect(stored()).toEqual({ v: 1, got: { 1: B, 2: B, 3: A } });
  });
});

describe('页面上', () => {
  it('useAwards：星变了叫一次，没变不叫；跟看学习记录的各叫各的', async () => {
    let hook: { sub: (f: () => void) => () => void; get: () => unknown } | undefined;
    vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (sub: (f: () => void) => () => void, get: () => unknown) => { hook = { sub, get }; return get(); } }));
    const s = await open(), told = vi.fn();
    expect(s.useAwards()).toBe(s.getAwards());
    const stop = hook!.sub(told);
    s.award('1', 1, 1, T); expect(told).toHaveBeenCalledTimes(1); expect(hook!.get()).toBe(s.getAwards()); expect(s.useAwards()).toEqual({ 1: A });
    s.award('1', 1, 1, T); expect(told).toHaveBeenCalledTimes(1);
    s.setPrefs({ speed: 0.9 }); s.flush(); expect(told).toHaveBeenCalledTimes(1);
    s.clearAll(); expect(told).toHaveBeenCalledTimes(2);
    s.clearAll(); expect(told).toHaveBeenCalledTimes(2);
    stop(); s.award('1', 1, 1, T); expect(told).toHaveBeenCalledTimes(2);
  });
});
