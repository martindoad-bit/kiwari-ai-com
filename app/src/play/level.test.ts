import { describe, expect, it } from 'vitest';
import { STEPS, type Step } from '../grade';
import type { Pile } from '../types';
import { around, asStep, nearest, stepOf, turnFor, turnTo } from './level';

/* ---------- 1 到 5 档 ---------- */
it('他拨在几档：定过的就是它；没定过的照老的三档猜。存着的老写法读得懂，坏的是 null', () => {
  expect([stepOf({ level: 'easy' }), stepOf({ level: 'hard' }), stepOf({ level: 'long' }), stepOf({ grade: 4, level: 'easy' }), stepOf({ grade: 1, level: 'long' })]).toEqual([2, 3, 5, 4, 1]);
  expect([1, 5, 'easy', 'hard', 'long', 0, 6, 2.5, '3', 'max', null, undefined, {}].map(asStep)).toEqual([1, 5, 2, 3, 5, null, null, null, null, null, null, null, null]);
});
it('没有的那一档退到哪：容易些的里最近的先，再没有才往难里找。上下各是最近的一档，没有的跳过去', () => {
  const at = (step: Step, steps: Step[]) => Object.values(around(step, steps));
  expect([at(2, [1, 2, 3]), at(2, [3, 4, 5]), at(3, [1, 4]), at(5, [1, 2, 4]), at(1, [4]), at(4, [])]).toEqual([[2, 1, 3], [3, null, 4], [1, null, 4], [4, 2, null], [4, null, null], [null, null, null]]);
});
describe('一段放完，给不给挪一档', () => {
  const on = (step: Step, steps: readonly Step[], o: Partial<Parameters<typeof turnTo>[0]> = {}) => turnTo({ step, steps, misses: 0, done: false, streak: 0, wrong: false, ...o });
  it('没听懂、答错，给容易一档的；连着答对两段，给难一档的；一次只挪一档', () => {
    for (const s of STEPS) {
      const down = s > 1 ? s - 1 : null, up = s < 5 ? s + 1 : null;
      expect([on(s, STEPS, { misses: 1 }), on(s, STEPS, { wrong: true }), on(s, STEPS, { streak: 2, wrong: true }), on(s, STEPS, { streak: 2 }), on(s, STEPS, { streak: 9 })], `${s}`).toEqual([down, down, down, up, up]);
      expect([on(s, STEPS), on(s, STEPS, { streak: 1 })], `${s} 什么都没碰、只对一段`).toEqual([null, null]);
    }
  });
  it('这一档放完了，给难一档的；没听懂的先给容易的；已经是最容易的，还是给难的', () => { expect([on(3, STEPS, { done: true }), on(3, STEPS, { done: true, misses: 1 }), on(1, STEPS, { done: true, misses: 1 }), on(5, STEPS, { done: true })]).toEqual([4, 2, 2, null]); });
  it('这件事没有的跳过去；拨的那一档没有，照实际放的那一档挪', () => {
    expect([on(3, [1, 3, 5], { streak: 2 }), on(3, [1, 3, 5], { misses: 1 }), on(4, [1, 2, 3], { misses: 1 }), on(4, [1, 2, 3], { streak: 2 })]).toEqual([5, 1, 2, null]);
    for (const s of STEPS) for (const o of [{ misses: 1 }, { streak: 5 }, { done: true }]) expect([on(s, [3], o), on(s, [], o)]).toEqual([null, null]);
  });
  it('他要 2，这件事最容易的是 3：没听懂，放完了也不请他去 4；听懂了才给', () => { expect([on(2, [3, 4, 5], { misses: 1 }), on(2, [3, 4, 5], { misses: 1, done: true }), on(2, [3, 4, 5], { streak: 2 }), on(2, [3, 4, 5], { done: true })]).toEqual([null, null, 4, 4]); });
});

/* ---------- 老的三堆【页面换完就删】 ---------- */

