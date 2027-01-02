/**
 * 单词和句子（连着话题、变形）：整个下载、删掉；没下载的，今天明天要用的声音先备好；以前下过课程的，用得着的留、用不着的清。浏览器的仓库和网是假的，内容是真的（site/content/）。
 * 守着：下好了就真的够用；写的大小、份数跟真的存的对得上；一回不多取；已经有的一条都不重下
 */
import fs from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Topic } from './course';
import type { FormsData, Of } from './forms/data';
import type { Phrases } from './phrases/data';
import type { Mem } from './store';
import type { Unit } from './types';
import type { Vocab } from './vocab/data';

const ROOT = 'http://x/', read = <T>(n: string): T => JSON.parse(fs.readFileSync(`site/content/${n}.json`, 'utf8')), at = (f: string) => ROOT + f, bare = (u: string) => u.replace(ROOT, '').split('?')[0];
const vocab = read<Vocab>('vocab'), phrases = read<Phrases>('phrases'), topics = read<Topic[]>('topics'), bent = read<FormsData>('forms');
interface Listed { v: string; done: boolean; ids: string[]; clips: number; all: number; files: string[] }

let boxes: Map<string, Map<string, Response>>, asked: string[], dead: (url: string) => boolean, conn: { saveData?: boolean }, /** 清东西清得慢 */ gate: Promise<void> | undefined;
/** 每条都从头来：装一遍假的浏览器，再读一遍 offline.ts */
async function boot() {
  const box = (n: string) => { const m = boxes.get(n) ?? new Map<string, Response>(); boxes.set(n, m); return { match: async (u: string) => m.get(u)?.clone(), put: async (u: string, r: Response) => { m.set(u, r.clone()); }, delete: async (u: string) => { await gate; return m.delete(u); }, keys: async () => [...m.keys()].map((url) => ({ url })) }; };
  vi.stubGlobal('caches', { open: async (n: string) => box(n), has: async (n: string) => boxes.has(n), delete: async (n: string) => boxes.delete(n), match: async (u: string) => { for (const m of boxes.values()) if (m.has(u)) return m.get(u)!.clone(); return undefined; } });
  vi.stubGlobal('document', { baseURI: ROOT, addEventListener: () => {}, visibilityState: 'visible' });
  vi.stubGlobal('navigator', { onLine: true, connection: conn, serviceWorker: { ready: Promise.resolve(), controller: {}, addEventListener: () => {} } });
  // 内容给真的，录音和画给几个字节；没有这条录音的回 404
  vi.stubGlobal('fetch', async (u: string) => {
    const url = new URL(u, ROOT).href, f = bare(url); asked.push(f); if (dead(url)) throw new TypeError('Failed to fetch');
    return f.endsWith('.json') ? new Response(fs.readFileSync(`site/${f}`)) : new Response('x', { status: f.startsWith('audio/') && !fs.existsSync(`site/${f}`) ? 404 : 200 });
  });
  vi.resetModules(); const o = await import('./offline'); await new Promise((ok) => setTimeout(ok, 5)); return o;
}
const saved = () => boxes.get('k16-saved') ?? new Map<string, Response>(), list = async (p: string) => await saved().get(at(`saved/${p}.json`))?.clone().json() as Listed | undefined, has = () => new Set([...saved().keys()].map(bare)), sounds = () => asked.filter((f) => f.startsWith('audio/'));
/** 一个词、一句话要的声音 */
const ofWord = (id: string) => [vocab.words[id].recording, vocab.words[id].ex.recording].flatMap((x) => (x ? [`audio/${x}`] : [])), ofLine = (id: string) => [phrases.lines[id].recording, phrases.lines[id].back?.ok.recording].flatMap((x) => (x ? [`audio/${x}`] : []));
const inOrder = vocab.books.flatMap((b) => b.sets.flatMap((s) => s.words));
beforeEach(() => { boxes = new Map(); asked = []; dead = () => false; conn = {}; gate = undefined; }); afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

