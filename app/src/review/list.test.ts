import { expect, it } from 'vitest';
import { addNote, toggleLater } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Note } from '../types';
import { unitIn } from './group';
import { answer, askKey, keysOf, lost, mute } from './index';
import { heapsIn, homeTab, itemsIn, lastHeard, tabsOf } from './list';

const DAY = 86400000, NOW = 1_767_000_000_000, note = (id: string, clip: string, line: number, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id, kind: 'line', ja: id, zh: '', from: { clip, line, ja: id, zh: '', recording: '' }, ...x });
it('本子里只有收藏的和没过的：练对了的不摆，记录还在，照样到日子来；不再复习的，收藏的还在，没听懂的不列', () => {
  let l = addNote(emptyLearn(), note('l:1.1-01/0', '1.1-01', 0), NOW); l = addNote(l, note('w:袋', '1.1-01', 0, { kind: 'word' }), NOW + 1); l = addNote(l, note('o:1', '', 0, { own: true, place: 5 }), NOW + 2); l = toggleLater(l, '2.1-01', NOW + 3);
  l = answer(answer(l, askKey('1.1-Q1'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW), askKey('1.1-Q2'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW); l = lost(l, '2.1-02', 1, NOW + 9);
  const rows = (x = l) => itemsIn(x).map((y) => [y.line ?? y.key, y.kept, y.missed]); expect(rows()).toEqual([['n:o:1', true, undefined], ['n:w:袋', true, undefined], ['n:l:1.1-01/0', true, undefined], ['c:2.1-01', true, undefined], ['2.1-02/1', false, 'ear']]); expect(keysOf(l)).toContain('q:1.1-Q2');
  // 换一天听懂了，就不摆了
  expect(rows(answer(l, 'm:2.1-02/1', { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW + DAY))).toHaveLength(4);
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
