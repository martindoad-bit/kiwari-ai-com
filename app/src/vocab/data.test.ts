import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let asked: string[] = [], down = false;
beforeEach(() => {
  vi.resetModules(); asked = []; down = false;
  vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return { ok: !down, status: 404, json: async () => ({ books: [], words: {} }) }; });
});
afterEach(() => vi.unstubAllGlobals());

test('读一次就留着，带着内容的版本号', async () => {
  const v = await import('./data');
  expect(await v.getVocab()).toEqual({ books: [], words: {} }); await v.getVocab();
  expect(asked).toHaveLength(1); expect(asked[0]).toMatch(/^\.\/content\/vocab\.json\?v=./);
});
test('断网失败了不留着，下一次还能取到', async () => {
  const v = await import('./data');
  down = true; await expect(v.getVocab()).rejects.toThrow();
  down = false; await expect(v.getVocab()).resolves.toBeTruthy();
});
