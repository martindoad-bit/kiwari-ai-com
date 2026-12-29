import { beforeEach, expect, it, vi } from 'vitest';

const stops = { hush: 0, others: 0 };
vi.mock('../audio', () => ({ hush: () => { stops.hush++; }, stopOthers: () => { stops.others++; } }));
beforeEach(() => { vi.resetModules(); stops.hush = stops.others = 0; });

it('不方便出声：一打开是能出声；点上，正在响的马上停；再点回来，不去动声音；没变的不算', async () => {
  const q = await import('./quiet');
  expect(q.isQuiet()).toBe(false); q.setQuiet(false); expect(stops).toEqual({ hush: 0, others: 0 });
  q.setQuiet(true); expect(q.isQuiet()).toBe(true); q.setQuiet(true); expect(stops).toEqual({ hush: 1, others: 1 });
  q.setQuiet(false); expect(q.isQuiet()).toBe(false); expect(stops).toEqual({ hush: 1, others: 1 });
});
