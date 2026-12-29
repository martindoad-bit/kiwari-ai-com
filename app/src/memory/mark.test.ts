/** 记一回：存得进去、一天只认头一回、日子是答的那天；问几天后，什么都不写 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dayNo } from '../engine/day';
import { gap, next } from './index';

const T = Date.UTC(2027, 0, 1, 5), DAY = 86400000, D = dayNo(T);
let data: Map<string, string>, wrote: string[], full: boolean;
/** 开一个标签页 */
const open = async () => { vi.resetModules(); return { ...(await import('.')), ...(await import('../store')) }; };
const stored = () => JSON.parse(data.get('kiwari.mem')!).got.items;
beforeEach(() => {
  data = new Map(); wrote = []; full = false; vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => data.delete(k), setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); wrote.push(k); data.set(k, v); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('记下来马上存，跟 next 算的一样；别的词、每天几个不动', async () => {
  const a = await open(); a.mark('w:会社', 3, 'ear'); const first = next(undefined, 3, D, 'ear'); expect(stored()).toEqual({ 'w:会社': first });
  a.updateMem((b) => ({ ...b, set: { words: 20, lines: 3 } })); vi.setSystemTime(T + 3 * DAY); a.mark('s:1-03', 1, 'mean'); a.mark('w:会社', 2, 'zh');
  expect(stored()).toEqual({ 'w:会社': next(first, 2, D + 3, 'zh'), 's:1-03': next(undefined, 1, D + 3, 'mean') }); expect(a.getMem().set).toEqual({ words: 20, lines: 3 });
});
it('同一天再答：不改，也不写', async () => {
  const a = await open(); a.mark('w:会社', 1, 'ear'); const was = a.getMem(), n = wrote.length; vi.setSystemTime(T + 3600000); a.mark('w:会社', 3, 'zh'); expect(a.getMem()).toBe(was); expect(wrote).toHaveLength(n);
});
it('头一回学的那天，后面一样错了：改成明天，马上存；再答对，不写', async () => {
  const a = await open(); a.mark('w:会社', 3, 'ear'); expect(a.daysOf('w:会社', 3)).toBe(3); expect(a.daysOf('w:会社', 1)).toBe(1); a.mark('w:会社', 1, 'zh'); const bad = next(next(undefined, 3, D, 'ear'), 1, D, 'zh'); expect(stored()).toEqual({ 'w:会社': bad }); expect(bad.due).toBe(D + 1);
  const n = wrote.length; expect(a.daysOf('w:会社', 3)).toBe(1); a.mark('w:会社', 3, 'read'); expect(wrote).toHaveLength(n); expect(stored()).toEqual({ 'w:会社': bad });
  // 第二天复习，又只认头一回
  vi.setSystemTime(T + DAY); a.mark('w:会社', 3, 'read'); const was = a.getMem(); a.mark('w:会社', 1, 'ear'); expect(a.getMem()).toBe(was);
});
it('一样没存进去、又错了一样，别的标签页先写过：存上的时候重做一遍，还是照错的', async () => {
  const a = await open(), b = await open(); full = true; a.mark('w:会社', 3, 'ear'); a.mark('w:会社', 1, 'zh'); full = false; b.mark('w:会社', 2, 'read'); a.mark('w:駅', 3, 'ear'); const m = stored()['w:会社']; expect([m.due, m.tries.map((t: { g: number }) => t.g)]).toEqual([D + 1, [2, 1]]);
});
it('几天后再来：只算不写，跟记了以后真来的那天一样', async () => {
  const a = await open(); expect([1, 2, 3, 4].map((g) => a.daysOf('w:会社', g as 1))).toEqual([1, 2, 3, 8]); expect(wrote).toEqual([]);
  a.mark('w:会社', 3, 'ear'); vi.setSystemTime(T + 5 * DAY); const days = a.daysOf('w:会社', 3); expect(days).toBe(gap(a.getMem().items['w:会社'], 3, D + 5)); a.mark('w:会社', 3, 'zh'); expect(a.getMem().items['w:会社'].due).toBe(D + 5 + days); expect(a.daysOf('w:会社', 1)).toBe(days);
});
it('几天后再来，看这回是怎么问的：给一样的问法，写的就是真记下来的', async () => {
  const a = await open(), id = 's:1-02'; for (const [i, k] of ['pick', 'build', 'build'].entries()) a.mark(id, 3, k, T + i * 14 * DAY); vi.setSystemTime(T + 42 * DAY);
  const build = a.daysOf(id, 3, 'build'), say = a.daysOf(id, 3, 'say'); expect(build).toBe(14); expect(say).toBeGreaterThan(21); a.mark(id, 3, 'say'); expect(a.getMem().items[id].due).toBe(D + 42 + say);
});
it('传了 now 就照它', async () => { const a = await open(); a.mark('w:会社', 3, 'ear', T - DAY); expect(a.getMem().items['w:会社'].last).toBe(D - 1); expect(a.daysOf('w:会社', 3, 'zh', T + DAY)).toBe(gap(next(undefined, 3, D - 1, 'ear'), 3, D + 1)); });
it('当时没存进去、第二天才存上，别的标签页又先写过：还是答的那天，两边都在', async () => {
  const a = await open(), b = await open(); full = true; a.mark('w:会社', 3, 'ear'); expect(data.size).toBe(0); full = false; vi.setSystemTime(T + DAY); b.mark('w:駅', 3, 'ear'); a.mark('w:雨', 3, 'ear');
  expect(Object.fromEntries(Object.entries(stored()).map(([id, m]) => [id, (m as { last: number }).last]))).toEqual({ 'w:会社': D, 'w:駅': D + 1, 'w:雨': D + 1 });
});
