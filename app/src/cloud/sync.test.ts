/** 同步：云那一头是假的，手机也是假的，走的是真的程序。跟真的 Worker 对一遍的在 cloud/try/run.mjs */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pack as zip, unpack } from './zip';

vi.mock('./where', () => ({ where: () => home }));
let home: string | null = 'https://cloud.test';

/** 假的记录：答过的题只多不少，速度只能留一个 */
interface Rec { done: Record<string, number>; speed: string }
const join = (a: unknown, b: unknown): Rec => { const x = a as Rec, y = b as Rec; return { speed: x.speed, done: { ...y.done, ...x.done } }; };

/** 假的云：一个人一份 */
const cloud = { v: 0, data: undefined as string | undefined, tokens: new Set<string>(), log: [] as string[], down: false, before: null as null | ((path: string) => void | Promise<void>) };
/** 另一个人的那份，凭据是 new */
const other = { v: 0, data: undefined as string | undefined };
const answer = (status: number, x: object) => new Response(JSON.stringify(x), { status });
const net = async (url: string, o: RequestInit): Promise<Response> => {
  const path = url.replace('https://cloud.test', ''), token = new Headers(o.headers).get('authorization')?.slice(7) ?? '';
  cloud.log.push(`${o.method} ${path}`);
  await cloud.before?.(`${o.method} ${path}`);
  if (cloud.down) throw new TypeError('Failed to fetch');
  if (path === '/verify') { const t = `t${cloud.tokens.size}`; cloud.tokens.add(t); return answer(200, { token: t }); }
  if (token !== 'new' && !cloud.tokens.has(token)) return answer(401, { error: 'out' });
  const box = token === 'new' ? other : cloud;
  if (o.method === 'GET') return answer(200, path === `/box?have=${box.v}` ? { v: box.v } : { v: box.v, data: box.data });
  if (o.method === 'PUT') { const x = JSON.parse(o.body as string); if (x.base !== box.v) return answer(409, { error: 'old', v: box.v, data: box.data }); box.v++; box.data = x.data; return answer(200, { v: box.v }); }
  return answer(200, { ok: true });
};
const inCloud = async () => await unpack(cloud.data!) as Rec;

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
/** 一台设备：自己的存储、自己的一份程序、自己的记录 */
async function device(rec: Rec) {
  const local = store(); vi.stubGlobal('localStorage', local); vi.resetModules();
  const m = await import('./index');
  const d = {
    rec, opens: 0, m,
    on() { vi.stubGlobal('localStorage', local); return d; },
    login: () => { d.on(); return m.verify('a@b.co', '123456'); },
    pack: () => d.rec, open: (x: unknown) => { d.opens++; d.rec = x as Rec; },
    sync: () => { d.on(); return m.sync(d.pack, d.open, join); },
    learn: (k: string) => { d.rec = { ...d.rec, done: { ...d.rec.done, [k]: 1 } }; },
  };
  return d;
}
const phone = (speed = 'slow') => device({ done: { a: 1 }, speed }), empty = () => device({ done: {}, speed: 'normal' });

