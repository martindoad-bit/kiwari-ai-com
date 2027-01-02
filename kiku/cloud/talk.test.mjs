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
const HERE = import.meta.dirname, SITE = 'https://kiwari-ai.com', KEY = 'test-key-only-here', conf = JSON.parse(readFileSync(HERE + '/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const people = Object.fromEntries([1, 2, 3, 4, 5].map((n) => ['bobodao00' + n, entry('bobodao00' + n, 'local-test-' + n)]));

/** 假的 DeepSeek。said：下一次回什么；asked：收到过的每一次 */
let fake, server, asked = [], said = [], turn = 0;
const USE = { prompt_tokens: 3000, prompt_cache_hit_tokens: 2600, completion_tokens: 300 };
const up = async (vars) => { server = createTestHarness({ root: HERE, workers: [{ config: { ...conf, vars: { ...conf.vars, KIKU_ACCOUNTS: JSON.stringify(people), ...vars } } }] }); await server.listen(); };
before(async () => {
  fake = http.createServer(async (q, r) => {
    let s = ''; for await (const b of q) s += b; const body = JSON.parse(s); asked.push({ body, auth: q.headers.authorization }); const a = said.shift() ?? { text: '**はい。** 全对\n@@{}' };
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
    [2, '什么时候需要加呢，帮我详解一下语法。そのあと、日本語のほんをよんで、寝ました。昨日は、AIがかいたほんをよみました。'], [0, 'きのうの朝、カフェで仕事をしました。', '**きのうの朝（あさ）、カフェで仕事（しごと）をしました。**'], [0, '你好，今天聊什么']]) assert.equal(count(t, fixed), n, t);
});
test('最后一行拆得开；写坏了，话照样留下', () => {
  const a = split('话\n@@{"slip":[["a","b","c"],["只有一样"]],"test":{"3":1}}'); assert.equal(a.text, '话'); assert.deepEqual(a.slip, [['a', 'b', 'c']]); assert.deepEqual(a.test, { 3: 1 });
  for (const s of ['话', '话\n@@', '话\n@@{坏的', '话\n@@[]', '话\n@@{"slip":"x","test":[1],"word":[[1,2]]}']) { const b = split(s); assert.equal(b.text, '话'); assert.deepEqual([b.slip, b.word, b.gram, b.test], [[], [], [], {}]); }
});
test('中日混写的改过来；正经的日语不动', () => {
  assert.equal(tidy('今天（きょう）は何（なに）をしましたか。'), '今日（きょう）は何（なに）をしましたか。'); assert.equal(tidy('东京（とうきょう）市中心（しちゅうしん）很贵。'), '东京市中心很贵。'); assert.equal(tidy('「緊張（きんちょう）」后面加する'), '「緊張（きんちょう）」后面加する'); for (const s of ['今日（きょう）は寒（さむ）いです。', '意思：今天（星期六）很冷', '@@{"word":[["今天（きょう）","x"]]}']) assert.equal(tidy(s), s);
});
test('没放钥匙：说没开通，什么都不存', async () => { await up({}); assert.equal((await talk({ do: 'open' })).on, false); assert.equal((await say('今日は寒いです。')).s, 503); assert.deepEqual((await talk({ do: 'open' })).rounds, []); });
test('没登录、别的网页：不理', async () => {
  for (const [h, s] of [[{ Origin: SITE }, 401], [{ Origin: 'https://evil.com' }, 403], [{}, 403]]) { const r = await server.fetch('/talk', { method: 'POST', headers: h, body: '{"do":"open"}' }); assert.equal(r.status, s); await r.text(); }
});
test('说一句：一段一段回来，给程序看的那行不露；句数自己记进学习记录，存的词也进去', async () => {
  await live(); said = [{ text: '**今日（きょう）は寒（さむ）いです。** 全对\n\n意思：今天冷。\n\n朝（あさ）は何（なに）を食（た）べましたか。\n@@{"word":[["寒い","さむい","冷"]],"gram":[["〜ても","即使","雨（あめ）でも行（い）きます","下雨也去"]]}' }];
  const r = await say('今日は寒いです。'); assert.equal(r.s, 200); assert.ok(r.text.startsWith('**今日（きょう）は') && r.text.endsWith('食（た）べましたか。')); assert.ok(!r.text.includes('@')); assert.deepEqual(r.end, { seq: 1, said: 1, kept: 2 }); assert.equal(r.h.get('access-control-allow-origin'), SITE);
  const es = await log(); assert.deepEqual(es.filter((e) => e.k === 'talk').map((e) => [e.n, e.day]), [[1, day()]]); assert.deepEqual(es.filter((e) => e.k === 'word').map((e) => [e.w, e.r, e.zh, e.from]), [['寒い', 'さむい', '冷', 'talk']]); assert.equal(es.find((e) => e.k === 'gram').ja, '雨でも行きます');
  assert.equal(asked[0].auth, 'Bearer ' + KEY); assert.equal(asked[0].body.reasoning_effort, 'low'); assert.equal(asked[0].body.model, 'deepseek-flash'); assert.equal(asked[0].body.messages[0].content, RULES);
  const o = await talk({ do: 'open' }); assert.equal(o.on, true); assert.equal(o.rounds.length, 1); assert.ok(!o.rounds[0].ai.includes('@@')); assert.equal(o.rounds[0].me, '今日は寒いです。');
});
test('前面发过的一个字都不变，只往后接：规矩和记忆每次都在，缓存才认', async () => {
  const sent = []; for (const t of ['パンを食べました。', '为什么用を', 'コーヒーも飲みました。']) { await say(t); sent.push(asked.at(-1).body.messages); }
  for (let i = 1; i < sent.length; i++) { assert.deepEqual(sent[i].slice(0, sent[i - 1].length), sent[i - 1]); assert.equal(sent[i].length, sent[i - 1].length + 2); } assert.ok(sent[2].at(-1).content.includes('规矩')); assert.ok(sent[2][1].content.startsWith('【记忆】'));
});
test('同一句再发一次：给存着的，不再问、不再花钱、不多记', async () => {
  const a = await say('水を飲みました。'), n = asked.length, b = await say('水を飲みました。', { id: a.id }); assert.equal(asked.length, n); assert.equal(b.text, a.text); assert.equal(b.end.seq, a.end.seq); assert.equal((await log()).filter((e) => e.id === 't-' + a.id).length, 1);
});
test('它回到一半断了：回来的那半留着；一个字没回、出错，这句不算，可以再发', async () => {
  said = [{ text: '**本（ほん）を読（よ）みました。** 全对\n意思', broken: true }]; const a = await say('本を読みました。'); assert.equal(a.end.short, true); assert.ok(a.text.includes('読')); assert.equal((await talk({ do: 'open' })).rounds.at(-1).me, '本を読みました。');
  said = [{ status: 500 }, { status: 500 }]; const b = await say('雨が降りました。'); assert.equal(b.s, 502); assert.ok(!(await talk({ do: 'open' })).rounds.some((r) => r.me === '雨が降りました。')); assert.equal((await say('雨が降りました。', { id: b.id })).s, 200);
  said = [{ status: 429 }]; assert.equal((await say('雪が降りました。')).s, 200, '忙，自己再试一次'); said = [{ status: 402 }]; assert.equal((await say('風が強いです。')).s, 402);
});
test('错的记下来，第二天拿出来考；隔天对两次划掉，又错就再来；上一场收成一句', async () => {
  await live(); said = [{ text: '**家（いえ）に帰（かえ）りました。**\n@@{"slip":[["帰ります","帰りました","昨天的事用过去"]]}' }]; await say('昨日、家に帰ります。');
  let m = await talk({ do: 'memory' }); assert.deepEqual(m.slips.map((s) => [s.wrong, s.right, s.bad, s.due]), [['帰ります', '帰りました', 1, day(1)]]); const id = m.slips[0].id;
  said = [{ text: '{"gist":"聊了昨天回家","open":"きょうは何をしますか。","add":["在东京一个人住"],"drop":[]}' }, { text: '**はい、寝（ね）ました。** 全对\n@@{"test":{"' + id + '":1}}' }]; await say('昨日は早く寝ました。', { d: 1 });
  const mind = asked.at(-1).body.messages[1].content; for (const x of ['今天考', `${id}：帰ります → 帰りました`, '聊了昨天回家', '在东京一个人住', 'きょうは何をしますか。']) assert.ok(mind.includes(x), x);
  m = await talk({ do: 'memory' }); assert.equal(m.slips[0].ok, 1); assert.equal(m.gists[0].gist, '聊了昨天回家'); assert.equal(m.facts[0].body, '在东京一个人住');
  said = [{ text: '{"gist":"x"}' }, { text: '好\n@@{"test":{"' + id + '":0}}' }]; await say('昨日も早く寝ます。', { d: 2 }); // 提前考到了也算：又错了
  m = await talk({ do: 'memory' }); assert.deepEqual([m.slips[0].ok, m.slips[0].bad], [0, 2]);
});
test('它把又错的写成考对了：拿这次改的错对一遍，按又错了算，也不多记一条', async () => {
  const d = (n) => ({ n: 2, d: n }); said = [{ text: '好\n@@{"slip":[["火鍋が食べました","火鍋を食べました","用を"]]}' }]; await say('火鍋が食べました。', d(0)); const [s] = (await talk({ do: 'memory' }, 2)).slips;
  said = [{ text: '{"gist":"x"}' }, { text: `好\n@@{"slip":[["すしが食べました","すしを食べました","用を"]],"test":{"${s.id}":1}}` }]; await say('すしが食べました。', d(1)); let m = (await talk({ do: 'memory' }, 2)).slips; assert.deepEqual(m.map((x) => [x.ok, x.bad]), [[0, 2]]);
  for (const n of [2]) { said = [{ text: '{"gist":"x"}' }, { text: `好\n@@{"test":{"${s.id}":1}}` }, { text: `好\n@@{"test":{"${s.id}":1}}` }]; await say('パンを食べました。', d(n)); await say('水を飲みました。', d(n)); } m = (await talk({ do: 'memory' }, 2)).slips; assert.equal(m[0].ok, 1, '一天对两次，只算一次');
});
test('他写的、删的，都算数', async () => {
  let m = await talk({ do: 'change', me: '我在东京做生意。' }); assert.equal(m.me, '我在东京做生意。'); m = await talk({ do: 'change', drop: ['fact', m.facts[0].id] }); assert.equal(m.facts.length, 0); m = await talk({ do: 'change', drop: ['slip', m.slips[0].id] }); assert.equal(m.slips.length, 0); assert.equal(m.me, '我在东京做生意。');
});
test('各人是各人的：别人看不到对话、记忆、词', async () => {
  const o = await talk({ do: 'open' }, 5), m = await talk({ do: 'memory' }, 5); assert.deepEqual([o.rounds, m.slips, m.facts, m.gists, m.me], [[], [], [], [], '']); assert.ok(!(await log(5)).some((e) => e.k === 'talk'));
});
test('一个人到顶就停；大家加起来到顶，谁都停', async () => {
  await live(); const huge = { prompt_tokens: 1, completion_tokens: Math.ceil(CAP.one / 7.3 / 1.2 * 1e6) }; for (const n of [3, 4]) { said = [{ text: '好\n@@{}', usage: huge }]; assert.equal((await say('今日は寒いです。', { n })).s, 200); }
  const a = await say('今日も寒いです。', { n: 3 }); assert.equal(a.s, 429); assert.equal(JSON.parse(a.t).error, 'cap'); assert.ok((await talk({ do: 'memory' }, 3)).yuan >= CAP.one); assert.equal((await say('今日は寒いです。', { n: 5 })).s, 429, '第五个人一分没花，可是总数到了');
});
test('仓库是公开的：哪个文件里都没有像钥匙的东西', () => { for (const f of readdirSync(HERE + '/..', { recursive: true })) if (/\.(m?js|json|jsonc|md|html|css|py|txt)$/.test(f) && !/\.wrangler|node_modules/.test(f)) assert.doesNotMatch(readFileSync(`${HERE}/../${f}`, 'utf8'), /\bsk-[A-Za-z0-9]{16,}/, f); });
