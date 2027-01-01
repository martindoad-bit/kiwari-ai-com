// 阅读和听力是两条线：记了阅读，听力的下一篇、重听、难度、篇数、用时、虚线，一个都不动。还有阅读自己：接着读哪一集、书架怎么挑、段落、生词、手机里该存什么
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => { box.set(k, v); }, removeItem: (k) => { box.delete(k); } };
globalThis.Audio = class { setAttribute() {} addEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }; // read.js 带着 player.js
const C = await import('../core.js'), R = await import('../read.js');
const json = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')), { pieces } = json('pieces.json'), { books } = json('books.json'), eps = books.flatMap((b) => b.eps);
const day = (n) => C.addDays(C.PLAN.start, n);
/** 每次都一样的假随机 */
const dice = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
test('一份听力记录，掺进阅读的记录：听力和对话的数、下一篇、重听、难度，一模一样', () => {
  for (let s = 1; s <= 60; s++) {
    const r = dice(s), of = (xs) => xs[Math.floor(r() * xs.length)], hear = [], read = [], days = 1 + Math.floor(r() * 12);
    for (let d = 0; d < days; d++) for (let k = 0; k < 12; k++) {
      const at = Date.parse(day(d) + 'T09:00:00Z') + k * 6e5, e = { id: `${s}-${d}-${k}`, at, day: day(d) };
      if (r() < .4) { const x = of(eps); read.push({ ...e, k: 'read', p: x.id, n: x.chars }); continue; }
      const p = of(pieces), hard = p.lines.map((_, i) => i).filter(() => r() < .3), k2 = of(['done', 'done', 'blind', 'skip', 'back', 'sec', 'talk']); hear.push({ ...e, k: k2, ...(k2 === 'talk' ? { n: 5 } : { p: p.id }), ...(k2 === 'done' ? { hard, still: hard.slice(0, 1) } : k2 === 'sec' ? { n: 90 } : {}) });
    }
    const both = C.merge(hear, read); assert.equal(both.length, hear.length + read.length); const a = C.merge(hear), now = day(days - 1), last = a.filter((e) => e.k === 'done').pop()?.p;
    for (const f of [(ev) => C.next(pieces, ev)?.id, (ev) => C.next(pieces, ev, last)?.id, (ev) => C.again(pieces, ev, now).map((p) => p.id), (ev) => C.again(pieces, ev, day(days)).map((p) => p.id), (ev) => C.level(pieces, ev), (ev) => [...C.states(pieces, ev)], (ev) => C.unclear(pieces, ev), (ev) => last && C.verdict(pieces, ev, last)]) assert.deepEqual(f(both), f(a));
    const x = C.daily(a), y = C.daily(both); for (let d = 0; d < days; d++) for (const k of ['listen', 'talk', 'blind', 'sec']) assert.equal(y[day(d)]?.[k] || 0, x[day(d)]?.[k] || 0);
    for (const k of ['listen', 'talk']) assert.deepEqual(C.board(y, k, now), C.board(x, k, now));
  }
});
test('阅读的编号不在听力的篇里，读的时候也不会被当成哪一篇', () => { for (const e of eps) assert.ok(!pieces.some((p) => p.id === e.id)); });
const rd = (p, at, d = 0) => ({ id: p + at, at, day: day(d), k: 'read', p, n: 1 }), all = eps.map((e, i) => rd(e.id, 10 + i)), got = (x) => x && `${x.how} ${x.e.id}`, one = books.slice(0, 1);
const more = [...one, { id: 'b2', name: 'x', zh: 'x', cast: {}, eps: [{ ...eps[0], id: 'N1', ep: 1 }, { ...eps[1], id: 'N2', ep: 2 }] }];
test('接着读哪一集：往后走，补漏下的，换一本；全读过了，给最久没读的', () => {
  const go = (ev, place, bs = one) => got(R.pick(bs, ev, place));
  assert.equal(go([]), 'new R01'); assert.equal(go([rd('R01', 1)]), 'new R02'); assert.equal(go([rd('R03', 1), rd('R01', 2)]), 'new R02'); assert.equal(go([rd('R05', 1)]), 'new R06');
  assert.equal(go(all.filter((e) => e.p !== 'R04')), 'new R04', '最后一集读完了，回头补漏下的'); assert.equal(go(all), 'again R01'); assert.equal(go([...all, rd('R01', 99, 1)]), 'again R02'); assert.equal(go(all, null, more), 'new N1', '来了新书');
  assert.equal(go([rd('R01', 1)], { p: 'R04', i: 3, at: 5 }), 'mid R04'); assert.equal(go([rd('R04', 9)], { p: 'R04', i: 3, at: 5 }), 'new R05', '后来在别的设备上读完了'); assert.equal(go([], { p: 'R04', i: 0, at: 5 }), 'new R01', '只翻开看了一眼'); assert.equal(go([], { p: '没有了', i: 3, at: 5 }), 'new R01'); assert.equal(R.pick([], [], null), null);
});
test('读完以后的大按钮：下一集；最后一集的，补漏下的、换一本、回第 1 集，没有死路', () => {
  const go = (id, ev, bs = one) => got(R.after(bs, ev, id)); assert.equal(go('R01', []), 'next R02'); assert.equal(go('R06', all), 'next R07'); assert.equal(go('R07', all), 'first R01'); assert.equal(go('R07', all.filter((e) => e.p !== 'R04' && e.p !== 'R07')), 'new R04'); assert.equal(go('R07', all, more), 'book N1'); assert.equal(go('N2', [...all, rd('N1', 50)], more), 'first N1');
});
test('读过几次：同一天只算一次', () => { const m = R.past([rd('R01', 1), rd('R01', 2), rd('R01', 3, 1)]); assert.deepEqual(m.get('R01'), { n: 2, at: 3 }); });
test('书架：按题材、难度、读没读过挑；在读的在前，读完的在后，没读过的照目录的先后', () => {
  const B = (id, kind, level, n = 2) => ({ id, name: id, zh: id, kind, level, art: 'p-cafe', eps: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, ep: i + 1, name: 'x', zh: 'x', chars: 10 })) });
  const many = Array.from({ length: 100 }, (_, i) => B('b' + i, ['悬疑', '商战', '爱情', '搞笑'][i % 4], 1 + (i % 5))), was = R.past([rd('b9-1', 5), rd('b9-2', 6), rd('b40-1', 7), rd('b41-1', 9), rd('b7-1', 1), rd('b7-2', 2)]), ids = (f) => R.shelf(many, was, f).map((b) => b.id);
  const all = ids({}); assert.equal(all.length, 100); assert.deepEqual(all.slice(0, 4), ['b41', 'b40', 'b0', 'b1']); assert.deepEqual(all.slice(-2), ['b9', 'b7']);
  assert.deepEqual(ids({ how: 'ok' }), ['b9', 'b7']); assert.deepEqual(ids({ how: 'on' }), ['b41', 'b40']); assert.equal(ids({ how: 'new' }).length, 96); assert.ok(R.shelf(many, was, { kind: '爱情', level: '3' }).every((b) => b.kind === '爱情' && b.level === 3)); assert.equal(ids({ kind: '爱情', level: '3' }).length, 5);
  assert.deepEqual(many.map((b) => b.id), Array.from({ length: 100 }, (_, i) => 'b' + i), '挑的时候不动目录'); assert.deepEqual(R.stage(many[40], was), { k: 1, how: 'on', at: 7 });
});
test('分段：p 是 1 另起一段，2 隔开一场，没有就接着上一句', () => {
  assert.deepEqual(R.paras([{}, {}, { p: 1 }, { p: 2 }, {}]), [{ gap: false, xs: [0, 1] }, { gap: false, xs: [2] }, { gap: true, xs: [3, 4] }]); assert.deepEqual(R.paras([{ p: 2 }]), [{ gap: false, xs: [0] }]);
});
test('生词：变了形也认得，长得像的不认', () => {
  const on = (w, t) => R.spots([[w, '']], t).map((s) => t.slice(s.a, s.b)).join('|');
  for (const [w, t, x] of [['まどぎわ', 'まどぎわの せき', 'まどぎわ'], ['おく', 'せきに おきました。', 'おきました'], ['だす', 'おつりを だして、', 'だして'], ['うる', '「うりません。」', 'うりません'], ['おくれる', 'おくれて きました。', 'おくれて'], ['にがい', 'にがかったです。', 'にがかった'], ['まって います', 'まって いました。', 'まって いました'], ['ひみつ', 'ひみつです。', 'ひみつ']]) assert.equal(on(w, t), x, w);
  for (const [w, t] of [['うる', 'うれしいです。'], ['わたす', 'わたしは いきます。'], ['わたす', 'わたしたちは'], ['あな', 'あなたです。'], ['きる', 'モモが きました。'], ['ふる', 'ふるい ちず'], ['つく', 'つくって います。'], ['いし', 'いしゃです。']]) assert.equal(on(w, t), '', `${w} 不在「${t}」里`);
});
test('手机里该存什么：正在读的那本和接下来那一本，录音名字以正文里写的为准', async () => {
  const keep = globalThis.setInterval, body = { id: 'R2', cast: { a: 'f-you' }, eps: books[1].eps.map((e, i) => ({ id: e.id, art: 'p-cafe', ...(i === 4 ? { rec: e.id + 'b' } : {}), lines: [{ kana: 'x' }] })) }; globalThis.setInterval = () => 0; globalThis.fetch = async () => ({ json: async () => ({ kinds: [], books }) });
  let ev = []; R.link({ events: () => ev, today: () => day(0), text: async () => body, saved: new Set(), known: () => true, pic: () => '', ic: () => '' }); globalThis.setInterval = keep;
  assert.deepEqual(R.wants(), { texts: [], audio: [], arts: [] }, '目录还没到'); assert.equal(await R.load(), true); assert.equal(await R.load(), false, '没有新的');
  assert.deepEqual(R.wants().texts, [books[0].id, books[1].id]); ev = [...books[0].eps.map((e, i) => rd(e.id, 1 + i)), rd(books[1].eps[0].id, 50)];
  let w = R.wants(); assert.deepEqual(w.texts, [books[1].id, books[2].id]); assert.equal(w.audio[0], books[1].eps[1].id, '接着读的那一集最先'); assert.equal(w.audio.length, books[1].eps.length + books[2].eps.length); for (const b of books) assert.ok(w.arts.includes(b.art), '每本的封面都要');
  await R.body('R2'); w = R.wants(); const at = books[1].eps[4].id; assert.ok(w.audio.includes(at + 'b') && !w.audio.includes(at), '录音换过名字的，要新的'); assert.ok(w.arts.includes('f-you'));
});
