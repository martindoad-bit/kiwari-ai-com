/**
 * 变形练到哪了（forms.ts）。存取的办法跟 mem.ts 是同一份（box.ts），可这个键上也各试一遍：读坏了、存不进去、别处写过、退回旧版再升上来，都不丢。
 * 最要紧的是合：两台设备各练了几天，谁也不丢；同一回不数两遍；哪一下在前，合完还是原来的先后。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormBox, FormTry } from './forms';

const KEY = 'kiwari.forms', BAD = 'kiwari.forms.broken', OTHERS = ['kiwari.17', 'kiwari.16', 'kiwari.15', 'kiwari.grade', 'kiwari.mem', 'kiwari.time', 'kiwari.base', 'kiwari.awards'], T = Date.UTC(2027, 0, 2, 4), NOW = T / 1000, D = 20820;
const NONE: FormBox = { tries: {}, seen: {} };
/** 那天的第 n 秒（都比 NOW 晚） */
const sec = (day: number, n = 0) => day * 86400 + 20000 + n;
const t = (day: number, ok = true, k: FormTry['k'] = 'tail', n = 0): FormTry => ({ day, at: sec(day, n), ok, k });
/** 一天里的几回，从第 n 秒起一秒一回：o 对、x 错 */
const run = (s: string, day = D, n = 0, k: FormTry['k'] = 'tail') => [...s].map((c, i) => t(day, c === 'o', k, n + i));
/** 没有 at 的老样子 */
const bare = (ts: FormTry[]) => ts.map(({ at: _, ...x }) => x);
const ALL: FormBox = { tries: { '読む/te': [t(D - 2, false), t(D), t(D, true, 'line', 9)], '高い/a-nai': [t(D, true, 'say')] }, seen: { te: D - 2, 'a-nai': D } };
const put = (id: string, ts: FormTry[]) => (b: FormBox): FormBox => ({ ...b, tries: { ...b.tries, [id]: ts } });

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

describe('记', () => {
  it('练一回记一回，旧的在前，只留最近 8 回；马上写，关了再开还在', async () => {
    const s = await open(); expect(s.getForms()).toEqual(NONE); fire('pagehide'); expect(wrote).toEqual([]);
    for (let i = 0; i < 10; i++) s.addForm('読む/te', i % 3 > 0, 'tail', D + i, sec(D + i)); s.addForm('読む/ta', true, 'say', D);
    expect(s.getForms().tries).toEqual({ '読む/te': Array.from({ length: 8 }, (_, i) => t(D + i + 2, (i + 2) % 3 > 0)), '読む/ta': [{ day: D, at: NOW, ok: true, k: 'say' }] });
    expect(stored()).toEqual({ v: 1, got: s.getForms() }); expect((await open()).getForms()).toEqual(s.getForms());
  });
  it('一秒里答了两回、手机的钟往回拨了：还是分得开，先后不乱', async () => {
    const s = await open(), ts = () => s.getForms().tries['読む/te'].map((x) => [x.at - NOW, x.ok]); for (const ok of [false, true, true]) s.addForm('読む/te', ok, 'tail', D); expect(ts()).toEqual([[0, false], [1, true], [2, true]]);
    vi.setSystemTime(T - 3600_000); s.addForm('読む/te', false, 'tail', D); vi.setSystemTime(T + 60_900); s.addForm('読む/te', true, 'tail', D); expect(ts().slice(3)).toEqual([[3, false], [60, true]]); expect((await open()).getForms()).toEqual(s.getForms());
  });
  it('头一回看讲解：记那天，看过的不改，也不重写', async () => {
    const s = await open(); s.sawForm('te', D); const was = s.getForms(); wrote = []; s.sawForm('te', D + 3); s.sawForm('te', D - 3); expect(s.getForms()).toBe(was); expect(wrote).toEqual([]);
    s.sawForm('ta', D + 3); expect((await open()).getForms().seen).toEqual({ te: D, ta: D + 3 });
  });
  it('传错了就当没练，不写', async () => {
    const s = await open(), bad = (...x: unknown[]) => (s.addForm as (...x: unknown[]) => void)(...x);
    bad('', true, 'tail', D); bad('読む/te', 'yes', 'tail', D); bad('読む/te', true, '', D); bad('読む/te', true, 'tail', NaN); bad('読む/te', true, 'tail'); bad('読む/te', true, 'tail', D, NaN); s.sawForm('', D); s.sawForm('te', NaN);
    expect(s.getForms()).toEqual(NONE); expect(wrote).toEqual([]);
  });
});

