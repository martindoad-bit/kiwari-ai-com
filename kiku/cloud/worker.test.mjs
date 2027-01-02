// 云那头：真的 workerd，照真的 wrangler.jsonc 跑。工具装在仓库外面：
//   npm i --prefix /tmp/kiku-tools wrangler@4.177.0
//   KIKU_TOOLS=/tmp/kiku-tools node --test kiku/cloud/worker.test.mjs
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
process.env.CLOUDFLARE_CF_FETCH_ENABLED = 'false'; process.env.WRANGLER_SEND_METRICS = 'false';
const { createTestHarness } = createRequire((process.env.KIKU_TOOLS || '/tmp/kiku-tools') + '/')('wrangler');
const HERE = import.meta.dirname, SITE = 'https://kiwari-ai.com', conf = JSON.parse(readFileSync(HERE + '/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')); delete conf.ai; // 转文字要连 Cloudflare，本机没有
import { entry } from './accounts.mjs';
const fixture = Object.fromEntries([1, 2, 3, 4, 5].map(n => ['bobodao00' + n, entry('bobodao00' + n, 'local-test-' + n)]));
conf.vars.KIKU_ACCOUNTS = JSON.stringify(fixture);
const owner = { user: 'bobodao001', token: fixture.bobodao001.token };
const bearer = 'Bearer ' + owner.user + '.' + owner.token;

let server, turn = 1;
const up = async (vars = {}) => { server = createTestHarness({ root: HERE, workers: [{ config: { ...conf, vars: { ...conf.vars, ...vars } } }] }); await server.listen(); };
before(() => up()); after(() => server.close()); beforeEach(() => { turn++; });
const ip = () => `9.9.${turn}.1`;
const ask = async (path, { method = 'GET', body, origin = SITE, from = ip(), auth = bearer } = {}) => {
  const r = await server.fetch(path, { method, headers: { ...(auth ? { Authorization: auth } : {}), 'CF-Connecting-IP': from, ...(origin ? { Origin: origin } : {}) }, body }), t = await r.text(); let x; try { x = JSON.parse(t); } catch { x = t; }
  return { s: r.status, x, h: r.headers };
};
const sync = (o, more) => ask('/sync', { method: 'POST', body: typeof o === 'string' ? o : JSON.stringify(o), ...more });
const ev = (id, more = {}) => ({ id, at: 1798768200000, day: '2027-01-01', k: 'blind', p: 'S01', ...more });
const all = async () => (await ask('/log')).x.events.map((e) => e.id);

