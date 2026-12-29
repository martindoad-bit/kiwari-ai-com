/** 下一轮先备着：头一轮挑的是平时存下的那几件；等不来就换手上有的；录音一条一条取 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { emptyLearn } from '../store';
import type { Learn } from '../types';
import { V } from '../version';

const read = (f: string) => readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8');
const state = vi.hoisted(() => ({ learn: null as unknown }));
vi.mock('../store', async (get) => ({ ...await get<typeof import('../store')>(), getLearn: () => state.learn }));

let net: 'ok' | 'hang' | 'off', asked: string[], kept: Set<string>, open: { url: string; end(): void }[];
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }); state.learn = { ...emptyLearn() } as Learn; net = 'ok'; asked = []; kept = new Set(); open = [];
  const box = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } });
  vi.stubGlobal('document', { baseURI: 'http://x/', visibilityState: 'visible', addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('caches', { match: async (url: string) => (kept.has(url) ? {} : undefined) });
  vi.stubGlobal('fetch', async (u: string) => {
    const url = String(u), id = /content\/(.+)\.json/.exec(url)?.[1]; asked.push(id ?? url);
    if (!id) { await new Promise<void>((ok) => { open.push({ url, end: ok }); }); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; }
    if (!kept.has(`http://x/content/${id}.json?v=${V}`)) { if (net === 'hang') await new Promise(() => {}); if (net === 'off') throw new Error('off'); }
    return { ok: true, json: async () => JSON.parse(read(`${id}.json`)) };
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const tick = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); };

it('头一轮只要 unitsFor 默认挑的那几件，一件一件要；同一档再备一回，不重来', async () => {
  const { prepare } = await import('./SpeakNext'), { unitsFor } = await import('../steps/reply'), us = unitsFor(state.learn as Learn, 2), a = prepare(2, false); expect(asked).toEqual(us.slice(0, 1));
  const xs = await a; expect(asked.filter((x) => /^\d/.test(x)).slice(0, us.length)).toEqual(us); expect(xs).toHaveLength(8); expect(xs.every((x) => us.includes(x.unit))).toBe(true); expect(prepare(2, false)).toBe(a);
});
it('记录没变又打开一回：还是这几件，换几句，不是一模一样的八句', async () => {
  const a = await (await import('./SpeakNext')).takeRound(2, false); vi.resetModules(); const b = await (await import('./SpeakNext')).takeRound(2, false), keys = (xs: { key: string }[]) => xs.map((x) => x.key).join();
  expect(b).toHaveLength(8); expect(keys(b)).not.toBe(keys(a)); expect(b.every((x) => a.some((y) => y.unit === x.unit))).toBe(true);
});
it('连不通：等三秒，从手机里存着的几件里出，录音也在的放前面；一件都没有，照旧等着', async () => {
  net = 'hang'; const { takeRound } = await import('./SpeakNext'), { rowsOf } = await import('../steps/reply'), here = ['2.2', '3.4', '4.1', '7.2', '9.2'].filter((u) => rowsOf(u, 2).length); here.forEach((u) => kept.add(`http://x/content/${u}.json?v=${V}`));
  const from = JSON.parse(read('3.4.json')); for (const a of from.asks) for (const v of a.variants) if (v.recording) kept.add(`http://x/audio/${v.recording}`); for (const c of from.clips) for (const l of c.lines) kept.add(`http://x/audio/${l.recording}`);
  let xs: { unit: string }[] | null = null; void takeRound(2, false).then((x) => { xs = x; }); await tick(2900); expect(xs).toBeNull(); await tick(200); for (let i = 0; i < 50 && !xs; i++) await tick(10);
  expect(xs!.length).toBeGreaterThan(3); expect(xs!.every((x) => here.includes(x.unit))).toBe(true); expect(xs![0].unit).toBe('3.4');
});
it('没网、手上也没有：马上说打不开', async () => { net = 'off'; const { takeRound } = await import('./SpeakNext'); let bad = false; takeRound(2, false).catch(() => { bad = true; }); await tick(10); for (let i = 0; i < 50 && !bad; i++) await tick(10); expect(bad).toBe(true); });
it('录音一条一条取，先用的在前；换了一批，没轮到的不取了；马上要放的插到前面，等不来就算了', async () => {
  const { arrived, bring, coming, got } = await import('./SpeakNext'), name = () => open.map((x) => x.url.replace('http://x/audio/', '')); bring(['a', 'b', 'c']); await tick(); expect(name()).toEqual(['a']); expect(coming('a')).toBe(true); expect(coming('z')).toBe(false);
  open[0].end(); await tick(); expect(got('a')).toBe(true); expect(name()).toEqual(['a', 'b']); bring(['d']); open[1].end(); await tick(); expect(name()).toEqual(['a', 'b', 'd']);
  bring(['e', 'f']); let f: boolean | null = null; void arrived('f').then((x) => { f = x; }); await tick(); expect(name()).toEqual(['a', 'b', 'd', 'f']); await tick(4100); expect(f).toBe(false);
  // 刚等过一条没等来的，下一条只等一秒
  let e: boolean | null = null; void arrived('e').then((x) => { e = x; }); await tick(1100); expect(e).toBe(false); expect(await arrived('z')).toBe(true);
});
