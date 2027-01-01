// 阅读和听力是两条线：记了阅读，听力的下一篇、重听、难度、篇数、用时、虚线，一个都不动。还有阅读自己：接着读哪一集
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.Audio = class { setAttribute() {} addEventListener() {} }; globalThis.addEventListener = () => {}; // read.js 带着 player.js
const C = await import('../core.js'), R = await import('../read.js');
const json = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')), { pieces } = json('pieces.json'), { books } = json('read.json'), eps = books.flatMap((b) => b.eps);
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
