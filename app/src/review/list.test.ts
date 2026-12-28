import { expect, it } from 'vitest';
import { addNote, toggleLater } from '../engine';
import { addBare } from '../pages/ReviewOwn';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { howOf, unitIn } from './group';
import { answer, askKey, keysOf, lost, mute, turnKey } from './index';
import { heapsIn, homeTab, itemsIn, lastHeard, tabsOf } from './list';

const DAY = 86400000, NOW = 1_767_000_000_000, note = (id: string, clip: string, line: number, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id, kind: 'line', ja: id, zh: '', from: { clip, line, ja: id, zh: '', recording: '' }, ...x });
it('本子里只有收藏的和没过的：练对了的不摆，记录还在，照样到日子来；不再复习的，收藏的还在，没听懂的不列', () => {
  let l = addNote(emptyLearn(), note('l:1.1-01/0', '1.1-01', 0), NOW); l = addNote(l, note('w:袋', '1.1-01', 0, { kind: 'word' }), NOW + 1); l = addNote(l, note('o:1', '', 0, { own: true, place: 5 }), NOW + 2); l = toggleLater(l, '2.1-01', NOW + 3);
  l = answer(answer(l, askKey('1.1-Q1'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW), askKey('1.1-Q2'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW); l = lost(l, '2.1-02', 1, NOW + 9);
  const rows = (x = l) => itemsIn(x).map((y) => [y.line ?? y.key, y.kept, y.missed]); expect(rows()).toEqual([['n:o:1', true, undefined], ['n:w:袋', true, undefined], ['n:l:1.1-01/0', true, undefined], ['c:2.1-01', true, undefined], ['2.1-02/1', false, 'ear']]); expect(keysOf(l)).toContain('q:1.1-Q2');
  // 换一天听懂了：那天还摆着，小签换成「听懂了」；再过一天就不摆了
  const own = answer(l, 'm:2.1-02/1', { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW + DAY), tags = (d: number) => itemsIn(own, NOW + d * DAY).flatMap((x) => (x.line ? [[x.line, x.missed, x.mended]] : [])); expect([tags(1), tags(2)]).toEqual([[['2.1-02/1', 'ear', true]], []]);
  l = mute(mute(l, 'n:w:袋', NOW), 'm:2.1-02/1', NOW); const xs = itemsIn(l); expect(xs.find((x) => x.key === 'n:w:袋')?.off).toBe(true); expect(xs.some((x) => x.key[0] === 'm')).toBe(false);
  expect(heapsIn(xs, 'line').map((h) => [h.scene, h.unit, h.items.map((x) => x.key)])).toEqual([[5, null, ['n:o:1']], [1, '1.1', ['n:l:1.1-01/0']]]); expect([heapsIn(xs, 'word')[0].scene, heapsIn(xs, 'word')[0].unit, heapsIn(xs, 'word')[0].items[0].unit]).toEqual([1, null, '1.1']); expect(heapsIn(xs, 'talk')[0].scene).toBe(2);
});
it('没过的一句一行，排在最前；就是他收藏的那句，还是一行；标题写他听到它的那个地方', () => {
  let l = addNote(emptyLearn(), note('l:9.1-01/0', '9.1-01', 0), NOW + 50); l = lost(l, '1.1-01', 0, NOW); l = lost(l, '1.1-03', 0, NOW + DAY); const pick = { how: 'pick' as const, pace: 'normal' as const };
  l = answer(l, askKey('1.1-Q1'), { ...pick, ok: false, kind: 'yes', v: 5 }, NOW + DAY); expect(heapsIn(itemsIn(l), 'line').map((h) => [h.unit, h.items.map((x) => [x.line, x.missed])])).toEqual([['1.1', [['1.1-03/0', 'ear'], ['1.1-Q1/5', 'wrong'], ['1.1-01/0', 'ear']]], ['9.1', [[undefined, undefined]]]]);
  const own = lost(l, '9.1-01', 0, NOW + 2 * DAY), xs = itemsIn(own).filter((x) => x.unit === '9.1'); expect(xs.map((x) => [x.kept, x.missed, x.line])).toEqual([[true, 'ear', undefined]]);
  // 同一问在便利店也有人问，他是在别处没听懂的：写别处
  const far = lost(emptyLearn(), '4.3-19', 6, NOW), k = askKey('1.1-Q4'); expect(Object.keys(far.cards)).toEqual([k]); expect([itemsIn(far)[0].unit, unitIn(far, k), heapsIn(itemsIn(far), 'line')[0].scene]).toEqual(['4.3', '4.3', 4]);
});
it('东西不多的都开着；收得多的，最近的三件事开着，别的照目录排，只有名字；默认走的那段对话不列', () => {
  let l = emptyLearn(); ['5.3', '2.2', '9.1', '1.4', '4.2', '2.1'].forEach((u, i) => { l = addNote(l, note(`l:${u}-01/0`, `${u}-01`, 0), NOW + i); }); expect(heapsIn(itemsIn(l), 'line').every((h) => h.open)).toBe(true);
  for (let i = 0; i < 30; i++) l = addNote(l, note(`l:2.1-0${1 + (i % 9)}/${i}`, `2.1-0${1 + (i % 9)}`, i + 1), NOW + 9); l = answer(l, 'c:1.1-02', { ok: true, how: 'self', kind: 'talk', pace: 'normal' }, NOW);
  expect(heapsIn(itemsIn(l), 'line').map((h) => [h.unit, h.open])).toEqual([['2.1', true], ['4.2', true], ['1.4', true], ['2.2', false], ['5.3', false], ['9.1', false]]); expect(heapsIn(itemsIn(l), 'talk')).toEqual([]);
});
it('还空着：最近听过、有他说的话的那段', () => { const c = (at: number) => ({ heard: 1, at }); expect(lastHeard(emptyLearn())).toBeNull(); expect(lastHeard({ ...emptyLearn(), clips: { '1.1-02': c(5), '1.1-03': c(9), '1.3-01': c(20) } })).toBe('1.1-03'); });
it('空的栏不出：只收过词的，就只有词', () => {
  let l = addNote(emptyLearn(), note('w:袋', '1.1-01', 0, { kind: 'word' }), NOW); expect(tabsOf(itemsIn(l))).toEqual(['word']); l = lost(l, '1.1-03', 0, NOW); expect(tabsOf(itemsIn(l))).toEqual(['line', 'word']); expect(homeTab(itemsIn(l))).toBe('line');
  // 十几个词、一句话：先开「词」
  let w = l; for (let i = 0; i < 9; i++) w = addNote(w, note(`w:${i}`, '1.1-01', 0, { kind: 'word' }), NOW); expect(homeTab(itemsIn(w))).toBe('word'); expect(tabsOf(itemsIn(emptyLearn()))).toEqual([]);
});
it('「换你说」里选错的一句：写「没答对」，不写「没说出来」；后来三句里选对了，写「答对了」，自己说出来了，写「说出来了」；自己真没说出来的，才写「没说出来」', () => {
  const k = turnKey('1.1-01', 1), say = (ok: boolean, how: 'pick' | 'self') => ({ ok, how, kind: 'say' as const, ja: '大丈夫です。', pace: 'normal' as const }), tag = (x: Learn, d: number) => itemsIn(x, NOW + d * DAY).map((y) => [y.line, y.missed, !!y.mended]);
  const no = answer(emptyLearn(), k, say(false, 'pick'), NOW); expect(tag(no, 0)).toEqual([['1.1-01/1', 'wrong', false]]); expect(howOf(no, k)).toBe('say');
  expect(tag(answer(no, k, say(true, 'pick'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'wrong', true]]); expect(tag(answer(no, k, say(true, 'self'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'say', true]]);
  // 没过的当天又对了，也一样；同一天先选对、又说出来了，算说出来了；再选错，回到「没答对」
  expect(tag(answer(no, k, say(true, 'pick'), NOW), 0)).toEqual([['1.1-01/1', 'wrong', true]]); expect(tag(answer(no, k, say(true, 'self'), NOW), 0)).toEqual([['1.1-01/1', 'say', true]]);
  for (const d of [0, 1]) for (const hows of [['pick', 'self'], ['self', 'pick']] as const) expect(tag(hows.reduce((x, h) => answer(x, k, say(true, h), NOW + d * DAY), no), d), `${d} ${hows}`).toEqual([['1.1-01/1', 'say', true]]);
  expect(tag(answer(answer(no, k, say(true, 'self'), NOW), k, say(false, 'pick'), NOW), 0)).toEqual([['1.1-01/1', 'wrong', false]]);
  expect(tag(answer(no, k, say(false, 'self'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'say', false]]);
  // 跟「你要怎么说」里一字不差的是同一句：一起排日子，本子里一行
  const both = answer(no, 'm:1.1-Q1/r/0', say(false, 'self'), NOW + DAY); expect(itemsIn(both, NOW + DAY)).toHaveLength(1); expect(both.cards[k].due).toBe(both.cards['m:1.1-Q1/r/0'].due);
});
it('只写了中文的：归在自己加的那堆，在；「不再复习」的记号丢了（从旧版的记录搬过来的），也不拿来考、不连着放', () => {
  const l = addBare(addNote(emptyLearn(), note('o:1', '', 0, { own: true }), NOW), '能不能便宜一点', NOW + 1), [k] = Object.keys(l.cards).filter((x) => x.startsWith('n:z:')), { off, ...card } = l.cards[k], bad = { ...l, cards: { ...l.cards, [k]: card } }; expect(off).toBeTruthy();
  for (const x of [l, bad]) {
    expect(heapsIn(itemsIn(x), 'line').map((h) => [h.scene, h.unit, h.items.map((y) => [y.key, y.off, y.missed])])).toEqual([[null, null, [[k, true, undefined], ['n:o:1', false, undefined]]]]);
    expect(keysOf(x)).toEqual(['n:o:1']);
  }
});
