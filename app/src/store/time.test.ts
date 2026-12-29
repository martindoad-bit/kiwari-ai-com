/** 练了多久（time.ts）。存取的办法跟 mem.ts 是同一份，在 mem.test.ts 里试；这里看怎么记、以前听的怎么搬进来、几台设备合起来不多不少 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Learn } from '../types';
import type { TimeBox } from './time';

const KEY = 'kiwari.time', FULL = 'kiwari.17', T = Date.UTC(2026, 11, 20, 4), DAY = 86400000, D = '20807';
let data: Map<string, string>, full: boolean;
async function open() { vi.resetModules(); return import('./index'); }
const file = (x: unknown) => ({ text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) }) as File;
const day = (secs: number) => ({ clips: 1, secs, study: 0, notes: 0 }), learn = (days: Learn['days']) => JSON.stringify({ v: 15, days });
/** 那天一共听了几秒：几台设备加起来 */
const heard = (t: TimeBox, d: string) => Object.values(t.days[d] ?? {}).reduce((n, x) => n + (x.hear ?? 0), 0);
beforeEach(() => {
  data = new Map(); full = false; vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k); }, setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); data.set(k, v); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('记', () => {
  it('三样分开记，一次次加上去，关了再开还在、还是这台设备', async () => {
    const s = await open(); s.addTime('hear', 10.2); s.addTime('hear', 0.1); s.addTime('quiz', 5); s.addTime('say', 7, T + DAY); const { me, days } = s.getTime();
    expect(days).toEqual({ [D]: { [me]: { hear: 10.3, quiz: 5 } }, [Number(D) + 1]: { [me]: { say: 7 } } }); expect((await open()).getTime()).toEqual({ me, days });
  });
  it('早上 4 点换天；不是正数的不记', async () => {
    const s = await open(), at = (h: number) => new Date(2026, 11, 21, h).getTime(); s.addTime('quiz', 1, at(3)); s.addTime('quiz', 2, at(5)); expect(Object.values(s.getTime().days).map((x) => x[s.getTime().me].quiz)).toEqual([1, 2]);
    const was = s.getTime(); for (const x of [0, -3, NaN, Infinity]) s.addTime('quiz', x); s.addTime('quiz', 5, NaN); expect(s.getTime()).toBe(was);
  });
  it('存不进去照样记着，下一次补上', async () => { const s = await open(); full = true; s.addTime('hear', 5); expect(data.has(KEY)).toBe(false); full = false; s.addTime('hear', 5); expect(heard((await open()).getTime(), D)).toBe(10); });
  it('坏的扔掉，好的留下；设备号没了，另起一个', async () => {
    data.set(KEY, JSON.stringify({ v: 1, got: { days: { [D]: { a: { hear: 5, say: -1, quiz: 'x', later: 3 }, b: 3, c: {} }, x: { a: { hear: 1 } }, 20001: {}, 20002: 5 } } })); const t = (await open()).getTime(); expect(t.days).toEqual({ [D]: { a: { hear: 5, later: 3 } } }); expect(t.me).toMatch(/^\w{8}$/);
  });
});

