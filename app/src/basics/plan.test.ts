import { describe, expect, it } from 'vitest';
import type { CourseHead, CourseWord, Lesson } from '../course';
import { answerWord, finishLesson, sift } from '../review/words';
import type { Base } from '../store';
import { apart, land, lessonAfter, markOf, meet, nextSet, resume, setState, sizes, toAsk, whole, wordsIn } from './plan';

const DAY = 86400000, NOW = Date.UTC(2026, 11, 28, 3);
const none: Base = { words: {}, says: {}, lessons: {}, topics: {} };
const word = (id: string, set = '1-1'): CourseWord => ({ id, ja: id, zh: id, kana: id, layer: 1, g: 1, set, ex: { ja: id, zh: id, kana: id } });
const words = Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, word(id)]));
const say = { ja: 'x', zh: 'x', kana: 'x' };
const lesson: Lesson = { id: '1-01', g: 1, title: '', point: '', words: ['a', 'b'], hear: [{ say, opts: ['x', 'y'], ok: 0, vs: say }], note: ['x'], ex: [say], say: [say, say, say] };
const head: CourseHead = {
  sets: [{ id: '1-1', layer: 1, g: 1, name: '', words: ['a', 'b'] }, { id: '1-2', layer: 1, g: 1, name: '', words: ['c'] }, { id: 'w-1', layer: 2, g: 0, name: '', words: ['d'] }],
  lessons: ['1-01', '1-02', '1-03'].map((id, i) => ({ id, g: 1, title: '', point: '', words: [['a'], ['b'], ['c']][i] })), topics: [],
};

describe('一张词汇表', () => {
  it('没问过、停在半路、问完了；接着问的只剩没问过的', () => {
    const half = sift(none, 'a', true, NOW), done = sift(half, 'b', false, NOW);
    expect([none, half, done].map((b) => setState(b, head.sets[0]))).toEqual(['new', 'half', 'done']);
    expect(toAsk(half, head.sets[0], words).map((w) => w.id)).toEqual(['b']);
  });
  it('跟着小节学过的，不再问认不认识', () => expect(setState(finishLesson(none, lesson, NOW), head.sets[0])).toBe('done'));
  it('下一张：往后找没挑完的，后面没有了从头找，都挑完了没有', () => {
    const c = sift(none, 'c', true, NOW), all = ['a', 'b', 'd'].reduce((b, id) => sift(b, id, true, NOW), c);
    expect(nextSet(none, head, '1-1')).toBe('1-2'); expect(nextSet(c, head, '1-1')).toBe('w-1'); expect(nextSet(c, head, 'w-1')).toBe('1-1'); expect(nextSet(all, head, '1-1')).toBeNull();
  });
  it('小签：说认识的写认识，抽查听错了就不再写；三天都听对的写听得懂；没挑过的不写', () => {
    const yes = sift(none, 'a', true, NOW), slip = answerWord(yes, 'a', 'ear', false, NOW + 21 * DAY);
    const ear = [1, 2, 5].reduce((b, d) => answerWord(b, 'a', 'ear', true, NOW + d * DAY), finishLesson(none, lesson, NOW));
    expect([none, yes, slip, ear].map((b) => markOf(b, words.a))).toEqual([null, 'yes', 'no', 'ear']);
  });
});

describe('一节', () => {
  it('划掉的词不出；一个词都不剩，直接到「听一听」', () => {
    const b = sift(sift(none, 'a', true, NOW), 'b', true, NOW);
    expect(wordsIn(sift(none, 'a', true, NOW), lesson, words).map((w) => w.id)).toEqual(['b']);
    expect(land({ step: 0, n: 0 }, sizes(lesson, wordsIn(b, lesson, words).length))).toEqual({ step: 1, n: 0 });
  });
  it('空着的那几步跳过去，走到头是小结', () => {
    const bare: Lesson = { ...lesson, note: [], ex: [], say: [] };
    expect(land({ step: 1, n: 1 }, sizes(bare, 2))).toEqual({ step: 4, n: 0 });
  });
  it('关了 App 再回来：说过两句的从第三句接着，都说过的到小结；学完过的从头', () => {
    const lane = { step: 0, due: 1, tried: [] }, two = { ...none, says: { '1-01/0': lane, '1-01/1': lane } }, three = { ...two, says: { ...two.says, '1-01/2': lane } };
    expect(resume(none, lesson)).toEqual({ step: 0, n: 0 }); expect(resume(two, lesson)).toEqual({ step: 3, n: 2 });
    expect(land(resume(three, lesson), sizes(lesson, 2))).toEqual({ step: 4, n: 0 });
    expect(resume(finishLesson(three, lesson, NOW), lesson)).toEqual({ step: 0, n: 0 });
  });
  it('重学一遍说「认识」，不动它哪天来；说「不认识」，明天来', () => {
    const b = answerWord(finishLesson(none, lesson, NOW), 'a', 'ear', true, NOW + DAY);
    expect(meet(b, 'a', true, NOW + DAY)).toBe(b); expect(meet(b, 'a', false, NOW + DAY).words.a.ear!.step).toBe(0);
    expect(meet(none, 'a', true, NOW).words.a.sift!.yes).toBe(true);
  });
  it('学下一节：跳着学的往后走，后面没有了回到前面', () => {
    const b = { ...none, lessons: { '1-02': 1 } }, c = { ...none, lessons: { '1-02': 1, '1-03': 1 } };
    expect(lessonAfter(b, head, '1-02')).toBe('1-03'); expect(lessonAfter(c, head, '1-03')).toBe('1-01'); expect(lessonAfter({ ...none, lessons: { '1-01': 1, ...c.lessons } }, head, '1-03')).toBeNull();
  });
  it('正文没写齐的时候看得出来', () => { expect(whole(head)).toBe(true); expect(whole({ ...head, lessons: head.lessons.slice(0, 1) })).toBe(false); });
});

it('两句差在哪一截', () => {
  expect(apart('食べます。', '食べました。')).toEqual([3, 4]); expect(apart('食べました。', '食べます。')).toEqual([3, 5]);
  expect(apart('行きますか。', '行きます。')).toEqual([4, 5]); expect(apart('行きます。', '行きますか。')).toBeNull();
  expect(apart('はい、お願いします。', 'いえ、大丈夫です。')).toBeNull(); expect(apart('同じ', '同じ')).toBeNull();
});
