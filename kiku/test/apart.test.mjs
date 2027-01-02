// 阅读和听力是两条线：记了阅读，听力的下一篇、重听、难度、篇数、用时、虚线，一个都不动。还有阅读自己：接着读哪一集、每一集各记各的、书架怎么挑、段落、生词、手机里该存什么
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => { box.set(k, v); }, removeItem: (k) => { box.delete(k); } };
box.set('kiku.session', JSON.stringify({ user: 'bobodao001', token: 'a'.repeat(64) }));
globalThis.Audio = class { setAttribute() {} addEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }; // read.js 带着 player.js
const C = await import('../core.js'), R = await import('../read.js');
const json = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')), { pieces } = json('pieces.json'), { books } = json('books.json'), eps = books.flatMap((b) => b.eps);
const day = (n) => C.addDays(C.PLAN.start, n);
/** 每次都一样的假随机 */
const dice = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const goal = C.goals([], '2027-01-01', C.FIRST);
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
    for (const k of ['listen', 'talk']) assert.deepEqual(C.board(y, k, now, goal[k]), C.board(x, k, now, goal[k]));
  }
});
test('阅读的编号不在听力的篇里，读的时候也不会被当成哪一篇', () => { for (const e of eps) assert.ok(!pieces.some((p) => p.id === e.id)); });
const rd = (p, at, d = 0) => ({ id: p + at, at, day: day(d), k: 'read', p, n: 1 }), all = eps.map((e, i) => rd(e.id, 10 + i)), got = (x) => x && `${x.how} ${x.e.id}`, one = books.slice(0, 1);
const more = [...one, { id: 'b2', name: 'x', zh: 'x', cast: {}, eps: [{ ...eps[0], id: 'N1', ep: 1 }, { ...eps[1], id: 'N2', ep: 2 }] }];
test('接着读哪一集：往后走，补漏下的，换一本；全读过了，给最久没读的', () => {
  const go = (ev, place, bs = one) => got(R.pick(bs, ev, place));
  assert.equal(go([]), 'new R01'); assert.equal(go([rd('R01', 1)]), 'new R02'); assert.equal(go([rd('R03', 1), rd('R01', 2)]), 'new R02'); assert.equal(go([rd('R05', 1)]), 'new R06');
  assert.equal(go(all.filter((e) => e.p !== 'R04')), 'new R04', '最后一集读完了，回头补漏下的'); assert.equal(go(all), 'again R01'); assert.equal(go([...all, rd('R01', 99, 1)]), 'again R02'); assert.equal(go(all, {}, more), 'new N1', '来了新书');
  assert.equal(go([rd('R01', 1)], { 'R04': { i: 3, at: 5 } }), 'mid R04'); assert.equal(go([rd('R04', 9)], { 'R04': { i: 3, at: 5 } }), 'new R05', '后来在别的设备上读完了'); assert.equal(go([], { 'R04': { i: 0, at: 5 } }), 'new R01', '只翻开看了一眼'); assert.equal(go([], { '没有了': { i: 3, at: 5 } }), 'new R01'); assert.equal(R.pick([], [], null), null);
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
  assert.deepEqual(R.paras([{}, {}, { p: 1 }, { p: 2 }, {}]), [{ gap: false, run: false, xs: [0, 1] }, { gap: false, run: false, xs: [2] }, { gap: true, run: false, xs: [3, 4] }]); assert.deepEqual(R.paras([{ p: 2 }]), [{ gap: false, run: false, xs: [0] }]);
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
test('没有录音的书：字和图照样要，录音一条也不要；别的书照旧', async () => {
  const keep = globalThis.setInterval, X = { ...books[1], id: 'X1', mute: true, eps: books[1].eps.map((e, i) => ({ ...e, id: 'X1-' + i })) }; globalThis.setInterval = () => 0; globalThis.fetch = async () => ({ json: async () => ({ kinds: [], books: [X, books[2]] }) }); R.link({ events: () => [rd('X1-0', 1)], today: () => day(0), text: async () => null, saved: new Set(), known: () => true, pic: () => '', ic: () => '' }); globalThis.setInterval = keep; await R.load();
  const w = R.wants(); assert.deepEqual(w.texts, ['X1', books[2].id]); assert.deepEqual(w.audio, books[2].eps.map((e) => e.id)); assert.ok(w.arts.includes(X.art));
});
/** 几本书交错着读。read 读完一集，at 读到一半 */
const [A, B, D, F] = books.filter((b) => !b.mute).slice(1, 5), id = (b, n) => b.eps[n - 1].id, done = (b, ns, t) => ns.map((n, i) => rd(id(b, n), t + i)), at = (b, n, t, i = 8) => ({ [id(b, n)]: { i, ms: 0, at: t } });
test('每一集各记各的：去别的书滑一点、翻回前面看一眼，都不顶掉读到一半的那一集', () => {
  const ev = done(A, [1], 10), mid = at(A, 2, 20), here = (pl, e = ev) => got(R.pick([A], e, pl));
  assert.equal(here(mid), `mid ${id(A, 2)}`); assert.equal(here({ ...mid, ...at(B, 1, 30, 2) }), `mid ${id(A, 2)}`, '去别的书滑了一点'); assert.equal(got(R.pick(books, ev, { ...mid, ...at(B, 1, 30, 2) })), `mid ${id(B, 1)}`, '大按钮跟着最近的一本'); assert.equal(got(R.pick(books, ev, { ...at(B, 1, 30, 2), ...at(A, 2, 40) })), `mid ${id(A, 2)}`, '回来又读了几句');
  assert.equal(here({ ...mid, ...at(A, 1, 30, 5) }), `mid ${id(A, 2)}`, '翻回读过的第 1 集看一眼'); assert.equal(here(mid, [...ev, ...done(A, [1], 50)]), `mid ${id(A, 2)}`, '把第 1 集又读完一遍'); assert.equal(here({ ...mid, ...at(A, 5, 30, 0) }), `mid ${id(A, 2)}`, '只翻开第 5 集看了一眼'); assert.equal(here({ ...mid, ...at(A, 5, 30) }), `mid ${id(A, 5)}`, '跳到第 5 集读起来了');
  assert.equal(here(mid, [...ev, ...done(A, [3], 50)]), `new ${id(A, 4)}`, '跳过去读完了第 3 集，往后走'); assert.equal(here(mid, [...ev, ...done(A, A.eps.map((e) => e.ep).filter((n) => n !== 2), 50)]), `mid ${id(A, 2)}`, '后面没有了，回头补那半集'); assert.equal(R.stage(A, R.past([]), at(A, 1, 5)).how, 'on', '只读了半集也算在读'); assert.equal(R.stage(A, R.past([]), at(A, 1, 5, 0)).how, 'new', '只翻开看了一眼不算');
});
test('大按钮永远是在读的里面最近的那一本：重读一集读完的书，不把在读的挤下去', () => {
  const all = (b, t) => done(b, b.eps.map((e) => e.ep), t), ev = [...all(D, 100), ...done(A, [1, 2], 200), ...done(B, [1], 300)], now = (e, pl) => R.pick(books, e, pl);
  assert.equal(got(now(ev)), `new ${id(B, 2)}`); assert.equal(got(now([...ev, ...done(D, [3], 400)])), `new ${id(B, 2)}`, '重读完一集'); assert.equal(got(now(ev, at(D, 4, 500))), `new ${id(B, 2)}`, '重读到一半'); assert.deepEqual(R.shelf(books, R.past([...ev, ...done(D, [3], 400)])).slice(0, 2), [B, A], '书架上在读的两本还在最前'); assert.equal(got(now([...ev, ...done(A, [3], 450)])), `new ${id(A, 4)}`);
  assert.equal(got(R.pick([D, F], all(D, 100), at(D, 4, 500))), `mid ${id(D, 4)}`, '没有在读的，刚才在重读'); assert.equal(got(R.pick([D, F], all(D, 100))), `new ${id(F, 1)}`, '都没有，才给没翻开过的');
  const last = D.eps.at(-1).id; assert.equal(got(R.after(books, ev, last)), `book ${id(B, 2)}`, '读完一本，下一本先给在读的'); assert.equal(got(R.after([D, F], ev, last)), `book ${id(F, 1)}`);
});
test('分几部的书：读完一部，大按钮先给下一部，别的书读到一半也一样；下一部翻开过了，照原来的规矩', async () => {
  const T = (i, after) => ({ ...A, id: 'T' + i, after, eps: A.eps.map((e) => ({ ...e, id: `T${i}-${e.ep}` })) }), t1 = T(1), t2 = T(2, 'T1'), bs = [B, D, t1, F, t2], all = (b, t) => done(b, b.eps.map((e) => e.ep), t), ev = [...done(B, [1], 50), ...all(t1, 100)], last = t1.eps.at(-1).id;
  assert.equal(got(R.after(bs, ev, last)), 'book T2-1'); assert.equal(got(R.pick(bs, ev)), 'new T2-1', '首页也是'); assert.equal(got(R.after(bs, [...done(B, [1], 50), ...all(t1, 100).slice(0, -1)], t1.eps.at(-2).id)), `next ${last}`, '还没读完，就是下一集');
  assert.equal(got(R.pick(bs, [...ev, ...done(B, [2], 300)])), `new ${id(B, 3)}`, '后来又去读别的了'); assert.equal(got(R.after(bs, [...ev, ...done(t2, [1], 200), ...done(B, [2], 300)], last)), `book ${id(B, 3)}`, '下一部已经开了头，照最近在读的'); assert.equal(got(R.after(bs, [...ev, ...all(t2, 200)], t2.eps.at(-1).id)), `book ${id(B, 2)}`, '后面没有了');
  const keep = globalThis.setInterval; globalThis.setInterval = () => 0; globalThis.fetch = async () => ({ json: async () => ({ kinds: [], books: bs }) }); R.link({ events: () => done(t1, [1], 50), today: () => day(0), text: async () => null, saved: new Set(), known: () => true, pic: () => '', ic: () => '' }); globalThis.setInterval = keep; box.delete('kiku.places'); await R.load(); assert.deepEqual(R.wants().texts, ['T1', 'T2'], '在读第一部，下一部先存进手机');
});
test('开了头、没读完的书都留在手机里，最近的 5 本；今天重读过的也算；再加接下来那一本', async () => {
  const keep = globalThis.setInterval, t = (d, h = 12) => Date.parse(`${day(d)}T${String(h).padStart(2, '0')}:00:00Z`), bs = [...books, ...Array.from({ length: 6 }, (_, i) => ({ ...A, id: 'X' + i, eps: A.eps.map((e) => ({ ...e, id: `X${i}-${e.ep}` })) }))], x = bs.slice(-6);
  let ev = [], now = day(3); globalThis.setInterval = () => 0; globalThis.fetch = async () => ({ json: async () => ({ kinds: [], books: bs }) }); R.link({ events: () => ev, today: () => now, text: async () => null, saved: new Set(), known: () => true, pic: () => '', ic: () => '' }); globalThis.setInterval = keep; await R.load();
  const one = (b, n, ms) => ({ id: id(b, n) + ms, at: ms, day: day(0), k: 'read', p: id(b, n), n: 1 }), want = (pl = {}) => { box.set('kiku.places', JSON.stringify(pl)); return R.wants(); };
  ev = [one(A, 1, t(0, 1)), one(B, 1, t(0, 2)), one(D, 1, t(0, 3)), one(D, 2, t(0, 4))]; let w = want(); assert.deepEqual(w.texts.slice(0, 3), [D.id, B.id, A.id], '换一本读了两集，前面两本还在'); assert.equal(w.texts.length, 4); assert.equal(w.texts[3], bs[0].id, '接下来那一本'); for (const b of [A, B, D]) assert.ok(b.eps.every((e) => w.audio.some((n) => n.startsWith(e.id))), '整本都要'); assert.equal(w.audio[0], id(D, 3), '接着读的那一集最先');
  assert.ok(want(at(F, 1, t(1))).texts.includes(F.id), '只读了半集也算开了头'); ev = [...ev, ...x.map((b, i) => one(b, 1, t(1, i)))]; w = want(); assert.deepEqual(w.texts.slice(0, 5), x.map((b) => b.id).reverse().slice(0, 5), '最近的 5 本'); assert.equal(w.texts.length, 6);
  ev = [...D.eps.map((e, i) => one(D, e.ep, t(0) + i)), one(A, 1, t(0, 20))]; assert.ok(!want().texts.includes(D.id), '读完的书不留'); ev.push(one(D, 2, t(3))); assert.deepEqual(want().texts.slice(0, 2), [A.id, D.id], '今天重读过的留着'); now = day(4); assert.ok(!want().texts.includes(D.id), '过了今天就不留');
  box.delete('kiku.places'); box.set('kiku.reading', JSON.stringify({ p: id(F, 2), i: 6, ms: 1, at: t(3) })); ev = []; assert.equal(R.wants().texts[0], F.id, '旧版只记了一个地方，接得过来');
});
test('一个人连着说，正文里是一对引号到底；点一句、配音用的还是一句一对', () => {
  const L = (who, kana, p) => ({ who, kana, ruby: kana, zh: kana.replace('「', '“').replace('」', '”'), ...(p ? { p } : {}) }), ls = [L('a', '「あ。」'), L('a', '「い。」'), L('a', '「う。」', 1), L('b', '「え。」', 1), L('b', '「お。」', 2), L(undefined, '「か」と')], x = ls.map((_, i) => R.told(ls, i));
  assert.deepEqual(x.map((l) => l.kana), ['「あ。', 'い。', 'う。」', '「え。」', '「お。」', '「か」と']); assert.deepEqual(x.slice(0, 3).map((l) => l.zh), ['“あ。', 'い。', 'う。”']); assert.equal(ls[1].kana, '「い。」', '内容不动'); assert.deepEqual(R.paras(ls).map((p) => p.run), [false, true, false, false]);
  for (const b of books) { const eps = json(`books/${b.id}.json`).eps; for (const e of eps) { const t = e.lines.map((_, i) => R.told(e.lines, i)), n = (k, c) => t.reduce((m, l) => m + l[k].split(c).length - 1, 0); for (const k of ['kana', 'ruby']) assert.equal(n(k, '「'), n(k, '」'), `${e.id} 的引号一对一对`); } }
});
test('前面几集教过的词，后面点开也查得到；字不一样的不算', () => {
  const ep = (i, words, ...ls) => ({ id: 'e' + i, words, lines: ls.map(([kana, ruby]) => ({ kana, ruby })) }), eps = [ep(1, [['おく', '里头']], ['おくの へや', '{奥|おく}の\u200b{部屋|へや}']), ep(2, [['りょかん', '旅馆']], ['りょかんです。', '{旅館|りょかん}です。']), ep(3, [['へや', '房间']], ['りょかんの おくの へや', '{旅館|りょかん}の\u200b{奥|おく}の\u200b{部屋|へや}'], ['ここに おきます。', 'ここに\u200b{置|お}きます。'])];
  const say = (i, n) => R.gloss(R.bank(eps, 'e' + i), eps[i - 1].lines[n]).map((w) => w[0]); assert.deepEqual(say(3, 0), ['りょかん', 'おく', 'へや']); assert.deepEqual(say(3, 1), [], '「置きます」不是「奥」'); assert.deepEqual(say(1, 0), ['おく'], '后面才教的不提前说');
});
