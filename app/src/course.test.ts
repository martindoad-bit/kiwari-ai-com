import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const files: Record<string, unknown> = {
  course: { head: { sets: [], lessons: [], topics: [] }, words: {} },
  'lessons-1': [{ id: '1-01', g: 1 }],
  topics: [{ id: 'eat' }],
};
let asked: string[] = [], down = false;
beforeEach(() => {
  vi.resetModules(); asked = []; down = false;
  vi.stubGlobal('fetch', async (url: string) => {
    const name = /content\/(.+)\.json\?v=/.exec(url)![1]; asked.push(name);
    return { ok: !down && name in files, status: 404, json: async () => files[name] };
  });
});
afterEach(() => vi.unstubAllGlobals());

test('读一次就留着，同一组的小节不重复取', async () => {
  const c = await import('./course');
  expect((await c.getCourse()).words).toEqual({});
  await c.getCourse(); await c.getLesson('1-01');
  expect((await c.getLesson('1-01')).g).toBe(1);
  expect((await c.getTopics())[0].id).toBe('eat');
  expect(asked).toEqual(['course', 'lessons-1', 'topics']);
});
test('没有这一节、地址是乱写的，按失败算', async () => {
  const c = await import('./course');
  await expect(c.getLesson('1-02')).rejects.toThrow();
  await expect(c.getLesson('constructor')).rejects.toThrow();
  await expect(c.getLesson('2-01')).rejects.toThrow();
});
test('断网失败了不留着，下一次还能取到', async () => {
  const c = await import('./course');
  down = true; await expect(c.getCourse()).rejects.toThrow();
  down = false; await expect(c.getCourse()).resolves.toBeTruthy();
});
