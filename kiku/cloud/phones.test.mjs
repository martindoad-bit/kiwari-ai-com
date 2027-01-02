// 手机那头：几个互不相干的浏览器当几台设备，页面开在 https://kiwari-ai.com/kiku/，云是真的 workerd。所有网址都由测试来答，不连外面。
//   npm i --prefix /tmp/kiku-tools wrangler@4.177.0 playwright && npx --prefix /tmp/kiku-tools playwright install chromium
//   KIKU_TOOLS=/tmp/kiku-tools node --test kiku/cloud/phones.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
process.env.CLOUDFLARE_CF_FETCH_ENABLED = 'false'; process.env.WRANGLER_SEND_METRICS = 'false';
const tools = createRequire((process.env.KIKU_TOOLS || '/tmp/kiku-tools') + '/'), { createTestHarness } = tools('wrangler'), { chromium } = tools('playwright');
const HERE = import.meta.dirname, KIKU = path.join(HERE, '..'), SITE = 'https://kiwari-ai.com', conf = JSON.parse(readFileSync(HERE + '/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')); delete conf.ai; // 转文字要连 Cloudflare，本机没有
import { entry } from './accounts.mjs';
const fixture = Object.fromEntries([1, 2, 3, 4, 5].map(n => ['bobodao00' + n, entry('bobodao00' + n, 'local-test-' + n)]));
conf.vars.KIKU_ACCOUNTS = JSON.stringify(fixture);
const owner = { user: 'bobodao001', token: fixture.bobodao001.token };
const bearer = 'Bearer ' + owner.user + '.' + owner.token;

const PRIMARY = 'https://sync.kiwari-ai.com', BACKUP = 'https://kiku-sync.martindoad.workers.dev';
const TYPE = { js: 'text/javascript', json: 'application/json', html: 'text/html' };
let harness, browser, talk = '{"2027-01-01":14}', cut = null, asked = 0, down = false;
const fresh = async () => { await harness?.close(); harness = createTestHarness({ root: HERE, workers: [{ config: conf }] }); await harness.listen(); };
/** 页面就这么小：真的 sync.js、store.js、core.js，加上真的 CSP。total 是这台设备上看到的数 */
const page = `<!doctype html><meta charset="utf-8">${/<meta http-equiv=.*?>/.exec(readFileSync(KIKU + '/index.html', 'utf8'))[0]}<script type="module" src="./try.js"></script>`;
const script = `import * as Y from './sync.js'; import * as S from './store.js'; import * as C from './core.js'; Object.assign(window, { Y, S, C });
window.mine = () => S.read('mine', []); window.all = () => C.merge(Y.talked(), mine(), ...Object.values(S.read('others', {})).map((o) => o.events));
window.log = (k, more) => { const at = Date.now(); S.write('mine', [...mine(), { id: S.uid(), at, day: C.dayOf(at), k, ...more }]); };
window.sync = () => Y.run(mine()).catch((e) => e instanceof Y.Stop ? e.why + '：' + e.message : 'boom ' + e.stack);
window.total = () => JSON.stringify(Object.entries(C.daily(all())).sort()); window.ready = true;`;
before(async () => { await fresh(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await harness?.close(); });
const answer = async (r) => {
  const p = new URL(r.request().url()).pathname.replace(/^\/kiku\//, ''), out = (body, t) => r.fulfill({ body, contentType: TYPE[t], headers: { 'Cache-Control': 'no-store' } });
  if (p === 'try.html') return out(page, 'html'); if (p === 'try.js') return out(script, 'js'); if (p === 'data/talk.json') return out(talk, 'json');
  const f = path.join(KIKU, p); return existsSync(f) ? out(readFileSync(f), p.split('.').pop()) : r.fulfill({ status: 404 });
};
/** 来源写成设备名，隔一阵换一个，免得测试自己碰上「一分钟 60 次」。去云的路上可以掐线：before 没到云就断，after 云收下了、回信断在路上，hang 一直不回 */
const pass = (name) => async (r) => {
  asked++; const c = down ? 'before' : cut?.(asked), q = r.request(); if (c === 'before') return r.abort('connectionreset'); if (c === 'hang') return;
  const u = new URL(q.url()), x = await harness.fetch(u.pathname, { method: q.method(), headers: { Origin: q.headers().origin || '', Authorization: q.headers().authorization || '', 'CF-Connecting-IP': name === 'often' ? name : `${name}${asked >> 5}` }, body: q.postDataBuffer() || undefined }), body = await x.text();
  return c === 'after' ? r.abort('connectionreset') : r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body });
};

