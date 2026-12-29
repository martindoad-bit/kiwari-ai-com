import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let asked: string[] = [], down = false;
beforeEach(() => {
  vi.resetModules(); asked = []; down = false;
  vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return { ok: !down, status: 503, json: async () => ({ groups: [], lines: {} }) }; });
});
afterEach(() => vi.unstubAllGlobals());

test('读一次就留着', async () => {
  const { getLines } = await import('./data');
  expect(await getLines()).toEqual({ groups: [], lines: {} });
  await getLines();
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatch(/^\.\/content\/phrases\.json\?v=/);
});
test('断网失败了不留着，下一次还能取到', async () => {
  const { getLines } = await import('./data');
  down = true; await expect(getLines()).rejects.toThrow('phrases 503');
  down = false; await expect(getLines()).resolves.toBeTruthy();
});
