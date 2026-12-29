// 在本机把云跑起来试一遍：真的 workerd、真的 D1，只有发信和转文字是假的（这两样本机没有）。
//   cd app/cloud && npm ci && npm run try
// 不进 app 的 npm test：要另外装 wrangler。改了 worker.ts、migrations/ 或者 ../src/cloud/ 就跑一遍。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { build } from 'esbuild';
import { createTestHarness } from 'wrangler';

const HERE = path.resolve(import.meta.dirname, '..'), SITE = 'https://kiwari-ai.com';
/** 照真的那份配置，只换掉本机没有的两样：发信、转文字在 stub.ts 里是假的 */
const { ai: _, send_email: __, ...conf } = JSON.parse(fs.readFileSync(path.join(HERE, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const server = createTestHarness({ root: HERE, workers: [{ config: { ...conf, main: 'try/stub.ts', vars: { ...conf.vars, SECRET: 'try' } } }] });
let db, base;
const logs = () => server.getLogs().map((x) => x.message.trim()).filter((x) => x.startsWith('{'));
before(async () => {
  base = String((await server.listen()).url).replace(/\/$/, '').replace('localhost', '127.0.0.1');
  ({ DB: db } = await server.getWorker().getEnv());
});
after(() => server.close());
beforeEach(async () => {
  // 每次都从头建表，走的是上线时那几份 migrations
  for (const t of ['box', 'codes', 'keys', 'hits', 'd1_migrations']) await db.prepare(`DROP TABLE IF EXISTS ${t}`).run();
  await server.getWorker().applyD1Migrations('DB');
  await bad({}); await seen(); server.clearLogs();
});

/* ---------- 工具 ---------- */
const bad = (x) => fetch(`${base}/__bad`, { method: 'POST', body: JSON.stringify(x) });
const seen = async () => (await fetch(`${base}/__seen`)).json();
const ask = async (method, p, { body, token, ip = '1.1.1.1', origin = SITE, type } = {}) => {
  const raw = body instanceof Uint8Array || typeof body === 'string';
  const r = await fetch(base + p, { method, headers: { ...(origin ? { Origin: origin } : {}), 'CF-Connecting-IP': ip, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(type ? { 'Content-Type': type } : {}) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  const text = await r.text(); let x; try { x = JSON.parse(text); } catch { x = text; }
  return { s: r.status, x, h: r.headers };
};
const post = (p, body, o) => ask('POST', p, { body, ...o });
const no = (r, s, error) => { assert.equal(r.x?.error, error, JSON.stringify(r.x)); assert.equal(r.s, s); };
const codeIn = async () => /\d{6}/.exec((await seen()).mails.at(-1).text)[0];
const wrong = (code) => String((Number(code) + 1) % 1e6).padStart(6, '0');
let turn = 1;
/** 登录好，拿到凭据。每次换个地方来，不占别的测试的次数 */
async function enter(email = 'me@example.com') { const ip = `9.9.9.${turn++}`; assert.equal((await post('/login', { email }, { ip })).s, 200); const r = await post('/verify', { email, code: await codeIn() }, { ip }); assert.equal(r.s, 200); return r.x.token; }
const rows = async (t) => (await db.prepare(`SELECT * FROM ${t}`).all()).results;
const wav = (secs) => { const b = new Uint8Array(44 + secs * 32000); b.set(new TextEncoder().encode('RIFF')); return b; };

/* ---------- 登录 ---------- */
test('登录：信发到了，验证码能用一次；库里没有邮箱、验证码、凭据的原文', async () => {
  const email = 'Me@Example.com'; assert.deepEqual((await post('/login', { email })).x, { ok: true });
  const { mails } = await seen(); assert.equal(mails.length, 1); assert.equal(mails[0].to, 'me@example.com'); assert.deepEqual(mails[0].from, { email: conf.vars.FROM, name: conf.vars.NAME });
  const code = /\d{6}/.exec(mails[0].text)[0]; assert.ok(!mails[0].subject.includes(code));
  const db1 = JSON.stringify([await rows('codes'), await rows('hits')]); for (const s of ['example', code, '1.1.1.1']) assert.ok(!db1.includes(s), s);
  const r = await post('/verify', { email, code }); assert.equal(r.s, 200); assert.match(r.x.token, /^[0-9a-f]{64}$/);
  no(await post('/verify', { email, code }), 400, 'late');
  assert.ok(!JSON.stringify(await rows('keys')).includes(r.x.token)); assert.equal((await ask('GET', '/box', { token: r.x.token })).s, 200);
});
test('验证码：错五次作废，对的也不行了；十分钟过期；再发一个，旧的就没用了', async () => {
  const email = 'a@b.co'; await post('/login', { email }); let code = await codeIn();
  for (let i = 0; i < 4; i++) no(await post('/verify', { email, code: wrong(code) }), 400, 'code');
  no(await post('/verify', { email, code: wrong(code) }), 400, 'late'); no(await post('/verify', { email, code }), 400, 'late');
  await post('/login', { email }); code = await codeIn(); await db.prepare('UPDATE codes SET until = until - 601').run(); no(await post('/verify', { email, code }), 400, 'late');
  const [c] = (await post('/login', { email }), await rows('codes')); assert.ok(Math.abs(c.until - Date.now() / 1000 - 600) < 5); await codeIn();
  no(await post('/verify', { email: 'other@b.co', code }), 400, 'late'); no(await post('/verify', { email, code: 'abc' }), 400, 'code');
});
test('同时猜二十个：只有五个算数', async () => {
  const email = 'a@b.co'; await post('/login', { email }); const code = await codeIn();
  const all = await Promise.all(Array.from({ length: 20 }, (_, i) => post('/verify', { email, code: String((Number(code) + 1 + i) % 1e6).padStart(6, '0') })));
  assert.equal(all.filter((r) => r.x.error === 'code').length, 4); assert.equal(all.filter((r) => r.x.error === 'late').length, 16); no(await post('/verify', { email, code }, { ip: '2.2.2.2' }), 400, 'late');
});
test('同一个验证码同时登两次：只成一次', async () => {
  const email = 'a@b.co'; await post('/login', { email }); const code = await codeIn();
  const all = await Promise.all([1, 2, 3, 4].map(() => post('/verify', { email, code }))); assert.equal(all.filter((r) => r.s === 200).length, 1);
});
test('限次数：一个邮箱十分钟五次、一天十二次；一处十分钟六次、一天十次；换了时间又能发', async () => {
  const email = 'a@b.co'; for (let i = 0; i < 5; i++) assert.equal((await post('/login', { email }, { ip: `3.3.3.${i}` })).s, 200);
  no(await post('/login', { email }, { ip: '3.3.3.9' }), 429, 'often');
  for (let i = 0; i < 6; i++) assert.equal((await post('/login', { email: `x${i}@b.co` }, { ip: '4.4.4.4' })).s, 200);
  no(await post('/login', { email: 'x9@b.co' }, { ip: '4.4.4.4' }), 429, 'often');
  // IPv6：前一半一样的是一家
  for (let i = 0; i < 6; i++) assert.equal((await post('/login', { email: `y${i}@b.co` }, { ip: `2001:db8:1:2::${i + 1}` })).s, 200);
  no(await post('/login', { email: 'y9@b.co' }, { ip: '2001:db8:1:2:aaaa:bbbb:cccc:dddd' }), 429, 'often'); assert.equal((await post('/login', { email: 'y9@b.co' }, { ip: '2001:db8:1:3::1' })).s, 200);
  // 十分钟过去了：把那几笔拿掉，只剩一天的
  await db.prepare("DELETE FROM hits WHERE k LIKE '%:600:%'").run(); assert.equal((await post('/login', { email }, { ip: '3.3.3.9' })).s, 200);
  await db.prepare("UPDATE hits SET n = 12 WHERE k LIKE 'login:%:86400:%'").run(); no(await post('/login', { email }, { ip: '3.3.3.8' }), 429, 'often');
  await db.prepare("UPDATE hits SET n = 100 WHERE k LIKE 'login-all:%'").run(); no(await post('/login', { email: 'new@b.co' }, { ip: '3.3.3.7' }), 429, 'full');
});
test('信发不出去：没验证过的邮箱说 closed；这边没设置好说 mail，不算他的次数，验证码不留着', async () => {
  await bad({ mail: { code: 'E_RECIPIENT_PLAN_RESTRICTED' } }); no(await post('/login', { email: 'a@b.co' }), 403, 'closed'); assert.deepEqual(await rows('codes'), []);
  await bad({ mail: { code: 'E_SENDER_NOT_VERIFIED', message: 'a@b.co 不行' } }); for (let i = 0; i < 12; i++) no(await post('/login', { email: 'c@b.co' }, { ip: '5.5.5.5' }), 502, 'mail');
  await bad({ mail: { code: 'E_RATE_LIMIT_EXCEEDED' } }); no(await post('/login', { email: 'a@b.co' }), 429, 'often');
  assert.deepEqual([...new Set(logs())].sort(), ['E_RATE_LIMIT_EXCEEDED', 'E_RECIPIENT_PLAN_RESTRICTED', 'E_SENDER_NOT_VERIFIED'].map((why) => JSON.stringify({ at: 'login', why })));
});
test('登录半年没用就过期，用着就往后延；最多十台，最久没用的先退', async () => {
  const token = await enter(); await db.prepare('UPDATE keys SET seen = seen - 90000, until = until - 90000').run(); assert.equal((await ask('GET', '/box', { token })).s, 200);
  const [k] = await rows('keys'); assert.ok(Math.abs(k.until - Date.now() / 1000 - 180 * 86400) < 5);
  await db.prepare('UPDATE keys SET until = 1').run(); no(await ask('GET', '/box', { token }), 401, 'out');
  const who = k.who; for (let i = 0; i < 10; i++) await db.prepare('INSERT INTO keys VALUES (?, ?, ?, ?)').bind(`h${i}`, who, 1000 + i, 9e9).run();
  await enter(); const left = (await rows('keys')).map((x) => x.hash); assert.equal(left.length, 10); assert.ok(!left.includes('h0')); assert.ok(left.includes('h9'));
  no(await ask('GET', '/box'), 401, 'out'); no(await ask('GET', '/box', { token: 'x' }), 401, 'out');
});

/* ---------- 记录 ---------- */
test('存取：没变的不重发；撞上了回 409 和云上那份；同时推只有一个成', async () => {
  const token = await enter(), put = (base, data) => ask('PUT', '/box', { token, body: { base, data } });
  assert.deepEqual((await ask('GET', '/box', { token })).x, { v: 0 }); assert.deepEqual((await put(0, 'g:one')).x, { v: 1 });
  assert.deepEqual((await ask('GET', '/box?have=1', { token })).x, { v: 1 }); assert.deepEqual((await ask('GET', '/box?have=0', { token })).x, { v: 1, data: 'g:one' });
  for (const base of [0, 5]) { const r = await put(base, 'g:x'); assert.equal(r.s, 409); assert.deepEqual(r.x, { error: 'old', v: 1, data: 'g:one' }); }
  const all = await Promise.all(['a', 'b', 'c', 'd'].map((d) => put(1, `g:${d}`))); assert.deepEqual(all.map((r) => r.s).sort(), [200, 409, 409, 409]);
  assert.equal((await ask('GET', '/box?have=1', { token })).x.v, 2);
  const other = await enter('other@example.com'); assert.deepEqual((await ask('GET', '/box', { token: other })).x, { v: 0 });
});
test('一份太大不收，刚好的收；乱发的不收；推得太勤要等', async () => {
  const token = await enter(), put = (body) => ask('PUT', '/box', { token, body });
  assert.equal((await put({ base: 0, data: 'x'.repeat(1_600_000) })).s, 200); assert.equal((await ask('GET', '/box', { token })).x.data.length, 1_600_000);
  no(await put({ base: 1, data: 'x'.repeat(1_600_200) }), 413, 'big');
  for (const x of [{ base: 1 }, { base: 'a', data: 'x' }, { base: 1, data: {} }, '不是 JSON', 'null']) no(await put(x), 400, 'bad');
  await db.prepare("UPDATE hits SET n = 120 WHERE k LIKE 'put:%'").run(); no(await put({ base: 1, data: 'x' }), 429, 'often');
});

/* ---------- 转文字 ---------- */
test('转文字：日语、不翻译；太大不收、不是录音不收、没登录不收；编出来的那句去掉', async () => {
  const token = await enter(), hear = (body, o) => ask('POST', '/hear', { token, body, type: 'audio/wav', ...o });
  assert.deepEqual((await hear(wav(2))).x, { text: '袋はいりません。', secs: 3 });
  const { heard } = await seen(); assert.deepEqual(heard, [{ model: '@cf/openai/whisper-large-v3-turbo', audio: Math.ceil((44 + 64000) / 3) * 4, language: 'ja', task: 'transcribe', vad_filter: true, condition_on_previous_text: false }]);
  no(await hear(wav(47)), 413, 'big'); no(await hear(wav(1), { type: 'text/plain' }), 400, 'bad'); no(await hear(wav(1), { token: undefined }), 401, 'out');
  for (const [text, want] of [['ご視聴ありがとうございました', ''], ['最後までご視聴いただき、ありがとうございます。', ''], ['ありがとうございました', 'ありがとうございました'], ['', '']]) { await bad({ text }); assert.equal((await hear(wav(1))).x.text, want); }
});
test('转文字限每天的秒数：照真的秒数记；没转成的不算；一个人的、所有人的都有上限', async () => {
  const token = await enter(), hear = () => ask('POST', '/hear', { token, body: wav(10), type: 'audio/wav' }), used = async () => Object.fromEntries((await rows('hits')).filter((x) => x.k.startsWith('hear')).map((x) => [x.who ? 'one' : 'all', x.n]));
  await bad({ secs: 8.2 }); await hear(); assert.deepEqual(await used(), { one: 9, all: 9 });
  await bad({ ai: { message: '3040: Capacity temporarily exceeded' } }); no(await hear(), 503, 'busy'); await bad({ ai: { message: '3036: You have used up your daily free allocation of 10,000 neurons' } }); no(await hear(), 429, 'full'); await bad({ ai: { message: '解不开' } }); no(await hear(), 502, 'broken'); assert.deepEqual(await used(), { one: 9, all: 9 });
  await bad({}); await db.prepare('UPDATE hits SET n = 3595 WHERE who != ? AND k LIKE ?').bind('', 'hear:%').run(); no(await hear(), 429, 'full'); assert.equal((await used()).one, 3595);
  const b = await enter('b@b.co'); await db.prepare("UPDATE hits SET n = 10795 WHERE k LIKE 'hear-all:%'").run(); no(await ask('POST', '/hear', { token: b, body: wav(10), type: 'audio/wav' }), 429, 'full');
});

/* ---------- 走、门口、日志 ---------- */
test('退出只退这一台；全删：记录、登录、次数一行不剩，别人的不动', async () => {
  const a = await enter(), b = await enter(), c = await enter('c@example.com');
  await ask('PUT', '/box', { token: a, body: { base: 0, data: 'g:a' } }); await ask('PUT', '/box', { token: c, body: { base: 0, data: 'g:c' } }); await ask('POST', '/hear', { token: a, body: wav(1), type: 'audio/wav' });
  assert.equal((await ask('POST', '/logout', { token: a })).s, 200); no(await ask('GET', '/box', { token: a }), 401, 'out'); assert.equal((await ask('GET', '/box', { token: b })).x.data, 'g:a');
  const who = (await rows('box')).find((x) => x.data === 'g:a').who; assert.equal((await ask('POST', '/forget', { token: b })).s, 200); no(await ask('GET', '/box', { token: b }), 401, 'out');
  for (const t of ['box', 'codes', 'keys', 'hits']) assert.ok(!JSON.stringify(await rows(t)).includes(who), t); assert.equal((await ask('GET', '/box', { token: c })).x.data, 'g:c');
});
test('只认配置里写的网址；没有的门 404；打开首页看得出好没好', async () => {
  for (const origin of ['https://evil.example', 'https://kiwari-ai.com.evil.example', 'http://kiwari-ai.com', 'null', '']) { const r = await post('/login', { email: 'a@b.co' }, { origin }); no(r, 403, 'origin'); assert.equal(r.h.get('access-control-allow-origin'), null); }
  assert.equal((await ask('OPTIONS', '/box', { origin: 'https://evil.example' })).s, 403);
  const pre = await ask('OPTIONS', '/box'); assert.equal(pre.s, 204); assert.equal(pre.h.get('access-control-allow-origin'), SITE); assert.match(pre.h.get('access-control-allow-methods'), /PUT/); assert.match(pre.h.get('access-control-allow-headers'), /Authorization/);
  no(await ask('GET', '/login'), 404, 'bad'); assert.equal((await ask('GET', '/box')).h.get('access-control-allow-origin'), SITE);
  assert.equal((await ask('GET', '/', { origin: '' })).x, '云开着'); await db.prepare('DROP TABLE box').run(); const r = await ask('GET', '/', { origin: '' }); assert.equal(r.s, 500); assert.match(r.x, /表还没建好/);
});
test('库坏了：回 broken，日志里没有邮箱', async () => {
  await db.prepare('DROP TABLE hits').run(); no(await post('/login', { email: 'secret@b.co' }), 502, 'broken'); assert.equal(logs().length, 1); assert.ok(!logs().join().includes('secret'));
});

/* ---------- 真的客户端对真的云 ---------- */
/** src/cloud 打成一份，每台设备各有各的存储 */
async function devices() {
  const { outputFiles: [f] } = await build({ entryPoints: [path.join(HERE, '../src/cloud/index.ts')], bundle: true, format: 'esm', write: false, plugins: [{ name: 'try', setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'x' })); b.onLoad({ filter: /.*/, namespace: 'x' }, () => ({ contents: 'export const useSyncExternalStore = () => {}' }));
    b.onLoad({ filter: /cloud\/where\.ts$/ }, () => ({ contents: `export const where = () => ${JSON.stringify(base)}` }));
  } }] });
  const net = `const fetch = (u, o) => globalThis.fetch(u, { ...o, headers: { ...o.headers, Origin: ${JSON.stringify(SITE)}, 'CF-Connecting-IP': '8.8.8.8' } });`;
  return Promise.all([1, 2, 3].map(async (n) => {
    const m = await import(`data:text/javascript,${encodeURIComponent(`const box__ = new Map(), localStorage = { getItem: (k) => box__.get(k) ?? null, setItem: (k, v) => { box__.set(k, v); } };${net}\n${f.text}\n//${n}`)}`), d = { m, rec: {} };
    d.sync = () => m.sync(() => d.rec, (x) => { d.rec = x; }, (a, b) => ({ ...b, ...a })); return d;
  }));
}
test('三台设备登录同一个邮箱，同时推，最后都一样；撞上了也不丢；转文字、退出、全删都通', async () => {
  const ds = await devices(), email = 'me@example.com';
  for (const d of ds) { assert.deepEqual(await d.m.login(email), { ok: true }); const code = await codeIn(); assert.deepEqual(await d.m.verify(email, wrong(code)), { ok: false, why: 'code' }); assert.deepEqual(await d.m.verify(email, code), { ok: true }); }
  for (let round = 0; round < 5; round++) { ds.forEach((d, i) => { d.rec = { ...d.rec, [`${i}-${round}`]: '学'.repeat(200) }; }); assert.deepEqual(await Promise.all(ds.map((d) => d.sync())), ['idle', 'idle', 'idle']); }
  for (const d of ds) await d.sync();
  for (const d of ds) { assert.equal(Object.keys(d.rec).length, 15); assert.equal(d.m.getCloud().state, 'idle'); }
  assert.deepEqual(await ds[0].m.hear(new Blob([wav(1)], { type: 'audio/wav' })), { ok: true, text: '袋はいりません。' });
  await ds[0].m.logout(); assert.equal(await ds[0].sync(), 'out'); assert.equal(await ds[1].sync(), 'idle');
  assert.deepEqual(await ds[1].m.forget(), { ok: true }); assert.equal(await ds[2].sync(), 'out'); assert.equal(Object.keys(ds[2].rec).length, 15); assert.deepEqual(await rows('box'), []);
});