/** 一台设备：自己的一份存储。had 是以前就存着的，off 是它的钟偏了多少 */
async function device(name, had = {}, off = 0) {
  const c = await browser.newContext({ timezoneId: 'Asia/Tokyo' });
  await c.addInitScript(s => localStorage.setItem('kiku.session', JSON.stringify(s)), owner);
  const gone = (f) => (r) => (c.lost ? r.abort('internetdisconnected') : f(r)); await c.route('**/*', (r) => r.abort()); await c.route(SITE + '/**', gone(answer)); for (const base of [PRIMARY, BACKUP]) await c.route(base + '/**', gone(pass(name)));
  const p = await c.newPage(); p.boom = []; p.on('pageerror', (e) => p.boom.push(e.message)); p.ctx = c;
  await p.addInitScript(([h, o]) => { if (!localStorage['kiku.device']) { localStorage['kiku.device'] = '"x"'; for (const [k, v] of Object.entries(h)) localStorage['kiku.' + k] = JSON.stringify(v); } const now = Date.now.bind(Date); Date.now = () => now() + o; }, [had, off]);
  await open(p); return p;
}
const open = async (p) => { await p.goto(SITE + '/kiku/try.html'); await p.waitForFunction('window.ready'); await p.evaluate('Y.talk()'); };
const offline = (p, v) => { p.ctx.lost = v; return p.ctx.setOffline(v); };
const sync = (p) => p.evaluate('sync()'), total = (p) => p.evaluate('total()'), ids = (p) => p.evaluate('all().map((e) => e.id)');
const ev = (id, k = 'blind', more = {}) => ({ id, at: 1798768200000, day: '2027-01-01', k, p: 'S01', ...more }), many = (n, tag) => Array.from({ length: n }, (_, i) => ev(tag + i, 'sec', { n: 10 }));
const inCloud = async () => (await (await harness.fetch('/log', { headers: { Authorization: bearer, 'CF-Connecting-IP': 'log' + asked + Math.random() } })).json()).events;
/** 每台都跟云上一样：没丢、没重、没多 */
async function same(...ps) {
  for (const p of ps) { await p.evaluate('Y.talk()'); const r = String(await sync(p)); assert.ok(!/：|boom/.test(r), r); } const want = (await inCloud()).map((e) => e.id).sort(), t = await total(ps[0]); assert.equal(new Set(want).size, want.length);
  for (const p of ps) { const got = (await ids(p)).filter((i) => !i.startsWith('talk-')).sort(); assert.deepEqual(got, want); assert.equal(await total(p), t); assert.deepEqual(p.boom, []); } return want.length;
}

