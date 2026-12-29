import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const files: Record<string, unknown> = { topics: [{ id: 'eat' }] };
let asked: string[] = [], down = false;
beforeEach(() => {
  vi.resetModules(); asked = []; down = false;
  vi.stubGlobal('fetch', async (url: string) => {
    const name = /content\/(.+)\.json\?v=/.exec(url)![1]; asked.push(name);
    return { ok: !down && name in files, status: 404, json: async () => files[name] };
  });
});
afterEach(() => vi.unstubAllGlobals());

test('读一次就留着', async () => {
  const c = await import('./course');
  await c.getTopics();
  expect((await c.getTopics())[0].id).toBe('eat');
  expect(asked).toEqual(['topics']);
});
test('断网失败了不留着，下一次还能取到', async () => {
  const c = await import('./course');
  down = true; await expect(c.getTopics()).rejects.toThrow();
  down = false; await expect(c.getTopics()).resolves.toBeTruthy();
});