describe('存取', () => {
  it('不碰学习记录和别的键，它们也不碰它；给回原来那份就是没改', async () => {
    const s = await open(); s.updateForms(() => ALL); s.addForm('読む/te', true, 'say', D); s.sawForm('ta', D); expect(new Set(wrote)).toEqual(new Set([KEY])); for (const k of OTHERS) expect(data.has(k), k).toBe(false);
    wrote = []; const was = s.getForms(); s.updateForms((b) => b); expect(s.getForms()).toBe(was); s.setPrefs({ kana: false }); s.flush(); s.addTime('quiz', 3); expect(wrote).not.toContain(KEY); expect(data.get('kiwari.17')).not.toContain('"seen":{');
  });
  it('存不进去：照样记着；又存得进去了，切走时、下一回补上', async () => {
    const s = await open(); full = (k) => k === KEY; expect(() => s.addForm('読む/te', true, 'tail', D, sec(D))).not.toThrow(); expect(data.has(KEY)).toBe(false); expect(s.getForms().tries['読む/te']).toEqual([t(D)]);
    full = () => false; fire('pagehide'); expect(stored()).toEqual({ v: 1, got: { tries: { '読む/te': [t(D)] }, seen: {} } });
    full = (k) => k === KEY; s.addForm('読む/te', false, 'tail', D, sec(D, 1)); full = () => false; s.sawForm('te', D); expect((await open()).getForms()).toEqual({ tries: { '読む/te': run('ox') }, seen: { te: D } });
  });
  it('整个存储都用不了：照样能记、能看、能清', async () => {
    vi.stubGlobal('localStorage', undefined); const s = await open(); s.updateForms(() => ALL); s.addForm('読む/ta', true, 'tail', D); fire('pagehide'); fire('visibilitychange'); fire('storage', { key: KEY }); expect(Object.keys(s.getForms().tries)).toHaveLength(3); s.clearForms(); expect(s.getForms()).toEqual(NONE);
  });
  it('150 个动词各 11 种形、60 个形容词各 5 种，都练满 8 回，存得下、读得回', async () => {
    const ts = run('oxoooooo', D, 0, 'line'), b: FormBox = { tries: Object.fromEntries([...Array.from({ length: 1650 }, (_, i) => `勉強する${i}/make`), ...Array.from({ length: 300 }, (_, i) => `美味しい${i}/a-nai`)].map((k) => [k, ts])), seen: {} };
    const s = await open(); s.updateForms(() => b); expect((await open()).getForms()).toEqual(b);
    // 浏览器一个网站约给 500 万字，学习记录、单词还要用
    expect(data.get(KEY)!.length).toBeLessThan(1_000_000);
  });
  it('useForms：变了叫一次，没变不叫', async () => {
    const hook: { sub: (f: () => void) => () => void; get: () => unknown }[] = [];
    vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (sub: (f: () => void) => () => void, get: () => unknown) => { hook.push({ sub, get }); return get(); } }));
    const s = await open(), told = vi.fn(); expect(s.useForms()).toBe(s.getForms()); const stop = hook[0].sub(told); s.addForm('読む/te', true, 'tail', D); expect(told).toHaveBeenCalledTimes(1); expect(hook[0].get()).toBe(s.getForms()); s.updateForms((b) => b); s.setPrefs({ size: 1 }); expect(told).toHaveBeenCalledTimes(1); stop(); s.clearForms(); expect(told).toHaveBeenCalledTimes(1);
  });
});

