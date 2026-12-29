/** 最上面那张卡：有几个写几个，做完了写做完了，今天没有的写哪天再来，头一天说清这里以后有什么。哪天再来，得他自己收来的也看过才写 */
import { expect, it } from 'vitest';
import { due as words, review } from '../copy';
import { dayNo } from '../engine/day';
import { lost } from '../review';
import type { Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import { nextIn, topOf } from './ReviewToday';

const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW), DAY = 86400000;
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 9, n: 1, tries: [{ day: D - 3, g: 3, k: 'ear' }], ...x });
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
const base = { words: 0, lines: 0, mins: 0, did: false, next: null, any: false };

it('有要复习的：写几个单词、几个句子，是 0 的不写；大约几分钟；多过一组的，说清一组几个', () => {
  expect(topOf({ ...base, words: 12, lines: 3, mins: 2, any: true, next: 1 })).toEqual({ state: 'due', title: words.title(12, 3), small: [words.about(2)] });
  expect(topOf({ ...base, lines: 4, mins: 1 }).title).toBe('今天要复习 4 个句子'); expect(topOf({ ...base, words: 4, mins: 1 }).title).toBe('今天要复习 4 个单词');
  expect(topOf({ ...base, words: 286, lines: 31, mins: 38 }).small).toEqual([words.about(38), review.vocab.due(20)]); expect(topOf({ ...base, words: 20, mins: 2 }).small).toHaveLength(1);
  // 做到一半回来的，也是它：不写做完了
  expect(topOf({ ...base, words: 1, mins: 1, did: true }).state).toBe('due');
});
it('做完了、今天没有、头一天，各写各的；不知道哪天再来的不写', () => {
  expect(topOf({ ...base, did: true, any: true, next: 1 })).toEqual({ state: 'done', title: review.today.done, small: [words.next(1)] });
  expect(topOf({ ...base, any: true, next: 3 })).toEqual({ state: 'none', title: words.none, small: [words.next(3)] }); expect(topOf({ ...base, any: true }).small).toEqual([]);
  expect(topOf(base)).toEqual({ state: 'empty', title: words.empty, small: [] });
  // 一个单词都没学过，可是今天收了一句，明天来：不能还写「学过的单词和句子，会按时出现在这里」
  expect(topOf({ ...base, next: 1 }).state).toBe('none');
});
it('到日子的过了一百个：字一有，今天的和做完以后都写着后面还有几个；没有排在后面的不写', () => {
  const later = (words as { later?(n: number): string }).later, has = (x: { small: string[] }) => later ? x.small.includes(later(187)) : true;
  expect(has(topOf({ ...base, words: 88, lines: 12, mins: 11, over: 187 }))).toBe(true); expect(has(topOf({ ...base, did: true, any: true, next: 1, over: 187 }))).toBe(true); expect(topOf({ ...base, words: 88, lines: 12, mins: 11 }).small).toHaveLength(2);
});
it('往后最早哪天：单词、200 句、他自己收来的里头最早的；不再复习的、取消收藏了的不算', () => {
  expect(nextIn(emptyLearn(), box(), D)).toBeNull(); expect(nextIn(emptyLearn(), box({ 'w:袋': mem({ due: D + 9 }), 's:1-03': mem({ due: D + 4 }), 'w:箸': mem({ due: D + 1, off: true }), 'w:店': mem() }), D)).toBe(4);
  const l = lost(emptyLearn(), '1.1-01', 0, NOW); expect(nextIn(l, box(), D)).toBe(1); expect(nextIn(l, box({ 'w:袋': mem({ due: D + 9 }) }), D)).toBe(1);
  // 今天排不下的，明天接着来
  expect(nextIn(emptyLearn(), box(Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`w:${i}`, mem()]))), D)).toBe(1);
  // 记录里还有它，可是他取消了：不能写「下次复习：2 天后」，那天什么都没有
  expect(nextIn(emptyLearn(), box({ 'l:1.1-01/0': mem({ due: D + 2 }), 'n:o:1': mem({ due: D + 2 }) }), D)).toBeNull();
  expect(nextIn(lost(emptyLearn(), '1.1-01', 0, NOW - 9 * DAY), box({ 'l:1.1-01/0': mem({ due: D + 5 }) }), D)).toBe(5);
});