test('收下、给回、照编号去重、只给 after 以后的', async () => {
  const a = (await sync({ events: [ev('a1'), ev('a2')], after: 0 })).x; assert.deepEqual(a.events.map((e) => e.id), ['a1', 'a2']); assert.equal(a.more, false); assert.equal(a.full, false);
  const b = (await sync({ events: [ev('a2', { k: 'done' }), ev('b1')], after: a.cursor })).x; assert.deepEqual(b.events.map((e) => e.id), ['b1']);
  assert.equal((await sync({ events: [], after: 0 })).x.events.find((e) => e.id === 'a2').k, 'blind', '老的不改'); assert.deepEqual((await sync({ after: b.cursor })).x.events, []);
});
test('坏的那条丢掉，别的照收；字段原样回来', async () => {
  const full = ev('ok1', { k: 'done', hard: [1, 2], still: [], miss: { 2: ['食べる'] }, later: '以后多记的' });
  const bad = [null, 3, [], {}, ev('x1', { k: 'talk', n: 3 }), ev('x2', { k: 'nope' }), ev('x3', { day: '2027-02-30' }), ev('x4', { day: '1/1' }), ev('x5', { at: '1' }), ev('x6', { at: -1 }), ev('x 7'), ev('x'.repeat(65)), { ...ev('x8'), id: 8 },
    ev('x9', { n: '<img>' }), ev('x10', { p: '<b>' }), ev('x11', { hard: ['1'] }), ev('x12', { miss: [['a']] }), ev('x13', { later: 'a'.repeat(2100) })];
  await sync({ events: [...bad.slice(0, 9), full, ...bad.slice(9)], after: 0 });
  const got = (await ask('/log')).x; assert.deepEqual(got.events.find((e) => e.id === 'ok1'), full); assert.ok(!got.events.some((e) => String(e.id).startsWith('x'))); assert.equal(got.count, got.events.length);
});
test('读完一集也收', async () => {
  const e = ev('read1', { k: 'read', p: 'R01', n: 159 }); await sync({ events: [e], after: 0 }); assert.deepEqual((await ask('/log')).x.events.find((x) => x.id === 'read1'), e);
});
test('App 里记的每一种，云上都收', () => {
  const kinds = /const KINDS = \[(.*?)\]/.exec(readFileSync(HERE + '/worker.js', 'utf8'))[1], app = readdirSync(HERE + '/..').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`${HERE}/../${f}`, 'utf8')).join('\n');
  for (const [, k] of app.matchAll(/\blog\('(\w+)'/g)) assert.ok(kinds.includes(`'${k}'`), `${k} 要先加进 worker.js 的 KINDS`);
});
test('一页一页给，收得完', async () => {
  const want = 1200; for (let i = 0; i < want; i += 400) await sync({ events: Array.from({ length: 400 }, (_, j) => ev('p' + (i + j))), after: 0 });
  let after = 0, more = true, n = 0, turns = 0; while (more) { const r = (await sync({ events: [], after })).x; n += r.events.length; assert.ok(r.cursor > after); after = r.cursor; more = r.more; turns++; }
  assert.equal(n, (await all()).length); assert.equal(turns, 2);
});
test('after 比有的还大，或者是另一份的：从头给', async () => {
  const n = (await all()).length, r = (await sync({ events: [], after: 1e9 })).x; assert.ok(n > 0); assert.ok(r.events.length > 0);
  assert.ok((await sync({ events: [], after: r.cursor, book: 'other' })).x.events.length > 0); assert.equal((await sync({ events: [], after: n, book: r.book })).x.events.length, 0);
});
test('只认自己的网页；别的路、别的写法，说得明白', async () => {
  for (const origin of ['https://evil.com', 'http://localhost:8774', 'https://kiwari-ai.com.evil.com', 'null']) { const r = await sync({ events: [ev('no1')], after: 0 }, { origin }); assert.equal(r.s, 403, origin); assert.equal(r.h.get('access-control-allow-origin'), null); }
  assert.equal((await sync({ events: [ev('no1')], after: 0 }, { origin: null })).s, 403); assert.equal((await ask('/log', { origin: 'https://evil.com' })).s, 403);
  assert.equal((await ask('/log', { origin: null })).s, 200); assert.ok(!(await all()).includes('no1'));
  assert.equal((await sync({ events: [], after: 0 })).h.get('access-control-allow-origin'), SITE);
  assert.equal((await ask('/sync', { method: 'OPTIONS' })).s, 204); assert.deepEqual((await ask('/', { origin: null })).x, { ok: true });
  for (const [b, s, e] of [['{', 400, 'json'], ['[]', 200], ['null', 200], ['{"events":1}', 400, 'shape'], ['{"after":-1}', 400, 'shape'], ['{"after":"1"}', 400, 'shape'], [JSON.stringify({ events: Array(501).fill(1) }), 413, 'many'], ['"' + 'a'.repeat(1_000_001) + '"', 413, 'big']]) { const r = await sync(b); assert.equal(r.s, s, b.slice(0, 30)); if (e) { assert.equal(r.x.error, e); assert.ok(r.x.why); } }
  assert.equal((await ask('/sync')).s, 404); assert.equal((await ask('/nope')).s, 404);
});
test('一分钟超过 60 次，这个来源先停；别的来源不受影响', async () => {
  // 正好跨过一分钟会重新数，所以最多试 130 次
  const from = '7.7.7.7'; let r, n = 0; while (n++ < 130 && (r = await sync({ events: [], after: 0 }, { from })).s === 200); assert.ok(n > 60); assert.equal(r.s, 429); assert.equal(r.x.error, 'busy');
  assert.equal(r.h.get('access-control-allow-origin'), SITE, '网页读得到是哪种错'); assert.equal((await sync({ events: [], after: 0 })).s, 200);
});
test('同一个来源一天新加 2000 条就停，照样能收别人的', async () => {
  const from = '2001:db8:1:2:aaaa::1', near = '2001:db8:1:2:bbbb::2', n0 = (await all()).length; let r;
  for (let i = 0; i < 2100; i += 300) r = (await sync({ events: Array.from({ length: 300 }, (_, j) => ev('d' + (i + j))), after: 0 }, { from: i % 600 ? near : from })).x;
  assert.equal(r.full, true); assert.ok(r.events.length > 0); assert.equal((await all()).length - n0, 2000); assert.equal((await sync({ events: [ev('d5')], after: 0 }, { from })).x.full, false, '已经有的不算新加');
  assert.equal((await sync({ events: [ev('other')], after: 0 })).x.full, false);
});
test('开关打开，本机的网页才放行', async () => {
  await server.close(); await up({ LOCAL: '1' });
  assert.equal((await sync({ events: [], after: 0 }, { origin: 'http://localhost:8774' })).s, 200); assert.equal((await sync({ events: [], after: 0 }, { origin: 'http://localhost.evil.com' })).s, 403); assert.equal((await sync({ events: [], after: 0 })).s, 200);
});