describe('坏数据', () => {
  it('整份读不懂：当空的，不动它；再练，存下好的一份，坏的另外留着；清空一起清', async () => {
    for (const bad of ['{坏的', '3', '[]', '{"v":1}', '{"v":1,"got":[1]}', JSON.stringify(ALL)]) {
      data.clear(); data.set(KEY, bad); const s = await open(); expect(s.getForms(), bad).toEqual(NONE); expect(data.get(KEY), bad).toBe(bad); expect(data.has(BAD)).toBe(false);
      s.addForm('読む/te', true, 'tail', D, sec(D)); expect((await open()).getForms().tries, bad).toEqual({ '読む/te': [t(D)] }); expect(data.get(BAD), bad).toBe(bad);
      s.sawForm('te', D); expect(data.get(BAD)).toBe(bad); s.clearAll(); expect(data.has(BAD)).toBe(false);
    }
  });
  it('里面有几条坏的：好的留下，坏的扔；多出来的只留最近 8 回', async () => {
    data.set(KEY, disk({ tries: { 好: run('ox'), a: 3, b: null, c: [], d: [3, null, {}, { day: 'x', ok: true, k: 'tail' }, { ...t(D), ok: 1 }, { day: D, at: sec(D), ok: true }, t(D + 1)], e: Array.from({ length: 12 }, (_, i) => t(D + i)) }, seen: { te: D, ta: 'x', nai: null } }));
    expect((await open()).getForms()).toEqual({ tries: { 好: run('ox'), d: [t(D + 1)], e: Array.from({ length: 8 }, (_, i) => t(D + 4 + i)) }, seen: { te: D } });
    data.set(KEY, disk({ tries: 5 })); expect((await open()).getForms()).toEqual(NONE);
  });
  it('没有 at 的：一回不丢，先后不变，排在那天有 at 的前面；在哪个时区补都一样，补过的不再变', async () => {
    const old = [...run('ox', D - 1), ...run('xoo')], first = new Date(Date.UTC(2027, 0, 1, 14)).getTime() / 1000; data.set(KEY, disk({ tries: { a: bare(old), b: [...bare(run('x')), t(D), { ...t(D), at: 'x' }, { ...t(D, false), at: 0 }] }, seen: {} }));
    const s = await open(), { a, b } = s.getForms().tries; expect(bare(a)).toEqual(bare(old)); expect(a.map((x) => x.at)).toEqual([first - 86400, first - 86399, first, first + 1, first + 2]);
    expect(b.map((x) => [x.at, x.ok])).toEqual([[first, false], [sec(D), true], [sec(D, 1), true], [sec(D, 2), false]]); expect(s.fixForms(JSON.parse(JSON.stringify(s.getForms())))).toEqual(s.getForms());
    // 以前存着的接着练：新的在后面
    s.addForm('a', false, 'tail', D); expect(s.getForms().tries.a.at(-1)).toEqual({ day: D, at: NOW, ok: false, k: 'tail' }); expect((await open()).getForms()).toEqual(s.getForms());
    // 两台都有这份老的，各自补，合起来还是那几回
    expect(s.joinForms(s.fixForms({ tries: { a: bare(old) } })!, s.getForms())).toEqual(s.getForms());
  });
  it('以后的版本加的字段、加的练法，不认识也留着：改一样、合一次，都还在', async () => {
    const later = { tries: { '読む/te': [{ ...t(D), ms: 900 }, { ...t(D, true, 'say', 1), k: 'hear' }] }, seen: { te: D }, more: { x: 1 } }; data.set(KEY, disk(later)); const s = await open(); s.addForm('読む/ta', false, 'tail', D, sec(D));
    const now = { ...later, tries: { ...later.tries, '読む/ta': [t(D, false)] } }; expect(stored()).toEqual({ v: 1, got: now }); expect(s.joinForms(NONE, s.getForms())).toEqual(now);
    const other = { ...NONE, more: { x: 2 } } as FormBox, j = s.joinForms(s.getForms(), other); expect(s.joinForms(other, s.getForms())).toEqual(j); expect(s.joinForms(j, other)).toEqual(j); expect(s.joinForms(j, s.getForms())).toEqual(j);
  });
  it('编号跟对象自带的名字撞了也不出事', async () => { const s = await open(), ks = ['constructor', '__proto__', 'toString']; for (const k of ks) { s.addForm(k, true, 'tail', D); s.sawForm(k, D); } const got = (await open()).getForms(); for (const x of [got, s.joinForms(got, NONE), s.joinForms(NONE, got)]) { expect(Object.keys(x.tries).sort()).toEqual([...ks].sort()); expect(Object.keys(x.seen).sort()).toEqual([...ks].sort()); } });
});

