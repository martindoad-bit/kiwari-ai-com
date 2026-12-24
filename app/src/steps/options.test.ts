import { describe, expect, it } from 'vitest';
import type { Unit } from '../types';
import { alike, sameAs, shuffle } from './options';

describe('选项', () => {
  it('字面一样的认得出来', () => {
    expect(alike('要袋子吗？', '要袋子吗')).toBe(true);
    expect(alike('大概什么时候好？', '什么时候好？')).toBe(true);
    expect(alike('要袋子吗？', '有积分卡吗？')).toBe(false);
  });
  it('同一个 seed 永远一样，换一个就不一样', () => { const xs = [...'abcdefgh']; expect(shuffle(xs, 'x')).toEqual(shuffle(xs, 'x')); expect(shuffle(xs, 'x')).not.toEqual(shuffle(xs, 'y')); expect(shuffle(xs, 'x').sort()).toEqual(xs); });
  it('编辑标了意思一样的，两边都认', () => {
    const u = { same: [['1.1-Q3/0', '1.1-Q5/3'], ['1.1-Q7', '1.1-Q8']] } as unknown as Unit;
    expect([sameAs(u, '1.1-Q3/0', '1.1-Q5'), sameAs(u, '1.1-Q5/3', '1.1-Q3'), sameAs(u, '1.1-Q3/1', '1.1-Q5'), sameAs(u, '1.1-Q7/4', '1.1-Q8')]).toEqual([true, true, false, true]);
  });
});
