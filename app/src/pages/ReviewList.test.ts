/** 下面那张单子：摆的跟会考的是同一批；小签照复习里最近一回的打分，没考过的写怎么收来的；答对一回还在，掌握了才拿走；一字不差的是一条；哪天再来写得准 */
import { expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { ownCount, sames } from '../phrases';
import { answer, lost, mute, replyKey, reviewed, turnKey } from '../review';
import type { Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import { next } from '../memory';
import { cardsOf, dropAll, muteAll, ownIn, whenOf } from './ReviewList';
import { addBare, ownFrom } from './ReviewOwn';

const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW), DAY = 86400000, NONE = new Set<string>(), JA = 'レジ袋はご利用になりますか？';
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 9, n: 1, tries: [{ day: D - 3, g: 3, k: 'mean' }], ...x });
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
type L = ReturnType<typeof emptyLearn>;
const ids = (l: L, m = box(), now = NOW) => ownIn(l, m, now).map((x) => x.mem);
/** 「换你说」里选的一句 ／ 口语里自己说的一句 */
const pick = (l: L, clip: string, line: number, ja: string, ok: boolean, now = NOW) => answer(l, turnKey(clip, line), { ok, kind: 'say', ja, how: 'pick', pace: 'normal' }, now);
const speak = (l: L, ask: string, i: number, ja: string, ok: boolean, now = NOW) => answer(l, replyKey(ask, i), { ok, kind: 'say', ja, how: 'self', pace: 'normal' }, now);

