import { expect, it } from 'vitest';
import { turnFor } from './level';

const at = (level: 'easy' | 'hard', misses: number, done = false, clean = !misses) => turnFor({ level, misses, clean, done });
it('难的那堆里按过一次「没听懂」就给「容易点」；没按过的不给', () => expect([at('hard', 1), at('hard', 3), at('hard', 0), at('hard', 0, true), at('hard', 1, true)]).toEqual(['easy', 'easy', null, null, 'easy']));
it('容易的那堆里一次没按就给「难一点」；按过的不给，再来一遍没按也不给', () => expect([at('easy', 0), at('easy', 1), at('easy', 0, false, false)]).toEqual(['hard', null, null]));
it('容易的放完了，按没按过都给「难一点」', () => expect([at('easy', 0, true), at('easy', 2, true)]).toEqual(['hard', 'hard']));
