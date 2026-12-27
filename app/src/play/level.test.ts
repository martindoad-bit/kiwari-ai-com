import { expect, it } from 'vitest';
import { turnFor } from './level';

const at = (level: 'easy' | 'hard', o: Partial<Omit<Parameters<typeof turnFor>[0], 'level'>> = {}) => turnFor({ level, misses: 0, done: false, streak: 0, wrong: false, ...o });
it('难的那堆里按过「没听懂」、或者刚答错，给「容易点」', () => expect([at('hard', { misses: 1 }), at('hard', { misses: 3 }), at('hard', { wrong: true }), at('hard', { misses: 1, done: true })]).toEqual(['easy', 'easy', 'easy', 'easy']));
it('难的那堆里没按也没答错，不给：连着答对、放完了都一样', () => expect([at('hard'), at('hard', { streak: 5 }), at('hard', { done: true })]).toEqual([null, null, null]));
it('容易的那堆里什么都不碰，不给「难一点」：没按「没听懂」不等于听懂', () => expect(at('easy')).toBeNull());
it('容易的那堆里连着答对两段才给「难一点」，一段不够', () => expect([at('easy', { streak: 1 }), at('easy', { streak: 2 }), at('easy', { streak: 3 })]).toEqual([null, 'hard', 'hard']));
it('连着答对过，可是这一段按了「没听懂」或者刚答错，不给', () => expect([at('easy', { streak: 2, misses: 1 }), at('easy', { streak: 2, wrong: true })]).toEqual([null, null]));
it('容易的放完了，答得怎样都给「难一点」', () => expect([at('easy', { done: true }), at('easy', { done: true, misses: 2 }), at('easy', { done: true, wrong: true })]).toEqual(['hard', 'hard', 'hard']));