/* ---------- 整个下载 ---------- */
it('下载单词和句子：内容、每个词和例句、200 句和该怎么回、话题、变形的声音都在；不出声的错回答不带；份数和大小写的是真的', async () => {
  const { WORDS, save, sizeOf, soundsIn } = await boot(); await save([WORDS]);
  const l = (await list('words'))!, got = has(); expect(l.done).toBe(true); expect([l.ids.length, l.all]).toEqual([sizeOf([WORDS]).clips, sizeOf([WORDS]).clips]);
  for (const f of ['vocab', 'phrases', 'topics', 'forms']) expect(got, f).toContain(`content/${f}.json`);
  const need = new Set([...inOrder.flatMap(ofWord), ...Object.keys(phrases.lines).flatMap(ofLine), ...[...soundsIn(topics), ...soundsIn(bent)].map((f) => `audio/${f}`)]);
  expect(new Set([...got].filter((f) => f.startsWith('audio/')))).toEqual(need);
  // 词典、地图这些哪儿都带的，两边都不算
  const kb = [...got].filter((f) => /^(audio|content)\//.test(f) && !/\/(words|grammar|index|asks|search)\.json$/.test(f)).reduce((n, f) => n + fs.statSync(`site/${f}`).size, 0) / 1024; expect(Math.abs(kb - (sizeOf([WORDS]).kb - sizeOf(['没有']).kb))).toBeLessThan(2);
}, 60_000);
it('下到一半断了网：前面几份是全的；接着下，下过的不重下。跟地方的混着下，删一个不带走另一个的', async () => {
  const { WORDS, save, drop } = await boot(), first = phrases.groups[0].lines.flatMap(ofLine), stop = ofWord(vocab.books[0].sets[1].words.find((id) => vocab.words[id].recording)!)[0];
  dead = (u) => u.endsWith(stop); vi.stubGlobal('navigator', { ...navigator, get onLine() { return !asked.includes(stop); } }); await save([WORDS]);
  const l = (await list('words'))!; expect([l.done, l.ids[0]]).toEqual([false, `line/${phrases.groups[0].id}`]); for (const f of first) expect(has()).toContain(f);
  dead = () => false; vi.stubGlobal('navigator', { ...navigator, onLine: true }); asked = []; await save([WORDS]);
  expect((await list('words'))!.done).toBe(true); for (const f of first) expect(asked).not.toContain(f);
  await save(['1.2']); await drop([WORDS]); const got = has(); expect(await list('words')).toBeUndefined(); expect(got).not.toContain('content/vocab.json'); for (const f of (await list('1.2'))!.files) expect(got).toContain(bare(f));
  await drop(['1.2']); expect(boxes.has('k16-saved')).toBe(false);
}, 60_000);
it('还没有变形的时候就整个下好了的：算「有更新」（还在下好了的里面，可是不全）；再点一下只下变形的，下完就全了', async () => {
  const o = await boot(), talk = new Set([...inOrder.flatMap(ofWord), ...Object.keys(phrases.lines).flatMap(ofLine), ...[...o.soundsIn(topics)].map((f) => `audio/${f}`)]), its = new Set([...o.soundsIn(bent)].map((f) => `audio/${f}`).filter((f) => !talk.has(f)));
  await o.save([o.WORDS]); const now = (await list('words'))!, ids = now.ids.filter((x) => !x.startsWith('form/')); for (const f of its) saved().delete(at(f)); expect(ids.length).toBe(now.ids.length - bent.forms.length);
  saved().set(at('saved/words.json'), new Response(JSON.stringify({ ...now, ids, clips: ids.length, all: ids.length, files: now.files.filter((f) => saved().has(f)) })));
  // 钩子直接读：这里没有页面
  vi.doMock('react', async (real) => ({ ...await real<object>(), useEffect: () => {}, useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
  const again = await boot(), look = async () => { await again.look([again.WORDS]); await new Promise((ok) => setTimeout(ok, 5)); return { at: again.useSaved([again.WORDS]).at, whole: again.useSaved().includes(again.WORDS) }; }; vi.doUnmock('react');
  expect(await look()).toEqual({ at: 'some', whole: true });
  asked = []; await again.save([again.WORDS]); expect(new Set(sounds())).toEqual(its); expect(await look()).toEqual({ at: 'done', whole: true });
}, 60_000);
it('长对话的细节题跟着那个地方下；这儿没有长对话的不带', async () => {
  const { LONGS, UNITS } = await import('./content'), u = LONGS[0].units[0], plain = Object.keys(UNITS).find((x) => !LONGS.some((l) => l.units.includes(x)))!;
  const { save } = await boot(); await save([plain]); expect(has()).not.toContain('content/details.json');
  await save([u]); expect((await list(u))!.files.map(bare)).toContain('content/details.json');
  boxes = new Map(); const again = await boot(); await again.save([], [LONGS[0].id]); expect(has()).toContain('content/details.json');
}, 60_000);

/* ---------- 没下载的：先备好 ---------- */
const mem = (due: number): Mem => ({ s: 3, d: 5, due, last: due - 3, from: due - 9, n: 2, tries: [{ day: due - 3, g: 3, k: 'ear' }] });
/** 今天是第几天，跟 App 里一样算 */
const dayOf = async () => (await import('./engine/day')).dayNo(Date.now());
it('一个词都没学过的：今天和明天的新词、新句子，声音都备好了，几样内容也读了一遍；再来一回，一条都不重取', async () => {
  const o = await boot(); await o.carry();
  for (const id of inOrder.slice(0, 20)) for (const f of ofWord(id)) expect(asked, id).toContain(f);
  const its = new Set([...o.soundsIn(bent)].map((f) => `audio/${f}`)); expect(sounds().filter((f) => !its.has(f)).length).toBeLessThan(80); for (const f of ['content/vocab.json', 'content/phrases.json', 'content/forms.json']) expect(asked).toContain(f);
  // 听后回答：一段都没听过，也有几件事的内容
  expect(asked.filter((f) => /^content\/\d+\.\d+\.json$/.test(f)).length).toBeGreaterThanOrEqual(4);
  // 一回没取完的，下回接着；取完了，一条都不再取
  const keep = () => boxes.set('k14-media-1', new Map(asked.filter((f) => /^(audio|art)\//.test(f)).map((f) => [at(f), new Response('x')]))), n = sounds().length; expect(n).toBeLessThan(220); keep(); await o.carry(); keep();
  const all = sounds().length; expect(new Set(sounds()).size).toBe(all); await o.carry(); expect(sounds().length).toBe(all);
});
it('变形：一次没练过的，没网也练得下去：小图在，头三组的题、讲解里的句子，九成有声音。练了几天的也是', async () => {
  const o = await boot(), { addForm, getForms, sawForm } = await import('./store'), { group } = await import('./forms'), day = await dayOf(), fetched = () => { boxes.set('k14-media-1', new Map(asked.filter((f) => /^(audio|art)\//.test(f)).map((f) => [at(f), new Response('x')]))); };
  for (const d of [0, 1, 2, 3]) {
    // 前几天练的，往前挪着记：今天总是今天
    const from = day - 3 + d; if (d === 0 || d === 3) { for (let i = 0; i < 3; i++) { await o.carry(); fetched(); } }
    let all = 0, loud = 0;
    for (let g = 0; g < 3; g++) for (const [n, q] of group(bent, getForms(), from, { of: 'verb' as Of, seed: `真的${d}/${g}` }).entries()) {
      all++; if (asked.includes(`audio/${q.k === 'line' ? q.line.full.recording : q.right.recording}`)) loud++;
      if (q.teach) { sawForm(q.form, from); if (!d && !g) for (const l of bent.forms.find((f) => f.id === q.form)!.use) expect(asked).toContain(`audio/${l.full.recording}`); } addForm(q.id, n % 7 !== 3, q.k, from);
    }
    if (d === 0 || d === 3) expect(loud / all, `第 ${d + 1} 天`).toBeGreaterThan(0.9);
  }
  for (const f of ['i-wen-note', 'i-wen-point', 'i-wen-read', 'i-wen-done']) expect(asked).toContain(`art/${f}.webp`);
});
it('单词攒了几百个没复习的，变形也备得上：各取各的，一回各取一截', async () => {
  const o = await boot(), { updateMem } = await import('./store'), day = await dayOf(), its = new Set([...o.soundsIn(bent)].map((f) => `audio/${f}`));
  updateMem((b) => ({ ...b, items: Object.fromEntries(inOrder.slice(100, 600).map((id) => [`w:${id}`, mem(day - 1)])) })); await o.carry();
  expect(sounds().filter((f) => its.has(f)).length).toBeGreaterThan(80); expect(sounds().length).toBeLessThanOrEqual(240);
});
it('到日子的在新的前面；攒了几百个的，一回也只取一截，下回接着', async () => {
  const o = await boot(), { updateMem } = await import('./store'), day = await dayOf(), old = inOrder.slice(100, 600), line = phrases.groups[0].lines[0];
  updateMem((b) => ({ ...b, items: { ...Object.fromEntries(old.map((id) => [`w:${id}`, mem(day - 1)])), [line]: mem(day) } }));
  await o.carry(); const one = sounds().slice(0, 120), due = new Set(old.flatMap(ofWord)); expect(one.every((f) => due.has(f))).toBe(true);
  boxes.set('k14-media-1', new Map(one.map((f) => [at(f), new Response('x')]))); asked = []; await o.carry(); expect(sounds().slice(0, 120).every((f) => due.has(f) && !one.includes(f))).toBe(true);
  // 今天只剩一句要复习的：它最先
  updateMem((b) => ({ ...b, items: { [line]: mem(day) } })); boxes.clear(); asked = []; await o.carry(); expect(sounds().slice(0, ofLine(line).length)).toEqual(ofLine(line));
});
it('昨天学掉了十个：接着备后面二十个', async () => {
  const o = await boot(), { updateMem } = await import('./store'), day = await dayOf(); updateMem((b) => ({ ...b, items: Object.fromEntries(inOrder.slice(0, 10).map((id) => [`w:${id}`, { ...mem(day + 3), from: day - 1, last: day - 1 }])) }));
  await o.carry(); const need = new Set(inOrder.slice(10, 30).flatMap(ofWord)); for (const f of need) expect(asked).toContain(f); for (const f of ofWord(inOrder[0])) if (!need.has(f)) expect(asked).not.toContain(f);
});
it('他自己收来的句子到了日子：题要的内容、它的声音都备上', async () => {
  const o = await boot(), { getLearn, update } = await import('./store'), clip = read<Unit>('5.3').clips[0], i = clip.lines.findIndex((l) => !l.isMe);
  const { lost } = await import('./review'); update((l) => lost(l, clip.id, i, Date.now() - 2 * 86400000, clip.lines[i])); expect(Object.keys(getLearn().cards).length).toBeGreaterThan(0);
  await o.carry(); expect(asked).toContain('content/5.3.json'); expect(asked).toContain(`audio/${clip.lines[i].recording}`);
});
it('省流量、没网、正在整个下载的不取；断了不报错', async () => {
  conn = { saveData: true }; await (await boot()).carry(); expect(asked).toEqual([]);
  conn = {}; let o = await boot(); vi.stubGlobal('navigator', { ...navigator, onLine: false }); await o.carry(); expect(asked).toEqual([]);
  o = await boot(); dead = (u) => u.includes('/audio/'); await expect(o.carry()).resolves.toBeUndefined(); expect(sounds().length).toBe(1);
  dead = () => false; asked = []; o = await boot(); let go = () => {}; const hold = new Promise<void>((ok) => { go = ok; }), real = fetch; vi.stubGlobal('fetch', async (u: string) => { await hold; return real(u); });
  const whole = o.save([o.WORDS]); await o.carry(); expect(asked).toEqual([]); o.pauseSave([o.WORDS]); go(); await whole;
});

/* ---------- 以前下过课程的 ---------- */
/** V18 整个下过课程的手机：前 40 个词的声音（现在还用得着）、小节自己的句子（用不着了）、学完去听的一段对话、课程的正文 */
const GONE = ['audio/items/zz/lesson-1.mp3', 'audio/items/zz/lesson-2.mp3', 'content/course.json?v=17.7', 'content/lessons-1.json?v=17.7'];
async function had(o: Awaited<ReturnType<typeof boot>>, done = true) {
  const clip = read<Unit>('5.3').clips[0], words = inOrder.slice(0, 40).flatMap(ofWord), talk = ['content/5.3.json?v=17.7', ...[...o.soundsIn(clip)].map((f) => `audio/${f}`)], base = ['content/words.json?v=17.7'], files = [...new Set([...GONE, ...words, ...talk, ...base])];
  const m = new Map(files.map((f) => [at(f), new Response(f.startsWith('content/5.3') ? fs.readFileSync('site/content/5.3.json') : f)])); if (!done) m.delete(at(words[0]));
  m.set(at('saved/course.json'), new Response(JSON.stringify({ v: '17.7', done, clips: 3, all: 3, ids: ['1-01', clip.id, 'w-1'], files: files.map(at) }))); boxes.set('k16-saved', m);
  return { clip, words, talk, files };
}
it('下过课程的：词的声音记到新的一份里，对话还能听，用不着的清了，一条都没重下；接着下只下缺的', async () => {
  let o = await boot(); const { clip, words, talk } = await had(o); o = await boot(); expect(o.isStored(clip.id)).toBe(true);
  await o.moveCourse(); const got = has(), l = (await list('words'))!; expect(sounds()).toEqual([]);
  expect(await list('course')).toBeUndefined(); for (const f of GONE) expect(got, f).not.toContain(bare(f)); for (const f of [...words, ...talk.map(bare), 'content/words.json']) expect(got, f).toContain(f);
  // 一张里每个词都有的才算存好了一份；没下全，不说下好了
  const full = vocab.books[0].sets.flatMap((s, i) => (s.words.every((id) => inOrder.indexOf(id) < 40) ? [`word/${vocab.books[0].id}/${i}`] : [])); expect(full.length).toBeGreaterThan(0); expect(l.ids).toEqual(expect.arrayContaining(full)); expect(l.done).toBe(false);
  await new Promise((ok) => setTimeout(ok, 5)); expect(o.isStored(clip.id)).toBe(true);
  asked = []; await o.moveCourse(); expect(asked).toEqual([]);
  await o.save([o.WORDS]); for (const f of words) expect(asked).not.toContain(f); expect((await list('words'))!.done).toBe(true); expect(o.isStored(clip.id)).toBe(true);
  // 对话那一段单独删得掉，删了不带走词的
  await o.drop([], [clip.id]); expect(o.isStored(clip.id)).toBe(false); for (const f of words) expect(has()).toContain(f);
}, 60_000);
it('没网、读不到现在的内容：一样都不动，课程里的对话照样能听；下回再挪', async () => {
  let o = await boot(); const { clip, files } = await had(o); o = await boot(); dead = () => true; await o.moveCourse();
  for (const f of files) expect(has()).toContain(bare(f)); expect((await list('course'))!.done).toBe(true); expect(o.isStored(clip.id)).toBe(true);
  dead = () => false; await o.moveCourse(); expect(await list('course')).toBeUndefined();
});
it('清到一半关了页面：下回接着清，用得着的一条不少。课程只下了一半的，清单上写着、其实没下到的不算有', async () => {
  let o = await boot(); const { words } = await had(o, false); o = await boot();
  const del = Map.prototype.delete, m = saved(); let n = 0; m.delete = function (this: Map<string, Response>, k: string) { if (k.includes('/zz/') && ++n > 1) throw new Error('关了'); return del.call(this, k); } as typeof m.delete;
  await o.moveCourse(); expect(await list('course')).toBeTruthy(); m.delete = del as typeof m.delete;
  o = await boot(); await o.moveCourse(); expect(await list('course')).toBeUndefined(); for (const f of GONE) expect(has()).not.toContain(bare(f)); for (const f of words.slice(1)) expect(has()).toContain(f);
  const l = (await list('words'))!; expect(l.files).not.toContain(at(words[0])); expect(l.ids).not.toContain(`word/${vocab.books[0].id}/0`);
});
it('正清着的时候点了下载：等清完再下，刚认下的不会被清掉', async () => {
  let o = await boot(); const { files } = await had(o), more = [...o.soundsIn(read<Unit>('5.3').clips[1])].map((f) => `audio/${f}`).filter((f) => !files.includes(f)); expect(more.length).toBeGreaterThan(0);
  // 课程的清单上还有这几条，可是没有一段用得着：会清掉。清到一半，他点了下载这件事
  const l = (await list('course'))!; for (const f of more) saved().set(at(f), new Response('x')); saved().set(at('saved/course.json'), new Response(JSON.stringify({ ...l, files: [...l.files, ...more.map(at)] })));
  o = await boot(); let go = () => {}; gate = new Promise((ok) => { go = ok; }); const moving = o.moveCourse(); await new Promise((ok) => setTimeout(ok, 300));
  const place = o.save(['5.3']); await new Promise((ok) => setTimeout(ok, 300)); go(); await Promise.all([moving, place]);
  expect((await list('5.3'))!.done).toBe(true); for (const f of (await list('5.3'))!.files) expect(has(), f).toContain(bare(f));
}, 60_000);
it('正下着别的：先不挪，下完再说', async () => {
  let o = await boot(); await had(o); o = await boot(); const place = o.save(['5.3']); await o.moveCourse(); expect(await list('course')).toBeTruthy(); await place; await o.moveCourse(); expect(await list('course')).toBeUndefined(); expect((await list('5.3'))!.done).toBe(true); for (const f of (await list('5.3'))!.files) expect(has(), f).toContain(bare(f));
}, 60_000);
