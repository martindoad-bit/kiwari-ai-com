import { expect, it } from 'vitest';
import type { Pile } from '../types';
import { nearest, turnFor } from './level';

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
