import { expect, it } from 'vitest';
import { emptyLearn } from '../store/shape';
import type { Learn, Pile } from '../types';
import { pileOf } from './list';
import { resumeOf } from './resume';

const heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: 1 }])), hard = pileOf('1.1', 'hard'), longs = pileOf('1.1', 'long');
/** 点进过 1.1，拨在 level 上；stay 停在哪；dial 停下的时候开关在哪 */
const at = (level: Pile, stay: [string, number] | null, clips: string[] = [], dial: Pile | null = level) => { const l = emptyLearn(), learn: Learn = { ...l, prefs: { ...l.prefs, level }, recent: [{ scene: 1, unit: '1.1' }], clips: heard(clips), stays: stay ? { [stay[0].includes('.L') || hard.includes(stay[0]) ? '1.1+' : '1.1']: { clip: stay[0], line: stay[1], at: 9 } } : {} }, x = resumeOf(learn, { dial }); return x && [x.way, x.level, x.clip]; };

it('一处都没去过：没有', () => expect(resumeOf(emptyLearn(), { dial: null })).toBeNull());
it('平常照开关：停在哪接哪，都听完了练一练', () => {
  expect([at('hard', [hard[1], 3]), at('easy', ['1.1-01', 2]), at('long', [longs[0], 9]), at('hard', null, hard)]).toEqual([['resume', 'hard', hard[1]], ['resume', 'easy', '1.1-01'], ['resume', 'long', longs[0]], ['drill', 'hard', undefined]]);
});
it('拨着稍难、停在长对话中间：接着它，稍难的都听完了也不写「练一练」；打开时不知道那时候拨在哪的，也接', () => {
  for (const clips of [[], hard.slice(0, 2), hard]) for (const dial of ['hard', null] as const) expect(at('hard', [longs[0], 9], clips, dial)).toEqual(['resume', 'long', longs[0]]);
});
it('停下以后自己拨过来的、停在一段开头的、拨着简单的：照开关', () => {
  expect([at('hard', [longs[0], 9], hard, 'long'), at('hard', [longs[1], 0], hard), at('easy', [longs[0], 9])].map((x) => x?.slice(0, 2))).toEqual([['drill', 'hard'], ['drill', 'hard'], ['resume', 'easy']]);
});