test('Pages 通过同账号服务绑定转发，保留来源和每个访客独立的限额', async () => {
  const pages = JSON.parse(readFileSync(HERE + '/pages/wrangler.jsonc', 'utf8'));
  const relay = createTestHarness({ root: HERE, workers: [
    { config: { name: pages.name, main: './pages/' + pages.pages_build_output_dir + '/_worker.js', compatibility_date: pages.compatibility_date, services: pages.services } },
    { config: conf },
  ] });
  try {
    await relay.listen();
    const post = (ip, origin = SITE) => relay.fetch('/sync', { method: 'POST', headers: { Authorization: bearer, Origin: origin, 'CF-Connecting-IP': ip }, body: '{"events":[],"after":0}' });
    assert.deepEqual(await (await relay.fetch('/')).json(), { ok: true });
    assert.equal((await post('192.0.2.1', 'https://example.com')).status, 403);
    const first = await post('192.0.2.1');
    assert.equal(first.headers.get('access-control-allow-origin'), SITE);
    const { book, events } = await first.json();
    assert.ok(book); assert.deepEqual(events, []);
    // 只在本机测试服务中触发限额。跨过整分钟时重新计数。
    let status = 200;
    for (let n = 0; n < 130 && status === 200; n++) {
      const r = await post('192.0.2.1'); status = r.status; await r.text();
    }
    assert.equal(status, 429);
    const other = await post('192.0.2.2');
    assert.equal(other.status, 200); assert.equal((await other.json()).book, book);
  } finally { await relay.close(); }
});

test('五个账号分别登录，同编号互不影响，001 仍能读旧记录，不能在请求体里选别人', async () => {
  const login = (user, password, more = {}) => ask('/login', { method: 'POST', auth: null, body: JSON.stringify({ user, password }), ...more });
  const before = await all();
  assert.equal((await login(owner.user, 'wrong')).s, 401);
  assert.equal((await login(owner.user, 'local-test-1', { origin: 'https://example.com' })).s, 403);
  assert.equal((await ask('/log', { auth: null })).s, 401);
  assert.equal((await sync({}, { auth: null })).s, 401);
  assert.equal((await sync({}, { auth: 'Bearer bobodao002.' + owner.token })).s, 401);
  assert.match((await ask('/sync', { method: 'OPTIONS' })).h.get('access-control-allow-headers'), /Authorization/);
  const books = new Set();
  for (let n = 1; n <= 5; n++) {
    const user = 'bobodao00' + n, l = await login(user, 'local-test-' + n);
    assert.equal(l.s, 200); assert.equal(l.x.user, user);
    const opts = { auth: 'Bearer ' + user + '.' + l.x.token };
    const old = (await ask('/log', opts)).x.events;
    assert.deepEqual(old.map(e => e.id), n === 1 ? before : []);
    const data = { user: 'bobodao001', events: [ev('equal-id', { n })], book: [...books][0] };
    for (let i = 0; i < 2; i++) {
      const r = await sync(data, opts);
      assert.equal(r.s, 200); assert.equal(r.x.user, user); books.add(r.x.book);
      const rows = (await ask('/log', opts)).x.events;
      assert.deepEqual(rows.filter(e => e.id === 'equal-id').map(e => e.n), [n]);
    }
  }
  assert.equal(books.size, 5);
  for (let n = 0; n < 22; n++) {
    if ((await login('unknown', 'wrong')).s === 429) break;
    assert.ok(n < 21);
  }
  assert.equal((await login(owner.user, 'local-test-1', { from: '192.0.2.187' })).s, 200);
});
