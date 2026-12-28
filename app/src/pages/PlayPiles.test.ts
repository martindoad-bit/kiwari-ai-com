/** 播放页上的三堆（裁决 123）：段尾那个键拨到哪、写什么；播放列表怎么分 */
import { describe, expect, it } from 'vitest';
import { UNITS } from '../content';
import { levelOf, pileOf, pilesFor, queueOf, unitAt } from '../play/list';
import { groupsOf, inPile, turnAt } from './PlayPiles';

const [E, H, L] = (['easy', 'hard', 'long'] as const).map((p) => pileOf('1.1', p)), two = Object.keys(UNITS).find((u) => pilesFor(u).join() === 'easy,hard')!;
const at = (level: 'easy' | 'hard' | 'long', clip: string, o: Partial<Parameters<typeof turnAt>[0]> = {}) => turnAt({ unit: '1.1', clip, level, misses: 0, done: false, streak: 0, wrong: false, ...o });
it('拿来试的：1.1 三堆都有', () => { expect(pilesFor('1.1')).toEqual(['easy', 'hard', 'long']); expect(two).toBeTruthy(); });

describe('段尾那个键', () => {
  it('往难的拨，写的是到了哪：难一点、长对话', () => { expect([at('easy', E[0], { streak: 2 }), at('hard', H[0], { streak: 2 }), at('hard', H[0], { done: true })]).toEqual([{ to: 'hard', name: 'hard' }, { to: 'long', name: 'long' }, { to: 'long', name: 'long' }]); });
  it('往回拨，都写「简单点」：长对话回稍难，不写成「难一点」', () => { expect([at('hard', H[0], { misses: 1 }), at('long', L[0], { misses: 1 })]).toEqual([{ to: 'easy', name: 'easy' }, { to: 'hard', name: 'easy' }]); });
  it('什么都没碰，不给；长对话听懂了，没有更难的', () => { expect([at('easy', E[0]), at('hard', H[0]), at('long', L[0]), at('long', L[0], { done: true, streak: 3 })]).toEqual([null, null, null, null]); });
  it('没有长对话的事：稍难里不给「长对话」；拨在长对话上，放的是稍难，没听懂退到简单', () => { const h = pileOf(two, 'hard')[0]; expect([at('hard', h, { unit: two, streak: 5 }), at('long', h, { unit: two, done: true }), at('long', h, { unit: two, misses: 1 })]).toEqual([null, null, { to: 'easy', name: 'easy' }]); });
  it('拨着稍难，点了一段长的没听懂：下一段本来就回稍难，不叫他再退到简单，也不请他去长对话', () => { expect([at('hard', L[0], { misses: 1 }), at('hard', L[0], { misses: 1, done: true }), at('easy', H[0], { misses: 1 })]).toEqual([null, null, null]); expect(at('hard', L[0], { done: true })).toEqual({ to: 'long', name: 'long' }); expect(at('hard', E[0], { misses: 1 })).toEqual({ to: 'easy', name: 'easy' }); });
});
it('连着答对只数现在放的这一堆：拨在它没有的那一档上，照实际放的算', () => { const all = [E[0], H[0], L[0]]; expect((['easy', 'hard', 'long'] as const).map((p) => all.filter(inPile('1.1', p)))).toEqual([[E[0]], [H[0]], [L[0]]]); const h = pileOf(two, 'hard')[0]; expect([h].filter(inPile(two, 'long'))).toEqual([h]); });

describe('播放列表', () => {
  it('正放着的这件事三堆都在，由易到难；别的事只有拨着的那一堆；单子上的一段不少、不重', () => {
    for (const level of ['easy', 'hard', 'long'] as const) {
      const src = { by: 'unit', unit: '1.1', level } as const, ids = queueOf(src), xs = groupsOf(src, ids, '1.1'), mine = xs.filter((g) => g.unit === '1.1'), all = xs.flatMap((g) => g.ids);
      expect(mine.map((g) => g.pile)).toEqual(['easy', 'hard', 'long']); expect(mine.map((g) => g.ids)).toEqual([E, H, L]);
      expect(xs.filter((g) => g.unit !== '1.1').every((g) => g.ids.every((x) => ids.includes(x)))).toBe(true); expect(ids.filter((x) => !all.includes(x))).toEqual([]); expect(new Set(all).size).toBe(all.length);
      for (const g of xs) if (g.pile) expect(g.ids.map(levelOf).every((p) => p === g.pile)).toBe(true);
    }
  });
  it('从中间那件事听起的，也是它展开；没说是哪件的，照单子分', () => {
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const, ids = queueOf(src), u = unitAt(src, ids, ids.length - 1); expect(u).not.toBe('1.1');
    const xs = groupsOf(src, ids, u); expect(xs.filter((g) => g.unit === u).map((g) => g.pile)).toEqual(pilesFor(u)); expect(xs.filter((g) => g.unit === '1.1')).toHaveLength(1);
    const plain = groupsOf(src, ids, null); expect(plain.flatMap((g) => g.ids)).toEqual(ids); expect(new Set(plain.map((g) => g.unit)).size).toBe(plain.length);
  });
  it('只有一堆的，不写是哪一堆', () => { const u = Object.keys(UNITS).find((x) => pilesFor(x).length === 1); if (!u) return; const src = { by: 'unit', unit: u, level: 'easy' } as const, ids = queueOf(src); expect(groupsOf(src, ids, u).find((g) => g.unit === u)?.pile).toBeNull(); });
});
