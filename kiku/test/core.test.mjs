import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../core.js';
const ev = (id, day, k, more = {}) => ({ id, at: Date.parse(day), day, k, ...more });
test('同一条只算一次，几台设备合起来按时间排', () => {
  const a = ev('1', '2027-01-02', 'talk', { n: 5 }), b = ev('2', '2027-01-01', 'done', { p: '001' });
  assert.deepEqual(C.merge([a], [b, a], null, [{ bad: 1 }]).map((e) => e.id), ['2', '1']);
});
test('领先、还差', () => {
  const b = (n, day) => C.board(C.daily([ev('1', '2027-01-01', 'talk', { n })]), 'talk', day);
  assert.equal(b(14, '2027-01-01').ahead, 4); assert.equal(b(14, '2027-01-02').ahead, -6);
});
test('第 15 天换下一段，底线接着上一段', () => {
  const e = Array.from({ length: 15 }, (_, i) => ev('e' + i, C.addDays('2027-01-01', i), 'talk', { n: 12 })), b = C.board(C.daily(e), 'talk', '2027-01-15');
  assert.equal(b.from, 14); assert.equal(b.before, 168); assert.equal(b.start, 140); assert.equal(b.cells[0].sum, 180); assert.equal(b.cells.length, 14);
  assert.equal(C.board({}, 'talk', '2027-03-31').cells.length, 6);
  assert.equal(C.board({}, 'talk', '2027-04-09').n, 89);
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
