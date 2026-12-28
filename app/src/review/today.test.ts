import { expect, it } from 'vitest';
import { addNote, dayNo, toggleLater } from '../engine';
import { addBare } from '../pages/ReviewOwn';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { cameDue, isPlain } from './cards';
import { homeHint } from './home';
import { answer, askKey, clipKey, groupOf, knowsLine, lineKey, lost, mute, replyKey, todayKeys, todayOf, turnKey } from './index';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, pace = 'normal' as const;
const pick = (ok: boolean, v = 0, kind: 'intent' | 'yes' = 'intent') => ({ ok, how: 'pick' as const, kind, v, pace }), say = (ok: boolean, how: 'pick' | 'self' = 'pick', ja = '大丈夫です。') => ({ ok, how, kind: 'say' as const, ja, pace }), Q = askKey('1.1-Q1');
/** 到了日子的都答一遍 */
const all = (l: Learn, d: number, ok = true) => groupOf(l, on(d)).reduce((s, k) => answer(s, k, k[0] === 'c' ? { ok, how: 'self', kind: 'talk', pace } : pick(ok, 5), on(d)), l);

it('一样都没有；都点了不再复习的，也是没有', () => {
  expect(todayOf(emptyLearn(), NOW)).toEqual({ state: 'none', n: 0, lines: 0, talk: false }); expect(todayOf(mute(lost(emptyLearn(), '1.1-01', 0, NOW), Q, NOW), on(1))).toEqual({ state: 'none', n: 0, lines: 0, talk: false });
});
it('今天才放进来的，明天复习；明天到了日子，写这一组几张；答完了，写下次哪天', () => {
  const l = lost(lost(emptyLearn(), '1.1-01', 0, NOW), '2.1-02', 0, NOW); expect(todayOf(l, NOW)).toEqual({ state: 'later', n: 0, lines: 0, talk: false, next: 1 }); expect(groupOf(l, on(1))).toHaveLength(3); expect(todayOf(l, on(1))).toEqual({ state: 'due', n: 3, lines: 2, talk: true }); // 两句，加最后一段接话
  const done = all(l, 1); expect(todayOf(done, on(1))).toEqual({ state: 'done', n: 0, lines: 0, talk: false, next: Math.min(...Object.values(done.cards).map((c) => c.due)) - dayNo(on(1)) });
  // 答错了的也算答完，明天再来
  expect(todayOf(all(l, 1, false), on(1))).toMatchObject({ state: 'done', next: expect.any(Number) as number });
  // 做了一半：还有到日子的
  expect(todayOf(answer(l, Q, pick(true, 5), on(1)), on(1))).toEqual({ state: 'due', n: 2, lines: 1, talk: true }); // 剩一句，加接话
});
/** 十二件事，各没听懂一句 */
const dozen = () => ['1.1', '1.2', '2.1', '2.2', '2.3', '3.1', '3.2', '4.1', '4.2', '4.3', '5.1', '5.2'].reduce((l, u) => lost(l, `${u}-01`, 0, NOW), emptyLearn());
it('今天的复习就是一组：到日子的比 8 张多，做完 8 张就是完成了；剩下的「再来一组」拿得到，不拿就明天', () => {
  let l = dozen(); for (const u of ['1.1', '1.2', '2.1', '2.2', '2.3', '3.1', '3.2', '4.1']) l = lost(l, `${u}-02`, 0, NOW); const ks = Object.keys(l.cards).filter((k) => l.cards[k].due <= dayNo(on(1))); expect(ks.length).toBeGreaterThan(15); expect(todayOf(l, on(1))).toEqual({ state: 'due', n: 8, lines: 7, talk: true });
  for (const ok of [true, false]) { const once = all(l, 1, ok); expect(todayOf(once, on(1)), String(ok)).toEqual({ state: 'done', n: 0, lines: 0, talk: false, next: 1 }); const more = groupOf(once, on(1), true); expect(more.filter((k) => ks.includes(k) && !once.cards[k].tried.some((t) => t.day === dayNo(on(1)))).length).toBeGreaterThan(3); expect(todayOf(once, on(2))).toMatchObject({ state: 'due', n: 8 }); }
});
it('做了 3 张就走的，写还剩 5 句；一张一张做，一张一张少；只剩陪着的那段接话，就算完成', () => {
  let l = dozen(); const g = groupOf(l, on(1)), left: number[] = []; expect(g).toHaveLength(8); for (const k of g) { l = answer(l, k, k[0] === 'c' ? { ok: true, how: 'self', kind: 'talk', pace } : pick(true, 5), on(1)); left.push(todayOf(l, on(1)).n); }
  expect(left).toEqual([7, 6, 5, 4, 3, 2, 0, 0]); expect(todayOf(l, on(1)).state).toBe('done');
});
it('句子几句、有没有最后那段对话，分开给：走过对话了、没有对话可接的，只有句子；只有他收藏的那段到了日子，只有对话；n 还是两样加起来', () => {
  const split = (l: Learn, d: number) => { const { n, lines, talk } = todayOf(l, on(d)), g = todayKeys(l, on(d)); expect([lines, talk, n]).toEqual([g.filter((k) => k[0] !== 'c').length, g.some((k) => k[0] === 'c'), lines + Number(talk)]); return [lines, talk]; };
  const l = lost(lost(emptyLearn(), '1.1-01', 0, NOW), '2.1-02', 0, NOW), c = groupOf(l, on(1)).at(-1)!; expect(split(l, 1)).toEqual([2, true]); expect(split(answer(l, c, { ok: true, how: 'self', kind: 'talk', pace }, on(1)), 1)).toEqual([2, false]);
  // 自己加的一句，不在哪段对话里：没有对话可接
  const own: Omit<Note, 'at' | 'again'> = { id: 'l:自己', kind: 'line', ja: 'お先に。', zh: '', own: true, from: { clip: '', line: 0, ja: 'お先に。', zh: '', recording: '' } }; expect(split(addNote(emptyLearn(), own, NOW), 1)).toEqual([1, false]);
  const kept = toggleLater(emptyLearn(), '1.1-02', NOW); expect(split(kept, 1)).toEqual([0, true]); expect(split(emptyLearn(), 1)).toEqual([0, false]);
});
/** 几件事，各没听懂好多句 */
const heap = (us: string[], l = emptyLearn()) => us.reduce((s, u) => Array.from({ length: 27 }, (_, i) => i).reduce((x, i) => lost(x, `${u}-0${1 + Math.floor(i / 3)}`, (i % 3) * 2, NOW), s), l);
const word = (i: number, u: string): Omit<Note, 'at' | 'again'> => ({ id: `w:${i}`, kind: 'word', ja: `w${i}`, zh: '', from: { clip: `${u}-01`, line: 0, ja: '', zh: '', recording: 'a.mp3' } });
const words = (us: string[], l = emptyLearn()) => us.reduce((s, u, i) => addNote(s, word(i, u), NOW + i), l), drills = (l: Learn) => ['1.1', '1.2', '2.1', '2.2', '3.2', '4.3'].reduce((s, u) => answer(s, askKey(`${u}-Q2`), pick(false), NOW), l), US = ['1.1', '1.2', '2.1', '2.2', '3.1', '3.2', '4.1', '4.2', '4.3', '5.1'];
const old = (l: Learn) => ['4.3', '5.1', '5.2'].reduce((s, u) => answer(s, askKey(`${u}-Q1`), pick(true), on(-3)), l);
it('份额连今天答过的一起数：做完一组就是完成了；做到一半，剩下的只少不多', () => {
  const cases: [string, Learn, number?][] = [['两件事', heap(['1.1', '2.1']), 8], ['三件事', heap(['1.1', '2.1', '3.2']), 8], ['一件事', heap(['1.1']), 8], ['一件多一件少', lost(heap(['1.1']), '2.1-01', 0, NOW)], ['都是词', words(US)], ['词和句子', words(US, heap(['1.1', '2.1']))], ['练错的多', drills(lost(emptyLearn(), '3.1-01', 0, NOW))], ['只有一句，借几张', old(lost(emptyLearn(), '1.1-01', 0, NOW))], ['十二件事', dozen()]];
  for (const [name, start, size] of cases) for (const ok of [true, false]) {
    let l = start; const g = groupOf(l, on(1)); if (size) expect(g, name).toHaveLength(size); expect(todayKeys(l, on(1)), name).toEqual(g);
    g.forEach((k, i) => {
      l = answer(l, k, k[0] === 'c' ? { ok, how: 'self', kind: 'talk', pace } : k.startsWith('n:w') ? { ok, how: 'pick', kind: 'word', pace } : pick(ok, 5), on(1));
      const left = todayKeys(l, on(1)), t = todayOf(l, on(1)), at = `${name} ${ok} ${i}`; expect(left.length, at).toBeLessThanOrEqual(g.length - 1 - i); expect(left.length, at).toBeGreaterThanOrEqual(g.length - 3 - i); expect(t.n, at).toBe(left.length); expect(t.state, at).toBe(left.length ? 'due' : 'done'); expect(left.some((x) => g.slice(0, i + 1).includes(x)), at).toBe(false);
    });
    expect(todayOf(l, on(1)).state, name).toBe('done'); expect(groupOf(l, on(1), true).length, name).toBeGreaterThan(0);
  }
});
it('todayKeys：没到日子的、一样都没有的，是空的；照着它一路做完，正好一组', () => {
  expect(todayKeys(emptyLearn(), NOW)).toEqual([]); expect(todayKeys(dozen(), NOW)).toEqual([]);
  let l = dozen(), n = 0; for (let k = todayKeys(l, on(1))[0]; k; k = todayKeys(l, on(1))[0]) { l = answer(l, k, pick(true, 5), on(1)); n++; } expect(n).toBe(7); expect(todayOf(l, on(1)).state).toBe('done');
});
it('一组里听的、换不出样子的只来两张（上次按了「没听懂」的另算）：剩下的只有它们，就是完成了，不再写「今天 2 句」；明天才来', () => {
  const plain = ['1.2-01', '3.1-01', '5.1-01', '5.2-01'], kept = (c: string): Omit<Note, 'at' | 'again'> => ({ id: `l:${c}/0`, kind: 'line', ja: `${c} の一言`, zh: '', from: { clip: c, line: 0, ja: `${c} の一言`, zh: '', recording: 'a.mp3' } }), l = ['1.1', '2.1', '2.2', '3.2'].map((u) => `${u}-01`).reduce((s, c) => lost(s, c, 0, NOW), plain.reduce((s, c) => addNote(s, kept(c), NOW), emptyLearn())), g = groupOf(l, on(1)), ps = plain.map((c) => `n:l:${c}/0`); expect(ps.every((k) => isPlain(l, k))).toBe(true);
  expect([g.length, g.filter((k) => ps.includes(k)).length]).toEqual([7, 2]); expect(todayOf(l, on(1))).toEqual({ state: 'due', n: 7, lines: 6, talk: true });
  const done = all(l, 1); expect(groupOf(done, on(1)).filter((k) => ps.includes(k))).toHaveLength(2); expect(todayOf(done, on(1))).toEqual({ state: 'done', n: 0, lines: 0, talk: false, next: 1 }); expect(todayOf(done, on(2)).state).toBe('due'); expect(groupOf(done, on(1), true)).toEqual(expect.arrayContaining(ps.filter((k) => !g.includes(k))));
});
it('练一练里答过的、又按了没听懂的，不算进今天这一组', () => {
  let l = dozen(); l = answer(l, askKey('1.3-Q1'), pick(true), NOW); // 三天后才到日子
  const did = lost(answer(answer(l, askKey('1.3-Q1'), pick(true, 1), on(1)), askKey('4.4-Q1'), pick(true), on(1)), '1.3-02', 0, on(1)); expect(todayOf(did, on(1))).toEqual({ state: 'due', n: 8, lines: 7, talk: true });
});
it('昨天没过的，今天在复习里过了、又没过，都认得出；连着三天没过要歇三天的，没到日子就练，不算', () => {
  const l = answer(emptyLearn(), Q, pick(false), NOW), day = (d: number) => dayNo(on(d)); expect([true, false].map((ok) => cameDue(answer(l, Q, pick(ok, 1), on(1)), Q, day(1)))).toEqual([true, true]);
  const two = answer(l, Q, pick(false, 1), on(1)); expect(two.cards[Q].due).toBe(day(2)); expect([true, false].map((ok) => cameDue(answer(two, Q, pick(ok, 2), on(2)), Q, day(2)))).toEqual([true, true]);
  const three = answer(two, Q, pick(false, 2), on(2)); expect(three.cards[Q].due).toBe(day(5)); expect([3, 5].flatMap((d) => [true, false].map((ok) => cameDue(answer(three, Q, pick(ok, 3), on(d)), Q, day(d))))).toEqual([false, false, true, true]);
});
it('没到日子，只是听的时候答了一问、练一练练了几句：不说「今天的复习完成了」', () => {
  const l = answer(emptyLearn(), Q, pick(true), NOW); expect(todayOf(l, NOW)).toMatchObject({ state: 'later', next: 3 });
  expect(todayOf(answer(l, Q, { ...pick(true), at: '1.1-15/0' }, on(1)), on(1))).toEqual({ state: 'later', n: 0, lines: 0, talk: false, next: 2 }); expect(todayOf(answer(l, askKey('1.1-Q2'), pick(false), on(1)), on(1))).toMatchObject({ state: 'later', next: 1 });
  // 「换你说」选的，也不算复习过
  expect(todayOf(answer(l, turnKey('1.1-01', 1), say(true), on(1)), on(1)).state).toBe('later');
  // 又没听懂了一次：也不算
  expect(todayOf(answer(l, Q, pick(false), on(1)), on(1)).state).toBe('later');
});
it('没到日子，自己点「现在复习」练了：有接话、自己点「听懂了」的，算今天复习过', () => {
  const l = answer(emptyLearn(), Q, pick(true), NOW); expect(todayOf(answer(l, clipKey('1.1-01'), { ok: true, how: 'self', kind: 'talk', pace }, on(1)), on(1))).toMatchObject({ state: 'done', next: 2 });
});
it('隔了好多天才来、到了抽查那一关的，答完也是完成了', () => {
  let l = lost(emptyLearn(), '1.1-01', 0, NOW); for (const d of [1, 4, 11, 32, 92, 152]) { expect(todayOf(l, on(d)).state, String(d)).toBe('due'); l = all(l, d); expect(todayOf(l, on(d)).state, String(d)).toBe('done'); } expect(todayOf(all(l, 300), on(300)).state).toBe('done');
});
it('写着几天后，那天就真的有；前一天还没有', () => {
  let l = emptyLearn(); for (const [i, u] of ['1.1', '2.1', '5.2'].entries()) l = lost(l, `${u}-01`, 0, on(i)); for (let d = 1; d < 40; d++) { const t = todayOf(l, on(d)); if (t.state === 'due') { l = all(l, d, d % 3 !== 0); continue; } expect(t.next).toBeGreaterThan(0); expect(groupOf(l, on(d + t.next!)).length).toBeGreaterThan(0); for (let k = 1; k < t.next!; k++) expect(groupOf(l, on(d + k))).toEqual([]); }
});
it('「换你说」：以前哪天选对过、说出来过，这次盖住；今天才选对的、只选错过的，还是三句里选', () => {
  const k = turnKey('1.1-01', 1); expect(k).toBe(lineKey('1.1-01', 1)); const yes = answer(emptyLearn(), k, say(true), NOW), knows = (l: Learn, d: number, clip = '1.1-01', line = 1, ja?: string) => knowsLine(l, clip, line, on(d), ja);
  expect([knows(emptyLearn(), 0), knows(yes, 0), knows(yes, 1), knows(yes, 9)]).toEqual([false, false, true, true]); expect(knows(answer(emptyLearn(), k, say(false), NOW), 1)).toBe(false); expect(knows(answer(emptyLearn(), k, say(true, 'self'), NOW), 1)).toBe(true);
  // 一字不差的别处那句：给了日文就认得
  expect(knows(yes, 1, '1.1-03', 1, '大丈夫です')).toBe(true); expect(knows(yes, 1, '1.1-03', 1, '現金で。')).toBe(false); expect(knows(answer(emptyLearn(), replyKey('1.1-Q1', 0), say(true, 'self'), NOW), 1, '1.1-01', 1, '大丈夫です。')).toBe(true);
  // 听懂了，不等于说得出
  expect(knows(answer(emptyLearn(), k, { ok: true, how: 'self', kind: 'hear', ja: '大丈夫です。', pace }, NOW), 1)).toBe(false);
  // 收藏过、说出来过的那句也算
  const n: Omit<Note, 'at' | 'again'> = { id: 'l:1.1-01/1', kind: 'line', ja: '大丈夫です。', zh: '', from: { clip: '1.1-01', line: 1, ja: '大丈夫です。', zh: '', recording: '' } }; expect(knows(answer(addNote(emptyLearn(), n, NOW), 'n:l:1.1-01/1', { ok: true, how: 'self', kind: 'say', pace }, on(1)), 2, '1.1-01', 1, '大丈夫です。')).toBe(true);
});
it('只看，不改记录', () => { const l = lost(emptyLearn(), '1.1-01', 0, NOW), was = JSON.stringify(l); todayOf(l, on(1)); knowsLine(l, '1.1-01', 1, on(1)); expect(JSON.stringify(l)).toBe(was); });

