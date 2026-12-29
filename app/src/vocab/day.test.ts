import { describe, expect, it } from 'vitest';
import { books, dues, learned, news, setsOf, type StateOf } from './day';
import { all, boxOf, ids, mem, small } from './vocab.fixture';

/** 假的记忆曲线：21 天以上算掌握；到日子的照 due 排 */
const stateOf: StateOf = (m) => (!m ? 'new' : m.s >= 21 ? 'mastered' : 'learning');
describe('今天学哪几个', () => {
  it('从第一本起，照先后，够今天的份额', () => { expect(news(boxOf({}, { words: 3 }), small, 9)).toEqual(['一', '二', '三']); expect(news(boxOf(), all, 9)).toEqual(all.books[0].sets[0].words.slice(0, 10)); });
  it('从他选的那本往下，学完接下一本，到头了回第一本', () => { expect(news(boxOf({}, { words: 9, book: 'b' }), small, 9)).toEqual(['五', '六', '一', '二', '三', '四']); expect(news(boxOf({ 'w:五': mem() }, { words: 2, book: 'b' }), small, 9)).toEqual(['六', '一']); expect(news(boxOf({}, { words: 1, book: '没有这本' }), small, 9)).toEqual(['一']); });
  it('减去今天学过的；点「认识」的不占；昨天学的不算；到了就没有；再学几个加上去', () => {
    const box = boxOf({ 'w:一': mem({ from: 9 }), 'w:二': mem({ from: 9, easy: true }), 'w:三': mem({ from: 8 }), 's:1-01': mem({ from: 9 }) }, { words: 2 });
    expect(learned(box, 9)).toBe(1); expect(news(box, small, 9)).toEqual(['四']); expect(news(box, small, 9, 2)).toEqual(['四', '五', '六']); expect(news({ ...box, set: { ...box.set, words: 1 } }, small, 9)).toEqual([]); expect(news(boxOf({}, { words: 0 }), small, 9)).toEqual([]);
  });
  it('点了「不再复习」的，不当新的再来', () => { expect(news(boxOf({ 'w:一': mem({ n: 0, from: 0, tries: [], off: true }) }, { words: 1 }), small, 9)).toEqual(['二']); });
});
it('到日子的：照记忆曲线给的先后；词库里没有了的不算', () => { expect(dues(boxOf(), small, 9, (_b, p, d) => (p === 'w:' && d === 9 ? ['w:三', 'w:早没了', 'w:一'] : []))).toEqual(['三', '一']); });
describe('列表', () => {
  const box = boxOf({ 'w:一': mem(), 'w:二': mem({ s: 30 }), 'w:三': mem(), 'w:四': mem() });
  it('每本学到哪：学过几个、掌握几个、新词正从哪本出、学完没有', () => {
    expect(books(box, small, stateOf)).toEqual([{ id: 'a', name: '甲', core: true, all: 4, seen: 4, mastered: 1, on: false, done: true }, { id: 'b', name: '乙', all: 2, seen: 0, mastered: 0, on: true, done: false }]);
    expect(books(boxOf(), all, stateOf).reduce((n, b) => n + b.all, 0)).toBe(ids.length); expect(books(boxOf(Object.fromEntries([...'一二三四五六'].map((x) => [`w:${x}`, mem()]))), small, stateOf).some((b) => b.on)).toBe(false);
  });
  it('点开一本：一张一张，每个词什么状态', () => { expect(setsOf(box, small, 'a', stateOf).map((s) => [s.name, ...s.words.map((x) => `${x.word.id}${x.state}`)])).toEqual([['甲一', '一learning', '二mastered'], ['甲二', '三learning', '四learning']]); expect(setsOf(box, small, '没有', stateOf)).toEqual([]); });
});
