import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Clip } from '../types';
import type { Detail } from './detail';

const row = (q: string, ok: number): Detail => ({ q, opts: ['周二', '周四', '周五'], ok, line: 3 }), file: Record<string, Detail[]> = { '5.L1': [row('哪天再来？', 1), row('几号来？', 0), row('要来几次？', 2)] };
let down = false, asked = 0;
beforeEach(() => { vi.resetModules(); down = false; asked = 0; vi.stubGlobal('fetch', async () => { asked++; return { ok: !down, status: 404, json: async () => file }; }); });
afterEach(() => vi.unstubAllGlobals());

it('选项打乱了，对的还是对的；同一道题每次都是同一个顺序', async () => {
  const { detailsOf } = await import('./detail'), xs = await detailsOf('5.L1'); expect(xs.map((x) => x.q)).toEqual(file['5.L1'].map((x) => x.q));
  xs.forEach((x, i) => { const y = file['5.L1'][i]; expect(x.opts[x.ok]).toBe(y.opts[y.ok]); expect([...x.opts].sort()).toEqual([...y.opts].sort()); expect(x.line).toBe(3); });
  expect(await detailsOf('5.L1')).toEqual(xs); expect(asked).toBe(1);
});
it('对的不会老在同一个位置', async () => {
  const { mixed } = await import('./detail'), n = [0, 0, 0]; for (let i = 0; i < 300; i++) n[mixed(row('', 0), `5.L1/${i}`).ok]++; for (const x of n) expect(x).toBeGreaterThan(70);
});
it('没有题的给空，乱写的编号也是', async () => { const { detailsOf } = await import('./detail'); expect(await detailsOf('9.L9')).toEqual([]); expect(await detailsOf('constructor')).toEqual([]); });
it('取不到按失败算，不留着，下一次还能取', async () => { const { detailsOf } = await import('./detail'); down = true; await expect(detailsOf('5.L1')).rejects.toThrow(); down = false; expect(await detailsOf('5.L1')).toHaveLength(3); });

const real = new URL('../../site/content/details.json', import.meta.url);
it.skipIf(!existsSync(real))('真的题库：哪一段都有，三个选项不重样，答案那一句真有', () => {
  const longs = JSON.parse(readFileSync(new URL('../../site/content/long.json', import.meta.url), 'utf8')) as Clip[];
  for (const [id, xs] of Object.entries(JSON.parse(readFileSync(real, 'utf8')) as Record<string, Detail[]>)) { const c = longs.find((x) => x.id === id); expect(c, id).toBeDefined(); for (const d of xs) { expect(new Set(d.opts).size, `${id} ${d.q}`).toBe(3); expect(d.opts[d.ok], `${id} ${d.q}`).toBeTruthy(); expect(c!.lines[d.line], `${id} ${d.q}`).toBeDefined(); } }
});