let safari, home, pc;
test('Safari、主屏幕、电脑各有各的旧记录：打开就合成一份。以前 GitHub 那套的东西搬过来，钥匙清掉', async () => {
  safari = await device('safari', { mine: [ev('s1'), ev('s2', 'done', { hard: [1] }), ev('s3', 'sec', { n: 60 })], token: 'github_pat_x', repo: 'a/b', sent: 'a/b:3:s3', synced: 5,
    others: { 'claude.json': { sha: '1', events: [ev('talk-2027-01-01', 'talk', { n: 9 })] }, 'pc-1.json': { sha: '2', events: [ev('g1', 'done'), ev('g2')] } } });
  const before = await total(safari); assert.match(before, /"talk":14,"listen":1,"blind":2,"sec":60/); assert.deepEqual(await safari.evaluate(`['token','repo','sent','synced'].map((k) => localStorage['kiku.' + k] ?? null)`), [null, null, null, null]);
  home = await device('home', { mine: [ev('h1'), ev('h2', 'done', { hard: [], miss: { 3: ['食べる'] } })] }); pc = await device('pc', { mine: many(450, 'c') });
  assert.equal(await sync(safari), true); assert.equal(await sync(home), true); assert.equal(await sync(pc), true, '四百多条，一次传完');
  assert.equal(await same(safari, home, pc), 457); assert.equal(await sync(home), false, '没有新的就说没有');
});
test('什么都没有的新设备：第一次打开就是全的', async () => { const p = await device('new'); assert.equal(await sync(p), true); assert.equal(await total(p), await total(pc)); await p.ctx.close(); });
test('一台练完，别的设备再对一次就看得到；老的记录收到以后还在', async () => {
  await home.evaluate(`log('done', { p: 'S02', hard: [2] })`); await sync(home); assert.equal(await sync(safari), true); await open(safari); assert.equal(await total(safari), await total(home)); await same(safari, home, pc);
});
test('从不认云上句数的旧版换上来：游标早就走过去了，也从头再收一遍，不缺', async () => {
  const all = await inCloud(), had = all.slice(2).filter((e) => e.k !== 'sec'), p = await device('older', { synced: 5, others: { cloud: { book: await pc.evaluate("S.read('others', {}).cloud.book"), after: all.length, events: had, sent: [] } } }); await same(p, pc); await p.ctx.close();
});
test('断网：照样能练，说得出怎么回事；来网接着传', async () => {
  await offline(home, true); await home.evaluate(`log('blind', { p: 'S03' }); log('sec', { n: 33 })`); assert.match(String(await sync(home)), /^net：没有网/); assert.match(await total(home), /"sec":/);
  await pc.evaluate(`log('blind', { p: 'S04' })`); await sync(pc); await offline(home, false); assert.equal(await sync(home), true); await same(home, safari, pc);
});
test('传到一半断了：云收下了、回信没到，和根本没到，下次接着，不丢不重', async () => {
  for (const how of ['after', 'before']) { const p = await device('half-' + how, { mine: many(450, how) }); const from = asked; cut = (n) => (n === from + 2 ? how : n === from + 3 ? 'before' : null); assert.match(String(await sync(p)), /^net：连不上云端/); cut = null; await same(p, pc, home, safari); await p.ctx.close(); }
});
test('主入口不通或收下后断线：同一批只向旧入口补发一次，分页不丢不重，下次先用新入口', async () => {
  for (const how of ['before', 'after']) {
    const p = await device('switch-' + how, { mine: many(450, 'switch-' + how) });
    const requests = [], before = (await inCloud()).length;
    p.on('request', (q) => { if (q.url().endsWith('/sync')) requests.push([q.url(), q.postData()]); });
    const first = asked + 1;
    cut = (n) => n === first ? how : null;
    try {
      assert.equal(await sync(p), true);
      assert.deepEqual(requests.slice(0, 2).map(([u]) => u), [PRIMARY + '/sync', BACKUP + '/sync']);
      assert.equal(requests[0][1], requests[1][1]);
      assert.ok(requests.length > 2 && requests.slice(2).every(([u]) => u === BACKUP + '/sync'));
      assert.equal((await inCloud()).length, before + 450);
      requests.length = 0;
      assert.equal(await same(p, pc), before + 450);
      assert.deepEqual(requests.map(([u]) => u), [PRIMARY + '/sync']);
    } finally { cut = null; await p.ctx.close(); }
  }
});
test('明确拒绝和限流不会换入口，两边都断只试两次，后来恢复照常补传', async () => {
  const p = await device('refused', { mine: [ev('left-local')] }), seen = [];
  try {
    for (const [code, why] of [[403, 'other'], [429, 'busy'], [503, 'net']]) {
      const fail = (r) => { seen.push(r.request().url()); return r.fulfill({ status: code, headers: { 'Access-Control-Allow-Origin': SITE }, body: 'down' }); };
      await p.route('**/sync', fail);
      assert.equal(String(await sync(p)).split('：')[0], why);
      assert.deepEqual(seen.splice(0), code === 503 ? [PRIMARY + '/sync', BACKUP + '/sync'] : [PRIMARY + '/sync']);
      await p.unroute('**/sync', fail);
    }
    await same(p, pc);
    assert.equal((await inCloud()).filter(e => e.id === 'left-local').length, 1);
  } finally { await p.ctx.close(); }
});
test('几台同时记、同时传，来回好几遍', async () => {
  for (let i = 0; i < 6; i++) await Promise.all([safari, home, pc].map((p, j) => p.evaluate(`(async () => { for (let k = 0; k < 4; k++) { log('sec', { n: ${j + 1} }); await sync(); } })()`))); await same(safari, home, pc);
});
test('几处同时叫，只走一遍；正在走的时候新记的，跟着这一次走', async () => {
  const from = asked; await pc.evaluate('Promise.all([sync(), sync(), sync(), sync()])'); assert.equal(asked - from, 1);
  await pc.evaluate(`(async () => { const a = sync(); log('blind', { p: 'S05' }); await Promise.all([a, sync()]); })()`); assert.ok((await inCloud()).some((e) => e.p === 'S05')); await same(pc, home);
});
test('切走再切回来：路上那一次没了回音，不干等 15 秒', async () => {
  const from = asked; cut = (n) => (n === from + 1 ? 'hang' : null); const t = Date.now();
  await home.evaluate(`(async () => { const a = sync(); await new Promise((ok) => setTimeout(ok, 4500)); await sync(); await a; })()`); cut = null; assert.ok(Date.now() - t < 7000); await same(home, pc);
});
test('两边的钟不一样：一台快三天、一台慢一小时，照样一样', async () => {
  const fast = await device('fast', {}, 3 * 86400000), slow = await device('slow', {}, -3600000);
  for (const p of [fast, slow]) { await p.evaluate(`log('done', { p: 'S06', hard: [] })`); await sync(p); } await pc.evaluate(`log('blind', { p: 'S06' })`); await same(pc, fast, slow, home, safari); await fast.ctx.close(); await slow.ctx.close();
});
test('同一个浏览器开两个窗口，也不打架', async () => {
  const two = await pc.ctx.newPage(); two.boom = []; await open(two); await Promise.all([pc, two].map((p, j) => p.evaluate(`(async () => { for (let k = 0; k < 5; k++) { if (${j}) log('sec', { n: 7 }); await sync(); } })()`))); await same(pc, two, home); await two.close();
});
test('对话句数读 talk.json；Claude 改了就是新的，没网用上次的', async () => {
  talk = '{"2027-01-01":14,"2027-01-02":12,"坏的":3}'; assert.deepEqual(await home.evaluate('Y.talk()'), [{ id: 'talk-2027-01-01', at: 1798772400000, day: '2027-01-01', k: 'talk', n: 14 }, { id: 'talk-2027-01-02', at: 1798858800000, day: '2027-01-02', k: 'talk', n: 12 }]);
  await offline(home, true); assert.equal((await home.evaluate('Y.talk()')).length, 2); await offline(home, false);
});
test('手机存满了：说清楚，不乱进度；腾出来以后补齐', async () => {
  await pc.evaluate(`log('blind', { p: 'S07' })`); await sync(pc); await home.evaluate(`window.set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full'); }`);
  assert.match(String(await sync(home)), /^room：这台设备的存储空间满了/); await home.evaluate(`Storage.prototype.setItem = set`); await same(home, pc);
});
test('叫得太勤：云停一会儿，记录都在', async () => { const p = await device('often'); let r; for (let i = 0; i < 130 && typeof r !== 'string'; i++) r = await sync(p); assert.match(r, /^busy：/); await p.ctx.close(); });
test('服务没开：说清楚；换成一份空的新云，几台把手里的都传回去，连已经不在的那台的也在', async () => {
  const all = (await inCloud()).length; down = true; assert.match(String(await sync(pc)), /^net：连不上云端/); assert.match(await pc.evaluate('Y.panel("出了事")'), /class="card.*data-do="sync"/);
  await safari.ctx.close(); await fresh(); down = false; assert.equal((await inCloud()).length, 0); await sync(home); await sync(pc); assert.equal(await same(home, pc), all);
});

test('记录页的「现在同步」：新入口断线时走旧入口，手动成功才提示', async () => {
  await fresh();
  const c = await browser.newContext({ timezoneId: 'Asia/Shanghai', serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const requests = [];
    let usable = false;
    // 本地拦截所有请求，不访问真实站点或云端。
    await c.route('**/*', async (r) => {
      const url = new URL(r.request().url());
      if ([PRIMARY, BACKUP].includes(url.origin)) {
        requests.push(url.origin);
        if (url.origin === PRIMARY || !usable) return r.abort('connectionreset');
        return pass('manual')(r);
      }
      if (url.origin !== SITE || !url.pathname.startsWith('/kiku/') || url.pathname.endsWith('.mp3')) return r.abort();
      const file = path.join(KIKU, url.pathname.slice(6) || 'index.html');
      return existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    await c.addInitScript(s => localStorage.setItem('kiku.session', JSON.stringify(s)), owner);
    const p = await c.newPage();
    await p.goto(SITE + '/kiku/');
    await p.getByText('记录', { exact: true }).first().tap();
    await p.locator('#sync').getByText('没同步上', { exact: true }).waitFor();
    assert.equal(await p.locator('#toast').isVisible(), false);
    requests.length = 0; usable = true;
    await p.locator('[data-do="sync"]').tap();
    await p.locator('#toast').getByText('同步成功', { exact: true }).waitFor();
    assert.deepEqual(requests, [PRIMARY, BACKUP]);
    assert.match(await p.locator('#sync').innerText(), /上次同步/);
  } finally { await c.close(); }
});

test('同一部手机换账号，001 离线积压先保留，002 不读取不代传，重新登录后只传一次', async () => {
  await fresh();
  const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 800 } });
  try {
    const calls = [];
    await c.route('**/*', async r => {
      const u = new URL(r.request().url());
      if ([PRIMARY, BACKUP].includes(u.origin)) {
        calls.push(u.origin + u.pathname);
        if (u.origin === PRIMARY) return r.abort('connectionreset');
        return pass('switch')(r);
      }
      if (u.origin !== SITE || !u.pathname.startsWith('/kiku/') || u.pathname.endsWith('.mp3')) return r.abort();
      const file = path.join(KIKU, u.pathname.slice(6) || 'index.html');
      return existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    await p.goto(SITE + '/kiku/');
    const user = p.locator('input[name=user]'), password = p.locator('input[name=password]');
    await user.waitFor(); assert.deepEqual(calls, []);
    await p.evaluate(e => { localStorage['kiku.mine'] = JSON.stringify([e]); localStorage['kiku.talk'] = '{"2027-01-01":14}'; }, ev('pending-one'));
    const enter = async (n, pwd = 'local-test-' + n) => {
      await user.fill('bobodao00' + n); await password.fill(pwd);
      await p.getByRole('button', { name: '登录' }).click();
    };
    await enter(2, 'wrong');
    await p.getByRole('alert').getByText(/账号或密码/).waitFor();
    assert.deepEqual(calls, [PRIMARY + '/login', BACKUP + '/login']);
    const check = async n => {
      await enter(n);
      await p.getByText('记录', { exact: true }).first().click();
      await p.getByText('bobodao00' + n, { exact: true }).waitFor();
      await p.locator('[data-do="sync"]').click();
      await p.locator('#toast').getByText('同步成功', { exact: true }).waitFor();
      const state = await p.evaluate(async () => {
        const S = await import('./store.js'), Y = await import('./sync.js');
        return [S.read('mine', []).map(e => e.id), await Y.talk(), Object.values(localStorage).some(s => s.includes('local-test-'))];
      });
      assert.deepEqual(state[0], n === 1 ? ['pending-one'] : []);
      if (n !== 1) assert.deepEqual(state[1], []);
      assert.equal(state[2], false);
      await p.locator('[data-do=logout]').click(); await user.waitFor();
    };
    await check(2); assert.equal((await inCloud()).length, 0);
    await check(1); await check(2);
    assert.deepEqual((await inCloud()).map(e => e.id), ['pending-one']);
    const guest = await harness.fetch('/log', { headers: { Authorization: 'Bearer bobodao002.' + fixture.bobodao002.token } });
    assert.equal((await guest.json()).count, 0);
  } finally { await c.close(); }
});
