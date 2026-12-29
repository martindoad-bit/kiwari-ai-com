/** 每天哪几句新的、复习哪几句、每组学到哪了 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Mem, MemBox } from '../store';
import type { Phrases } from './data';
import { dues, learned, news, shelves } from './plan';

const all = JSON.parse(readFileSync('../content/phrases.json', 'utf8')) as Phrases, D = 20820;
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D + 3, last: D, from: D, n: 1, tries: [{ day: D, g: 3, k: 'mean' }], ...x });
const box = (items: Record<string, Mem> = {}, lines = 5): MemBox => ({ items, set: { words: 10, lines } });

describe('新的', () => {
  it('一天五句，四十天学完：每天两边都有，照组往下，一句不漏', () => {
    let b = box(); const seen: string[] = [], group = (id: string) => all.groups.findIndex((g) => g.lines.includes(id)); let last = 0;
    for (let day = D; day < D + 40; day++) {
      const xs = news(b, all, day); expect(xs).toHaveLength(5); expect(new Set(xs.map((id) => all.lines[id].side)).size, xs.join()).toBe(2);
      for (const id of xs) { expect(group(id)).toBeGreaterThanOrEqual(last); last = group(id); }
      seen.push(...xs); b = box({ ...b.items, ...Object.fromEntries(xs.map((id) => [id, mem({ from: day, last: day })])) }); expect(news(b, all, day)).toEqual([]);
    }
    expect(new Set(seen).size).toBe(200); expect(news(b, all, D + 40)).toEqual([]);
  });
  it('学了两句，今天还有三句；别的东西、昨天学的不占份额；还想学的再给；一天零句就是零句', () => {
    const [a, c] = news(box(), all, D); expect(learned(box({ [a]: mem(), [c]: mem({ from: D - 1 }), 'w:会社': mem(), 's:9-01': mem({ easy: true }) }), D)).toBe(1); expect(news(box({ [a]: mem(), [c]: mem(), 'w:会社': mem(), 'l:1.1-01/0': mem() }), all, D)).toHaveLength(3); expect(news(box({ [a]: mem({ from: D - 1 }) }), all, D)).toHaveLength(5);
    expect(news(box({}, 0), all, D)).toEqual([]); expect(news(box({}, 0), all, D, 5)).toHaveLength(5); const full = box(Object.fromEntries(news(box(), all, D).map((id) => [id, mem()]))); expect(news(full, all, D, 5)).toHaveLength(5);
  });
});

describe('复习', () => {
  const b = box({ 's:1-01': mem({ due: D, last: D - 3 }), 's:1-02': mem({ due: D - 5, last: D - 30 }), 's:1-03': mem({ due: D + 1, last: D - 3 }), 's:1-04': mem({ due: D, last: D - 3, off: true }), 's:1-05': mem(), 's:99-1': mem({ due: D, last: D - 3 }), 'w:会社': mem({ due: D, last: D - 3 }), 'l:1.1-01/0': mem({ due: D, last: D - 9 }), 'l:1.1-02/0': mem({ due: D, last: D - 9 }) });
  it('到日子的，最可能忘了的在前；点了不再复习的、今天答过的、稿子里没了的不来；自己收来的没给就不算', () => { expect(dues(b, all, D)).toEqual(['s:1-02', 's:1-01']); });
  it('自己收来的一起排，没考过的在后面；考不了的不来', () => { expect(dues(b, { ...all, own: { lines: {}, due: ['l:1.1-01/0', 'l:3.1-01/2'], cant: ['l:1.1-02/0'], away: [] } }, D)).toEqual(['s:1-02', 'l:1.1-01/0', 's:1-01', 'l:3.1-01/2']); });
  it('今天答过的不算还剩：自己收来的那份是早先备的，也一样', () => { const own = { lines: {}, due: ['l:1.1-01/0', 'l:3.1-01/2', 'l:3.1-01/3'], cant: [], away: [] }; expect(dues(box({ ...b.items, 's:1-02': mem({ due: D + 9 }), 'l:1.1-01/0': mem({ due: D + 9 }), 'l:3.1-01/2': mem({ due: D + 1, tries: [{ day: D, g: 1, k: 'mean' }] }), 'l:3.1-01/3': mem({ due: D, last: D - 1, off: true }) }), { ...all, own }, D)).toEqual(['s:1-01']); });
});

// 掌握要三个不同的日子、两种问法答对过，要说的还得真说出来过（裁决 142）
it('每组学到哪：几句在学、几句掌握，正学到哪一组', () => {
  const s = shelves(box({ 's:1-01': mem({ s: 30, tries: [{ day: D - 16, g: 3, k: 'pick' }, { day: D - 14, g: 3, k: 'build' }, { day: D, g: 3, k: 'say' }] }), 's:1-06': mem(), 's:1-02': mem({ s: 30, tries: [{ day: D - 16, g: 3, k: 'pick' }, { day: D - 14, g: 3, k: 'say' }, { day: D - 7, g: 3, k: 'build' }, { day: D, g: 1, k: 'say' }] }) }), all); expect(s.groups).toHaveLength(all.groups.length);
  expect(s.groups[0]).toMatchObject({ id: all.groups[0].id, all: 9, learning: 2, mastered: 1, now: true }); expect(s.groups[1].now).toBeUndefined(); expect(s.groups[0].lines.find((l) => l.id === 's:1-01')).toEqual({ id: 's:1-01', side: 'me', state: 'mastered' });
  expect([s.them, s.me]).toEqual([{ all: 100, learning: 1, mastered: 0 }, { all: 100, learning: 1, mastered: 1 }]);
});