describe('以前听的搬进来', () => {
  it('头一回建：每天听的秒数记在「这台-old」上，算听；马上存；再开一次不重搬', async () => {
    data.set(FULL, learn({ 20001: day(90), 20002: day(0), [D]: day(30) })); const s = await open(), { me, days } = s.getTime(); expect(days).toEqual({ 20001: { [`${me}-old`]: { hear: 90 } }, [D]: { [`${me}-old`]: { hear: 30 } } });
    expect(JSON.parse(data.get(KEY)!).got).toEqual({ me, days }); s.addTime('hear', 5); expect(heard(s.getTime(), D)).toBe(35); expect((await open()).getTime()).toEqual(s.getTime());
  });
  it('没听过的新用户：不写这个键', async () => { await open(); expect(data.has(KEY)).toBe(false); });
  it('退回旧版听了几天再升上来：补那几天；这一版自己记过的那天不动，不数两遍', async () => {
    data.set(FULL, learn({ 20001: day(90) })); let s = await open(); s.addTime('hear', 40); const me = s.getTime().me;
    data.set(FULL, learn({ 20001: day(90), [D]: day(41), 20808: day(60) })); s = await open(); expect(s.getTime().days).toEqual({ 20001: { [`${me}-old`]: { hear: 90 } }, [D]: { [me]: { hear: 40 } }, 20808: { [`${me}-old`]: { hear: 60 } } });
  });
  it('新手机还原 V18 的备份（里头没有练习时间）：以前听的也算进来；再还原一次不变', async () => {
    const s = await open(), old = { app: 'kiwari', version: 17, at: T, learn: { v: 15, days: { 20001: day(90) }, cards: {} } }; s.restoreBackup((await s.readBackup(file(old))).learn); expect(heard(s.getTime(), '20001')).toBe(90); const was = s.getTime(); s.restoreBackup((await s.readBackup(file(old))).learn); expect(s.getTime()).toBe(was);
  });
});

describe('几台设备合起来', () => {
  const a: TimeBox = { me: 'a', days: { [D]: { a: { hear: 10, quiz: 5 }, 'a-old': { hear: 3 } }, 1: { a: { say: 1 } } } }, b: TimeBox = { me: 'b', days: { [D]: { b: { hear: 7 }, a: { hear: 8, say: 2 } }, 2: { b: { quiz: 4 } } } };
  it('各设备分开留着；同一台同一天取大的；我还是我；交换、重复合都一样', async () => {
    const { joinTime } = await open(), j = joinTime(a, b); expect(j).toEqual({ me: 'a', days: { [D]: { a: { hear: 10, quiz: 5, say: 2 }, 'a-old': { hear: 3 }, b: { hear: 7 } }, 1: { a: { say: 1 } }, 2: { b: { quiz: 4 } } } });
    expect(joinTime(b, a)).toEqual({ ...j, me: 'b' }); expect(joinTime(a, a)).toEqual(a); expect(joinTime(j, b)).toEqual(j); expect(joinTime(j, a)).toEqual(j);
  });
  it('整份并进来（joinBackup）：记录、单词、时间、星、底子都合，不是换；再并一次，什么都不重写', async () => {
    data.set(FULL, learn({ 20001: day(90) })); let s = await open(); s.setPrefs({ grade: 4 }); s.addTime('hear', 5); s.updateMem((m) => ({ ...m, set: { ...m.set, words: 20 } })); s.updateBase((x) => ({ ...x, lessons: { '1-01': 5 } })); const text = await s.exportBackup().text(), other = s.getTime().me;
    data = new Map(); s = await open(); s.addTime('hear', 7); s.setPrefs({ sayGrade: 2 }); const me = s.getTime().me; s.joinBackup((await s.readBackup(file(text))).learn);
    expect(s.getTime()).toEqual({ me, days: { [D]: { [me]: { hear: 7 }, [other]: { hear: 5 } }, 20001: { [`${other}-old`]: { hear: 90 } } } }); expect(s.getLearn().prefs).toMatchObject({ grade: 4, level: 'hard', sayGrade: 2 }); expect(s.getMem().set.words).toBe(20); expect(s.getBase().lessons).toEqual({ '1-01': 5 });
    const was = [s.getLearn(), s.getMem(), s.getTime(), s.getBase()]; s.joinBackup((await s.readBackup(file(text))).learn); [s.getLearn(), s.getMem(), s.getTime(), s.getBase()].forEach((x, i) => expect(x).toBe(was[i]));
  });
  it('清空：一起清，另起一个设备号，以前的不再搬回来', async () => { data.set(FULL, learn({ 20001: day(90) })); const s = await open(), me = s.getTime().me; s.clearAll(); expect(s.getTime().days).toEqual({}); expect(s.getTime().me).not.toBe(me); expect((await open()).getTime().days).toEqual({}); });
});
