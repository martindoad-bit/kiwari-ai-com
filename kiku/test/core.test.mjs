import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from '../core.js';
import * as B from '../board.js';
import { T } from '../copy.js';
const ev = (id, day, k, more = {}) => ({ id, at: Date.parse(day), day, k, ...more });
test('同一条只算一次，几台设备合起来按时间排', () => {
  const a = ev('1', '2027-01-02', 'talk', { n: 5 }), b = ev('2', '2027-01-01', 'done', { p: '001' });
  assert.deepEqual(C.merge([a], [b, a], null, [{ bad: 1 }]).map((e) => e.id), ['2', '1']);
});
/** 从 1 月 1 日起，每天的数 */
const run = (k, xs) => Object.fromEntries(xs.map((n, i) => [C.addDays(C.PLAN.start, i), { [k]: n }]));
const day = (n) => C.addDays(C.PLAN.start, n - 1);
/** 001 从单人版带过来的目标：对话一天 10 句、听力一天 3 篇，到 3 月 31 日 */
const G = C.goals([], day(1), C.FIRST);
test('窗口：过去 2 天、今天、未来 11 天，跟着今天走；两头停在 1 月 1 日和 3 月 31 日', () => {
  const see = (n) => { const b = C.board({}, 'talk', day(n), G.talk); assert.equal(b.cells.length, 14); return [b.cells[0].day, b.cells[13].day, b.cells.findIndex((c) => c.today)]; };
  assert.deepEqual(see(1), ['2027-01-01', '2027-01-14', 0]); assert.deepEqual(see(2), ['2027-01-01', '2027-01-14', 1]); assert.deepEqual(see(3), ['2027-01-01', '2027-01-14', 2]);
  assert.deepEqual(see(4), ['2027-01-02', '2027-01-15', 2]); assert.deepEqual(see(30), ['2027-01-28', '2027-02-10', 2]);
  assert.deepEqual(see(79), ['2027-03-18', '2027-03-31', 2]); assert.deepEqual(see(80), ['2027-03-18', '2027-03-31', 3]); assert.deepEqual(see(90), ['2027-03-18', '2027-03-31', 13]);
  assert.deepEqual(see(99), ['2027-03-18', '2027-03-31', -1]);
});
test('虚线是平均每天 10 句、3 篇，到 3 月 31 日正好 900 句、270 篇', () => {
  const b = C.board({}, 'talk', day(30), G.talk); assert.deepEqual([b.start, b.goal], [270, 410]);
  assert.equal(C.board({}, 'talk', day(90), G.talk).goal, 900); assert.equal(C.board({}, 'listen', day(90), G.listen).goal, 270);
});
test('领先、落后：跟虚线比。今天还没过完，做了多少算走了多少', () => {
  const at = (k, xs, n) => C.board(run(k, xs), k, day(n), G[k]).ahead;
  assert.equal(at('talk', [14], 1), 4); assert.equal(at('talk', [14], 2), 4, '早上打开跟昨晚一样'); assert.equal(at('talk', [14, 1], 2), 4); assert.equal(at('talk', [14, 1], 3), -5, '没做满的，过了那天才算进去');
  assert.equal(at('listen', [], 1), 0); assert.equal(at('listen', [3, 3, 3], 3), 0);
  const one = Array(30).fill(1), b = C.board(run('listen', one), 'listen', day(30), G.listen); assert.equal(b.ahead, -57); assert.equal(b.total, 30); assert.equal(at('talk', one, 30), -260);
  assert.equal(at('listen', Array(90).fill(3), 90), 0); assert.equal(at('listen', Array(92).fill(1), 99), -180, '过了 3 月 31 日就停在那天');
});
test('落后的时候，做一篇追上一篇；追平以后先补今天的，超过今天的量才算领先', () => {
  const at = (n) => C.board(run('listen', [4, 1, 0, 0, n]), 'listen', day(5), G.listen).ahead;
  assert.deepEqual([0, 1, 2, 6, 7, 8, 9, 10, 11].map(at), [-7, -6, -5, -1, 0, 0, 0, 0, 1]);
  assert.deepEqual([0, 3, 4].map((n) => C.board(run('listen', [4, n]), 'listen', day(2), G.listen).ahead), [1, 1, 2]);
});
test('没走过标记和看懂就点了完成：不说听懂几句，也不升档', () => {
  const ps = [{ id: 'x', type: '一个人讲', level: 2, lines: [{}, {}] }, { id: 'y', type: '两个人聊', level: 2, lines: [{}, {}] }], e = { id: '1', at: 1, day: '2027-01-01', k: 'done', p: 'x', hard: [] };
  assert.equal(C.level(ps, [e]), 3); assert.equal(C.level(ps, [{ ...e, quick: 1 }]), 1); assert.equal(C.verdict(ps, [{ ...e, quick: 1 }], 'x').total, 0);
});
test('打卡：有 1 句、1 篇就算，做多做少一个样子', () => {
  const cells = (xs, n) => [...B.brief(run('listen', xs), 'listen', day(n), G.listen).matchAll(/<li class="(.*?)"/g)].map((m) => m[1].trim());
  assert.deepEqual(cells([1, 0, 7], 3).slice(0, 4), ['ok', '', 'ok now', 'to']); assert.deepEqual(cells([1], 2).slice(0, 3), ['ok', 'now', 'to']);
  assert.equal((B.heat(run('listen', [1, 0, 7]), 'listen', day(3)).match(/class="ok/g) || []).length, 2);
});
test('坡：落后再多、领先再多都不会压平，人总在虚线对的那一边，不出框', () => {
  const draw = (xs, n) => { const s = B.brief(run('talk', xs), 'talk', day(n), G.talk), pts = (c) => s.match(new RegExp(`class="${c}" d="M(.*?)"`))[1].split('L').map((p) => p.split(' ').map(Number)); return { s, road: pts('road'), ink: pts('ink') }; };
  for (const [xs, n] of [[[14], 1], [Array(30).fill(1), 30], [Array(30).fill(0), 30], [Array(60).fill(30), 60], [Array(90).fill(1), 90], [Array(90).fill(12), 90], [[...Array(29).fill(1), 80], 30]]) {
    const { s, road: [[, a], [w, z]], ink } = draw(xs, n), [x, y] = ink[ink.length - 1], up = C.board(run('talk', xs), 'talk', day(n), G.talk).ahead;
    assert.ok(a - z >= 120, `${n}：坡高 ${a - z}`); assert.equal(Math.sign(a + (z - a) * x / w - y), Math.sign(up), `${n}：${up}`);
    for (const [, v] of ink) assert.ok(v >= 40 && v <= 256, `${n}：${v}`); assert.ok(!s.includes('NaN'));
  }
});
test('做完一篇的页：累计从几到几，刚走的一截是黄的；首页还是领先落后。过了 3 月 31 日，只说结果，改画每天多少', () => {
  const one = run('listen', Array(30).fill(1)), b = B.brief(one, 'listen', day(30), G.listen), c = B.card(one, 'listen', day(30), G.listen, ''), big = (s) => s.match(/<p class="(?:up)?">(.*?)<\/p>/)[1].replace(/<.*?>/g, '');
  assert.match(big(b), /29.*30/); assert.match(b, /class="new"/); assert.match(big(c), /57/); assert.doesNotMatch(c, /class="new"/);
  const over = B.brief(run('listen', Array(92).fill(1)), 'listen', day(99), C.goals([], day(99), C.FIRST).listen); assert.match(over, /目标到 3 月 31 日，定了 270 篇，做了 90 篇/); assert.doesNotMatch(over, /class="(new|road)"|落后/);
});
test('里程碑：用户定的那几个都在，到了的亮起来', () => {
  const marks = (k, n) => [...B.card(run(k, [n]), k, day(1), G[k], '').matchAll(/<li class="(ok)?" style="left:.*?">(.*?)<\/li>/g)].map((m) => m[2].replace(/<.*?>/g, '') + (m[1] ? '√' : ''));
  assert.deepEqual(marks('talk', 320), ['100 加语音√', '300 和老师聊√', '600 约看房', '900 租到房']); assert.deepEqual(marks('listen', 29), ['30', '90', '180', '270']);
});
test('九十天：列头是这一列最上面那天的日期', () => {
  const s = B.heat({}, 'talk', day(1)), tops = [...s.match(/class="tops">(.*?)<\/ol>/)[1].matchAll(/>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(tops, ['1/1', '4', '11', '18', '25', '2/1', '8', '15', '22', '3/1', '8', '15', '22', '29']); assert.equal((s.match(/title="/g) || []).length, 90);
});
/* ---------- 阅读：没有目标，画每一天 ---------- */
/** cells：[什么样, 哪天, 写着多少, 多高]，没写高的是一格 24 */
const pig = (xs, n) => { const s = B.card(run('read', xs), 'read', day(n), null, '<i id="foot"></i>').replace(/<a class="set".*?<\/a>/, ''); return { s, cells: [...s.matchAll(/<li class="(.*?)" title="(.*?)"><small>.*?<\/small>(?:<img.*?>)?<b(?: style="height:(\d+)px")?>(.*?)<\/b>/g)].map((m) => [m[1].trim(), m[2], m[4], +(m[3] || 24)]) }; };
test('阅读：窗口固定 7 天。头一周是 1 月 1 日到 7 日，还没到的空着；第 8 天起是过去 6 天加今天；跨月、过了 3 月 31 日接着滚', () => {
  const see = (xs, n) => pig(xs, n).cells.map((c) => c[1].slice(5) + (c[0] && ' ' + c[0]) + (c[2] && ' ' + c[2]));
  assert.deepEqual(see([1091], 1), ['01-01 ok now 1091', '01-02 to', '01-03 to', '01-04 to', '01-05 to', '01-06 to', '01-07 to']);
  assert.deepEqual(see([], 1).slice(0, 2), ['01-01 now', '01-02 to'], '一点没读也有格子');
  assert.deepEqual(see([1091, 0, 350], 3).slice(0, 4), ['01-01 ok 1091', '01-02', '01-03 ok now 350', '01-04 to']);
  assert.deepEqual(see([5, 6], 7).slice(-2), ['01-06', '01-07 now']); assert.deepEqual(see([5, 6, 0, 0, 0, 0, 0, 9], 8), ['01-02 ok 6', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08 ok now 9']);
  assert.deepEqual([see([], 33)[0], see([], 33)[6]], ['01-27', '02-02 now']); assert.deepEqual([see([], 95)[0], see([], 95)[6]], ['03-30', '04-05 now']);
  assert.deepEqual(C.tally({}, 'read', '2026-12-31').cells.map((c) => c.today), [true, ...Array(6).fill(false)], '1 月 1 日凌晨三点前还算 12 月 31 日，当成第一天');
});
test('阅读：累计是一共多少字，不只这 7 天；是卡上唯一的大字。没有虚线、领先落后、目标', () => {
  const { s } = pig([1091, 11350], 2); assert.match(s.replace(/<.*?>/g, ''), /^\s*阅读累计 12,441 字/); assert.ok(s.endsWith('<i id="foot"></i></section>'));
  assert.equal(C.tally(run('read', Array(95).fill(400)), 'read', day(95)).total, 38000); assert.equal(C.tally(run('read', [100, 200, 300]), 'read', day(2)).total, 300, '别的设备上日子走在前面的，到了那天再算');
  for (const xs of [[], [1091], Array(60).fill(700)]) { const h = pig(xs, 60).s; assert.equal(h.match(/<em>/g).length, 1); assert.doesNotMatch(h, /class="(road|hill|legend|trip|climb)"|进度|目标|还差|NaN|undefined/); assert.doesNotMatch(h, /class="[^"]*\bread\b/); }
  assert.match(pig([], 3).s, /<em>0<\/em>/);
});
test('阅读的柱子：读得多就比读得少的高，差得再悬殊、差得再少都看得出先后；一样多就一样高；只读一两集不撑满；不出框，花花头上留得下', () => {
  const tall = (xs, n) => pig(xs, n).cells.map((c) => c[3]), odd = [120, 0, 4800, 350, 0, 0, 9600];
  assert.deepEqual(pig(odd, 7).cells.map((c) => c[2]), ['120', '', '4800', '350', '', '', '9600']); assert.ok(Math.max(...tall([450, 160, 300], 3)) < 70); assert.ok(tall([159], 1)[0] < 40);
  const weeks = [[1091], odd, [90, 150, 160, 300, 0, 1200, 400], [160, 0, 300, 150, 0, 450, 90], [12345, 10], [10, 12345], [90, 150, 160, 300, 400, 1200, 9600], [1, 2, 3, 4, 5, 6, 99999], [800, 801, 800, 0, 802], Array(7).fill(12000), [9999, ...Array(5).fill(300), 9998]];
  for (const xs of weeks) {
    const hs = tall(xs, xs.length);
    xs.forEach((a, i) => { const h = hs[i], at = `${xs}：${hs}`; if (!a) return assert.equal(h, 24, at); assert.ok(h >= 24 && h <= (i === xs.length - 1 ? 82 : 124), at); xs.forEach((b, k) => { if (b === a) assert.equal(hs[k], h, at); else if (b && b < a) assert.ok(h - hs[k] >= 3, at); }); });
  }
});
test('阅读的花花：只有一个，站在今天那一格上，读过了拍手；读屏念得出每一天', () => {
  for (const [xs, n, art] of [[[1091], 1, 'i-huahua-joy'], [[], 1, 'i-huahua'], [[500, 0, 0], 3, 'i-huahua'], [Array(40).fill(300), 40, 'i-huahua-joy']]) {
    const { s } = pig(xs, n); assert.deepEqual([...s.matchAll(/<li class="[^"]*now" [^>]*><small>.*?<\/small><img[^>]*art\/(.*?)\.webp/g)].map((m) => m[1]), [art]); assert.equal(s.match(/<img/g).length, 1);
  }
  const say = pig([1091, 0, 850], 3).s.match(/role="img" aria-label="(.*?)"/)[1]; assert.match(say, /阅读，最近 3 天一共 1941 字/); assert.match(say, /1 月 1 日[^；]*1091 字；1 月 2 日[^；]*0 字；1 月 3 日[^；]*850 字$/);
});
/* ---------- 各人自己设目标 ---------- */
const goal = (p, n, d, w, at = Date.parse(d) + 9e6) => ({ id: `g${p}${at}`, at, day: d, k: 'goal', p, n, ...(w ? { w } : {}) }), talked = (d, n) => ({ id: 't' + d + n, at: Date.parse(d) + 1, day: d, k: 'talk', n });
test('目标：别的账号一样都没有；001 没改过的照旧；关掉就是没有', () => {
  assert.deepEqual(C.goals([], day(5)), { listen: null, talk: null, read: null }); assert.deepEqual([G.talk.n, G.talk.days, G.listen.n, G.read], [10, 90, 3, null]);
  const g = C.goals([goal('talk', 0, day(3))], day(5), C.FIRST); assert.equal(g.talk, null); assert.equal(g.listen.n, 3); assert.equal(C.goals([goal('talk', 0, day(9))], day(5), C.FIRST).talk.n, 10, '还没到的日子不算');
});
test('中途改目标：从改的那天、当时的累计接着画，不说落后；累计不断', () => {
  const ev = [talked(day(1), 31), talked(day(2), 10), goal('talk', 20, day(10), day(39)), talked(day(10), 5)], g = C.goals(ev, day(10), C.FIRST).talk; assert.deepEqual([g.base, g.start, g.days], [41, day(10), 30]);
  const b = C.board(C.daily(ev), 'talk', day(10), g); assert.deepEqual([b.total, b.start, b.all, b.ahead, b.cells[0].day], [46, 41, 641, 0, day(10)]); assert.equal(C.board(C.daily(ev), 'talk', day(11), C.goals(ev, day(11), C.FIRST).talk).ahead, -15);
  for (const n of [10, 11, 20, 39]) assert.doesNotMatch(B.card(C.daily(ev), 'talk', day(n), C.goals(ev, day(n), C.FIRST).talk, ''), /NaN|undefined/);
});
test('目标至少两周；过了那天就说结果，不再说落后', () => {
  const g = C.goals([goal('listen', 2, day(1), day(3))], day(1)).listen; assert.equal(g.days, 14); assert.equal(C.goals([goal('listen', 2, day(1), day(3))], day(15)).listen.over, true);
});
test('里程碑：001 的照旧；目标改小了，够不着的不写；别的账号平分四段，不写他的那几件事', () => {
  const marks = (k, g) => [...B.card({}, k, day(20), g, '').matchAll(/<li class="(?:ok)?" style="left:.*?">(.*?)<\/li>/g)].map((m) => m[1].replace(/<.*?>/g, ''));
  assert.deepEqual(marks('talk', C.goals([goal('talk', 5, day(20), day(90))], day(20), C.FIRST).talk), ['100 加语音', '300 和老师聊', '355']);
  assert.deepEqual(marks('talk', C.goals([goal('talk', 10, day(20), day(109))], day(20)).talk), ['230', '450', '680', '900']); assert.deepEqual(marks('read', C.goals([goal('read', 1500, day(20), day(109))], day(20)).read), ['34,000', '68,000', '101,000', '135,000']);
});
test('阅读也能定目标：换成虚线那一套', () => {
  const ev = [goal('read', 500, day(1), day(90))], s = B.card(run('read', [1091, 350, 0, 2600]), 'read', day(4), C.goals(ev, day(4)).read, ''); assert.match(s, /class="road"/); assert.match(s.replace(/<.*?>/g, ''), /进度领先 \d+ 字/); assert.match(s, /3 月 31 日目标 45,000 字/); assert.equal((s.match(/<small>\d/g) || []).length, 14); assert.doesNotMatch(s, /NaN|undefined|\d\.\d+ 字/);
});
test('设目标那一页：没动的不记；加减有头有尾；大概要几分钟', () => {
  const gs = C.goals([], day(5), C.FIRST), d = B.draft(gs, day(5)); assert.deepEqual(B.changes(gs, d), []); assert.equal(d.read.on, false);
  B.move(d, 'talk', -1); assert.deepEqual(B.changes(gs, d), [{ p: 'talk', n: 8, w: '2027-03-31' }]); B.move(d, 'talk', 1); assert.deepEqual(B.changes(gs, d), []); for (let i = 0; i < 30; i++) B.move(d, 'talk', 1); assert.equal(d.talk.n, 50); for (let i = 0; i < 30; i++) B.move(d, 'talk', -1); assert.equal(d.talk.n, 1);
  d.talk.n = 10; d.listen.on = false; d.read.on = true; assert.deepEqual(B.changes(gs, d), [{ p: 'listen', n: 0 }, { p: 'read', n: 1500, w: C.addDays(day(5), 89) }]);
  assert.deepEqual([C.minutes('listen', 3), C.minutes('talk', 10), C.minutes('read', 3000)], [[15, 30], [30, 50], [30, 60]]); assert.doesNotMatch(B.goalPage(d, day(5), true), /NaN|undefined/);
});
test('记录页的格子：满了九十天，跟着今天往后挪，今天一直在', () => { for (const n of [1, 89, 90, 91, 97, 200]) { const s = B.heat(run('talk', Array(n).fill(1)), 'talk', day(n)); assert.equal((s.match(/class="ok now"/g) || []).length, 1, n); assert.doesNotMatch(s, /NaN|undefined/); } });
test('九十天的阅读：读过就亮', () => {
  const s = B.heat(run('read', [1091, 0, 350]), 'read', day(3)); assert.equal((s.match(/class="ok/g) || []).length, 2); assert.match(s, /<b>阅读<\/b>/); assert.doesNotMatch(s, /class="[^"]*\b(read|no)\b/);
});
test('凌晨三点前算前一天', () => {
  assert.equal(C.dayOf(new Date(2027, 0, 2, 2, 59).getTime()), '2027-01-01'); assert.equal(C.dayOf(new Date(2027, 0, 2, 3, 0).getTime()), '2027-01-02');
});
const ps = ['a', 'b', 'c'].map((id) => ({ id, lines: [{ a: 0, b: 2 }, { a: 2, b: 5 }, { a: 5, b: 8 }] }));
/* ---------- 选篇 ---------- */
/** 现在真的在放的 */
const real = JSON.parse(readFileSync(new URL('../data/pieces.json', import.meta.url))).pieces;
/** 试选篇的规矩用的一套：最早那五十篇，级别定死在 2027-01-02 以前标的。以后改内容、改级别，这里的规矩照样试得出来 */
const WAS = new Map(Object.entries({ 1: 'K01 S01 M01 S02 T01 M02 S03 T02 001', 2: 'S04 B01 K02 S05 B02 S06 K03 M03 S07 T03 S08 M04 T04 T05 T06 T07 002 003 004 005 006 007 008 009 010', 3: 'S09 B03 S10 B04 S11 S12 K04 S13 M05 S14 T08 M06 T09 T10', 4: 'S15 S16' }).flatMap(([n, ids]) => ids.split(' ').map((id) => [id, +n])));
const all = real.filter((p) => WAS.has(p.id)).map((p) => ({ ...p, level: WAS.get(p.id) })), of = (id) => all.find((p) => p.id === id), news = all.filter((p) => !p.old);
/** 一篇做完的记录：听懂 x（0 到 1），差的半句用「漏了词」补 */
const did = (p, x, at) => { const bad = Math.round((1 - x) * p.lines.length * 2) / 2, hard = [...p.lines.keys()].slice(0, Math.ceil(bad)); return { id: `e${at}`, at, day: '2027-01-02', k: 'done', p: p.id, hard, ...(bad % 1 ? { miss: { 0: [p.lines[0].seg?.find((s) => s[3])?.[1] || 'x'] } } : {}) }; };
/** 一个人照着 next() 听 n 篇。who(篇, 第几篇) 给听懂多少，或者 'skip' */
function play(who, n = 40, start = []) {
  const events = start.map(([id, x], i) => did(of(id), x, i + 1)), seq = []; let last = start.length ? of(start[start.length - 1][0]) : null;
  for (let i = 0; i < n; i++) {
    const p = C.next(all, events, last?.id), x = who(p, i), at = events.length + 1, lv = C.level(all, events);
    assert.equal(C.next(all, events)?.id, p.id, '首页和做完那一页说的是同一篇');
    events.push(x === 'skip' ? { id: `e${at}`, at, day: '2027-01-02', k: 'skip', p: p.id } : did(p, x, at));
    seq.push({ ...p, lv, x, ev: [...events] }); last = p;
  }
  return seq;
}
/** 听懂多少忽高忽低的人：真水平 lv，难一档少懂 20 点。数是定死的，每次跑都一样 */
const shaky = (lv, seed) => (p, i) => { const r = Math.abs(Math.sin(seed * 997 + i * 131.7) * 43758.5) % 1; return Math.max(0, Math.min(1, .65 + .2 * (lv - p.level) + (r - .5) * .4)); };
const people = { 一直95: () => .95, 一直65: () => .65, 一直30: () => .3, 变好: (p, i) => .4 + i / 80, ...Object.fromEntries([1, 1.5, 2, 2.5, 3].flatMap((lv) => [1, 2, 3].map((s) => [`水平${lv}第${s}个`, shaky(lv, s)]))) };
const ids = (seq) => seq.map((p) => p.id);
test('听懂多少：听懂 1，漏了词半句，没懂 0', () => {
  const p = { lines: Array(10).fill({}) }, e = (hard, miss) => C.score(p, { hard, miss });
  assert.deepEqual(e(undefined), { got: 10, total: 10, pct: 100 }); assert.deepEqual(e([0, 3, 3, 99]), { got: 8, total: 10, pct: 80 });
  assert.deepEqual(e([0, 3], { 3: ['時間'] }), { got: 8.5, total: 10, pct: 85 }); assert.equal(e([0], { 0: [] }).got, 9, '没点出词，算没懂'); assert.equal(e([0], { 5: ['x'] }).got, 9);
});
test('档：超过 80% 升一档，不到 50% 降一档，中间不动', () => {
  const lv = (...xs) => C.level(all, xs.map(([id, x], i) => did(of(id), x, i + 1)));
  assert.equal(lv(), 1); assert.equal(lv(['001', .9]), 2, '他的第一篇'); assert.equal(lv(['001', .9], ['002', .65]), 2); assert.equal(lv(['001', .9], ['002', .9], ['K04', .9], ['B03', .9]), 4);
  assert.equal(lv(['001', .9], ['002', .3]), 1); assert.equal(lv(['K01', .3]), 1);
  const ten = { id: 'ten', level: 1, lines: Array(10).fill({}) }; assert.equal(C.level([ten], [did(ten, .8, 1)]), 1, '正好 80% 不升'); ten.level = 2; assert.equal(C.level([ten], [did(ten, .5, 1)]), 2, '正好 50% 不算太难');
});
test('档：篇容易听懂得多、篇难听不懂，都说明不了什么；反过来才说明得多', () => {
  const lv = (...xs) => C.level(all.map((p) => ({ ...p, old: false })), xs.map(([id, x], i) => did(of(id), x, i + 1))), three = [['001', .9], ['002', .9]];
  assert.equal(lv(...three, ['K01', 1], ['M01', 1]), 3); assert.equal(lv(['001', .9], ['K04', .2]), 2); assert.equal(lv(['K04', .9]), 4); assert.equal(lv(['K04', .6]), 3);
  assert.equal(lv(...three, ['K02', .7]), 3); assert.equal(lv(...three, ['K02', .55]), 2, '容易一档的才听懂一半多，是定高了');
  assert.equal(lv(['001', .9], ['S09', .7]), 2, '连续剧有前情，难的一集听懂一半多，一集不算'); assert.equal(lv(['001', .9], ['S09', .7], ['S10', .7]), 3, '连着两集才算');
  assert.equal(lv(['K01', .6], ['K01', 1]), 1, '同一篇只认第一遍');
});
test('档：降过一次，要连着两篇超过 80% 才再升', () => {
  const lv = (...xs) => C.level(all, xs.map(([id, x], i) => did(of(id), x, i + 1))), down = [['001', .9], ['002', .9], ['K04', .3]];
  assert.equal(lv(...down), 2); assert.equal(lv(...down, ['K02', .9]), 2); assert.equal(lv(...down, ['K02', .9], ['T03', .7], ['T04', .9]), 2, '中间断了重新数'); assert.equal(lv(...down, ['K02', .9], ['T03', .9]), 3);
});
test('下一篇：四十篇新的都放到，不重、不漏，旧的十篇在后面', () => {
  for (const [who, f] of Object.entries(people)) { const s = play(f, 50); assert.equal(new Set(ids(s)).size, 50, who); assert.ok(s.slice(0, news.length).every((p) => !p.old), who); }
});
test('下一篇：连续剧照集数来，第一篇就开始，最多隔两篇，除非刚刚没听懂或者它难两档', () => {
  for (const [who, f] of Object.entries(people)) {
    const s = play(f), eps = s.filter((p) => p.ep).map((p) => p.ep); assert.deepEqual(eps, eps.map((_, i) => i + 1), who); assert.equal(s[0].ep, 1);
    for (let i = 2; i < s.length; i++) { const ep = s.slice(i).find((p) => p.ep); if (ep && s[i - 1].x >= .5 && ep.level <= s[i].lv + 1) assert.ok(s.slice(i - 2, i + 1).some((p) => p.ep), `${who}：第 ${i + 1} 篇该放第 ${ep.ep} 集`); }
  }
});
test('下一篇：同一类不连着放', () => {
  for (const [who, f] of Object.entries(people)) { const s = play(f); s.forEach((p, i) => { if (i && p.type === s[i - 1].type) assert.ok(new Set(news.filter((q) => !ids(s.slice(0, i)).includes(q.id)).map((q) => q.type)).size === 1, `${who}：第 ${i + 1} 篇 ${p.id}`); }); }
  // 两个人聊的最多，不能全剩在最后，也不能全堆在前面
  for (const [who, f] of Object.entries(people)) { const s = ids(play(f)); assert.ok(new Set(s.slice(0, 10).map((id) => of(id).type)).size >= 4, who); assert.ok(s.slice(-8).filter((id) => id[0] === 'T').length <= 4, who); }
});
test('下一篇：不到一半，不给更难的；超过 80%，不给更容易的，除非轮到连续剧', () => {
  for (const [who, f] of Object.entries(people)) { const s = play(f); for (let i = 0; i + 1 < s.length; i++) {
    const a = s[i], b = s[i + 1], left = news.filter((q) => !ids(s.slice(0, i + 1)).includes(q.id) && !q.ep && q.type !== a.type), v = C.verdict(all, a.ev, a.id);
    assert.deepEqual(v, { got: C.score(a, a.ev.at(-1)).got, total: a.lines.length, move: Math.sign(b.level - a.level) }, '说的就是真放的');
    if (v.got / v.total < .5 && left.some((q) => q.level <= a.level)) assert.ok(v.move <= 0, `${who}：${a.id} → ${b.id}`);
    if (v.got / v.total > .8 && !b.ep && left.some((q) => q.level >= a.level)) assert.ok(v.move >= 0, `${who}：${a.id} → ${b.id}`);
  } }
});
test('下一篇：这一档没有新的了，听懂一半以上往难的找，不到一半往容易的找', () => {
  const few = ['001', 'T03', 'T08', 'K01', 'M05'].map(of), go = (...xs) => { const ev = [['001', .9], ['T03', .6], ...xs].map(([id, x], i) => did(of(id), x, i + 1)); return [C.level(few, ev), C.next(few, ev).id]; };
  assert.deepEqual(go(), [2, 'M05']); assert.deepEqual(go(['T08', .3]), [2, 'K01']);
});
test('下一篇：很快找到他的档，不来回跳', () => {
  assert.equal(C.level(all, play(people.一直95, 4).at(-1).ev), 4); for (const who of ['一直95', '一直65', '变好']) { const s = play(people[who]).map((p) => p.lv); assert.ok(s.every((l, i) => !i || l >= s[i - 1]), who); }
  // 连续剧的难易不由人挑，只看别的：前 28 篇里，变难又变容易不超过 5 回
  for (const [who, f] of Object.entries(people)) { const s = play(f, 28).filter((p) => !p.ep).map((p) => p.level); let d = 0, back = 0; s.forEach((l, i) => { const m = i ? Math.sign(l - s[i - 1]) : 0; if (m && d && m !== d) back++; d = m || d; }); assert.ok(back <= 5, `${who}：${back}（${s.join('')}）`); }
});
test('他：旧的三篇办事听过了，接着是连续剧第一集，不再是电话预约', () => {
  const s = play(people.一直65, 12, [['001', .9], ['002', .65], ['003', .65]]); assert.equal(s[0].id, 'S01'); assert.equal(s[0].lv, 2); assert.ok(s.slice(0, 4).every((p) => p.type !== '办事'));
});
test('跳过：跳过的不再放；一类连着跳两次歇 6 篇，又跳歇得更久；不影响档', () => {
  const s = play((p) => (p.type === '办事' ? 'skip' : .65)), at = s.flatMap((p, i) => (p.type === '办事' ? [i] : [])); assert.equal(new Set(ids(s)).size, 40); assert.ok(at[2] - at[1] > 6 && at[3] - at[2] > 12, String(at));
  const t = play((p) => (p.ep ? 'skip' : .65), 60), eps = t.flatMap((p, i) => (p.ep ? [i] : [])); assert.ok(eps.length <= 6, String(eps)); eps.slice(2).forEach((n, i) => assert.ok(n - eps[i + 1] > 6 * (i + 1), String(eps)));
  const skip = (id, n) => ({ id: 's' + id, at: n, day: '2027-01-02', k: 'skip', p: id }); assert.equal(C.level(all, [did(of('001'), .9, 1), skip('K02', 2), skip('K03', 3)]), 2);
  const mix = [did(of('S01'), .6, 1), did(of('T01'), .6, 2), skip('S02', 3), did(of('M01'), .6, 4)]; assert.equal(C.next([...news.filter((p) => p.ep)], mix).id, 'S03', '跳过的那一集不回头');
  assert.equal(C.next(all, all.map((p, i) => skip(p.id, i + 1))).id, all[0].id, '全跳过了也有得放');
});
test('连续剧：他自己点到后面，就从那儿接；看完了再补漏下的', () => {
  const eps = news.filter((p) => p.ep), go = (...xs) => C.next(eps, xs.map((id, i) => did(of(id), .6, i + 1))).id;
  assert.equal(go('S01', 'S07'), 'S08'); assert.equal(go('S01', 'S07', 'S02'), 'S03'); assert.equal(go('S01', 'S02', 'S16'), 'S03');
});
test('都听完了：隔得最久的先，上次没超过 80% 的先', () => {
  const ev = all.map((p, i) => did(p, i % 2 ? 1 : .6, i + 1)), s = []; for (let i = 0; i < 4; i++) { const p = C.next(all, ev); s.push(p.id); ev.push(did(p, 1, 100 + i)); }
  assert.equal(s[0], all[0].id); for (const id of s) assert.equal(all.indexOf(of(id)) % 2, 0); assert.equal(C.next([], []), null);
});
test('几台设备：记录先到后到不一样，算出来一样', () => {
  for (const f of [people.水平2第1个, people.变好]) { const { ev, id } = play(f, 25).at(-1), odd = [...ev].sort((a, b) => (a.at * 7 % 26) - (b.at * 7 % 26)); assert.notDeepEqual(odd, ev); assert.equal(C.next(all, odd).id, C.next(all, ev).id); assert.equal(C.level(all, odd), C.level(all, ev)); assert.deepEqual(C.verdict(all, odd, id), C.verdict(all, ev, id)); }
});
/** 造几篇短的，只写类型、档和每句的词。词中文写「人名」的是名字 */
const tiny = (...xs) => xs.map(([id, type, level, ...lines]) => ({ id, type, level, lines: lines.map((ws) => ({ seg: [...ws.map((w) => [w, w, w, w === '佐藤' ? '人名' : '中文']), ['は']] })) }));
test('漏过的词：一样合适的篇，先放里面有它的；别的篇里碰到、听懂了，就不再算', () => {
  const go = (ps, ...xs) => C.next(ps, xs.map(([p, hard, miss], i) => ({ id: `${i}`, at: i + 1, day: '2027-01-02', k: 'done', p, hard, miss }))).id;
  const ps = tiny(['a', '甲', 1, ['猫', '佐藤'], ['犬'], ['魚']], ['b', '乙', 1, ['店'], ['駅']], ['c', '丙', 1, ['猫'], ['道']], ['d', '丙', 1, ['犬'], ['駅']]);
  assert.equal(go(ps, ['a', []]), 'c', '丙剩两篇，轮到丙，照编好的先后'); assert.equal(go(ps, ['a', [1], { 1: ['犬'] }]), 'd'); assert.equal(go(ps, ['a', [1]]), 'd', '整句没懂也算');
  assert.equal(go(ps, ['a', [0, 1], { 0: ['猫'] }]), 'c', '点出来的词比整句没懂的重'); assert.equal(go(ps, ['a', [0, 1], { 1: ['犬'] }]), 'd');
  const thin = tiny(['a', '甲', 1, ['猫'], ['犬'], ['魚']], ['c', '丙', 1, ['猫']], ['d', '丙', 1, ['犬']], ['e', '甲', 1, ['猫']]), two = { id: '1', at: 1, day: '2027-01-02', k: 'done', p: 'a', hard: [0, 1], miss: { 0: ['猫'], 1: ['犬'] } };
  assert.equal(C.next(thin, [two]).id, 'd', '猫还有两篇会碰到，犬只有这一篇'); assert.equal(C.next(thin, [{ ...two, quick: 1 }]).id, 'c', '没走过标记的不看');
  const named = tiny(['a', '甲', 1, ['佐藤'], ['駅'], ['道']], ['b', '乙', 1, ['店']], ['c', '乙', 1, ['佐藤']]); assert.equal(go(named, ['a', [0], { 0: ['佐藤'] }]), 'b', '人名不算');
  const far = tiny(['a', '甲', 1, ['猫'], ['駅'], ['道']], ['b', '乙', 1, ['店']], ['c', '丙', 2, ['猫']], ['d', '甲', 1, ['猫']]); assert.equal(go(far, ['a', [0, 1], { 0: ['猫'] }]), 'b', '不为了它换档、不连着放同一类');
  const back = tiny(['a', '甲', 1, ['猫'], ['駅'], ['道']], ['m', '乙', 1, ['猫'], ['駅'], ['山']], ['b', '丙', 1, ['店']], ['c', '丙', 1, ['猫']]), one = ['a', [0], { 0: ['猫'] }];
  assert.equal(go(back, one, ['m', [2], { 2: ['山'] }]), 'b', '别的篇里听懂了'); assert.equal(go(back, one, ['m', [0], { 0: ['猫'] }]), 'c', '又漏了'); assert.equal(go(back, one, ['a', []]), 'c', '同一篇再听懂，不算补上');
});
test('重听：上次做完的、上周同一天做完的，各一遍，老的在前；听过的、跳过的拿掉', () => {
  let n = 0; const e = (day, k, p, more = {}) => ({ id: `r${++n}`, at: n, day: `2027-01-${day}`, k, p, ...more }), ids = (ev, day) => C.again(all, ev, `2027-01-${day}`).map((p) => p.id);
  const ev = [e('02', 'done', 'S01'), e('02', 'done', 'T01'), e('07', 'done', 'K01'), e('08', 'done', 'S02'), e('08', 'done', 'M01'), e('08', 'blind', 'T02'), e('08', 'sec', 'S02', { n: 60 })];
  assert.deepEqual(ids(ev, '09'), ['S01', 'T01', 'S02', 'M01']); assert.deepEqual(ids(ev, '10'), ['S02', 'M01'], '昨天没练，看再前一次'); assert.deepEqual(ids(ev, '15'), ['S02', 'M01'], '上次就是上周那天，不重复'); assert.deepEqual(ids(ev, '30'), ['S02', 'M01'], '隔多久都只有上次那一天');
  assert.deepEqual(ids([], '09'), []); assert.deepEqual(ids(ev, '02'), [], '第一天没有'); assert.deepEqual(ids([...ev].reverse(), '09'), ids(ev, '09'), '几台设备算出来一样');
  assert.deepEqual(ids([...ev, e('09', 'blind', 'S01'), e('09', 'done', 'M01'), e('09', 'done', 'T03')], '09'), ['T01', 'S02'], '今天听过的拿掉，今天的新篇不算'); assert.deepEqual(ids([...ev, e('08', 'skip', 'M01'), e('09', 'skip', 'T01')], '09'), ['S01', 'S02']); assert.deepEqual(ids([...ev, e('09', 'skip', 'T01'), e('09', 'back', 'T01')], '09').length, 4);
  assert.deepEqual(ids([...ev, e('09', 'blind', 'S02'), e('09', 'blind', 'M01')], '10'), [], '昨天再听过了，今天不再提'); assert.deepEqual(ids([...ev, e('09', 'blind', 'S02')], '15'), ['S02', 'M01'], '到了上周同一天，还是再听一遍'); assert.deepEqual(ids([...ev, e('08', 'done', '没有这篇')], '09').length, 4);
});
test('重听：不超过十分钟，先留听懂得少的；听掉几篇也不拿别的补', () => {
  const day = news.slice(0, 16), ev = day.map((p, i) => ({ ...did(p, i % 3 ? .95 : .5, i + 1), day: i < 8 ? '2027-01-02' : '2027-01-08' })), xs = C.again(all, ev, '2027-01-09'), sec = (ps) => ps.reduce((n, p) => n + p.sec, 0);
  assert.ok(sec(xs) <= 600 && sec(xs) > 500, String(sec(xs))); assert.ok(day.filter((_, i) => !(i % 3)).every((p) => xs.includes(p)), '听懂一半的都在'); assert.deepEqual(xs, day.filter((p) => xs.includes(p)), '照当初做完的先后');
  const some = xs.slice(0, 4).map((p, i) => ({ id: `t${i}`, at: 100 + i, day: '2027-01-09', k: i % 2 ? 'skip' : 'blind', p: p.id })); assert.deepEqual(C.again(all, [...ev, ...some], '2027-01-09'), xs.slice(4));
});
test('他的头四篇：接着放什么', () => {
  const ev = [['001', [2]], ['002', []], ['003', [3, 7]], ['004', [1, 2, 3, 5, 6]]].map(([p, hard], i) => ({ id: `h${i}`, at: i + 1, day: '2027-01-01', k: 'done', p, hard, still: [] }));
  assert.deepEqual(ev.map((e) => C.score(of(e.p), e).pct), [92, 100, 82, 44]); assert.equal(C.next(all, ev).id, 'S01'); assert.deepEqual(C.again(all, ev, '2027-01-02').map((p) => p.id), ['001', '002', '003', '004']);
  let last = '004'; for (let i = 0; i < 10; i++) { const p = C.next(all, ev, last); assert.ok(p.type !== '办事' || i > 4, '不再是电话'); ev.push({ ...did(p, .7, 10 + i) }); last = p.id; }
});
test('听完才点：新的一句刚开口，算上一句', () => { const l = ps[0].lines; assert.equal(C.meant(l, 2.5), 0); assert.equal(C.meant(l, 3.5), 1); assert.equal(C.meant(l, .2), 0); });
test('没听清的句子，下次整篇听清就拿掉', () => {
  const a = ev('1', '2027-01-01', 'done', { p: 'a', hard: [0, 2] }), b = ev('2', '2027-01-02', 'done', { p: 'a', hard: [2] });
  assert.deepEqual(C.unclear(ps, [a]).map((u) => u.i).sort(), [0, 2]); assert.deepEqual(C.unclear(ps, [a, b]).map((u) => u.i), [2]);
  const c = ev('3', '2027-01-03', 'done', { p: 'a', hard: [0, 2], miss: { 2: ['時間'] } }); assert.deepEqual(C.unclear(ps, [c]).map((u) => [u.i, u.miss]), [[2, ['時間']], [0, []]]);
});
test('标音里的字不会变成网页代码', () => { assert.equal(C.ruby('{私|わたし}<b>'), '<ruby>私<rt>わたし</rt></ruby>&lt;b&gt;'); });
test('对话清单：编号不重，时间一句接一句，录音都在', () => {
  const { pieces } = JSON.parse(readFileSync(new URL('../data/pieces.json', import.meta.url)));
  assert.equal(new Set(pieces.map((p) => p.id)).size, pieces.length);
  for (const p of pieces) { assert.ok(readFileSync(new URL(`../audio/${p.rec || p.id}.mp3`, import.meta.url)).length > 1e4); p.lines.forEach((l, i) => { assert.ok(l.b > l.a && l.zh && l.ja, p.id + i); if (i) assert.ok(l.a >= p.lines[i - 1].a + .3); assert.ok(l.b <= p.sec + 1, p.id + i); }); }
});
/* ---------- 真的内容：七级的尺子，script/难度.md ---------- */
test('从头开始的人：头几篇都是 1 级，连续剧等他到了那一级才开始；听得懂就往上走', () => {
  const go = (who, n) => { const ev = [], out = []; for (let i = 0; i < n; i++) { const p = C.next(real, ev); out.push(p); ev.push(did2(p, who(p, i), i + 1)); } return out; }, did2 = (p, x, at) => ({ id: 'n' + at, at, day: '2027-01-02', k: 'done', p: p.id, hard: [...p.lines.keys()].slice(0, Math.round((1 - x) * p.lines.length)) });
  const mid = go(() => .7, 12); assert.ok(mid.slice(0, 12).every((p) => p.level === 1 && !p.ep), mid.map((p) => p.id + p.level).join(' ')); const low = go(() => .3, 12); assert.ok(low.every((p) => p.level === 1));
  const top = go(() => .95, 20); assert.equal(top[0].level, 1); assert.ok(top.slice(1, 4).some((p) => p.level > 1)); const ep = top.find((p) => p.ep); assert.ok(ep?.id === 'S01', '听得懂的，连续剧很快开始');
  assert.equal(new Set(mid.slice(0, 5).map((p) => p.type)).size > 2, true, '头几篇不是一个样子');
});
test('旧的十篇听懂多少，不把他抬高：头一回听新的，从那一篇的级别找起', () => {
  const of2 = (id) => real.find((p) => p.id === id), d = (id, x, at) => { const p = of2(id); return { id: 'o' + at, at, day: '2027-01-02', k: 'done', p: id, hard: [...p.lines.keys()].slice(0, Math.round((1 - x) * p.lines.length)) }; };
  const ev = [d('001', .92, 1), d('002', 1, 2), d('003', .82, 3), d('004', .44, 4)]; assert.ok(C.level(real, ev) >= 3); assert.equal(C.level(real, [...ev, d('M01', .6, 5)]), 2); assert.equal(C.level(real, [...ev, d('M01', .4, 5)]), 1);
});
test('级别：1 到 7；1 级的短、句子少；每一级的大概是 N 几写得出来', () => {
  for (const p of real) { assert.ok(p.level >= 1 && p.level <= 7, p.id); if (p.level === 1) assert.ok(p.sec <= 45 && p.lines.length <= 12 && !p.old, p.id); } assert.equal(T.jlpt.length, 8); assert.ok(real.filter((p) => p.level === 1).length >= 20);
  const last = real.filter((p) => p.ep).sort((a, b) => a.ep - b.ep).map((p) => p.level); assert.deepEqual(last, [...last].sort(), '连续剧越往后越难，不回头');
});
test('一篇不到一半，只降一档：篇比他的档低两档也一样', () => {
  const ten = Array.from({ length: 10 }, () => ({})), ps = [3, 1].map((level, i) => ({ id: 'd' + i, type: ['一个人讲', '小知识'][i], level, lines: ten })), done = (i, n) => ({ id: 'd' + i, at: i + 1, day: '2027-01-01', k: 'done', p: 'd' + i, hard: Array.from({ length: n }, (_, j) => j) });
  assert.equal(C.level(ps, [done(0, 3)]), 3); assert.equal(C.level(ps, [done(0, 3), done(1, 6)]), 2);
});
test('App 用到的文件都在 files.json 里：漏一个，没网整个打不开。版本号是新的', () => {
  const at = (f) => new URL('../' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), m = JSON.parse(read('files.json'));
  const js = new Set(['app.js']); for (const f of js) for (const [, g] of read(f).matchAll(/^import .*?'\.\/([\w.-]+)'/gm)) js.add(g);
  const css = [...read('index.html').matchAll(/href="\.\/([\w-]+\.css)"/g)].map((x) => x[1]), data = [...js].flatMap((f) => [...read(f).matchAll(/'\.\/(data\/[\w-]+\.json)'/g)].map((x) => x[1]));
  assert.deepEqual([...js, ...css, 'index.html'].filter((f) => !m.files[f]), []); assert.deepEqual(data.filter((f) => !(f in m.data)), []);
  assert.deepEqual(m.art.filter((n) => !existsSync(at(`../art/${n}.webp`))), []); assert.ok(data.length > 2);
  execFileSync(process.execPath, [fileURLToPath(at('tools/stamp.mjs')), '--check'], { stdio: 'pipe' });
});
