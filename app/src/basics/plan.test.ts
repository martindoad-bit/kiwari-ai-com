import { describe, expect, it } from 'vitest';
import type { CourseHead, CourseWord, Lesson } from '../course';
import { answerWord, finishLesson, sift, startLesson, wordsDue } from '../review/words';
import type { Base } from '../store';
import { againOf, askable, choose, hearAt, holds, land, lessonAfter, lessonNow, markOf, meet, nextSet, resume, setState, sizes, thenOf, toAsk, whole, wordsIn } from './plan';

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
  it('挑出来的不认识，会怎样：没学到的在课程里学，学过的已经在复习里，两样都有的照实说；扩展词都在复习里', () => {
    const b = finishLesson(sift(sift(none, 'a', false, NOW), 'c', false, NOW), lesson, NOW), of = (ids: string[], layer: 1 | 2 = 1) => thenOf(b, layer, ids.map((id) => words[id]));
    expect([of(['c']), of(['a', 'b']), of(['a', 'c']), of(['d'], 2)]).toEqual(['course', 'review', 'mixed', 'review']);
  });
  it('下一张：往后找没挑完的，后面没有了从头找，都挑完了没有', () => {
    const c = sift(none, 'c', true, NOW), all = ['a', 'b', 'd'].reduce((b, id) => sift(b, id, true, NOW), c);
    expect(nextSet(none, head, '1-1')).toBe('1-2'); expect(nextSet(c, head, '1-1')).toBe('w-1'); expect(nextSet(c, head, 'w-1')).toBe('1-1'); expect(nextSet(all, head, '1-1')).toBeNull();
  });
  it('小签：说认识的写认识，抽查听错了就不再写；三天都听对的写听得懂；没挑过的不写', () => {
    const yes = sift(none, 'a', true, NOW), slip = answerWord(yes, 'a', 'ear', false, NOW + 21 * DAY);
    const ear = [1, 2, 5].reduce((b, d) => answerWord(b, 'a', 'ear', true, NOW + d * DAY), finishLesson(none, lesson, NOW));
    expect([none, yes, slip, ear].map((b) => markOf(b, words.a))).toEqual([null, 'yes', 'no', 'ear']);
  });
  it('小签：挑的时候说不认识，后来考听选对了就不写「不认识」；又听错了，再写回来；考过以后改口的，听他的', () => {
    const no = finishLesson(sift(none, 'a', false, NOW), lesson, NOW), right = answerWord(no, 'a', 'ear', true, NOW + DAY), wrong = answerWord(right, 'a', 'ear', false, NOW + 4 * DAY);
    expect([no, right, wrong, sift(right, 'a', false, NOW + 2 * DAY)].map((b) => markOf(b, words.a))).toEqual(['no', 'yes', 'no', 'no']);
  });
  it('教它的那一节已经学过了，再说不认识：直接进复习；还没学到的，等那一节教', () => {
    const did: Base = { ...none, lessons: { '1-01': 1 } }, due = (b: Base) => wordsDue(b, words, NOW + DAY).map((x) => x.id);
    expect(due(choose(did, head, 'a', false, NOW))).toEqual(['a']); expect(due(choose(did, head, 'b', false, NOW))).toEqual([]);
    expect(choose(did, head, 'a', false, NOW).lessons).toEqual({ '1-01': 1 }); expect(choose(did, head, 'a', true, NOW).words.a.ear).toBeUndefined();
  });
});

it('词的一轮：放不出声音的，听的先不考，说的照考', () => {
  const ws = { a: { ...words.a, recording: 'x' }, b: words.b }, xs = [{ id: 'a', lane: 'ear' }, { id: 'b', lane: 'ear' }, { id: 'b', lane: 'say' }, { id: '没有的', lane: 'say' }] as const;
  expect(xs.map(askable(ws, false))).toEqual([true, false, true, false]); expect(xs.map(askable(ws, true))).toEqual([true, true, true, false]);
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
  it('卡上是哪一节：学到一半的先，不管是不是接下来该学的；学完了、课程里没有了，回到该学的', () => {
    const on = startLesson(none, '1-02', NOW);
    expect(lessonNow(none, head)).toEqual({ id: '1-01', half: false }); expect(lessonNow(on, head)).toEqual({ id: '1-02', half: true });
    expect(lessonNow(finishLesson(on, { id: '1-02', words: ['b'] }, NOW), head)).toEqual({ id: '1-01', half: false }); expect(lessonNow({ ...on, lessons: { '1-02': 1 } }, head)).toEqual({ id: '1-01', half: false });
    expect(lessonNow(startLesson(none, '9-99', NOW), head)).toEqual({ id: '1-01', half: false });
  });
  it('正文没写齐的时候看得出来', () => { expect(whole(head)).toBe(true); expect(whole({ ...head, lessons: head.lessons.slice(0, 1) })).toBe(false); });
});

describe('学到一半', () => {
  it('记着的位置：走过的词记录里有才作数，清空过记录的不作数；一个词都不用出的一直作数', () => {
    const b = sift(none, 'a', false, NOW), at = (step: 0 | 1 | 2 | 3, n: number, ids = ['a', 'b']) => ({ at: { step, n }, ids, again: [] });
    expect(holds(b, at(0, 1))).toBe(true); expect(holds(b, at(1, 2))).toBe(true); expect(holds(none, at(1, 2))).toBe(false); expect(holds(none, at(0, 0))).toBe(true); expect(holds(none, at(1, 0, []))).toBe(true);
  });
});

describe('听一听：答错的末尾再来', () => {
  const one = { say: { ...say, ja: 'A', zh: '甲' }, vs: { ...say, ja: 'B', zh: '乙' }, opts: ['乙', '甲', '丙'], ok: 1 }, two = { ...one, opts: ['甲', '丁'], ok: 0 }, l = { hear: [one, two] }, right = (x: ReturnType<typeof hearAt>) => x && x.h.opts[x.h.ok] === x.h.say.zh;
  it('换成比着的那句来问，答案跟着换；选项换位置，还是只有一个对', () => {
    const same = hearAt(l, [0, -1], 2)!, flip = hearAt(l, [0, -1], 3)!;
    expect([same.h.say.ja, same.h.vs.ja, right(same), same.back]).toEqual(['A', 'B', true, true]); expect([flip.h.say.ja, flip.h.vs.ja, right(flip), flip.i]).toEqual(['B', 'A', true, 0]); expect(same.h.opts).toEqual(['丙', '甲', '乙']);
    expect(hearAt(l, [], 1)).toMatchObject({ i: 1, back: false }); expect(hearAt(l, [], 2)).toBeNull(); expect(hearAt(l, [7], 2)).toBeNull();
  });
  it('比着的那句放不了音，或者选项里没有它的意思：照原样再来', () => {
    expect([againOf(0, one, true, 0.1), againOf(0, one, true, 0.9), againOf(0, one, false, 0.1), againOf(1, two, true, 0.1)]).toEqual([-1, 0, 0, 1]);
  });
  it('多一题，这一步就多一张，走完才到「用法」', () => {
    expect(land({ step: 1, n: 1 }, sizes(lesson, 2, 1))).toEqual({ step: 1, n: 1 }); expect(land({ step: 1, n: 2 }, sizes(lesson, 2, 1))).toEqual({ step: 2, n: 0 });
  });
});
