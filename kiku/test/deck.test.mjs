// 单词本：存、删、复习，只算的那一半；和对话页怎么把一句画出来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays } from '../core.js';
import * as D from '../deck.js';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const day = (n) => addDays('2027-01-01', n - 1); let n = 0;
const ev = (k, d, more) => ({ id: 'd' + ++n, at: Date.parse(day(d)) + n, day: day(d), k, ...more }), word = (w, d = 1, more = {}) => ev('word', d, { w, r: 'よみ', zh: '意思', ...more }), ans = (w, d, ok) => ev('quiz', d, { p: 'word', w, n: ok ? 1 : 0 });
const one = (es, w = '話す') => D.deck(es).get('word|' + w);
test('存一个，当天就能复习；同一个再存是改，复习到哪儿不变；删了就没了，再存从头来', () => {
  const a = [word('話す')]; assert.equal(D.due(D.deck(a), 'word', day(1)).length, 1); const b = [...a, ans('話す', 1, 1), word('話す', 2, { zh: '说话' })]; assert.deepEqual([one(b).zh, one(b).box, one(b).due], ['说话', 1, day(2)]);
  const c = [...b, ev('gone', 3, { p: 'word', w: '話す' })]; assert.equal(one(c), undefined); assert.equal(one([...c, word('話す', 4)]).box, 0);
});
test('记得，越隔越久；忘了，从头来，当天还在；没到日子的，记得也不往后推', () => {
  const es = [word('話す')]; let d = 1; for (const g of D.GAP.slice(1)) { es.push(ans('話す', d, 1)); assert.equal(one(es).due, day(d + g)); es.push(ans('話す', d, 1)); assert.equal(one(es).due, day(d + g), '同一天再点一次，不多跳一格'); d += g; }
  es.push(ans('話す', d, 1)); assert.equal(one(es).box, D.GAP.length - 1, '到头了就停在最长的'); es.push(ans('話す', d, 0)); assert.deepEqual([one(es).box, one(es).due], [0, day(d)]); es.push(ans('話す', d, 1)); assert.equal(one(es).due, day(d + 1));
});
test('该复习的：等得久的先，忘过的先；单词、语法分开；下次哪天、几个', () => {
  const es = [word('a', 1), word('b', 1), word('c', 1), ev('gram', 1, { w: '〜ても', zh: '即使' }), ans('a', 1, 1), ans('b', 1, 1), ans('b', 2, 1)], d = D.deck(es); assert.deepEqual(D.due(d, 'word', day(2)).map((x) => x.w), ['c', 'a']); assert.deepEqual(D.due(d, 'gram', day(1)).map((x) => x.w), ['〜ても']);
  assert.deepEqual(D.later(d, 'word', day(3)), { day: day(4), n: 1, in: 1 }); assert.equal(D.later(d, 'gram', day(1)), null); assert.deepEqual(D.list(d, 'word').map((x) => x.w), ['c', 'b', 'a'], '新存的在前');
});
test('几台设备的记录先到后到，算出来一样', () => { const es = [word('話す'), ans('話す', 1, 1), ans('話す', 2, 0), ans('話す', 2, 1), word('食べる', 2)]; assert.deepEqual([...D.deck([...es].reverse())].sort(), [...D.deck(es)].sort()); });
test('搜词：写汉字、假名、中文都找得到；没有的不硬给', () => {
  const dict = JSON.parse(readFileSync(new URL('../data/dict.json', import.meta.url))); for (const [w, r, zh] of dict) assert.ok(w && r && zh, w); assert.equal(new Set(dict.map((x) => x[0])).size, dict.length);
  for (const [q, w] of [['話す', '話す'], ['はなす', '話す'], ['ハナス', '話す'], ['房租', '家賃'], ['搬家', '引っ越す'], ['たべる', '食べる'], ['紧张', '緊張']]) assert.ok(D.look(dict, q).slice(0, 3).some((x) => x[0] === w), `${q} → ${D.look(dict, q).slice(0, 3)}`); assert.deepEqual(D.look(dict, 'zzz'), []); assert.deepEqual(D.look(dict, ' '), []);
  assert.deepEqual(['おく 放', 'まどぎわ 窗边', 'なおす 修好', 'ぜんぜん 不认识的意思'].map((x) => D.kanji(dict, ...x.split(' '))), ['置く', '窓際', '直す', '']);
});
test('对话：改好的整句单独一块，能听；汉字带读音；别人写的尖括号不会变成网页', async () => {
  const L = await import('../talk.js'), h = L.body('**今日（きょう）は寒（さむ）いです。** 全对\n\n意思：今天冷。\n<img src=x onerror=1>\n「**は**」念 wa'); assert.match(h, /<div class="fix"><p lang="ja"><ruby>今日<rt>きょう<\/rt><\/ruby>は<ruby>寒<rt>さむ<\/rt><\/ruby>いです。<\/p><button[^>]*data-t="今日（きょう）は寒（さむ）いです。"/);
  assert.match(h, /<p>全对<\/p><p>意思：今天冷。<\/p>/); assert.ok(!h.includes('<img')); assert.match(h, /「<b>は<\/b>」念 wa/); assert.equal((h.match(/class="fix"/g) || []).length, 1);
});