it('没听懂的，复习里答对一回还在单子上，写着答对了；掌握了才拿走', () => {
  const l = lost(emptyLearn(), '1.1-01', 0, NOW), id = 'l:1.1-01/0'; expect(ids(l)).toEqual([id]);
  const day = D + 1, now = NOW + DAY, m = box({ [id]: next(undefined, 3, day, 'mean') }), after = reviewed(l, { id, k: 'mean' }, 3, now);
  for (const d of [0, 1]) { const [x, ...rest] = ownIn(after, m, now + d * DAY); expect(rest).toEqual([]); expect(x).toMatchObject({ tab: 'line', missed: 'wrong', mended: true, unit: '1.1', mem: id, side: 'ear' }); }
  const long = (...tries: Mem['tries']) => ids(after, box({ [id]: mem({ s: 40, due: D + 41, last: day, tries }) }), now + DAY), won = { day, g: 3, k: 'mean' } as const;
  // 掌握要三个日子、两种问法答对过（裁决 142）：没攒够的，还摆着
  expect(long({ day: D - 9, g: 3, k: 'gap' }, won)).toEqual([id]); expect(long({ day: D - 20, g: 3, k: 'mean' }, { day: D - 9, g: 3, k: 'gap' }, won)).toEqual([]);
  // 点了不再复习的，拿走
  const key = Object.keys(after.cards)[0]; expect(ids(mute(after, key, now), m, now + DAY)).toEqual([]);
});
it('没说出来的也摆：换你说选错的写没答对，自己没说出来的写没说出来', () => {
  const wrong = pick(emptyLearn(), '1.1-02', 1, 'お願いします。', false), out = ownIn(wrong, box(), NOW); expect(out).toMatchObject([{ tab: 'line', mem: 'l:1.1-02/1', missed: 'wrong', side: 'say', unit: '1.1' }]); expect(out[0].mended).toBeUndefined();
  expect(ownIn(speak(emptyLearn(), '1.1-Q1', 0, 'はい、お願いします。', false), box(), NOW)).toMatchObject([{ mem: 'l:1.1-Q1/r/0', missed: 'say', side: 'say' }]);
  const own = addNote(emptyLearn(), ownFrom({ ja: JA, zh: '要袋子吗？', way: 'ear' }, NOW), NOW); expect(ids(own)).toEqual([`n:o:${NOW}`]); expect(ids(addBare(own, '想说的一句', NOW + 1)).length).toBe(2);
});
/** 练一练里机器问的一回，答在那一问的卡上：v 是对方问法的序号 */
const drill = (l: L, kind: 'reply' | 'yes', ok = false, now = NOW, v = 0) => answer(l, 'q:1.1-Q1', { ok, how: 'pick', kind, v, pace: 'normal' }, now);
for (const [kind, name] of [['reply', '该怎么回'], ['yes', 'はい还是いえ']] as const) it(`只答错过「${name}」的：列对方问的那一句，写没答对，第二天来；那天答对了写答对了`, () => {
  const l = drill(emptyLearn(), kind), id = 'l:1.1-Q1/0', out = ownIn(l, box(), NOW); expect(out).toMatchObject([{ tab: 'line', mem: id, missed: 'wrong', side: 'ear', places: ['1.1-Q1/0'] }]); expect(out[0].mended).toBeUndefined();
  // 今天不来，明天来
  expect([ownCount(l, box(), D), ownCount(l, box(), D + 1)]).toEqual([0, 1]); expect(whenOf(out[0].mem, box(), D, NONE, new Set([id]))).toBe(1);
  const [a, m] = quiz([l, box()], id, 'mean', 3, NOW + DAY); expect(ownIn(a, m, NOW + DAY)).toMatchObject([{ mem: id, missed: 'wrong', mended: true }]);
  const [b, n] = quiz([l, box()], id, 'mean', 1, NOW + DAY), [bad] = ownIn(b, n, NOW + DAY); expect(bad).toMatchObject({ mem: id, missed: 'wrong' }); expect(bad.mended).toBeUndefined();
});
it('同一句既按过「没听懂」又答错的，仍是一行', () => {
  // 「袋は？」：1.1-12 第 2 句，也是 1.1-Q1 的第 7 种问法
  const heard = (l: L, now: number) => lost(l, '1.1-12', 2, now, { ja: '袋は？', q: '1.1-Q1' }), wrong = (l: L, kind: 'reply' | 'yes', now: number) => drill(l, kind, false, now, 7);
  for (const l of [wrong(heard(emptyLearn(), NOW), 'reply', NOW + 1), heard(wrong(emptyLearn(), 'yes', NOW), NOW + 1), wrong(heard(emptyLearn(), NOW), 'reply', NOW + DAY)]) { const rows = ownIn(l, box(), NOW + DAY); expect(rows).toHaveLength(1); expect(sames(l, box()).size).toBe(1); expect([...rows[0].places].sort()).toEqual(['1.1-12/2', '1.1-Q1/7']); }
});
it('单子的行数跟【句子】mineIn 给的句数一样：几样混着的', () => {
  let l = drill(emptyLearn(), 'reply'); l = answer(l, 'q:1.1-Q2', { ok: false, how: 'pick', kind: 'yes', v: 0, pace: 'normal' }, NOW); l = lost(l, '1.5-04', 0, NOW); l = pick(l, '1.1-02', 1, 'お願いします。', false); l = speak(l, '1.6-Q6', 0, 'はい、一つで。', false); l = addNote(l, ownFrom({ ja: '袋は要りません。', zh: '不要袋子', way: 'ear' }, NOW), NOW);
  expect(sames(l, box()).size).toBe(6); for (const d of [0, 1, 5]) expect(ownIn(l, box(), NOW + d * DAY)).toHaveLength(6);
});
/** 那天在新复习里答了一回：记忆曲线和卡片都记，跟 ReviewGo 一样 */
const quiz = ([l, m]: [L, MemBox], id: string, k: string, g: 1 | 2 | 3, now: number, ja = ''): [L, MemBox] => [reviewed(l, { id, k, right: { ja } }, g, now), { ...m, items: { ...m.items, [id]: next(m.items[id], g, dayNo(now), k) } }];
/** 单子上那一条的小签：[怎么了, 是绿的] */
const tag = ([l, m]: [L, MemBox], id: string, now: number) => { const x = ownIn(l, m, now).find((y) => y.mem === id || y.places.includes(id.slice(2))); return x && [x.missed ?? '收藏', !!x.mended]; };
it('小签照复习里最近一回的打分：没说出来的选对了写答对了，自己说的写他自己按的；掌握了才拿走', () => {
  const id = 'l:1.1-Q1/r/0', JAS = 'はい、お願いします。', l = speak(emptyLearn(), '1.1-Q1', 0, JAS, false), one = NOW + DAY, two = NOW + 4 * DAY; expect(tag([l, box()], id, NOW)).toEqual(['say', false]);
  const right = quiz([l, box()], id, 'pick', 3, one, JAS); for (const d of [0, 1, 2]) expect(tag(right, id, one + d * DAY)).toEqual(['wrong', true]);
  expect(tag(quiz(right, id, 'say', 1, two, JAS), id, two)).toEqual(['say', false]); const said = quiz(right, id, 'say', 3, two, JAS); expect(tag(said, id, two + DAY)).toEqual(['say', true]);
  const m = quiz(said, id, 'say', 3, NOW + 9 * DAY, JAS); expect(ids(m[0], box({ [id]: { ...m[1].items[id], s: 40, due: D + 50 } }), NOW + 10 * DAY)).toEqual([]);
});
it('试用查出来的四句（2026-12-29）：小签跟右边的日子说的是一回事', () => {
  // LINE交換しません？　没听懂，复习里一次答对、3 天后再来：第二天、第三天都是答对了；到日子补空错了，是没答对
  const line = 'l:3.8-02/0', heard = lost(emptyLearn(), '3.8-02', 0, NOW, { ja: 'よかったら、LINE交換しません？', q: '3.8-Q1' }), ok = quiz([heard, box()], line, 'mean', 3, NOW + DAY); expect(tag([heard, box()], line, NOW)).toEqual(['ear', false]); for (const d of [1, 2, 3]) expect(tag(ok, line, NOW + d * DAY)).toEqual(['wrong', true]);
  expect(tag(quiz(ok, line, 'gap', 1, NOW + 4 * DAY), line, NOW + 4 * DAY)).toEqual(['wrong', false]);
  // 行ってらっしゃい　换你说选错、又选对；复习里答错了，当天在口语里又说出来了：日子还是明天，写没答对
  const bye = 'l:3.8-05/1', BYE = 'あ、すみません。行ってらっしゃい。', first = pick(pick(emptyLearn(), '3.8-05', 1, BYE, false), '3.8-05', 1, BYE, true, NOW + 1); expect(tag([first, box()], bye, NOW)).toEqual(['wrong', false]);
  const [l, m] = quiz([first, box()], bye, 'pick', 1, NOW + DAY, BYE);
  const aloud = answer(l, turnKey('3.8-05', 1), { ok: true, kind: 'say', ja: BYE, how: 'self', pace: 'normal' }, NOW + DAY + 1); expect(tag([aloud, m], bye, NOW + DAY)).toEqual(['wrong', false]); expect(m.items[bye].due).toBe(D + 2); expect(tag(quiz([aloud, m], bye, 'pick', 3, NOW + 2 * DAY, BYE), bye, NOW + 2 * DAY)).toEqual(['wrong', true]);
  // はい、一つで。　口语里没说出来，复习里选对了
  const one = 'l:1.6-Q6/r/0', ONE = 'はい、一つで。'; expect(tag(quiz([speak(speak(emptyLearn(), '1.6-Q6', 0, ONE, false), '1.6-Q6', 0, ONE, false, NOW + 1), box()], one, 'pick', 3, NOW + DAY, ONE), one, NOW + DAY)).toEqual(['wrong', true]);
  // こちらこそ　没听懂，又收藏了：答过以后一直写成绩，不变回收藏
  const mine = 'l:3.8-01/2', JAS = 'こちらこそ、楽しかったです。じゃ、また。', kept = addNote(lost(emptyLearn(), '3.8-01', 2, NOW, { ja: JAS }), { id: mine, kind: 'line', ja: JAS, zh: '我也很开心。那，再见。', from: { clip: '3.8-01', line: 2, ja: JAS, zh: '我也很开心。那，再见。', recording: 'a.mp3' } }, NOW + 1);
  const bad = quiz([kept, box()], mine, 'mean', 1, NOW + DAY), good = quiz(bad, mine, 'mean', 3, NOW + 2 * DAY); expect(tag([kept, box()], mine, NOW)).toEqual(['ear', false]); expect(tag(bad, mine, NOW + DAY)).toEqual(['wrong', false]); for (const d of [2, 3, 9]) expect(tag(good, mine, NOW + d * DAY)).toEqual(['wrong', true]);
});
it('考过以后，听的时候又没听懂：写没听懂，明天就来；同一天里先没听懂、复习里再答对的，写答对了', () => {
  const id = 'l:1.1-01/0', l = lost(emptyLearn(), '1.1-01', 0, NOW), ok = quiz([l, box()], id, 'mean', 3, NOW + DAY); expect(tag([lost(ok[0], '1.1-01', 0, NOW + 2 * DAY), ok[1]], id, NOW + 2 * DAY)).toEqual(['ear', false]); expect(tag([lost(ok[0], '1.1-01', 0, NOW + DAY + 1), ok[1]], id, NOW + DAY)).toEqual(['ear', false]);
  expect(whenOf(id, box({ [id]: mem({ due: D + 9 }) }), D, NONE, new Set([id]))).toBe(1); expect(tag(quiz([lost(l, '1.1-01', 0, NOW + DAY), box()], id, 'mean', 3, NOW + DAY + 1), id, NOW + DAY)).toEqual(['wrong', true]);
});
it('没考过、换了一天在别处又过了的：当天写说出来了，第二天拿走', () => {
  const l = speak(speak(emptyLearn(), '1.1-Q1', 0, 'はい、お願いします。', false), '1.1-Q1', 0, 'はい、お願いします。', true, NOW + DAY); expect(tag([l, box()], 'l:1.1-Q1/r/0', NOW + DAY)).toEqual(['say', true]); expect(ids(l, box(), NOW + 2 * DAY)).toEqual([]);
});
it('蒙对的（打 1 分）写没答对；一天里答过几回的，照最差的那回写：日子也是照它排的', () => {
  const id = 'l:1.1-01/0', l = lost(emptyLearn(), '1.1-01', 0, NOW), day = D + 1, at = (...gs: (1 | 2 | 3)[]) => tag([l, box({ [id]: mem({ last: day, due: day + 1, tries: gs.map((g) => ({ day, g, k: 'mean' })) }) })], id, NOW + DAY);
  expect(tag(quiz([l, box()], id, 'mean', 1, NOW + DAY), id, NOW + DAY)).toEqual(['wrong', false]); expect([at(3, 1), at(1, 3), at(3, 2)]).toEqual([['wrong', false], ['wrong', false], ['wrong', true]]);
});
it('没考过的收藏写收藏；答过的收藏写成绩；以前没过、早就过了的，不因为 200 句里学到它就冒出来', () => {
  const l = addNote(emptyLearn(), ownFrom({ ja: JA, zh: '要袋子吗？', way: 'ear' }, NOW), NOW), id = `n:o:${NOW}`; expect(tag([l, box()], id, NOW)).toEqual(['收藏', false]); expect(tag([l, box({ [id]: mem({ tries: [{ day: D - 3, g: 1, k: 'gap' }] }) })], id, NOW)).toEqual(['wrong', false]);
  const old = answer(pick(emptyLearn(), '1.1-06', 3, 'はい、お願いします。', false, NOW - 40 * DAY), turnKey('1.1-06', 3), { ok: true, kind: 'say', ja: 'はい、お願いします。', how: 'self', pace: 'normal' }, NOW - 30 * DAY); expect(ownIn(old, box({ 's:3-09': mem() }), NOW)).toEqual([]);
});
it('同一句话一行：在两处收的，日子看考过的那处；又没听懂又没说出来的、收藏了几处的，也是一行，几处都记着', () => {
  const JAS = '試着してもいいですか。', two = pick(pick(emptyLearn(), '1.5-02', 1, JAS, false), '1.5-09', 1, JAS, false, NOW + 1), at = (id: string) => ownIn(two, box({ [id]: mem({ last: D + 1, due: D + 4, tries: [{ day: D + 1, g: 3, k: 'pick' }] }) }), NOW + 2 * DAY)[0]; expect(ids(two)).toHaveLength(1); expect(ownIn(two, box(), NOW)[0].places.sort()).toEqual(['1.5-02/1', '1.5-09/1']); for (const id of ['l:1.5-02/1', 'l:1.5-09/1']) expect(at(id)).toMatchObject({ mem: id, missed: 'wrong', mended: true });
  const both = pick(lost(emptyLearn(), '1.5-02', 1, NOW, { ja: JAS }), '1.5-02', 1, JAS, false, NOW + DAY); expect(ownIn(both, box(), NOW + DAY)).toMatchObject([{ mem: 'l:1.5-02/1', missed: 'wrong', side: 'say' }]);
  // 收藏了两处、手动又添加了一回：一行，收藏一条都没丢
  const keep = (l: L, clip: string, at: number) => addNote(l, { id: `l:${clip}/1`, kind: 'line', ja: JAS, zh: '可以试穿吗？', from: { clip, line: 1, ja: JAS, zh: '可以试穿吗？', recording: 'a.mp3' } }, at);
  const kept = addNote(keep(keep(two, '1.5-02', NOW + 2), '1.5-20', NOW + 3), ownFrom({ ja: '試着しても、いいですか？', zh: '能试吗', way: 'ear' }, NOW + 4), NOW + 4), [row, ...rest] = ownIn(kept, box(), NOW); expect(rest).toEqual([]);
  expect(row.keys.filter((k) => k[0] === 'n').sort()).toEqual(['n:l:1.5-02/1', 'n:l:1.5-20/1', `n:o:${NOW + 4}`]); expect([...row.places].sort()).toEqual(['1.5-02/1', '1.5-09/1', '1.5-20/1']); expect(row).toMatchObject({ missed: 'wrong', off: false });
  // 取消收藏：三条一起拿掉，没说出来的还在；不再复习：几处一起，哪处都不再来，放回来又都来
  const less = dropAll(kept, row.keys, NOW + 5); expect(less.book).toEqual([]); expect(ownIn(less, box(), NOW)).toMatchObject([{ kept: false, missed: 'wrong' }]);
  const hush = muteAll(kept, row.keys, NOW + 5, true); expect(ownIn(hush, box(), NOW)).toMatchObject([{ off: true, mem: null }]); expect(ownIn(muteAll(two, ownIn(two, box(), NOW)[0].keys, NOW + 5, true), box(), NOW)).toEqual([]); expect(ownIn(muteAll(hush, row.keys, NOW + 6, false), box(), NOW)).toMatchObject([{ off: false, missed: 'wrong' }]);
  expect(cardsOf(['n:l:1.5-04/0', 'q:1.5-Q2'])).toEqual(['n:l:1.5-04/0']); expect(cardsOf(['q:1.5-Q2'])).toEqual(['q:1.5-Q2']);
});
it('试用查出来的两句（2026-12-29）：收藏了又没听懂的、对话里和常用说法里都没听懂的，一句一行', () => {
  // あ、もうこんな時間　收藏的是对话里那句，没听懂的记在那一问上
  const JAS = 'あ、もうこんな時間。私、そろそろ失礼しますね。', id = 'l:3.8-01/0', l = addNote(lost(emptyLearn(), '3.8-01', 0, NOW, { ja: JAS, q: '3.8-Q3' }), { id, kind: 'line', ja: JAS, zh: '啊，都这个点了。', from: { clip: '3.8-01', line: 0, ja: JAS, zh: '啊，都这个点了。', recording: 'a.mp3' } }, NOW + 1); expect(Object.keys(l.cards).sort()).toEqual([`n:${id}`, 'q:3.8-Q3']);
  expect(ownIn(l, box(), NOW)).toMatchObject([{ mem: id, missed: 'ear', kept: true }]); const [a, m] = quiz([l, box()], id, 'mean', 3, NOW + DAY); expect(ownIn(a, m, NOW + DAY)).toMatchObject([{ mem: id, missed: 'wrong', mended: true }]);
  // よかったら、ご試着も…　对话里没听懂，练一练里那种问法也选错了
  const one = lost(emptyLearn(), '1.5-04', 0, NOW, { q: '1.5-Q2' }), both = answer(one, 'q:1.5-Q2', { ok: false, how: 'pick', kind: 'intent', v: 0, pace: 'normal' }, NOW + 1), [row, ...rest] = ownIn(both, box(), NOW); expect(rest).toEqual([]); expect([...row.places].sort()).toEqual(['1.5-04/0', '1.5-Q2/0']);
});
it('200 句里那句已经在学了：跟着它的日子，它掌握了就拿走', () => {
  const l = pick(emptyLearn(), '1.1-06', 3, 'はい、お願いします。', false), row = (m: Mem) => ownIn(l, box({ 's:3-09': m }), NOW + 2 * DAY);
  expect(row(mem({ last: D - 1, due: D + 4, tries: [{ day: D - 1, g: 3, k: 'build' }] }))).toMatchObject([{ mem: 's:3-09', missed: 'wrong' }]); expect(row(mem({ last: D + 1, due: D + 4, tries: [{ day: D + 1, g: 3, k: 'build' }] }))).toMatchObject([{ missed: 'wrong', mended: true }]); expect(row(mem({ s: 40, last: D + 1, due: D + 41, tries: [{ day: D - 20, g: 3, k: 'pick' }, { day: D - 9, g: 3, k: 'build' }, { day: D + 1, g: 3, k: 'say' }] }))).toEqual([]);
  // 一次口都没开过的，不算掌握（裁决 142），还摆着
  expect(row(mem({ s: 40, last: D + 1, due: D + 41, tries: [{ day: D - 20, g: 3, k: 'pick' }, { day: D - 9, g: 3, k: 'build' }, { day: D + 1, g: 3, k: 'build' }] }))).toMatchObject([{ missed: 'wrong', mended: true }]);
  // 没听懂的那样，它不管
  expect(ownIn(lost(emptyLearn(), '1.1-06', 3, NOW, { ja: 'はい、お願いします。' }), box({ 's:3-09': mem() }), NOW)).toMatchObject([{ mem: 'l:1.1-06/3' }]);
});
it('200 句里答错了的，不当成他收来的：它自己会来', () => {
  const l = reviewed(emptyLearn(), { id: 's:2-01', k: 'mean' }, 1, NOW), wrong = mem({ last: D, due: D + 1, tries: [{ day: D, g: 1, k: 'mean' }] }); expect(ids(l, box({ 's:2-01': wrong }))).toEqual([]);
  // 同一句，他自己听的时候没听懂，是他的
  expect(ids(l, box({ 's:2-01': mem() }))).toHaveLength(1);
});
it('哪天再来：今天要考的是 0，考过的照记忆曲线，今天刚收的明天来；还没排上的不写', () => {
  const id = 'l:1.1-01/0'; expect(whenOf(id, box(), D, new Set([id]), NONE)).toBe(0); expect(whenOf(id, box({ [id]: mem({ due: D + 5 }) }), D, NONE, NONE)).toBe(5);
  expect(whenOf(id, box(), D, NONE, new Set([id]))).toBe(1); expect(whenOf(id, box(), D, NONE, NONE)).toBeNull(); expect(whenOf(null, box(), D, NONE, NONE)).toBeNull(); expect(whenOf(id, box({ [id]: mem({ due: D + 5, off: true }) }), D, NONE, NONE)).toBeNull();
});