describe('多个标签页', () => {
  it('别处写了：这边跟着有；通知还没到就练，也不盖掉它的', async () => {
    const s = await open(); s.addForm('読む/te', true, 'tail', D); data.set(KEY, disk(ALL)); fire('storage', { key: KEY }); expect(s.getForms()).toEqual(ALL);
    data.set(KEY, disk(put('書く/te', run('o'))(ALL))); s.addForm('読む/te', false, 'say', D, sec(D, 20)); expect(stored()).toEqual({ v: 1, got: { ...ALL, tries: { ...ALL.tries, '読む/te': [...ALL.tries['読む/te'], t(D, false, 'say', 20)], '書く/te': run('o') } } });
  });
  it('这边有没存进去的，别处又写了：接在它的后面', async () => {
    const s = await open(); full = (k) => k === KEY; s.addForm('読む/te', false, 'tail', D, sec(D, 1)); s.sawForm('te', D); data.set(KEY, disk({ tries: { '読む/te': run('oo') }, seen: { te: D - 1 } })); fire('storage', { key: KEY }); expect(s.getForms()).toEqual({ tries: { '読む/te': run('oox') }, seen: { te: D - 1 } });
    full = () => false; visible = 'hidden'; fire('visibilitychange'); expect(stored()).toEqual({ v: 1, got: s.getForms() });
  });
  it('别处清空了，这边也空；一时读不出来、被写乱了，眼前的留着，下一回写回去', async () => {
    const s = await open(); s.updateForms(() => ALL); data.clear(); fire('storage', { key: null }); expect(s.getForms()).toEqual(NONE);
    s.updateForms(() => ALL); data.delete(KEY); fire('visibilitychange'); expect(s.getForms()).toEqual(ALL); data.set(KEY, '{坏的'); fire('storage', { key: KEY }); expect(s.getForms()).toEqual(ALL);
    s.sawForm('ta', D); expect(stored()).toEqual({ v: 1, got: { ...ALL, seen: { ...ALL.seen, ta: D } } }); expect(data.get(BAD)).toBe('{坏的');
  });
});

describe('两台设备合起来', () => {
  /** 合一个词的一种形，顺便看：交换一样，跟自己合不变，合过的再跟哪一份合都不变 */
  const joiner = async () => { const { joinForms } = await open(), one = (a: FormTry[]): FormBox => ({ tries: { a }, seen: {} }), j = (a: FormTry[], b: FormTry[]) => joinForms(one(a), one(b)).tries.a; return (a: FormTry[], b: FormTry[]) => { const c = j(a, b); expect([j(b, a), j(a, a), j(b, b), j(c, a), j(a, c), j(c, b), j(b, c)]).toEqual([c, a, b, c, c, c, c]); return c; }; };
  it('只有一边有的都在；讲解算早的那天', async () => {
    const { joinForms } = await open(), a: FormBox = { tries: { x: run('o'), z: run('x') }, seen: { te: D, ta: D } }, b: FormBox = { tries: { y: run('x'), z: run('o', D + 1) }, seen: { te: D - 3, nai: D } }, j = joinForms(a, b);
    expect(j).toEqual({ tries: { x: run('o'), y: run('x'), z: [t(D, false), t(D + 1)] }, seen: { te: D - 3, ta: D, nai: D } }); expect(joinForms(b, a)).toEqual(j); for (const m of [a, b]) expect(joinForms(j, m)).toEqual(j);
  });
  it('同一天里两台轮着答：照时刻排，错过又补对的，补对的在后面', async () => {
    const j = await joiner(); expect(j([t(D, false), t(D, true, 'tail', 20)], [t(D, false, 'tail', 10), t(D, true, 'line', 30)])).toEqual([t(D, false), t(D, false, 'tail', 10), t(D, true, 'tail', 20), t(D, true, 'line', 30)]);
    const days = (n: number[]) => n.map((d) => t(D + d)); expect(j(days([0, 2, 4, 6, 8]), days([1, 3, 5, 7, 9]))).toEqual(days([2, 3, 4, 5, 6, 7, 8, 9]));
  });
  it('同一回（时刻、练法、对错都一样）只留一份；差一样就是两回', async () => {
    const j = await joiner(); expect(j(run('oxo'), run('oxoo'))).toEqual(run('oxoo')); for (const x of [t(D, true, 'tail', 1), t(D, true, 'say'), t(D, false)]) expect(j([t(D)], [x])).toHaveLength(2);
  });
  it('一台接着练，云上的是老样子：总是用新的。一天里一种练法练满了 8 回也一样', async () => {
    const j = await joiner(); let n = 7; const r = (m: number) => { n = (n * 48271) % 2147483647; return Math.floor((n / 2147483647) * m); };
    // 以前没有 at，这两对猜反过
    for (const all of ['oxoxoxoxo', 'ooooooxoooooo']) expect(j(run(all).slice(0, 8), run(all).slice(-8)), all).toEqual(run(all).slice(-8));
    for (let i = 0; i < 400; i++) { const all = run(Array.from({ length: 2 + r(16) }, () => (r(7) ? 'o' : 'x')).join('')), cut = 1 + r(all.length - 1), now = all.slice(-8); expect(j(all.slice(0, cut).slice(-8), now)).toEqual(now); }
  });
  it('三台随便谁先跟谁合，都是一样的：几台加起来的最近 8 回', async () => {
    const j = await joiner(); let n = 11; const r = (m: number) => { n = (n * 48271) % 2147483647; return Math.floor((n / 2147483647) * m); };
    for (let i = 0; i < 300; i++) { const all = Array.from({ length: 24 }, (_, q) => t(D + (q >> 3), r(3) > 0, (['tail', 'line', 'say'] as const)[r(3)], q)), [a, b, c] = [0, 1, 2].map(() => all.filter(() => r(2)).slice(-8)), want = all.filter((x) => [a, b, c].some((y) => y.includes(x))).slice(-8); expect([j(j(a, b), c), j(a, j(b, c)), j(j(c, a), b)]).toEqual([want, want, want]); }
  });
  it('整份并进来（joinBackup）：合，不是换；再并一次，什么都不重写', async () => {
    let s = await open(); s.updateForms(() => ALL); const text = await s.exportBackup().text(); data = new Map(); s = await open(); s.addForm('書く/te', true, 'tail', D, sec(D)); s.sawForm('te', D); s.joinBackup((await s.readBackup(file(text))).learn);
    expect(s.getForms()).toEqual({ tries: { ...ALL.tries, '書く/te': [t(D)] }, seen: ALL.seen }); const was = s.getForms(); wrote = []; s.joinBackup((await s.readBackup(file(text))).learn); expect(s.getForms()).toBe(was); expect(wrote).not.toContain(KEY);
  });
});

