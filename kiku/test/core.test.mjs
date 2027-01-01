import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../core.js';
import * as B from '../board.js';
const ev = (id, day, k, more = {}) => ({ id, at: Date.parse(day), day, k, ...more });
test('同一条只算一次，几台设备合起来按时间排', () => {
  const a = ev('1', '2027-01-02', 'talk', { n: 5 }), b = ev('2', '2027-01-01', 'done', { p: '001' });
  assert.deepEqual(C.merge([a], [b, a], null, [{ bad: 1 }]).map((e) => e.id), ['2', '1']);
});
/** 从 1 月 1 日起，每天的数 */
const run = (k, xs) => Object.fromEntries(xs.map((n, i) => [C.addDays(C.PLAN.start, i), { [k]: n }]));
const day = (n) => C.addDays(C.PLAN.start, n - 1);
test('窗口：过去 2 天、今天、未来 11 天，跟着今天走；两头停在 1 月 1 日和 3 月 31 日', () => {
  const see = (n) => { const b = C.board({}, 'talk', day(n)); assert.equal(b.cells.length, 14); return [b.cells[0].day, b.cells[13].day, b.cells.findIndex((c) => c.today)]; };
  assert.deepEqual(see(1), ['2027-01-01', '2027-01-14', 0]); assert.deepEqual(see(2), ['2027-01-01', '2027-01-14', 1]); assert.deepEqual(see(3), ['2027-01-01', '2027-01-14', 2]);
  assert.deepEqual(see(4), ['2027-01-02', '2027-01-15', 2]); assert.deepEqual(see(30), ['2027-01-28', '2027-02-10', 2]);
  assert.deepEqual(see(79), ['2027-03-18', '2027-03-31', 2]); assert.deepEqual(see(80), ['2027-03-18', '2027-03-31', 3]); assert.deepEqual(see(90), ['2027-03-18', '2027-03-31', 13]);
  assert.deepEqual(see(99), ['2027-03-18', '2027-03-31', -1]);
});
test('虚线是平均每天 10 句、3 篇，到 3 月 31 日正好 900 句、270 篇', () => {
  const b = C.board({}, 'talk', day(30)); assert.deepEqual([b.start, b.goal], [270, 410]);
  assert.equal(C.board({}, 'talk', day(90)).goal, 900); assert.equal(C.board({}, 'listen', day(90)).goal, 270);
});
test('领先、落后：跟虚线比。今天还没过完，做了多少算走了多少', () => {
  const at = (k, xs, n) => C.board(run(k, xs), k, day(n)).ahead;
  assert.equal(at('talk', [14], 1), 4); assert.equal(at('talk', [14], 2), 4, '早上打开跟昨晚一样'); assert.equal(at('talk', [14, 1], 2), 4); assert.equal(at('talk', [14, 1], 3), -5, '没做满的，过了那天才算进去');
  assert.equal(at('listen', [], 1), 0); assert.equal(at('listen', [3, 3, 3], 3), 0);
  const one = Array(30).fill(1), b = C.board(run('listen', one), 'listen', day(30)); assert.equal(b.ahead, -58); assert.equal(b.total, 30); assert.equal(at('talk', one, 30), -261);
  assert.equal(at('listen', Array(90).fill(3), 90), 0); assert.equal(at('listen', Array(92).fill(1), 99), -180, '过了 3 月 31 日就停在那天');
});
test('打卡：有 1 句、1 篇就算，做多做少一个样子', () => {
  const cells = (xs, n) => [...B.brief(run('listen', xs), 'listen', day(n)).matchAll(/<li class="(.*?)"/g)].map((m) => m[1].trim());
  assert.deepEqual(cells([1, 0, 7], 3).slice(0, 4), ['ok', '', 'ok now', 'to']); assert.deepEqual(cells([1], 2).slice(0, 3), ['ok', 'now', 'to']);
  assert.equal((B.heat(run('listen', [1, 0, 7]), 'listen', day(3)).match(/class="ok/g) || []).length, 2);
});
test('坡：落后再多、领先再多都不会压平，人总在虚线对的那一边，不出框', () => {
  const draw = (xs, n) => { const s = B.brief(run('talk', xs), 'talk', day(n)), pts = (c) => s.match(new RegExp(`class="${c}" d="M(.*?)"`))[1].split('L').map((p) => p.split(' ').map(Number)); return { s, road: pts('road'), ink: pts('ink') }; };
  for (const [xs, n] of [[[14], 1], [Array(30).fill(1), 30], [Array(30).fill(0), 30], [Array(60).fill(30), 60], [Array(90).fill(1), 90], [Array(90).fill(12), 90], [[...Array(29).fill(1), 80], 30]]) {
    const { s, road: [[, a], [w, z]], ink } = draw(xs, n), [x, y] = ink[ink.length - 1], up = C.board(run('talk', xs), 'talk', day(n)).ahead;
    assert.ok(a - z >= 120, `${n}：坡高 ${a - z}`); assert.equal(Math.sign(a + (z - a) * x / w - y), Math.sign(up), `${n}：${up}`);
    for (const [, v] of ink) assert.ok(v >= 40 && v <= 256, `${n}：${v}`); assert.ok(!s.includes('NaN'));
  }
});
test('做完一篇的页：累计从几到几，刚走的一截是黄的；首页还是领先落后，3 月 31 日以后不说从几到几', () => {
  const one = run('listen', Array(30).fill(1)), b = B.brief(one, 'listen', day(30)), c = B.card(one, 'listen', day(30), ''), big = (s) => s.match(/<p class="(?:up)?">(.*?)<\/p>/)[1].replace(/<.*?>/g, '');
  assert.match(big(b), /29.*30/); assert.match(b, /class="new"/); assert.match(big(c), /58/); assert.doesNotMatch(c, /class="new"/);
  const over = B.brief(run('listen', Array(92).fill(1)), 'listen', day(99)); assert.match(big(over), /180/); assert.doesNotMatch(over, /class="new"/);
});
test('里程碑：用户定的那几个都在，到了的亮起来', () => {
  const marks = (k, n) => [...B.card(run(k, [n]), k, day(1), '').matchAll(/<li class="(ok)?" style="left:.*?">(.*?)<\/li>/g)].map((m) => m[2].replace(/<.*?>/g, '') + (m[1] ? '√' : ''));
  assert.deepEqual(marks('talk', 320), ['100 加语音√', '300 和老师聊√', '600 约看房', '900 租到房']); assert.deepEqual(marks('listen', 29), ['30', '90', '180', '270']);
});
test('九十天：列头是这一列最上面那天的日期', () => {
  const s = B.heat({}, 'talk', day(1)), tops = [...s.match(/class="tops">(.*?)<\/ol>/)[1].matchAll(/>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(tops, ['1/1', '4', '11', '18', '25', '2/1', '8', '15', '22', '3/1', '8', '15', '22', '29']); assert.equal((s.match(/title="/g) || []).length, 90);
});
test('凌晨三点前算前一天', () => {
  assert.equal(C.dayOf(new Date(2027, 0, 2, 2, 59).getTime()), '2027-01-01'); assert.equal(C.dayOf(new Date(2027, 0, 2, 3, 0).getTime()), '2027-01-02');
});
const ps = ['a', 'b', 'c'].map((id) => ({ id, lines: [{ a: 0, b: 2 }, { a: 2, b: 5 }, { a: 5, b: 8 }] }));
test('下一篇：接着往后，跳过的不再出来，都做完挑最久的', () => {
  assert.equal(C.next(ps, []).id, 'a'); assert.equal(C.next(ps, [ev('1', '2027-01-01', 'skip', { p: 'a' })], 'a').id, 'b');
  assert.equal(C.next(ps, [ev('1', '2027-01-01', 'done', { p: 'b' })], 'b').id, 'c');
  const all = ['b', 'a', 'c'].map((p, i) => ev(p, '2027-01-0' + (i + 1), 'done', { p })); assert.equal(C.next(ps, all, 'c').id, 'b');
});
test('听完才点：新的一句刚开口，算上一句', () => { const l = ps[0].lines; assert.equal(C.meant(l, 2.5), 0); assert.equal(C.meant(l, 3.5), 1); assert.equal(C.meant(l, .2), 0); });
test('没听清的句子，下次整篇听清就拿掉', () => {
  const a = ev('1', '2027-01-01', 'done', { p: 'a', hard: [0, 2] }), b = ev('2', '2027-01-02', 'done', { p: 'a', hard: [2] });
  assert.deepEqual(C.unclear(ps, [a]).map((u) => u.i).sort(), [0, 2]); assert.deepEqual(C.unclear(ps, [a, b]).map((u) => u.i), [2]);
});
test('标音里的字不会变成网页代码', () => { assert.equal(C.ruby('{私|わたし}<b>'), '<ruby>私<rt>わたし</rt></ruby>&lt;b&gt;'); });
test('对话清单：编号不重，时间一句接一句，录音都在', () => {
  const { pieces } = JSON.parse(readFileSync(new URL('../data/pieces.json', import.meta.url)));
  assert.equal(new Set(pieces.map((p) => p.id)).size, pieces.length);
  for (const p of pieces) { assert.ok(readFileSync(new URL(`../audio/${p.id}.mp3`, import.meta.url)).length > 1e4); p.lines.forEach((l, i) => { assert.ok(l.b > l.a && l.zh && l.ja, p.id + i); if (i) assert.ok(l.a >= p.lines[i - 1].a + .3); assert.ok(l.b <= p.sec + 1, p.id + i); }); }
});
