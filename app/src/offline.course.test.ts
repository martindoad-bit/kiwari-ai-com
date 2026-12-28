/**
 * 课程整个下载、删掉，和没下载、只是打开过的：浏览器的仓库和网是假的，内容是真的（site/content/）。
 * 守着：下好了就真的够用（正文、每一条声音、学完去听的那几段都在）；删课程不带走别的地方的；写的大小、份数跟真的存的对得上
 */
import fs from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Lesson } from './course';

const ROOT = 'http://x/', FILES = ['course', 'lessons-1', 'lessons-2', 'lessons-3', 'lessons-4', 'lessons-5', 'topics'];
const read = (n: string) => JSON.parse(fs.readFileSync(`site/content/${n}.json`, 'utf8')), at = (f: string) => ROOT + f, bare = (u: string) => u.replace(ROOT, '').split('?')[0];
interface Listed { done: boolean; ids: string[]; all: number; files: string[] }

let boxes: Map<string, Map<string, Response>>, asked: string[], hear: ((e: { data: unknown }) => void)[], dead: (url: string) => boolean, conn: { saveData?: boolean };
/** 每条都从头来：装一遍假的浏览器，再读一遍 offline.ts */
async function boot() {
  const box = (n: string) => { const m = boxes.get(n) ?? new Map<string, Response>(); boxes.set(n, m); return { match: async (u: string) => m.get(u)?.clone(), put: async (u: string, r: Response) => { m.set(u, r.clone()); }, delete: async (u: string) => m.delete(u), keys: async () => [...m.keys()].map((url) => ({ url })) }; };
  vi.stubGlobal('caches', { open: async (n: string) => box(n), has: async (n: string) => boxes.has(n), delete: async (n: string) => boxes.delete(n), match: async (u: string) => { for (const m of boxes.values()) if (m.has(u)) return m.get(u)!.clone(); return undefined; } });
  vi.stubGlobal('document', { baseURI: ROOT, addEventListener: () => {}, visibilityState: 'visible' });
  vi.stubGlobal('navigator', { onLine: true, connection: conn, serviceWorker: { ready: Promise.resolve(), addEventListener: (_: string, f: (e: { data: unknown }) => void) => { hear.push(f); } } });
  // 内容给真的，录音和画给几个字节；没有这条录音的回 404
  vi.stubGlobal('fetch', async (u: string) => {
    const url = new URL(u, ROOT).href, f = bare(url); asked.push(f); if (dead(url)) throw new TypeError('Failed to fetch');
    return f.endsWith('.json') ? new Response(fs.readFileSync(`site/${f}`)) : new Response('x', { status: f.startsWith('audio/') && !fs.existsSync(`site/${f}`) ? 404 : 200 });
  });
  vi.resetModules(); const o = await import('./offline'); await new Promise((ok) => setTimeout(ok, 5)); return o;
}
const saved = () => boxes.get('k16-saved') ?? new Map<string, Response>(), list = async (p: string) => await saved().get(at(`saved/${p}.json`))?.clone().json() as Listed | undefined, has = () => new Set([...saved().keys()].map(bare));
const lessons = [1, 2, 3, 4, 5].flatMap((n) => read(`lessons-${n}`) as Lesson[]);
beforeEach(() => { boxes = new Map(); asked = []; hear = []; dead = () => false; conn = {}; }); afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('下载课程：正文、每一条声音、学完去听的那几段都在；份数和大小写的是真的', async () => {
  const { COURSE, save, sizeOf, soundsIn, isStored } = await boot(); await save([COURSE]);
  const l = (await list('course'))!, got = has(); expect(l.done).toBe(true); expect([l.ids.length, l.all]).toEqual([sizeOf([COURSE]).clips, sizeOf([COURSE]).clips]);
  for (const f of FILES) expect(got, f).toContain(`content/${f}.json`);
  const need = soundsIn(FILES.map(read)); for (const f of need) expect(got, f).toContain(`audio/${f}`);
  for (const { clip } of lessons) if (clip) { expect(isStored(clip), clip).toBe(true); const u = clip.split('-')[0]; expect(got).toContain(`content/${u}.json`); for (const f of soundsIn((read(u) as { clips: { id: string }[] }).clips.find((c) => c.id === clip))) expect(got).toContain(`audio/${f}`); }
  // 小节的编号不混进「存着的对话」
  expect(isStored('1-01')).toBe(false);
  // 词典、地图这些哪儿都带的，两边都不算
  const kb = [...got].filter((f) => /^(audio|content)\//.test(f) && !/\/(words|grammar|index|asks|search)\.json$/.test(f)).reduce((n, f) => n + fs.statSync(`site/${f}`).size, 0) / 1024; expect(Math.abs(kb - (sizeOf([COURSE]).kb - sizeOf(['没有']).kb))).toBeLessThan(2);
}, 60_000);
it('下到一半断了网：前面几节是全的；接着下，下过的不重下', async () => {
  const { COURSE, save, soundsIn } = await boot(), first = [...soundsIn(lessons.slice(0, 3))], stop = [...soundsIn(lessons.slice(12))].find((f) => !soundsIn(lessons.slice(0, 12)).has(f))!;
  dead = (u) => u.endsWith(stop); vi.stubGlobal('navigator', { ...navigator, get onLine() { return !asked.includes(`audio/${stop}`); } }); await save([COURSE]);
  const l = (await list('course'))!; expect(l.done).toBe(false); expect(l.ids.slice(0, 1)).toEqual(['1-01']); for (const f of first) expect(has()).toContain(`audio/${f}`);
  dead = () => false; vi.stubGlobal('navigator', { ...navigator, onLine: true }); asked = []; await save([COURSE]);
  expect((await list('course'))!.done).toBe(true); for (const f of first) expect(asked).not.toContain(`audio/${f}`);
}, 60_000);
it('地方和课程都下过，删一个，另一个要用的都还在；都删了，什么都不剩', async () => {
  const { COURSE, save, drop } = await boot(); await save(['1.2']); await save([COURSE]);
  await drop([COURSE]); let got = has(); expect(await list('course')).toBeUndefined(); for (const f of (await list('1.2'))!.files) expect(got).toContain(bare(f)); expect(got).not.toContain('content/course.json');
  await save([COURSE]); await drop(['1.2']); got = has(); for (const f of (await list('course'))!.files) expect(got).toContain(bare(f));
  await drop([COURSE]); expect(boxes.has('k16-saved')).toBe(false);
}, 60_000);
it('长对话的细节题跟着那个地方下；这儿没有长对话的不带', async () => {
  const { LONGS, UNITS } = await import('./content'), u = LONGS[0].units[0], plain = Object.keys(UNITS).find((x) => !LONGS.some((l) => l.units.includes(x)))!;
  const { save } = await boot(); await save([plain]); expect(has()).not.toContain('content/details.json');
  await save([u]); expect((await list(u))!.files.map(bare)).toContain('content/details.json');
  boxes = new Map(); const again = await boot(); await again.save([], [LONGS[0].id]); expect(has()).toContain('content/details.json');
}, 60_000);

it('没下载、只是打开过课程的：接下来两节的声音先取来，连着学完去听的那一段；有的不重取', async () => {
  const { carry, soundsIn } = await boot(), words = read('course').words;
  await carry(); const two = lessons.slice(0, 2), need = [...soundsIn([two, two.flatMap((l) => l.words.map((w) => words[w]))])];
  for (const f of need) expect(asked, f).toContain(`audio/${f}`); for (const { clip } of two) if (clip) expect(asked).toContain(`content/${clip.split('-')[0]}.json`);
  expect(asked.length).toBeLessThan(200);
  // 平时的仓库里有了的（service worker 存的），不再取
  boxes.set('k14-media-1', new Map(asked.filter((f) => !f.includes('content/')).map((f) => [at(f), new Response('x')]))); asked = [];
  await carry(); expect(asked.filter((f) => f.startsWith('audio/'))).toEqual([]);
});
it('省流量、没网的不取；断了不报错。service worker 说课程打开了，才开始', async () => {
  conn = { saveData: true }; await (await boot()).carry(); expect(asked).toEqual([]);
  conn = {}; const { carry } = await boot(); dead = () => true; await expect(carry()).resolves.toBeUndefined(); dead = () => false; asked = [];
  vi.useFakeTimers({ toFake: ['setTimeout'] }); hear.at(-1)!({ data: '别的' }); await vi.advanceTimersByTimeAsync(20_000); expect(asked).toEqual([]);
  hear.at(-1)!({ data: 'course' }); await vi.advanceTimersByTimeAsync(20_000); expect(asked).toContain('content/course.json');
});