const at = (level: 'easy' | 'hard', o: Partial<Omit<Parameters<typeof turnFor>[0], 'level'>> = {}) => turnFor({ level, misses: 0, done: false, streak: 0, wrong: false, ...o });
it('难的那堆里按过「没听懂」、或者刚答错，给「容易点」', () => expect([at('hard', { misses: 1 }), at('hard', { misses: 3 }), at('hard', { wrong: true }), at('hard', { misses: 1, done: true })]).toEqual(['easy', 'easy', 'easy', 'easy']));
it('难的那堆里没按也没答错，不给：连着答对、放完了都一样', () => expect([at('hard'), at('hard', { streak: 5 }), at('hard', { done: true })]).toEqual([null, null, null]));
it('容易的那堆里什么都不碰，不给「难一点」：没按「没听懂」不等于听懂', () => expect(at('easy')).toBeNull());
it('容易的那堆里连着答对两段才给「难一点」，一段不够', () => expect([at('easy', { streak: 1 }), at('easy', { streak: 2 }), at('easy', { streak: 3 })]).toEqual([null, 'hard', 'hard']));
it('连着答对过，可是这一段按了「没听懂」或者刚答错，不给', () => expect([at('easy', { streak: 2, misses: 1 }), at('easy', { streak: 2, wrong: true })]).toEqual([null, null]));
it('容易的放完了，答得怎样都给「难一点」', () => expect([at('easy', { done: true }), at('easy', { done: true, misses: 2 }), at('easy', { done: true, wrong: true })]).toEqual(['hard', 'hard', 'hard']));

const all: Pile[] = ['easy', 'hard', 'long'], on = (level: Pile, piles: Pile[], o: Parameters<typeof at>[1] = {}) => turnFor({ level, piles, misses: 0, done: false, streak: 0, wrong: false, ...o });
it('三档都有：稍难里连着答对两段、放完了，给进阶；什么都不碰、只对一段、这一段没听懂，不给', () => {
  expect([on('hard', all, { streak: 2 }), on('hard', all, { done: true })]).toEqual(['long', 'long']); expect([on('hard', all), on('hard', all, { streak: 1 })]).toEqual([null, null]);
  expect([on('hard', all, { streak: 2, misses: 1 }), on('hard', all, { streak: 2, wrong: true }), on('hard', all, { done: true, misses: 1 })]).toEqual(['easy', 'easy', 'easy']);
});
it('简单的不越过稍难；进阶里没听懂、答错退到稍难，不一下退到简单；听懂了、放完了不给', () => {
  expect([on('easy', all, { streak: 5 }), on('easy', all, { done: true })]).toEqual(['hard', 'hard']); expect([on('long', all, { misses: 1 }), on('long', all, { wrong: true }), on('long', all, { misses: 2, done: true })]).toEqual(['hard', 'hard', 'hard']); expect([on('long', all), on('long', all, { streak: 5 }), on('long', all, { done: true })]).toEqual([null, null, null]);
});
it('没有的那一档不给；拨在它没有的那一档上，照实际放的那一堆算', () => {
  const two: Pile[] = ['easy', 'hard']; expect([on('hard', two, { streak: 5 }), on('hard', two, { done: true })]).toEqual([null, null]); expect([on('long', two, { misses: 1 }), on('long', two, { streak: 5 }), on('long', two, { done: true })]).toEqual(['easy', null, null]);
  expect([on('easy', ['easy', 'long'], { done: true }), on('hard', ['easy', 'long'], { streak: 2 }), on('hard', ['easy', 'long'], { misses: 1 }), on('long', ['easy', 'long'], { misses: 1 })]).toEqual(['long', 'long', null, 'easy']);
  for (const piles of [['easy'], ['hard'], ['long'], []] as Pile[][]) for (const l of all) for (const o of [{ misses: 1 }, { streak: 5 }, { done: true }, { wrong: true, done: true }]) expect(on(l, piles, o)).toBeNull();
});
it('没说有哪几档的，只当有简单和稍难：不会冒出一个放不出来的进阶', () => { expect([at('hard', { streak: 5 }), at('hard', { done: true })]).toEqual([null, null]); expect(turnFor({ level: 'long', misses: 1, done: false, streak: 0, wrong: false })).toBe('hard'); });
it('没有的那一档退到哪：先退容易的，再没有才往难里找；一档都没有是 null', () => {
  expect([nearest('long', ['easy', 'hard']), nearest('long', ['easy']), nearest('hard', ['easy', 'long']), nearest('hard', ['long']), nearest('easy', ['hard', 'long']), nearest('easy', ['long']), nearest('hard', all), nearest('easy', [])]).toEqual(['hard', 'easy', 'easy', 'long', 'hard', 'long', 'hard', null]);
});
