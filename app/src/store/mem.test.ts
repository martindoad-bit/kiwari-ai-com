/**
 * 单词和句子记到哪了（mem.ts）。存取的办法在 box.ts，练习时间也用它，所以「存取」「多个标签页」只在这里试。
 * 最要紧的：读坏了、存不进去、别处写过，都不丢；两台设备合起来，谁也不丢。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mem, MemBox, Try } from './mem';

const KEY = 'kiwari.mem', BAD = 'kiwari.mem.broken', LEARN = ['kiwari.17', 'kiwari.16', 'kiwari.15'], T = Date.UTC(2026, 11, 20, 4), D = 20807;
const NONE: MemBox = { items: {}, set: { words: 10, lines: 5 } };
const t = (day: number, g: Try['g'] = 3, k = 'ear'): Try => ({ day, g, k });
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3.2, d: 5.1, due: D + 3, last: D, from: D - 9, n: 2, tries: [t(D - 9, 1), t(D)], ...x });
const ALL: MemBox = { items: { 'w:会社': mem(), 's:1-03': mem({ easy: true, s: 21 }), 'l:1.1-01/2': mem({ off: true }), 'n:o:1': mem({ n: 1, tries: [t(D)] }) }, set: { words: 20, lines: 0, book: 'n5' } };
const put = (id: string, m: Mem) => (b: MemBox): MemBox => ({ ...b, items: { ...b.items, [id]: m } });

let data: Map<string, string>, on: Record<string, ((e?: unknown) => void)[]>, visible: string, full: (k: string) => boolean, wrote: string[];
async function open() { vi.resetModules(); on = {}; return import('./index'); }
const fire = (k: string, e?: unknown) => { for (const f of on[k] ?? []) f(e); };
const disk = (b: unknown) => JSON.stringify({ v: 1, got: b }), stored = (): unknown => JSON.parse(data.get(KEY)!);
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
  it('改了马上写；关了再开，一样都不少；没学过就没有这个键', async () => {
    const s = await open(); expect(s.getMem()).toEqual(NONE); fire('pagehide'); expect(wrote).toEqual([]);
    s.updateMem(() => ALL); expect(stored()).toEqual({ v: 1, got: ALL }); expect((await open()).getMem()).toEqual(ALL);
  });
  it('给回原来那份就是没改：还是那个对象，不写', async () => { const s = await open(); s.updateMem(() => ALL); const was = s.getMem(); wrote = []; s.updateMem((b) => b); expect(s.getMem()).toBe(was); expect(wrote).toEqual([]); });
  it('不碰学习记录那三份，学习记录也不碰它', async () => {
    const s = await open(); s.updateMem(() => ALL); expect(wrote).toEqual([KEY]); wrote = []; s.setPrefs({ kana: false }); s.flush(); expect(wrote).not.toContain(KEY); for (const k of LEARN) expect(data.get(k)).not.toMatch(/"(items|tries":\[)/);
  });
  it('存不进去：照样记着；又存得进去了，切走时、下一次改动时补上', async () => {
    const s = await open(); full = (k) => k === KEY; expect(() => s.updateMem(put('w:a', mem()))).not.toThrow(); expect(data.has(KEY)).toBe(false); expect(Object.keys(s.getMem().items)).toEqual(['w:a']);
    full = () => false; fire('pagehide'); expect(stored()).toEqual({ v: 1, got: { ...NONE, items: { 'w:a': mem() } } });
    full = (k) => k === KEY; s.updateMem(put('w:b', mem())); full = () => false; s.updateMem(put('w:c', mem())); expect(Object.keys((await open()).getMem().items)).toEqual(['w:a', 'w:b', 'w:c']);
  });
  it('整个存储都用不了：照样能改、能看、能清', async () => {
    vi.stubGlobal('localStorage', undefined); const s = await open(); s.updateMem(() => ALL); s.addTime('quiz', 5); fire('pagehide'); fire('visibilitychange'); fire('storage', { key: KEY }); expect(s.getMem()).toEqual(ALL); expect(() => s.clearAll()).not.toThrow(); expect(s.getMem()).toEqual(NONE);
  });
  it('2000 个词、200 句都答满 12 次，存得下、读得回', async () => {
    const m = mem({ s: 123.45678901, d: 5.12345678, n: 40, tries: Array.from({ length: 12 }, (_, i) => t(D + i)) }), b: MemBox = { ...NONE, items: Object.fromEntries(Array.from({ length: 2200 }, (_, i) => [`w:言葉${i}`, m])) };
    const s = await open(); s.updateMem(() => b); expect((await open()).getMem()).toEqual(b);
    // 浏览器一个网站约给 500 万字，学习记录还要用
    expect(data.get(KEY)!.length).toBeLessThan(1_300_000);
  });
  it('useMem：变了叫一次，没变不叫', async () => {
    let hook: { sub: (f: () => void) => () => void; get: () => unknown }[] = [];
    vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (sub: (f: () => void) => () => void, get: () => unknown) => { hook.push({ sub, get }); return get(); } }));
    const s = await open(), told = vi.fn(); expect(s.useMem()).toBe(s.getMem()); const stop = hook[0].sub(told); s.updateMem(() => ALL); expect(told).toHaveBeenCalledTimes(1); expect(hook[0].get()).toBe(s.getMem()); s.updateMem((b) => b); s.setPrefs({ size: 1 }); s.addTime('hear', 3); expect(told).toHaveBeenCalledTimes(1); stop(); s.clearMem(); expect(told).toHaveBeenCalledTimes(1);
  });
});

describe('坏数据', () => {
  it('整份读不懂：当空的，不动它；再改，存下好的一份，坏的另外留着；清空一起清', async () => {
    for (const bad of ['{坏的', '3', '[]', '{"v":1}', '{"v":1,"got":[1]}', JSON.stringify(ALL)]) {
      data.clear(); data.set(KEY, bad); const s = await open(); expect(s.getMem(), bad).toEqual(NONE); expect(data.get(KEY), bad).toBe(bad); expect(data.has(BAD)).toBe(false);
      s.updateMem(put('w:a', mem())); expect((await open()).getMem().items, bad).toEqual({ 'w:a': mem() }); expect(data.get(BAD), bad).toBe(bad);
      s.updateMem(put('w:b', mem())); expect(data.get(BAD)).toBe(bad); s.clearAll(); expect(data.has(BAD)).toBe(false);
    }
  });
  it('里面有几条坏的：好的留下，补得回来的补，补不回来的扔', async () => {
    data.set(KEY, disk({ items: {
      好: mem(), a: 3, b: null, c: {}, d: { s: 1, d: 5, tries: 'x' },
      // 稳定度、难度坏了：照隔了几天、照中间的补；几次答的、哪天答的，照记着的补
      e: { ...mem(), s: null, d: 'x' }, f: { due: D + 2, tries: [t(D), 3, { day: D, g: 9, k: 'ear' }, { day: 'x', g: 1 }, { day: D + 1, g: 2 }] }, g: { ...mem(), easy: 'yes', off: 1 }, h: { ...mem({ s: 0, d: 0, due: 0, last: 0, from: 0, n: 0, tries: [], off: true }) },
    }, set: { words: -3, lines: 7.8, book: 5 } }));
    expect((await open()).getMem()).toEqual({ items: { 好: mem(), e: mem({ s: 3, d: 5 }), f: { s: 1, d: 5, due: D + 2, last: D + 1, from: D, n: 2, tries: [t(D), { day: D + 1, g: 2, k: '' }] }, g: mem(), h: mem({ s: 0, d: 0, due: 0, last: 0, from: 0, n: 0, tries: [], off: true }) }, set: { words: 10, lines: 7 } });
  });
  it('只留最近 12 次，一共几次还记着', async () => { const tries = Array.from({ length: 20 }, (_, i) => t(D + i)); data.set(KEY, disk({ items: { a: mem({ tries, n: 20 }) } })); expect((await open()).getMem().items.a).toMatchObject({ n: 20, tries: tries.slice(8) }); });
  it('以后的版本加的字段，不认识也留着', async () => {
    const later = { items: { a: { ...mem(), star: 1, tries: [{ ...t(D), ms: 900 }] } }, set: { words: 10, lines: 5, voice: 'f' }, more: { x: 1 } }; data.set(KEY, disk(later)); const s = await open(); s.updateMem((b) => ({ ...b, set: { ...b.set, words: 12 } })); expect(stored()).toEqual({ v: 1, got: { ...later, set: { ...later.set, words: 12 } } });
  });
  it('编号跟对象自带的名字撞了也不出事', async () => { const s = await open(), ks = ['constructor', '__proto__', 'toString']; for (const k of ks) s.updateMem((b) => ({ ...b, items: { ...b.items, ...Object.fromEntries([[k, mem()]]) } })); const got = (await open()).getMem(); expect(Object.keys(got.items).sort()).toEqual([...ks].sort()); expect(Object.keys(s.joinMem(got, NONE).items).sort()).toEqual([...ks].sort()); });
});

describe('多个标签页', () => {
  it('别处写了：这边跟着有；通知还没到就改，也不盖掉它的', async () => {
    const s = await open(); s.updateMem(put('w:a', mem())); data.set(KEY, disk(ALL)); fire('storage', { key: KEY }); expect(s.getMem()).toEqual(ALL);
    data.set(KEY, disk(put('w:b', mem())(ALL))); s.updateMem(put('w:c', mem())); expect(Object.keys((stored() as { got: MemBox }).got.items)).toEqual([...Object.keys(ALL.items), 'w:b', 'w:c']);
  });
  it('这边有没存进去的，别处又写了：在它的上面重做一遍', async () => {
    const s = await open(); full = (k) => k === KEY; s.updateMem((b) => put('w:a', mem({ n: (b.items['w:a']?.n ?? 0) + 1 }))(b)); data.set(KEY, disk({ ...NONE, items: { 'w:a': mem({ n: 7 }) } })); fire('storage', { key: KEY }); expect(s.getMem().items['w:a'].n).toBe(8);
    full = () => false; visible = 'hidden'; fire('visibilitychange'); expect(stored()).toMatchObject({ got: { items: { 'w:a': { n: 8 } } } });
  });
  it('别处清空了，这边也空；一时读不出来、被写乱了，眼前的留着，下次改动写回去', async () => {
    const s = await open(); s.updateMem(() => ALL); data.clear(); fire('storage', { key: null }); expect(s.getMem()).toEqual(NONE);
    s.updateMem(() => ALL); data.delete(KEY); fire('visibilitychange'); expect(s.getMem()).toEqual(ALL); data.set(KEY, '{坏的'); fire('storage', { key: KEY }); expect(s.getMem()).toEqual(ALL);
    s.updateMem(put('w:a', mem())); expect(stored()).toEqual({ v: 1, got: put('w:a', mem())(ALL) }); expect(data.get(BAD)).toBe('{坏的');
  });
});

describe('两台设备合起来', () => {
  it('同一个词两边都答过：排到哪天听后答的那边，答的几次并起来；同一天的，听早来的那边', async () => {
    const { joinMem } = await open(), one = (m: Mem): MemBox => ({ ...NONE, items: { a: m } }), both = (x: Mem, y: Mem) => { const j = joinMem(one(x), one(y)); expect(joinMem(one(y), one(x))).toEqual(j); return j.items.a; };
    expect(both(mem({ last: D, due: D + 3, tries: [t(D - 9, 1), t(D)] }), mem({ s: 9, last: D + 2, due: D + 11, n: 3, from: D - 12, tries: [t(D - 9, 1), t(D + 1, 1), t(D + 2)] }))).toEqual(mem({ s: 9, last: D + 2, due: D + 11, from: D - 12, n: 4, tries: [t(D - 9, 1), t(D), t(D + 1, 1), t(D + 2)] }));
    expect(both(mem({ due: D + 8, s: 8 }), mem({ due: D + 1, s: 1, tries: [t(D, 1, 'zh')] }))).toMatchObject({ due: D + 1, s: 1, n: 3 });
    expect(both(mem({ off: true }), mem({ easy: true }))).toMatchObject({ off: true, easy: true });
  });
  it('只有一边有的都在；自己跟自己合不变；合过的再跟其中一份合也不变', async () => {
    const { joinMem } = await open(), a: MemBox = { items: { x: mem({ last: D + 1 }), z: mem() }, set: { words: 20, lines: 5 } }, b: MemBox = { items: { y: mem(), z: mem({ last: D + 1, tries: [t(D + 1, 2)] }) }, set: { words: 15, lines: 9 } }, j = joinMem(a, b);
    expect(Object.keys(j.items).sort()).toEqual(['x', 'y', 'z']); expect(joinMem(b, a)).toEqual(j); for (const m of [a, b, j]) { expect(joinMem(m, m)).toEqual(m); expect(joinMem(j, m)).toEqual(j); expect(joinMem(m, j)).toEqual(j); }
  });
  it('一天几个、哪一本：听最近用过的那台；它没动过，就用另一台的', async () => {
    const { joinMem } = await open(), at = (last: number, set: MemBox['set']): MemBox => ({ items: { [`w:${last}`]: mem({ last }) }, set });
    expect(joinMem(at(D, { words: 20, lines: 5 }), at(D + 1, { words: 5, lines: 5, book: 'n4' })).set).toEqual({ words: 5, lines: 5, book: 'n4' }); expect(joinMem(at(D, { words: 20, lines: 5 }), at(D + 1, NONE.set)).set.words).toBe(20);
  });
});

describe('备份、清空、旧版来回', () => {
  it('导出再导入一样都不少；再还原一次什么都不变，不重写', async () => {
    const s = await open(); s.updateMem(() => ALL); s.addTime('say', 30); const time = s.getTime(), text = await s.exportBackup().text(); expect(JSON.parse(text)).toMatchObject({ version: 17, mem: ALL, time });
    s.clearAll(); expect([s.getMem(), s.getTime().days]).toEqual([NONE, {}]); expect(stored()).toEqual({ v: 1, got: NONE });
    const back = await s.readBackup(file(text)); expect(s.getMem()).toEqual(NONE); s.restoreBackup(back.learn); expect(s.getMem()).toEqual(ALL); expect(s.getTime().days).toEqual(time.days);
    const was = [s.getMem(), s.getTime()]; wrote = []; s.restoreBackup(back.learn); expect(s.getMem()).toBe(was[0]); expect(s.getTime()).toBe(was[1]); expect(wrote).not.toContain(KEY); expect(wrote).not.toContain('kiwari.time');
  });
  it('还原是合，不是换：手上后来学的留着', async () => { const s = await open(); s.updateMem(put('w:旧', mem())); const text = await s.exportBackup().text(); s.updateMem(put('w:新', mem())); s.restoreBackup((await s.readBackup(file(text))).learn); expect(Object.keys(s.getMem().items)).toEqual(['w:旧', 'w:新']); });
  it('老备份没有这两项、这两项读不懂：记录照样还原，手上的不动', async () => {
    const s = await open(); s.updateMem(() => ALL); const was = s.getMem(), x = JSON.parse(await s.exportBackup().text()); x.learn.prefs.size = 2;
    for (const mem of [undefined, 3, 'x', null, [1], {}]) { s.setPrefs({ size: 0 }); s.restoreBackup((await s.readBackup(file({ ...x, mem, time: mem }))).learn); expect(s.getLearn().prefs.size).toBe(2); expect(s.getMem()).toBe(was); }
  });
  it('旧版里清空过、用过一圈：它不认识这个键，还在', async () => { const s = await open(); s.updateMem(() => ALL); s.flush(); for (const k of LEARN) data.delete(k); const u = await open(); expect(u.getMem()).toEqual(ALL); u.clearAll(); expect((await open()).getMem()).toEqual(NONE); });
});