it('首页和复习页说的是一回事：这一组做到哪一张都一样，做完了，首页不再叫他去复习', () => {
  const cases: [string, Learn][] = [['十二件事', dozen()], ['两件事', heap(['1.1', '2.1'])], ['一件事', heap(['1.1'])], ['都是词', words(US)], ['词和句子', words(US, heap(['1.1', '2.1']))], ['练错的多', drills(lost(emptyLearn(), '3.1-01', 0, NOW))], ['只有一句，借几张', old(lost(emptyLearn(), '1.1-01', 0, NOW))]];
  for (const [name, start] of cases) for (const ok of [true, false]) {
    let l = start; const g = todayKeys(l, on(1)); expect(homeHint(l, on(1)), name).toMatchObject({ to: 'review' });
    g.forEach((k, i) => { l = answer(l, k, k[0] === 'c' ? { ok, how: 'self', kind: 'talk', pace } : k.startsWith('n:w') ? { ok, how: 'pick', kind: 'word', pace } : pick(ok, 5), on(1)); if (todayOf(l, on(1)).state !== 'due') expect(homeHint(l, on(1)), `${name} ${ok} ${i}`).toBeNull(); });
    expect(todayOf(l, on(1)).state, name).toBe('done'); if (todayOf(l, on(2)).state === 'due') expect(homeHint(l, on(2)), name).toMatchObject({ to: 'review' });
  }
});
it('上次按了「没听懂」的几句，下一次都来：同一件事的、换不出样子的、「听后回答」里按的，不因为各样的份额少一句', () => {
  const came = (l: Learn, ks: string[], d = 1) => { const g = groupOf(l, on(d)); expect(g.length).toBeLessThanOrEqual(8); expect(g).toEqual(expect.arrayContaining(ks)); return g; };
  // 试用里真的走过的一回：长对话里按了两句，「听后回答」里按了一句（积分卡），又有四句没说出来
  const say4 = ['1.1-Q2/r/0', '1.1-Q5/r/2', '1.1-Q3/r/0', '1.1-Q2/r/1'].reduce((l, k) => answer(l, `m:${k}`, say(false, 'self', k), NOW), answer(emptyLearn(), askKey('1.1-Q2'), { ok: false, how: 'pick', kind: 'hear', v: 0, pace }, NOW)), three = lost(lost(say4, '1.L1', 2, NOW), '1.L1', 6, NOW); came(three, [askKey('1.1-Q2'), 'm:1.L1/2', 'm:1.L1/6']);
  // 一件事里三句；换不出样子的三句
  const far = dozen(), same = [0, 2, 4].reduce((l, i) => lost(l, '1.1-01', i, on(3)), far), ks = Object.keys(same.cards).filter((k) => same.cards[k].tried.some((t) => t.day === dayNo(on(3)))); expect(ks).toHaveLength(3); came(same, ks, 4);
  const plains = ['1.2-01', '3.1-01', '5.1-01'].map((c) => lineKey(c, 0)), l = ['1.2-01', '3.1-01', '5.1-01'].reduce((x, c) => lost(x, c, 0, on(3)), far); expect(plains.every((k) => isPlain(l, k))).toBe(true); came(l, plains, 4);
  // 停了几天再来也一样；答过两句，剩的那句还在；都答完了，不再往里添
  came(l, plains, 9); let done = plains.slice(0, 2).reduce((x, k) => answer(x, k, pick(true, 5), on(4)), l); expect(todayKeys(done, on(4))).toContain(plains[2]); const n = groupOf(l, on(4)).length; for (let i = 0, k = todayKeys(done, on(4))[0]; k; k = todayKeys(done, on(4))[0], i++) { expect(i).toBeLessThanOrEqual(n - 2); done = answer(done, k, pick(true, 5), on(4)); }
  // 一口气按了十二句：还是一组
  expect(groupOf(far, on(1))).toHaveLength(8);
});
it('只写了中文的，不算今天几句、不排日子、首页不提：「不再复习」的记号丢了的也一样', () => {
  const l = addBare(emptyLearn(), '能不能便宜一点', NOW), [[k, { off: _, ...card }]] = Object.entries(l.cards), bad = { ...l, cards: { [k]: card } };
  for (const x of [l, bad]) for (const d of [0, 1, 2, 30]) { expect(todayOf(x, on(d))).toEqual({ state: 'none', n: 0, lines: 0, talk: false }); expect([todayKeys(x, on(d)), groupOf(x, on(d), true), homeHint(x, on(d))]).toEqual([[], [], null]); }
  // 跟别的混在一起，别的照旧
  const other = lost(emptyLearn(), '1.1-01', 0, NOW); for (const more of [false, true]) expect(groupOf({ ...other, book: bad.book, cards: { ...other.cards, ...bad.cards } }, on(1), more)).toEqual(groupOf(other, on(1), more));
});
