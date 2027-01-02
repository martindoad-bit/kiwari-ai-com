// 【系统：对话】云端那一半：真的 workerd，假的 DeepSeek（这里开一个，照它的格式回）。装工具看 worker.test.mjs 开头
//   KIKU_TOOLS=/tmp/kiku-tools node --test kiku/cloud/talk.test.mjs
// 真的 DeepSeek 讲得对不对，这里测不了，用 try.mjs
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
process.env.CLOUDFLARE_CF_FETCH_ENABLED = 'false'; process.env.WRANGLER_SEND_METRICS = 'false';
const { createTestHarness } = createRequire((process.env.KIKU_TOOLS || '/tmp/kiku-tools') + '/')('wrangler');
import { entry } from './accounts.mjs';
import { RULES, CAP, count, split, tidy } from './talk.js';
const HERE = import.meta.dirname, SITE = 'https://kiwari-ai.com', KEY = 'test-key-only-here', conf = JSON.parse(readFileSync(HERE + '/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')); delete conf.ai; // 转文字要连 Cloudflare，这里没有；下面单独测
const people = Object.fromEntries([1, 2, 3, 4, 5].map((n) => ['bobodao00' + n, entry('bobodao00' + n, 'local-test-' + n)]));

/** 假的 DeepSeek。said：下一次回什么；asked：收到过的每一次 */
let fake, server, asked = [], said = [], turn = 0;
const USE = { prompt_tokens: 3000, prompt_cache_hit_tokens: 2600, completion_tokens: 300 };
const up = async (vars) => { server = createTestHarness({ root: HERE, workers: [{ config: { ...conf, vars: { ...conf.vars, KIKU_ACCOUNTS: JSON.stringify(people), ...vars } } }] }); await server.listen(); };
before(async () => {
  fake = http.createServer(async (q, r) => {
    let s = ''; for await (const b of q) s += b; const body = JSON.parse(s); asked.push({ body, auth: q.headers.authorization }); const a = said.shift() ?? { text: '全对\n意思：好\n@@{}' };
    if (a.status) { r.writeHead(a.status); return r.end('{}'); }
    if (!body.stream) { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ choices: [{ message: { content: a.text } }], usage: USE })); }
    r.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const c of a.text.match(/[\s\S]{1,3}/g)) { r.write(`data: ${JSON.stringify({ choices: [{ delta: { content: c } }], usage: null })}\n\n`); }
    if (a.broken) return setTimeout(() => r.destroy(), 200); r.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: a.usage || USE })}\n\ndata: [DONE]\n\n`);
  });
  await new Promise((f) => fake.listen(0, '127.0.0.1', f));
});
after(async () => { await server?.close(); fake.close(); });
beforeEach(() => { asked = []; said = []; });
const live = async () => { await server?.close(); await up({ DEEPSEEK_KEY: KEY, TALK_API: `http://127.0.0.1:${fake.address().port}/` }); };
const day = (n = 0) => new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const post = async (path, o, n = 1) => { const u = 'bobodao00' + n, r = await server.fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${u}.${people[u].token}`, Origin: SITE, 'CF-Connecting-IP': '8.8.8.' + n }, body: JSON.stringify(o) }), t = await r.text(); assert.ok(!t.includes(KEY), '钥匙不能出去'); return { s: r.status, t, h: r.headers }; };
const talk = async (o, n) => JSON.parse((await post('/talk', { day: day(), ...o }, n)).t);
const say = async (text, { id = 'm' + ++turn, d = 0, n = 1 } = {}) => { const r = await post('/talk', { do: 'say', id, text, day: day(d) }, n), [a, b] = r.t.split('\u001e'); return { ...r, text: a, end: b && JSON.parse(b), id }; };
const log = async (n = 1) => JSON.parse((await post('/sync', { events: [], after: 0 }, n)).t).events;

test('数句子：日语才算，抄一遍改好的不算，用中文问的不算', () => {
  for (const [n, t, fixed] of [[1, 'そのあと、にほんごのほんをよみして、ねしました。'], [1, '昨日、会社で同事と会议しました'], [2, '昨日は本を読みました。今日も読みます。'], [0, '〜ても 是什么意思'], [0, '「食べてしまいました」什么意思？'], [0, 'はい。'], [0, '始めましょう'],
    [2, '什么时候需要加呢，帮我详解一下语法。そのあと、日本語のほんをよんで、寝ました。昨日は、AIがかいたほんをよみました。'], [0, 'きのうの朝、カフェで仕事をしました。', '**きのうの朝（あさ）、カフェで仕事（しごと）をしました。**'], [0, '你好，今天聊什么'],
    [0, 'きのうのあさ、カフェでしごとをしました', '**きのうの朝（あさ）、カフェで仕事（しごと）をしました。**']]) assert.equal(count(t, fixed), n, t);
});
test('最后一行拆得开；写坏了，话照样留下', () => {
  const a = split('话\n@@{"slip":[["a","b","c"],["只有一样"]],"test":{"3":1}}'); assert.equal(a.text, '话'); assert.deepEqual(a.slip, [['a', 'b', 'c']]); assert.deepEqual(a.test, { 3: 1 });
  for (const s of ['话', '话\n@@', '话\n@@{坏的', '话\n@@[]', '话\n@@{"slip":"x","test":[1],"word":[[1,2]]}']) { const b = split(s); assert.equal(b.text, '话'); assert.deepEqual([b.slip, b.word, b.gram, b.test], [[], [], [], {}]); }
});
test('它写完 @@ 又反悔、再写一遍：给人看的到头一个为止', () => { const a = split('全对\n@@{"slip":[["a","b"]]}\n\n不对，重写：\n@@{"word":[["犬","いぬ","狗"]]}'); assert.equal(a.text, '全对'); assert.deepEqual(a.slip, []); assert.equal(a.word.length, 1); });
test('中日混写的改过来，词中间的空格去掉；正经的日语不动', () => {
  assert.equal(tidy('今天（きょう）は何（なに）をしましたか。'), '今日（きょう）は何（なに）をしましたか。'); assert.equal(tidy('东京（とうきょう）市中心（しちゅうしん）很贵。'), '东京市中心很贵。'); assert.equal(tidy('「緊張（きんちょう）」后面加する'), '「緊張（きんちょう）」后面加する'); assert.equal(tidy('その 本（ほん）を 读（よ）みました。'), 'その本（ほん）を読（よ）みました。');
  for (const x of ['今日（きょう）は寒（さむ）いです。', '意思：今天（星期六）很冷', '- 本（ほん）を読（よ）みます。 看书', '@@{"word":[["今天（きょう）","x"]]}']) assert.equal(tidy(x), x);
});
test('没放钥匙：说没开通，什么都不存', async () => { await up({}); assert.equal((await talk({ do: 'open' })).on, false); assert.equal((await say('今日は寒いです。')).s, 503); assert.deepEqual((await talk({ do: 'open' })).rounds, []); });
test('没登录、别的网页：不理', async () => {
  for (const [h, s] of [[{ Origin: SITE }, 401], [{ Origin: 'https://evil.com' }, 403], [{}, 403]]) { const r = await server.fetch('/talk', { method: 'POST', headers: h, body: '{"do":"open"}' }); assert.equal(r.status, s); await r.text(); }
});
test('说一句：一段一段回来，给程序看的那行不露；句数自己记进学习记录；值得存的词只回给手机，不自己存', async () => {
  await live(); said = [{ text: '**今日（きょう）は寒（さむ）いです。**\n意思：今天冷。\n朝（あさ）は何（なに）を食（た）べましたか。\n@@{"slip":[["寒いでした","寒（さむ）いです"]],"word":[["寒（さむ）い","さむい","冷"]],"gram":[["〜ても","即使","雨（あめ）でも行（い）きます","下雨也去"]]}' }];
  const r = await say('今日は寒いでした。'); assert.equal(r.s, 200); assert.ok(r.text.startsWith('**今日（きょう）は') && r.text.endsWith('食（た）べましたか。')); assert.ok(!r.text.includes('@')); assert.equal(r.h.get('access-control-allow-origin'), SITE);
  assert.deepEqual(r.end, { seq: 1, said: 1, lv: 2, slips: 1, ai: r.text, fix: [['寒いでした', '寒（さむ）いです']], word: [{ w: '寒い', r: 'さむい', zh: '冷' }], gram: [{ w: '〜ても', zh: '即使', ja: '雨（あめ）でも行（い）きます', jz: '下雨也去' }] });
  const es = await log(); assert.deepEqual(es.map((e) => e.k).sort(), ['slip', 'talk']); assert.deepEqual(es.filter((e) => e.k === 'slip').map((e) => [e.w, e.x, e.from]), [['寒いです', '寒いでした', 'talk']]);
  assert.equal(asked[0].auth, 'Bearer ' + KEY); assert.equal(asked[0].body.reasoning_effort, 'high'); assert.equal(asked[0].body.model, 'deepseek-flash'); assert.equal(asked[0].body.messages[0].content, RULES);
  const o = await talk({ do: 'open' }); assert.equal(o.on, true); assert.equal(o.ears, false); assert.equal(o.rounds.length, 1); assert.ok(!o.rounds[0].ai.includes('@@')); assert.equal(o.rounds[0].me, '今日は寒いでした。'); assert.equal(o.rounds[0].word[0].w, '寒い');
});
test('快速按钮：手机上是几个字，后面跟着要求；不算句数；简单点、难一点马上改难度，记住', async () => {
  const a = await post('/talk', { do: 'say', id: 'act1', text: '简单点', act: 'easy', day: day() }), e = JSON.parse(a.t.split('\u001e')[1]), last = asked.at(-1).body.messages.at(-1).content; assert.equal(e.said, 0); assert.equal(e.lv, 1); assert.ok(last.startsWith('简单点\n（太难了')); assert.ok(last.includes('1 级。')); assert.ok(!last.includes('{lv}'));
  await say('はい、わかりました。'); assert.ok(asked.at(-1).body.messages.some((m) => m.content.startsWith('简单点\n（太难了')), '后面还看得到'); assert.equal((await talk({ do: 'open' })).lv, 1); assert.equal((await post('/talk', { do: 'say', id: 'act2', text: 'x', act: '没有的', day: day() })).s, 400);
  const m = await talk({ do: 'change', level: 3 }); assert.equal(m.lv, 3); assert.equal((await talk({ do: 'open', lv: 1 }, 4)).lv, 1, '没调过的，照听力现在的级'); assert.equal((await talk({ do: 'open', lv: 7 }, 4)).lv, 4);
});
test('先说中文、再照着说：照着说的那句算一句；那个说法，下一天写在小抄里；同一天不写', async () => {
  const mind = () => asked.findLast((a) => a.body.stream).body.messages[1].content;
  said.push({ text: '**歩（ある）きながら、話（はな）します。**\n〜ながら＝一边\n你说一遍。\n@@{"gram":[["〜ながら","一边……一边……"]]}' }, { text: '全对\n@@{}' }, { text: '全对\n@@{"gram":[["〜たり","又……又……"]]}' });
  assert.equal((await say('边走边聊', { n: 4 })).end.said, 0); assert.equal((await say('あるきながら、はなします。', { n: 4 })).end.said, 1); await say('コーヒーをのみながら、かんがえます。', { n: 4 }); assert.ok(!mind().includes('上次教他的说法'));
  await say('おはようございます。', { n: 4, d: 1 }); assert.match(mind(), /上次教他的说法：\n- 〜ながら＝一边……一边……/); assert.ok(!mind().includes('〜たり'), '没叫他说的，不写');
});
test('前面发过的一个字都不变，只往后接：规矩和记忆每次都在，缓存才认', async () => {
  const sent = []; for (const t of ['パンを食べました。', '为什么用を', 'コーヒーも飲みました。']) { await say(t); sent.push(asked.at(-1).body.messages); }
  for (let i = 1; i < sent.length; i++) { assert.deepEqual(sent[i].slice(0, sent[i - 1].length), sent[i - 1]); assert.equal(sent[i].length, sent[i - 1].length + 2); } assert.ok(sent[2].at(-1).content.includes('规矩')); assert.ok(sent[2][1].content.startsWith('【小抄】'));
});
test('同一句再发一次：给存着的，不再问、不再花钱、不多记', async () => {
  const a = await say('水を飲みました。'), n = asked.length, b = await say('水を飲みました。', { id: a.id }); assert.equal(asked.length, n); assert.equal(b.text, a.text); assert.equal(b.end.seq, a.end.seq); assert.equal((await log()).filter((e) => e.id === 't-' + a.id).length, 1);
});
test('它回到一半断了：回来的那半留着；一个字没回、出错，这句不算，可以再发', async () => {
  said = [{ text: '**本（ほん）を読（よ）みました。** 全对\n意思', broken: true }]; const a = await say('本を読みました。'); assert.equal(a.end.short, true); assert.ok(a.text.includes('読')); assert.equal((await talk({ do: 'open' })).rounds.at(-1).me, '本を読みました。');
  said = [{ status: 500 }, { status: 500 }]; const b = await say('雨が降りました。'); assert.equal(b.s, 502); assert.ok(!(await talk({ do: 'open' })).rounds.some((r) => r.me === '雨が降りました。')); assert.equal((await say('雨が降りました。', { id: b.id })).s, 200);
  said = [{ status: 429 }]; assert.equal((await say('雪が降りました。')).s, 200, '忙，自己再试一次'); said = [{ status: 402 }]; assert.equal((await say('風が強いです。')).s, 402);
});
const slips = async (n = 1) => (await log(n)).filter((e) => e.k === 'slip' || (e.k === 'quiz' && e.p === 'slip'));
test('错的记进复习，第二天聊的时候顺便考；考过的记一笔；上一场收成一句', async () => {
  await live(); said = [{ text: '**家（いえ）に帰（かえ）りました。**\n@@{"slip":[["帰ります","帰りました","昨天的事用过去"]]}' }]; await say('昨日、家に帰ります。'); assert.ok(!asked.at(-1).body.messages[1].content.includes('今天复习'), '今天才错的，明天再考');
  await post('/sync', { events: [{ id: 'kk1', at: Date.now(), day: day(), k: 'word', w: '大家さん', r: 'おおやさん', zh: '房东' }], after: 0 });
  said = [{ text: '{"gist":"聊了昨天回家","open":"きょうは何をしますか。","add":["在东京一个人住"],"drop":[]}' }, { text: '全对\n@@{"test":{"1":1}}' }]; await say('昨日は早く寝ました。', { d: 1 });
  const mind = asked.at(-1).body.messages[1].content; for (const x of ['今天复习', '1：以前写成「帰ります」，该写「帰りました」', '2：词「大家さん」房东', '聊了昨天回家', '在东京一个人住', 'きょうは何をしますか。']) assert.ok(mind.includes(x), x);
  assert.deepEqual((await slips()).map((e) => [e.k, e.w, e.n]), [['slip', '帰りました', undefined], ['quiz', '帰りました', 1]]); const m = await talk({ do: 'settings' }); assert.equal(m.gists[0].gist, '聊了昨天回家'); assert.equal(m.facts[0].body, '在东京一个人住'); assert.equal(m.slips, undefined);
});
test('它把又错的写成考对了：拿这次改的错对一遍，按又错了算，归到原来那一条；一天对两次，只算一次', async () => {
  const d = (n) => ({ n: 2, d: n }); said = [{ text: '好\n@@{"slip":[["火鍋が食べました","火鍋を食べました","用を"]]}' }]; await say('火鍋が食べました。', d(0));
  said = [{ text: '{"gist":"x"}' }, { text: '好\n@@{"slip":[["すしが食べました","すしを食べました","用を"]],"test":{"1":1}}' }]; await say('すしが食べました。', d(1)); assert.deepEqual((await slips(2)).map((e) => [e.k, e.w]), [['slip', '火鍋を食べました'], ['slip', '火鍋を食べました']]);
  said = [{ text: '{"gist":"x"}' }, { text: '全对\n@@{"test":{"1":1}}' }, { text: '全对\n@@{"test":{"1":1}}' }]; await say('パンを食べました。', d(2)); await say('水を飲みました。', d(2)); assert.equal((await slips(2)).filter((e) => e.k === 'quiz').length, 1);
});
test('说的转成字：没开通、太长、到上限、没听到，都说得清；只回字，不存', async () => {
  const { DatabaseSync } = await import('node:sqlite'), { Talk } = await import('./talk.js'), db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE events (seq INTEGER PRIMARY KEY, id TEXT UNIQUE, got INTEGER, body TEXT)');
  const sql = { exec: (q, ...a) => { if (!a.length && /;\s*\S/.test(q)) { db.exec(q); return { toArray: () => [] }; } const st = db.prepare(q); const rows = /^\s*SELECT/i.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows }; } };
  let heard = [], back = { text: 'きのう、パンを食べました。' }, room = true; const make = (AI) => new Talk({ storage: { sql }, waitUntil() {} }, { AI, BOOK: { idFromName: (x) => x, get: () => ({ listen: async () => room }) } }, () => {}), AI = { run: async (m, o) => { heard.push([m, o.language, o.audio.length]); if (back instanceof Error) throw back; return back; } }; Uint8Array.prototype.toBase64 ??= function () { return Buffer.from(this).toString('base64'); };
  const t = make(AI), ask = async (n = 32000) => { const r = await t.hear(new ArrayBuffer(n)); return [r.status, await r.json()]; }; assert.deepEqual(await ask(), [200, { text: 'きのう、パンを食べました。' }]); assert.deepEqual(heard[0].slice(0, 2), ['@cf/openai/whisper-large-v3-turbo', 'ja']);
  back = { text: 'ご視聴ありがとうございました。' }; assert.deepEqual(await ask(), [200, { text: '' }], '没人说话时它编的'); assert.equal((await ask(10))[0], 400); assert.equal((await ask(2e6))[0], 413); back = new Error('3036: 今天的份用完了'); assert.deepEqual(await ask(), [429, { error: 'full' }]); back = new Error('x'); assert.equal((await ask())[0], 502);
  room = false; assert.deepEqual(await ask(), [429, { error: 'full' }]); const r = await make(undefined).hear(new ArrayBuffer(3200)); assert.equal(r.status, 503); assert.equal((await post('/hear', {}, 1)).s, 503, '线上没接上的时候');
});
test('头一版的库（错题另放一张表）换上新的：错题搬进学习记录，别的都在', async () => {
  const { DatabaseSync } = await import('node:sqlite'), { Talk } = await import('./talk.js'), db = new DatabaseSync(':memory:'), put = [];
  db.exec(`CREATE TABLE talk (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, day TEXT NOT NULL, sess INTEGER NOT NULL, me TEXT NOT NULL, ai TEXT, said INTEGER NOT NULL DEFAULT 0); CREATE TABLE sess (id INTEGER PRIMARY KEY, day TEXT NOT NULL, mind TEXT NOT NULL, gist TEXT, open TEXT, done INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE slip (id INTEGER PRIMARY KEY, wrong TEXT NOT NULL, right TEXT NOT NULL, why TEXT NOT NULL, bad INTEGER NOT NULL DEFAULT 1, ok INTEGER NOT NULL DEFAULT 0, due TEXT NOT NULL, last TEXT NOT NULL, gone INTEGER NOT NULL DEFAULT 0); INSERT INTO talk VALUES (1, 'a', 1, '2027-01-02', 1, 'はい', '好\n@@{}', 1); INSERT INTO sess VALUES (1, '2027-01-02', 'x', NULL, NULL, 0); INSERT INTO slip VALUES (1, '帰ります', '帰りました', '过去', 1, 0, '2027-01-03', '2027-01-02', 0), (2, 'a', 'b', 'c', 1, 0, '2027-01-03', '2027-01-02', 1);`);
  const sql = { exec: (q, ...a) => { if (!a.length && /;\s*\S/.test(q)) { db.exec(q); return { toArray: () => [] }; } const st = db.prepare(q); const rows = /^\s*SELECT/i.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows }; } }, go = () => new Talk({ storage: { sql }, waitUntil() {} }, { DEEPSEEK_KEY: 'x' }, (e) => put.push(e));
  const t = go(); assert.deepEqual(put.map((e) => [e.k, e.w, e.x, e.zh, e.day]), [['slip', '帰りました', '帰ります', '过去', '2027-01-02']]); go(); assert.equal(put.length, 1, '只搬一次'); assert.equal((await t.open({})).rounds[0].me, 'はい');
});
test('他写的、删的，都算数；改了马上生效', async () => {
  let m = await talk({ do: 'change', me: '我在东京做生意。' }); assert.equal(m.me, '我在东京做生意。'); m = await talk({ do: 'change', drop: ['fact', m.facts[0].id] }); assert.equal(m.facts.length, 0); assert.equal(m.me, '我在东京做生意。'); await say('今日は忙しいです。', { d: 1 }); assert.ok(asked.at(-1).body.messages[1].content.includes('我在东京做生意。'));
});
test('各人是各人的：别人看不到对话、记忆、词', async () => {
  const o = await talk({ do: 'open' }, 5), m = await talk({ do: 'settings' }, 5); assert.deepEqual([o.rounds, m.facts, m.gists, m.me], [[], [], [], '']); assert.ok(!(await log(5)).some((e) => e.k === 'talk'));
});
test('一个人到顶就停；大家加起来到顶，谁都停', async () => {
  await live(); const huge = { prompt_tokens: 1, completion_tokens: Math.ceil(CAP.one / 7.3 / 1.2 * 1e6) }; for (const n of [3, 4]) { said = [{ text: '好\n@@{}', usage: huge }]; assert.equal((await say('今日は寒いです。', { n })).s, 200); }
  const a = await say('今日も寒いです。', { n: 3 }); assert.equal(a.s, 429); assert.equal(JSON.parse(a.t).error, 'cap'); assert.ok((await talk({ do: 'settings' }, 3)).yuan >= CAP.one); assert.equal((await say('今日は寒いです。', { n: 5 })).s, 429, '第五个人一分没花，可是总数到了');
});
test('仓库是公开的：哪个文件里都没有像钥匙的东西', () => { for (const f of readdirSync(HERE + '/..', { recursive: true })) if (/\.(m?js|json|jsonc|md|html|css|py|txt)$/.test(f) && !/\.wrangler|node_modules/.test(f)) assert.doesNotMatch(readFileSync(`${HERE}/../${f}`, 'utf8'), /\bsk-[A-Za-z0-9]{16,}/, f); });
