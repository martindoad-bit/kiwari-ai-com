/**
 * tools/sw.template.js 真的跑一遍：仓库和网是假的，接请求的那段是模板里原样的字。
 * 守两件事：配图用同一个名字换了，老用户不用改版本号就看得到；录音那条路没变（存着的一直用，Range 照切）。
 */
import fs from 'node:fs';
import { expect, it } from 'vitest';
import { SAVED } from './offline';

const ROOT = 'https://x.test/', MEDIA = 'k14-media-1';
const at = (f: string) => ROOT + f, keyOf = (k: string | { url: string }) => (typeof k === 'string' ? k : k.url);
const text = async (r: Response) => new TextDecoder().decode(await r.arrayBuffer());

/** 浏览器的缓存仓库，够用就行：一个网址一份，重新放进去的排到最后（跟真的一样），放了几次记下来 */
class Box {
  m = new Map<string, Response>(); puts = 0;
  async match(k: string | { url: string }) { return this.m.get(keyOf(k))?.clone(); }
  async put(k: string | { url: string }, r: Response) { const copy = new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }); this.m.delete(keyOf(k)); this.m.set(keyOf(k), copy); this.puts++; }
  async keys() { return [...this.m.keys()].map((url) => ({ url })); }
  async delete(k: string | { url: string }) { return this.m.delete(keyOf(k)); }
  fill(f: string, body: string, type = 'image/webp') { this.m.set(at(f), new Response(body, { headers: { 'Content-Type': type } })); return this; }
  async read(f: string) { const r = this.m.get(at(f)); return r ? text(r.clone()) : undefined; }
}
interface File { body: string; type?: string; status?: number }
/** 装一个 service worker：一套仓库、一个网 */
function boot() {
  const boxes = new Map<string, Box>(), net = new Map<string, File>(), asked: string[] = [], on: Record<string, (e: unknown) => void> = {}, state: { offline: boolean; /** 去网上取、还没回来的那一会儿做点什么 */ onFetch?: () => void } = { offline: false };
  const box = (n: string) => { if (!boxes.has(n)) boxes.set(n, new Box()); return boxes.get(n)!; };
  const caches = { open: async (n: string) => box(n), has: async (n: string) => boxes.has(n), keys: async () => [...boxes.keys()], delete: async (n: string) => boxes.delete(n), match: async () => undefined };
  const hooks: { in?: () => void; out?: () => void } = {};
  const fetch = async (u: string | Request) => {
    const url = typeof u === 'string' ? u : u.url; asked.push(url.replace(ROOT, ''));
    if (state.onFetch) { await new Promise((ok) => setTimeout(ok, 1)); state.onFetch(); }
    if (state.offline) throw new TypeError('Failed to fetch');
    // 网慢：这一会儿里同时有几个在取，数得出来
    if (hooks.in) { hooks.in(); await new Promise((ok) => setTimeout(ok, 1)); hooks.out?.(); }
    const f = net.get(url);
    return f ? new Response(f.body, { status: f.status ?? 200, headers: { 'Content-Type': f.type ?? (url.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp') } }) : new Response('<html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
  };
  const src = fs.readFileSync('tools/sw.template.js', 'utf8').replace('__VERSION__', 't').replace('__FILES__', '[]').replace('__LATER__', '[]').replace('__CONTENT__', '1');
  new Function('self', 'caches', 'fetch', 'location', 'registration', src)({ addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; } }, caches, fetch, { origin: new URL(ROOT).origin }, { scope: ROOT });
  /** 页面要一个文件。等背后的事也做完再回来；背后的事出了错，这里会跟着错 */
  const get = async (f: string, headers: Record<string, string> = {}) => {
    const waits: unknown[] = []; let res: Promise<Response> | undefined;
    on.fetch({ request: new Request(at(f), { headers }), respondWith: (p: Promise<Response>) => { res = Promise.resolve(p); }, waitUntil: (p: unknown) => { waits.push(p); } });
    const r = await res!, body = await text(r);
    await Promise.all(waits);
    return { status: r.status, body, range: r.headers.get('Content-Range') };
  };
  const slow = (i: () => void, o: () => void) => { hooks.in = i; hooks.out = o; return { off: () => { hooks.in = hooks.out = undefined; } }; };
  return { get, asked, state, box, slow, fire: (e: unknown) => on.fetch(e), has: (n: string) => boxes.has(n), put: (f: string, body: string, more: Partial<File> = {}) => net.set(at(f), { body, ...more }) };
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