beforeEach(() => { home = 'https://cloud.test'; Object.assign(cloud, { v: 0, data: undefined, tokens: new Set(), log: [], down: false, before: null }); vi.stubGlobal('fetch', net); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('没有云、没登录：一个请求都不发，只说是哪一种', async () => {
  const d = await phone();
  expect(await d.sync()).toBe('out');
  home = null; const e = await phone();
  expect(await e.sync()).toBe('off'); expect(await e.m.login('a@b.co')).toEqual({ ok: false, why: 'off' }); expect(await e.m.hear(new Blob(['x']))).toEqual({ ok: false, why: 'off' }); expect(e.m.canHear()).toBe(false);
  expect(cloud.log).toEqual([]);
});
it('三台设备各练各的，最后都一样；新登录的那台听云上的设置，不拿自己的默认盖掉', async () => {
  const a = await phone(), b = await empty(), c = await device({ done: { c: 1 }, speed: 'normal' });
  await a.login(); expect(await a.sync()).toBe('idle');
  await b.login(); await b.sync(); expect(b.rec).toEqual({ done: { a: 1 }, speed: 'slow' });
  await c.login(); await c.sync(); expect(c.rec).toEqual({ done: { a: 1, c: 1 }, speed: 'slow' });
  await a.sync(); await b.sync(); expect(a.rec).toEqual(c.rec); expect(b.rec).toEqual(c.rec);
  // 后来在 b 上改了速度：别的跟着改，不会又改回来
  b.rec = { ...b.rec, speed: 'fast' }; await b.sync(); await a.sync(); await c.sync(); await b.sync();
  expect([a, b, c].map((x) => x.rec.speed)).toEqual(['fast', 'fast', 'fast']);
});
it('什么都没变：只问一句，不取也不推；键的先后不一样不算变', async () => {
  const a = await phone(), b = await empty(); await a.login(); a.learn('z'); await a.sync(); await b.login(); await b.sync(); await a.sync();
  a.rec = { speed: a.rec.speed, done: Object.fromEntries(Object.entries(a.rec.done).reverse()) }; cloud.log = [];
  await a.sync(); await b.sync(); await a.sync();
  expect(cloud.log).toEqual([`GET /box?have=${cloud.v}`, `GET /box?have=${cloud.v}`, `GET /box?have=${cloud.v}`]);
});
it('推的时候撞上了：拿回来合了再推，两边的都在', async () => {
  const a = await phone(); await a.login(); await a.sync(); a.learn('mine');
  let once = true;
  cloud.before = async (p) => { if (p.startsWith('PUT') && once) { once = false; cloud.v++; cloud.data = await zip({ done: { a: 1, theirs: 1 }, speed: 'slow' }); } };
  expect(await a.sync()).toBe('idle');
  expect(a.rec.done).toEqual({ a: 1, mine: 1, theirs: 1 }); expect((await inCloud()).done).toEqual(a.rec.done);
});
it('同步到一半他又答了一题：不丢，下一次推上去', async () => {
  const a = await phone(), b = await device({ done: { b: 1 }, speed: 'slow' }); await a.login(); await a.sync(); await b.login(); await b.sync();
  a.on(); let n = 0; cloud.before = () => { a.learn(`during${n++}`); };
  await a.m.sync(a.pack, a.open, join); cloud.before = null;
  expect(n).toBeGreaterThan(1); for (let i = 0; i < n; i++) expect(a.rec.done).toHaveProperty(`during${i}`);
  expect(a.rec.done).toHaveProperty('b');
  await a.sync(); expect(await inCloud()).toEqual(a.rec);
});
it('正在对的时候又叫：对完接着再对一次，不会同时跑两个', async () => {
  const a = await phone(); await a.login(); a.on();
  const first = a.m.sync(a.pack, a.open, join); a.learn('late'); const second = a.m.sync(a.pack, a.open, join);
  expect(second).toBe(first); expect(a.m.getCloud().state).toBe('busy'); await first;
  expect((await inCloud()).done).toHaveProperty('late'); expect(a.m.getCloud().state).toBe('idle');
});
it('每次拿出来都不一样（带着时间什么的）：不会没完没了地推', async () => {
  const a = await phone(); let n = 0; await a.login(); a.on(); const pack = () => { void a.m.sync(pack, a.open, join); return { ...a.rec, at: n++ }; };
  await a.m.sync(pack, a.open, join); expect(cloud.log.length).toBeLessThan(12);
});
it('这边的记录读坏了、清掉了：云上的不会跟着没，还拿得回来', async () => {
  const a = await phone(); await a.login(); a.learn('b'); await a.sync();
  a.rec = { done: {}, speed: 'slow' }; await a.sync();
  expect((await inCloud()).done).toEqual({ a: 1, b: 1 }); expect(a.rec.done).toEqual({ a: 1, b: 1 });
});
it('云上那份读不懂（坏了，或者以后的版本写的）：不动它，也不动这边', async () => {
  const a = await phone(); await a.login(); cloud.v = 7; cloud.data = 'x:zzzz';
  expect(await a.sync()).toBe('waiting'); expect(cloud).toMatchObject({ v: 7, data: 'x:zzzz' }); expect(a.opens).toBe(0);
});
it('放不回去、合不了：不抛错，也不推', async () => {
  const a = await phone(), b = await device({ done: { b: 1 }, speed: 'slow' }); await a.login(); await a.sync(); await b.login(); const v = cloud.v;
  b.on(); expect(await b.m.sync(b.pack, () => { throw new Error('满了'); }, join)).toBe('waiting'); expect(cloud.v).toBe(v);
});
it('没网：说在等；有网了再来就好', async () => {
  const a = await phone(); await a.login(); cloud.down = true;
  expect(await a.sync()).toBe('waiting'); cloud.down = false; expect(await a.sync()).toBe('idle'); expect(a.m.getCloud().at).toBeGreaterThan(0);
});
it('凭据过期：退出来，邮箱留着，记录不动；重新登录接着对', async () => {
  const a = await phone(); await a.login(); await a.sync(); cloud.tokens.clear(); a.learn('b');
  expect(await a.sync()).toBe('out'); expect(a.m.getCloud().email).toBe('a@b.co'); expect(a.rec.done).toEqual({ a: 1, b: 1 });
  await a.login(); expect(a.m.getCloud().state).toBe('idle'); await a.sync(); expect((await inCloud()).done).toEqual({ a: 1, b: 1 });
});
it('同步到一半退出来了：不会又写回去变成登录着', async () => {
  const a = await phone(); await a.login(); a.on();
  cloud.before = (p) => { if (p.startsWith('PUT')) void a.m.logout(); };
  await a.m.sync(a.pack, a.open, join); expect(a.m.getCloud()).toEqual({ state: 'out', email: 'a@b.co', at: null });
});

/** 云上已经有别的设备的一份，这台登录着；对到一半退出来、把记录清掉 */
const midway = async () => { const b = await device({ done: { old: 1 }, speed: 'slow' }); await b.login(); await b.sync(); const a = await phone(); await a.login(); a.on(); return Object.assign(a, { quit: () => { void a.m.logout(); a.rec = { done: {}, speed: 'normal' }; } }); };
it('对到一半退出来、再清掉记录：不管停在取、拆、压哪一步，记录都不会回来，也不会再推', async () => {
  const gone = async (a: Awaited<ReturnType<typeof midway>>, done: Promise<unknown>) => { expect(await done).toBe('out'); expect(a.rec).toEqual({ done: {}, speed: 'normal' }); expect(cloud.log.filter((x) => x.startsWith('PUT'))).toEqual([]); };
  let a = await midway(); cloud.log = []; cloud.before = (p) => { if (p.startsWith('GET')) a.quit(); };
  await gone(a, a.m.sync(a.pack, a.open, join)); cloud.before = null;
  a = await midway(); cloud.log = []; const Real = DecompressionStream; vi.stubGlobal('DecompressionStream', class extends Real { constructor(k: 'gzip') { super(k); a.quit(); } });
  await gone(a, a.m.sync(a.pack, a.open, join)); vi.stubGlobal('DecompressionStream', Real);
  a = await midway(); cloud.log = []; const Zip = CompressionStream; vi.stubGlobal('CompressionStream', class extends Zip { constructor(k: 'gzip') { super(k); a.quit(); } });
  await gone(a, a.m.sync(a.pack, a.open, join)); vi.stubGlobal('CompressionStream', Zip);
});
it('对到一半换了号，不管停在取还是压：两个人的记录不混，接着给新的这个对一次', async () => {
  const swap = (a: { rec: Rec }) => { a.rec = { done: { mine: 1 }, speed: 'normal' }; localStorage.setItem('kiwari.cloud', JSON.stringify({ token: 'new', email: 'c@d.co', v: 0, mark: '' })); };
  for (const at of ['取', '压']) {
    // 两份的版本号一样：推错了人，云上那头是看不出来的
    const a = await midway(); Object.assign(other, { v: cloud.v, data: await zip({ done: { theirs: 1 }, speed: 'fast' }) }); let once = true; const Zip = CompressionStream, go = () => { if (once) { once = false; swap(a); } };
    if (at === '取') cloud.before = (p) => { if (p.startsWith('GET')) go(); }; else vi.stubGlobal('CompressionStream', class extends Zip { constructor(k: 'gzip') { super(k); go(); } });
    const was = cloud.data; expect(await a.m.sync(a.pack, a.open, join), at).toBe('idle'); cloud.before = null; vi.stubGlobal('CompressionStream', Zip);
    expect(a.rec, at).toEqual({ done: { mine: 1, theirs: 1 }, speed: 'fast' }); expect(await unpack(other.data!), at).toEqual(a.rec); expect(cloud.data, at).toBe(was); expect(a.m.getCloud().email).toBe('c@d.co');
  }
});

it('什么时候同步：打开、登录上、练完（几题并成一次）、切走、切回来、有网了、隔五分钟；断开就都停', async () => {
  const on: Record<string, (() => void)[]> = {}, page = { visibilityState: 'visible', addEventListener: (k: string, f: () => void) => { (on[k] ??= []).push(f); }, removeEventListener: (k: string, f: () => void) => { on[k] = on[k].filter((x) => x !== f); } };
  vi.stubGlobal('window', { addEventListener: page.addEventListener, removeEventListener: page.removeEventListener }); vi.stubGlobal('document', page);
  const fire = (k: string) => (on[k] ?? []).forEach((f) => f());
  const a = await phone(); a.on(); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  /** 这一下以后有没有去问过云。压缩要等真的时间 */
  const asked = async (f: () => unknown) => { cloud.log = []; await f(); await vi.waitFor(() => expect(a.m.getCloud().state).not.toBe('busy')); return cloud.log.filter((x) => x.startsWith('GET')).length; };
  let stop = () => {};
  expect(await asked(() => { stop = a.m.follow(a.pack, a.open, join); })).toBe(0);
  expect(await asked(() => a.m.verify('a@b.co', '123456'))).toBe(1);
  expect(await asked(() => { for (let i = 0; i < 5; i++) { a.learn(`q${i}`); a.m.poke(); vi.advanceTimersByTime(1000); } })).toBe(0);
  expect(await asked(() => vi.advanceTimersByTime(3000))).toBe(1); expect((await inCloud()).done).toHaveProperty('q4');
  // 点了「现在同步」：不等那三秒，等得到结果；练完的那一声也并进来，不会再来一次
  a.learn('now'); a.m.poke(); let done: Promise<unknown> | null = null; expect(await asked(() => { done = a.m.syncNow(); expect(a.m.getCloud().state).toBe('busy'); })).toBe(1); expect(await done).toBe('idle'); expect((await inCloud()).done).toHaveProperty('now');
  expect(await asked(() => vi.advanceTimersByTime(5000))).toBe(0);
  page.visibilityState = 'hidden'; expect(await asked(() => fire('visibilitychange'))).toBe(0);
  a.learn('last'); expect(await asked(() => fire('visibilitychange'))).toBe(1); expect((await inCloud()).done).toHaveProperty('last');
  expect(await asked(() => vi.advanceTimersByTime(11 * 60_000))).toBe(0);
  page.visibilityState = 'visible'; expect(await asked(() => fire('visibilitychange'))).toBe(1); expect(await asked(() => fire('visibilitychange'))).toBe(0);
  expect(await asked(() => fire('online'))).toBe(1);
  expect(await asked(() => vi.advanceTimersByTime(5 * 60_000))).toBe(1);
  stop(); expect(await asked(() => { a.m.poke(); void a.m.syncNow(); fire('online'); fire('visibilitychange'); vi.advanceTimersByTime(20 * 60_000); })).toBe(0);
});
