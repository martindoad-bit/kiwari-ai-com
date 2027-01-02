/**
 * tools/sw.template.js 真的跑一遍：仓库和网是假的，接请求的那段是模板里原样的字。
 * 守五件事：配图用同一个名字换了，老用户不用改版本号就看得到；录音那条路没变（存着的一直用，Range 照切）；
 * 单词、句子、变形的声音挤不掉别的；单词、句子、话题、变形没点开过，没网、网慢、刚更新过，也都打得开；云的请求一样都不碰、不存。
 */
import fs from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { SAVED, soundsIn } from './offline';

const ROOT = 'https://x.test/', MEDIA = 'k14-media-1';
const at = (f: string) => ROOT + f, keyOf = (k: string | { url: string }) => (typeof k === 'string' ? k : k.url);
const text = async (r: Response) => new TextDecoder().decode(await r.arrayBuffer());

/** 浏览器的缓存仓库，够用就行：一个网址一份，重新放进去的排到最后（跟真的一样），放了几次记下来 */
class Box {
  m = new Map<string, Response>(); puts = 0;
  async match(k: string | { url: string }, how?: { ignoreSearch?: boolean }) { return (how?.ignoreSearch ? this.m.get((await this.keys(k, how))[0]?.url) : this.m.get(keyOf(k)))?.clone(); }
  async put(k: string | { url: string }, r: Response) { const copy = new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }); this.m.delete(keyOf(k)); this.m.set(keyOf(k), copy); this.puts++; }
  /** 数过几遍 */
  counted = 0;
  async keys(k?: string | { url: string }, how?: { ignoreSearch?: boolean }) { const bare = (u: string) => (how?.ignoreSearch ? u.split('?')[0] : u); if (!k) this.counted++; return [...this.m.keys()].filter((u) => !k || bare(u) === bare(keyOf(k))).map((url) => ({ url })); }
  async delete(k: string | { url: string }) { return this.m.delete(keyOf(k)); }
  fill(f: string, body: string, type = 'image/webp') { this.m.set(at(f), new Response(body, { headers: { 'Content-Type': type } })); return this; }
  async read(f: string) { const r = this.m.get(at(f)); return r ? text(r.clone()) : undefined; }
}
interface File { body: string; type?: string; status?: number }
/** 装一个 service worker：一套仓库、一个网 */
function boot() {
  const boxes = new Map<string, Box>(), net = new Map<string, File>(), asked: string[] = [], on: Record<string, (e: unknown) => void> = {}, state: { offline: boolean; /** 去网上取、还没回来的那一会儿做点什么 */ onFetch?: () => void; /** 网慢：等它完了才回来 */ slow?: Promise<void> } = { offline: false };
  const box = (n: string) => { if (!boxes.has(n)) boxes.set(n, new Box()); return boxes.get(n)!; };
  const caches = { open: async (n: string) => box(n), has: async (n: string) => boxes.has(n), keys: async () => [...boxes.keys()], delete: async (n: string) => boxes.delete(n), match: async () => undefined };
  const hooks: { in?: () => void; out?: () => void } = {};
  const fetch = async (u: string | Request) => {
    const url = typeof u === 'string' ? u : u.url; asked.push(url.replace(ROOT, ''));
    if (state.onFetch) { await new Promise((ok) => setTimeout(ok, 1)); state.onFetch(); }
    if (state.slow) await state.slow;
    if (state.offline) throw new TypeError('Failed to fetch');
    // 网慢：这一会儿里同时有几个在取，数得出来
    if (hooks.in) { hooks.in(); await new Promise((ok) => setTimeout(ok, 1)); hooks.out?.(); }
    const f = net.get(url);
    return f ? new Response(f.body, { status: f.status ?? 200, headers: { 'Content-Type': f.type ?? (url.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp') } }) : new Response('<html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
  };
  const src = fs.readFileSync('tools/sw.template.js', 'utf8').replace('__VERSION__', 't').replace('__FILES__', '[]').replace('__LATER__', '[]').replace('__CONTENT__', '1');
  new Function('self', 'caches', 'fetch', 'location', 'registration', src)({ addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; }, clients: { claim: async () => {}, } }, caches, fetch, { origin: new URL(ROOT).origin }, { scope: ROOT });
  /** 页面要一个文件。等背后的事也做完再回来；背后的事出了错，这里会跟着错 */
  const get = async (f: string, headers: Record<string, string> = {}) => {
    const waits: unknown[] = []; let res: Promise<Response> | undefined;
    on.fetch({ clientId: 'page', request: new Request(at(f), { headers }), respondWith: (p: Promise<Response>) => { res = Promise.resolve(p); }, waitUntil: (p: unknown) => { waits.push(p); } });
    const r = await res!, body = await text(r);
    await Promise.all(waits);
    return { status: r.status, body, range: r.headers.get('Content-Range') };
  };
  const slow = (i: () => void, o: () => void) => { hooks.in = i; hooks.out = o; return { off: () => { hooks.in = hooks.out = undefined; } }; };
  const activate = async () => { const waits: unknown[] = []; on.activate({ waitUntil: (p: unknown) => { waits.push(p); } }); await Promise.all(waits); };
  return { get, activate, asked, state, box, slow, fire: (e: unknown) => on.fetch(e), has: (n: string) => boxes.has(n), put: (f: string, body: string, more: Partial<File> = {}) => net.set(at(f), { body, ...more }) };
}

it('配图用同一个名字换了：这一次还是存着的，下一次就是新的；退回旧图也一样；仓库里始终一份', async () => {
  const sw = boot(), m = sw.box(MEDIA);
  sw.put('art/i-a.webp', '旧图');
  expect((await sw.get('art/i-a.webp')).body).toBe('旧图'); expect(await m.read('art/i-a.webp')).toBe('旧图');
  sw.put('art/i-a.webp', '新图');
  expect((await sw.get('art/i-a.webp')).body).toBe('旧图'); expect((await sw.get('art/i-a.webp')).body).toBe('新图');
  sw.put('art/i-a.webp', '旧图');
  expect((await sw.get('art/i-a.webp')).body).toBe('新图'); expect((await sw.get('art/i-a.webp')).body).toBe('旧图');
  expect((await m.keys()).map((k) => k.url)).toEqual([at('art/i-a.webp')]);
  // avif 也一样
  sw.put('art/town.avif', 'a1', { type: 'image/avif' }); await sw.get('art/town.avif'); sw.put('art/town.avif', 'a2', { type: 'image/avif' }); await sw.get('art/town.avif');
  expect((await sw.get('art/town.avif')).body).toBe('a2');
});
it('图没换：背后看过就算了，不重写', async () => {
  const sw = boot(), m = sw.box(MEDIA); sw.put('art/i-a.webp', '图');
  for (let i = 0; i < 4; i++) expect((await sw.get('art/i-a.webp')).body).toBe('图');
  expect(m.puts).toBe(1); expect(sw.asked).toEqual(Array(4).fill('art/i-a.webp'));
});
it('没网、网上没有了、回来的不是图：存着的照样给，不报错，存着的那份不动', async () => {
  const sw = boot(), m = sw.box(MEDIA).fill('art/i-a.webp', '存着的');
  sw.state.offline = true; expect((await sw.get('art/i-a.webp')).body).toBe('存着的'); sw.state.offline = false;
  expect((await sw.get('art/i-a.webp')).body).toBe('存着的');
  sw.put('art/i-a.webp', '<html>登录页</html>', { type: 'text/html' }); await sw.get('art/i-a.webp');
  sw.put('art/i-a.webp', '', { status: 500 }); await sw.get('art/i-a.webp');
  expect((await sw.get('art/i-a.webp')).body).toBe('存着的'); expect(m.puts).toBe(0);
});
it('「存到手机」里的图：先给它，没网也给；换了就换进它那个仓库，平时的仓库不多出一份', async () => {
  const sw = boot(), s = sw.box(SAVED).fill('art/f-a.webp', '下载的'), m = sw.box(MEDIA);
  sw.put('art/f-a.webp', '新图');
  sw.state.offline = true; expect((await sw.get('art/f-a.webp')).body).toBe('下载的'); sw.state.offline = false;
  expect((await sw.get('art/f-a.webp')).body).toBe('下载的'); expect((await sw.get('art/f-a.webp')).body).toBe('新图');
  expect(await s.read('art/f-a.webp')).toBe('新图'); expect(await m.keys()).toEqual([]); expect((await s.keys()).length).toBe(1);
  // 两个仓库里都有的（先听过、后来又下载的）：给的是「存到手机」那份，换的也是它
  m.fill('art/f-a.webp', '平时那份'); sw.put('art/f-a.webp', '再换'); await sw.get('art/f-a.webp');
  expect((await sw.get('art/f-a.webp')).body).toBe('再换'); expect(await m.read('art/f-a.webp')).toBe('平时那份');
});
it('没存过东西的人：不会凭空多出「存到手机」的仓库', async () => {
  const sw = boot(); sw.put('art/i-a.webp', '图'); await sw.get('art/i-a.webp'); sw.put('art/i-a.webp', '新'); await sw.get('art/i-a.webp'); await sw.get('art/i-a.webp');
  expect(sw.has(SAVED)).toBe(false);
});
it('背后去看的那一会儿，用户把下载的删了：不放回去', async () => {
  const sw = boot(), s = sw.box(SAVED).fill('art/f-a.webp', '下载的'); sw.put('art/f-a.webp', '新图');
  sw.state.onFetch = () => { s.m.clear(); };
  expect((await sw.get('art/f-a.webp')).body).toBe('下载的');
  expect(sw.asked).toEqual(['art/f-a.webp']); expect(await s.keys()).toEqual([]); expect(await sw.box(MEDIA).keys()).toEqual([]);
});
it('一页几十张图一起要：背后一张一张看，同时在网上的只有一张；同一张排着队的不再排一次；网不通，剩下的这一回不看了', async () => {
  const sw = boot(), m = sw.box(MEDIA), names = Array.from({ length: 30 }, (_, i) => `art/i-${i}.webp`);
  for (const f of names) { m.fill(f, '旧'); sw.put(f, '新'); }
  let now = 0, most = 0; const slow = sw.slow(() => { most = Math.max(most, ++now); }, () => { now--; });
  await Promise.all([...names, ...names].map((f) => sw.get(f)));
  // 60 次请求、30 张图：正在看的那一张又被要了一次，会再排一次，所以最多 31
  expect(most).toBe(1); expect(sw.asked.length).toBeLessThanOrEqual(31); for (const f of names) expect(await m.read(f)).toBe('新');
  slow.off(); sw.asked.length = 0; sw.state.offline = true;
  expect((await Promise.all(names.map((f) => sw.get(f)))).map((r) => r.body)).toEqual(Array(30).fill('新')); expect(sw.asked.length).toBe(1);
  // 网回来了，照常看
  sw.state.offline = false; sw.put(names[3], '又换了'); await sw.get(names[3]); expect(await m.read(names[3])).toBe('又换了');
});
it('存着的图有上限：超了挤掉最老的；背后换图不让条数变多', async () => {
  const sw = boot(), m = sw.box(MEDIA);
  for (let i = 0; i < 800; i++) m.fill(`art/p-${i}.webp`, `p${i}`);
  sw.put('art/p-5.webp', '换了'); await sw.get('art/p-5.webp');
  expect(await m.read('art/p-5.webp')).toBe('换了'); expect(m.m.size).toBe(800);
  sw.put('art/p-new.webp', '新来的'); await sw.get('art/p-new.webp');
  expect(m.m.size).toBe(800); expect(await m.read('art/p-0.webp')).toBeUndefined(); expect(await m.read('art/p-new.webp')).toBe('新来的'); expect(await m.read('art/p-5.webp')).toBe('换了');
});

it('录音没变：存着的一直用，一次网都不去；服务器上换了也还是存着的那份', async () => {
  const sw = boot(), m = sw.box(MEDIA); sw.put('audio/a.mp3', '0123456789');
  expect(await sw.get('audio/a.mp3')).toMatchObject({ status: 200, body: '0123456789' });
  sw.put('audio/a.mp3', 'ABCDEFGHIJKLMN');
  for (let i = 0; i < 3; i++) expect((await sw.get('audio/a.mp3')).body).toBe('0123456789');
  sw.state.offline = true; expect((await sw.get('audio/a.mp3')).body).toBe('0123456789');
  expect(sw.asked).toEqual(['audio/a.mp3']); expect(m.puts).toBe(1); expect(await m.read('audio/a.mp3')).toBe('0123456789');
});
it('录音带 Range：存着整份，要哪段切哪段（206）；头一回带 Range 来的也是；越界 416', async () => {
  const sw = boot(); sw.put('audio/a.mp3', '0123456789');
  expect(await sw.get('audio/a.mp3', { Range: 'bytes=2-5' })).toEqual({ status: 206, body: '2345', range: 'bytes 2-5/10' });
  expect(await sw.box(MEDIA).read('audio/a.mp3')).toBe('0123456789');
  expect(await sw.get('audio/a.mp3', { Range: 'bytes=0-' })).toEqual({ status: 206, body: '0123456789', range: 'bytes 0-9/10' });
  expect(await sw.get('audio/a.mp3', { Range: 'bytes=7-99' })).toEqual({ status: 206, body: '789', range: 'bytes 7-9/10' });
  expect(await sw.get('audio/a.mp3', { Range: 'bytes=10-' })).toMatchObject({ status: 416, range: 'bytes */10' });
  expect(sw.asked).toEqual(['audio/a.mp3']);
  // 「存到手机」的录音先给，也照切
  sw.box(SAVED).fill('audio/b.mp3', 'abcdef', 'audio/mpeg');
  expect(await sw.get('audio/b.mp3', { Range: 'bytes=1-2' })).toEqual({ status: 206, body: 'bc', range: 'bytes 1-2/6' });
  expect(sw.asked).toEqual(['audio/a.mp3']);
});
it('「存到手机」自己去取的（带 X-Save）：不插手，也不在背后看', async () => {
  const sw = boot(); sw.box(MEDIA).fill('art/i-a.webp', '存着的');
  let touched = 0; const e = { request: new Request(at('art/i-a.webp'), { headers: { 'X-Save': '1' } }), respondWith: () => { touched++; }, waitUntil: () => { touched++; } };
  sw.fire(e); await new Promise((ok) => setTimeout(ok, 5));
  expect(touched).toBe(0); expect(sw.asked).toEqual([]);
});

/* ---------- 单词、句子的声音多，别的不能因此没了 ---------- */
/** 单句最多留几条，照模板里写的 */
const LINES = Number(/MAX_LINES = (\d+)/.exec(fs.readFileSync('tools/sw.template.js', 'utf8'))![1]);
it('单句的录音和整段的、配图各数各的：单词学得再多，挤掉的也只是最早的单句', async () => {
  const sw = boot(), m = sw.box(MEDIA);
  for (let i = 0; i < 500; i++) m.fill(`audio/full/d-${i}.mp3`, 'x', 'audio/mpeg');
  for (let i = 0; i < 300; i++) m.fill(`art/p-${i}.webp`, 'x');
  for (let i = 0; i < LINES; i++) m.fill(`audio/items/aa/${i}.mp3`, 'x', 'audio/mpeg');
  sw.put('audio/items/bb/new.mp3', '新词'); await sw.get('audio/items/bb/new.mp3');
  const left = (await m.keys()).map((k) => k.url), n = (f: string) => left.filter((u) => u.startsWith(at(f))).length;
  expect([n('audio/full/'), n('art/'), n('audio/items/')]).toEqual([500, 300, LINES]);
  expect(await m.read('audio/items/aa/0.mp3')).toBeUndefined(); expect(await m.read('audio/items/bb/new.mp3')).toBe('新词');
  // 反过来也是：整段的满了八百，挤掉的是最早的整段，单句一条不少
  sw.put('audio/full/new.mp3', '新的一段'); await sw.get('audio/full/new.mp3');
  expect(await m.read('audio/full/d-0.mp3')).toBeUndefined(); expect(m.m.size).toBe(800 + LINES);
});
it('单词、句子、话题、变形的声音全在，还给对话的单句留着一千条', () => {
  const all = new Set(['vocab', 'phrases', 'topics', 'forms'].flatMap((n) => [...soundsIn(JSON.parse(fs.readFileSync(`site/content/${n}.json`, 'utf8')))].filter((f) => f.startsWith('items/'))));
  expect(LINES - all.size).toBeGreaterThan(900);
});
it('几十条一起来：都留下，不一条数一遍', async () => {
  const sw = boot(), m = sw.box(MEDIA), names = Array.from({ length: 30 }, (_, i) => `audio/items/cc/${i}.mp3`); for (const f of names) sw.put(f, f);
  await Promise.all(names.map((f) => sw.get(f)));
  for (const f of names) expect(await m.read(f)).toBe(f); expect(m.counted).toBeLessThan(10);
});

/* ---------- 内容 ---------- */
const DATA = 'k15-data', DAILY = ['vocab', 'phrases', 'topics', 'forms'], json = (n: string, v = 1) => `content/${n}.json?v=${v}`, type = 'application/json';
/** 装好的，网上有这几样；存了的几样写在 kept 里 */
const ready = (more: string[] = [], kept: string[] = []) => { const sw = boot(); for (const n of [...DAILY, ...more]) sw.put(json(n), n, { type }); for (const n of kept) sw.box(DATA).fill(json(n), n, type); return sw; };
afterEach(() => { vi.useRealTimers(); });
it('单词、句子、话题、变形没点开过也留下了：读到随便哪样内容，背后就把四样补齐，补过的不再下；没网四样都打得开', async () => {
  const sw = ready(['1.1', '1.2']); await sw.get(json('1.1')); expect(sw.asked).toEqual(['1.1', ...DAILY].map((n) => json(n)));
  sw.asked.length = 0; await sw.get(json('1.2')); expect(sw.asked).toEqual([json('1.2')]);
  sw.state.offline = true; for (const n of DAILY) expect((await sw.get(json(n))).body).toBe(n);
});
it('页面自己正在读的，不另外再下一份；补到一半断了网，下回接着补', async () => {
  const sw = ready(['words']); await Promise.all(['words', 'vocab', 'phrases'].map((n) => sw.get(json(n))));
  for (const n of ['words', ...DAILY]) expect(sw.asked.filter((f) => f === json(n)), n).toHaveLength(1);
  const cut = ready(['1.1', '1.2']); cut.put(json('phrases'), '', { status: 503, type }); await cut.get(json('1.1')); expect(await cut.box(DATA).read(json('phrases'))).toBeUndefined();
  cut.put(json('phrases'), 'phrases', { type }); await cut.get(json('1.2')); for (const n of DAILY) expect(await cut.box(DATA).read(json(n))).toBe(n);
});
it('整份下载过的：不在平时的仓库里再存一遍', async () => {
  const sw = ready(['1.1']), s = sw.box(SAVED); for (const n of DAILY) s.fill(json(n), n, type);
  await sw.get(json('1.1')); expect(sw.asked).toEqual([json('1.1')]);
});
it('以前留下的课程正文：四样都齐了才丢；别的内容不动', async () => {
  const old = ['course', 'lessons-1', 'lessons-5'], sw = ready(['1.1']), d = sw.box(DATA); for (const n of [...old, '5.3', 'words']) d.fill(json(n, 0), n, type);
  sw.put(json('topics'), '', { status: 503, type }); await sw.get(json('1.1')); for (const n of old) expect(await d.read(json(n, 0)), n).toBe(n);
  sw.put(json('topics'), 'topics', { type }); await sw.get(json('1.1')); for (const n of old) expect(await d.read(json(n, 0)), n).toBeUndefined(); for (const n of ['5.3', 'words']) expect(await d.read(json(n, 0)), n).toBe(n);
});
it('听过长对话的，细节题也留着；别的内容照旧，要哪个取哪个', async () => {
  const sw = ready(['long', 'details', '1.1'], DAILY);
  await sw.get(json('1.1')); expect(sw.asked).toEqual([json('1.1')]);
  await sw.get(json('long')); sw.state.offline = true; expect((await sw.get(json('details'))).body).toBe('details');
});
it('版本号一样的，存着的先给，网再慢也不等；背后取来的不一样，下一次就是新的，始终一份', async () => {
  const sw = ready(['1.1'], [...DAILY, '1.1']), d = sw.box(DATA); sw.put(json('vocab'), '改过的', { type });
  let come = () => {}; sw.state.slow = new Promise((ok) => { come = ok; });
  // 网一直不回来：当场就有
  const one = sw.get(json('vocab')), quick = await new Promise<string>((ok) => { sw.fire({ clientId: 'page', request: new Request(at(json('1.1'))), respondWith: (p: Promise<Response>) => { void p.then(text).then(ok); }, waitUntil: () => {} }); }); expect(quick).toBe('1.1');
  come(); expect((await one).body).toBe('vocab'); sw.state.slow = undefined; expect((await sw.get(json('vocab'))).body).toBe('改过的'); expect((await d.keys()).filter((k) => k.url.includes('vocab'))).toHaveLength(1);
});
it('刚更新完、还没再打开过就没网了：给上一版的；有网了换成新的，旧的才丢，始终一份', async () => {
  const sw = boot(), d = sw.box(DATA).fill(json('vocab', 0), '旧的', type); await sw.activate();
  sw.state.offline = true; expect((await sw.get(json('vocab'))).body).toBe('旧的');
  sw.state.offline = false; sw.put(json('vocab'), '新的', { type }); expect((await sw.get(json('vocab'))).body).toBe('新的');
  expect((await d.keys()).map((k) => k.url)).toEqual([at(json('vocab'))]);
  // 正开着旧页面的人要的是旧网址：给他，但是不拿它盖掉新的
  sw.put(json('vocab', 0), '旧的', { type }); expect((await sw.get(json('vocab', 0))).body).toBe('旧的'); expect(await d.read(json('vocab'))).toBe('新的');
});
it('下载过的和上一版的都有：给下载的，它的声音才一定在', async () => {
  const sw = boot(); sw.box(DATA).fill(json('1.1', 0), '以前看过的', type); sw.box(SAVED).fill(json('1.1', 0), '下载的', type);
  sw.state.offline = true; expect((await sw.get(json('1.1'))).body).toBe('下载的');
});
it('网慢：等不及先给上一版的，新的到了照样存下；一份都没有的多等一会儿', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  const sw = ready(['1.1', '1.2'], DAILY), d = sw.box(DATA).fill(json('1.1', 0), '旧的', type);
  let come = () => {}; sw.state.slow = new Promise((ok) => { come = ok; });
  const had = sw.get(json('1.1')), none = sw.get(json('1.2')); let got = ''; void none.then((x) => { got = x.body; });
  await vi.advanceTimersByTimeAsync(9000); expect([await d.read(json('1.1', 0)), got]).toEqual(['旧的', '']);
  come(); expect((await had).body).toBe('旧的'); expect((await none).body).toBe('1.2');
  expect((await d.keys()).map((k) => k.url).filter((u) => /1\.\d\.json/.test(u)).sort()).toEqual([at(json('1.1')), at(json('1.2'))]); expect(sw.asked.length).toBe(2);
});
it('有信号、连不过来：没存过的等十来秒就算没网，接着要的不再一样一样等到头；存过的当场就有；网一通，照常', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
  const sw = ready(['1.1', '1.2', '1.3', '1.4'], [...DAILY, '1.4']); let come = () => {}; sw.state.slow = new Promise((ok) => { come = ok; });
  /** 页面要一个，不等背后的事。多久有结果 */
  const ask = (n: string) => { const t = Date.now(); return new Promise<string>((ok) => { sw.fire({ request: new Request(at(json(n))), respondWith: (p: Promise<Response>) => { void p.then(text, () => '没网').then((x) => ok(`${x} ${Math.round((Date.now() - t) / 1000)}`)); }, waitUntil: (p: Promise<unknown>) => { void p.catch(() => {}); } }); }); };
  const go = async (n: string) => { const x = ask(n); await vi.advanceTimersByTimeAsync(20_000); return x; };
  expect(await go('1.4')).toBe('1.4 0'); expect(await go('1.1')).toBe('没网 12'); expect(await go('1.2')).toBe('没网 3');
  come(); sw.state.slow = undefined; await vi.advanceTimersByTimeAsync(100); expect(await sw.box(DATA).read(json('1.1'))).toBe('1.1');
  expect(await go('1.3')).toBe('1.3 0');
});

/* ---------- 云 ---------- */
it('云的请求不插手、不存：别处的地址、POST、带凭据的、写着 no-store 的，哪怕跟网站放在一个地址上', async () => {
  const sw = boot(); let touched = 0; const go = (r: Request) => sw.fire({ request: r, respondWith: () => { touched++; }, waitUntil: () => { touched++; } });
  const token = { Authorization: 'Bearer x' }, CLOUD = 'https://cloud.test';
  for (const home of [CLOUD, ROOT.slice(0, -1)]) {
    for (const p of ['/login', '/verify', '/hear', '/logout', '/forget']) go(new Request(home + p, { method: 'POST', body: '{}' }));
    go(new Request(`${home}/box`, { headers: token })); go(new Request(`${home}/box`, { cache: 'no-store' })); go(new Request(`${home}/box`, { method: 'PUT', body: '{}', headers: token }));
  }
  await new Promise((ok) => setTimeout(ok, 5)); expect(touched).toBe(0); expect(sw.asked).toEqual([]); for (const n of [DATA, MEDIA, SAVED]) expect(sw.has(n)).toBe(false);
  // 云那头发的请求真是这么写的（src/cloud/call.ts）
  expect(fs.readFileSync('src/cloud/call.ts', 'utf8')).toMatch(/cache: 'no-store'/);
});