describe('备份、清空、旧版来回', () => {
  it('导出再导入一样都不少；再还原一次什么都不变，不重写', async () => {
    const s = await open(); s.updateForms(() => ALL); const text = await s.exportBackup().text(); expect(JSON.parse(text)).toMatchObject({ version: 17, forms: ALL });
    s.clearAll(); expect(s.getForms()).toEqual(NONE); expect(stored()).toEqual({ v: 1, got: NONE });
    const back = await s.readBackup(file(text)); expect(s.getForms()).toEqual(NONE); s.restoreBackup(back.learn); expect(s.getForms()).toEqual(ALL); expect((await open()).getForms()).toEqual(ALL);
    const was = s.getForms(); wrote = []; s.restoreBackup(back.learn); expect(s.getForms()).toBe(was); expect(wrote).not.toContain(KEY);
  });
  it('还原是合，不是换：手上后来练的留着', async () => { const s = await open(); s.addForm('読む/te', false, 'tail', D); const text = await s.exportBackup().text(); s.addForm('読む/te', true, 'tail', D + 1); s.addForm('書く/te', true, 'tail', D); const was = s.getForms(); s.restoreBackup((await s.readBackup(file(text))).learn); expect(s.getForms()).toBe(was); });
  it('老备份没有这一项、这一项读不懂：别的照样还原，手上的不动', async () => {
    const s = await open(); s.updateForms(() => ALL); const was = s.getForms(), x = JSON.parse(await s.exportBackup().text()); x.learn.prefs.size = 2;
    for (const forms of [undefined, 3, 'x', null, [1], {}]) { s.setPrefs({ size: 0 }); s.restoreBackup((await s.readBackup(file({ ...x, forms }))).learn); expect(s.getLearn().prefs.size).toBe(2); expect(s.getForms()).toBe(was); }
  });
  it('没练过就清空：不写这个键', async () => { const s = await open(); s.clearAll(); expect(data.has(KEY)).toBe(false); });
  it('退回旧版用过一圈、在那儿清空过，再升上来：它不认识这个键，还在', async () => { const s = await open(); s.updateForms(() => ALL); s.flush(); for (const k of OTHERS) data.delete(k); const u = await open(); expect(u.getForms()).toEqual(ALL); u.clearAll(); expect((await open()).getForms()).toEqual(NONE); });
});
