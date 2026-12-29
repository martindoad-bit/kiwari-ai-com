/** 最上面那张卡：有几个写几个，做完了写做完了，今天没有的写哪天再来，头一天说清这里以后有什么；排到后面几天的照实写 */
import { expect, it } from 'vitest';
import { due as words, review } from '../copy';
import { dayNo } from '../engine/day';
import { dueOf, type Due } from '../progress';
import { lost } from '../review';
import type { Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import { topOf } from './ReviewToday';

const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW);
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 9, n: 1, tries: [{ day: D - 3, g: 3, k: 'ear' }], ...x });
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } }), many = (n: number, x: Partial<Mem> = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`w:${i}`, mem(x)]));
const base: Due = { state: 'due', words: 0, lines: 0, later: 0, mins: 0, next: null };

it('有要复习的：写几个单词、几个句子，是 0 的不写；大约几分钟；多过一组的说清一组几个，排不下的写还有几个', () => {
  expect(topOf({ ...base, words: 12, lines: 3, mins: 2, next: 1 })).toEqual({ state: 'due', title: words.title(12, 3), small: [words.about(2)] });
  expect(topOf({ ...base, lines: 4, mins: 1 }).title).toBe('今天要复习 4 个句子'); expect(topOf({ ...base, words: 4, mins: 1 }).title).toBe('今天要复习 4 个单词'); expect(topOf({ ...base, words: 20, mins: 2 }).small).toHaveLength(1);
  expect(topOf({ ...base, words: 88, lines: 12, mins: 11, later: 187 }).small).toEqual([words.about(11), review.vocab.due(20), words.later(187)]);
});
it('做完了、今天没有、头一天，各写各的；不知道哪天再来的不写', () => {
  expect(topOf({ ...base, state: 'done', next: 1 })).toEqual({ state: 'done', title: review.today.done, small: [words.next(1)] }); expect(topOf({ ...base, state: 'done', next: 1, later: 187 }).small).toEqual([words.next(1), words.later(187)]);
  expect(topOf({ ...base, state: 'none', next: 3 })).toEqual({ state: 'none', title: words.none, small: [words.next(3)] }); expect(topOf({ ...base, state: 'none' }).small).toEqual([]); expect(topOf({ ...base, state: 'empty' })).toEqual({ state: 'empty', title: words.empty, small: [] });
});
it('真的记录算出来的：停很久的写一百个和后面几个；今天刚收了一句的，写明天来，不当成头一天', () => {
  const top = (l: ReturnType<typeof emptyLearn>, m: MemBox) => topOf(dueOf(l, m, D)); expect(top(emptyLearn(), box(many(130)))).toMatchObject({ title: words.title(100, 0), small: expect.arrayContaining([words.later(30)]) });
  expect(top(emptyLearn(), box({ ...many(100, { last: D, due: D + 4, tries: [{ day: D, g: 3, k: 'ear' }] }), ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`w:后${i}`, mem()])) }))).toEqual({ state: 'done', title: review.today.done, small: [words.next(1), words.later(30)] });
  expect(top(emptyLearn(), box()).state).toBe('empty'); expect(top(lost(emptyLearn(), '1.1-01', 0, NOW), box())).toEqual({ state: 'none', title: words.none, small: [words.next(1)] });
});
/** 【文案】合进来以后才跑 */
it.runIf('today' in words.own)('今天的里头有他自己收来的：紧挨着大字说清几个；没有的不写', () => {
  const { today } = words.own as unknown as { today(n: number, all: number): string }; expect(topOf({ ...base, words: 10, lines: 10, mins: 4 }, 5).small).toEqual([today(5, 20), words.about(4)]); expect(topOf({ ...base, lines: 5, mins: 1 }).small).toEqual([words.about(1)]);
});
