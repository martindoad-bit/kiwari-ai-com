import { describe, expect, it } from 'vitest';
import { hear, nextClip, poolOf, toggleLater } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn, Note, Range } from '../types';
import { countsOf, idsOf, noteLines, pickUp } from './streamQueue';

const NOW = new Date(2026, 11, 24, 10).getTime(), R: Range = { scene: 2, unit: null, want: 2 };
const note = (id: string, recording: string, at: number, known?: number): Note => ({ id, kind: 'say', ja: id, zh: '', from: { clip: '2.2-01', line: 0, ja: 'x', zh: 'y', recording }, at, again: 0, ...(known ? { known } : {}) });

describe('泛听放什么', () => {
  it('这个范围：一段不多一段不少，跟「下一段」给的一样，没听过的在前', () => {
    let l: Learn = emptyLearn();
    const pool = poolOf(R).map((c) => c.id);
    for (const id of pool.slice(0, 5)) l = hear(l, id, 20, NOW - 5000);
    const ids = idsOf('here', l, R, NOW);
    expect([...ids].sort()).toEqual([...pool].sort());
    expect(ids[0]).toBe(nextClip(l, R, NOW)!.id);
    expect(ids.slice(-5).sort()).toEqual(pool.slice(0, 5).sort());
  });
  it('放过几段以后再来，接着往下', () => {
    let l: Learn = emptyLearn();
    const ids = idsOf('here', l, R, NOW);
    for (let i = 0; i < 3; i++) l = hear(l, ids[i], 20, NOW + i);
    expect(idsOf('here', l, R, NOW + 10)).not.toContain(undefined);
    expect(idsOf('here', l, R, NOW + 10).slice(0, 10)).not.toEqual(expect.arrayContaining([ids[0]]));
  });
  it('听过的、回头再听的：最久没听的先', () => {
    let l: Learn = emptyLearn();
    for (const [id, t] of [['2.2-01', 3], ['2.2-02', 1], ['2.2-03', 2]] as const) l = hear(l, id, 20, NOW + t);
    expect(idsOf('heard', l, R, NOW)).toEqual(['2.2-02', '2.2-03', '2.2-01']);
    l = toggleLater(toggleLater(l, '2.2-01', NOW + 5), '2.2-03', NOW + 6);
    expect(idsOf('later', l, R, NOW)).toEqual(['2.2-03', '2.2-01']);
    expect(countsOf(l, null)).toEqual({ here: 0, heard: 3, later: 2, notes: 0 });
  });
  it('学习本：新记的先，记住了的不放，同一句只放一次', () => {
    const l = { ...emptyLearn(), book: [note('a', '1.mp3', 1), note('b', '2.mp3', 3), note('c', '2.mp3', 2), note('d', '3.mp3', 9, 9)] };
    expect(idsOf('notes', l, null, NOW)).toEqual(['2.mp3', '1.mp3']);
    expect(noteLines(l).get('2.mp3')!.map((n) => n.id)).toEqual(['b', 'c']);
  });
});
describe('学习本里只放一部分', () => {
  const l = { ...emptyLearn(), book: [note('a', '1.mp3', NOW - 86400_000), note('b', '2.mp3', NOW - 86400_000 + 5), note('c', '3.mp3', NOW - 5 * 86400_000), note('d', '4.mp3', NOW - 1000), { ...note('e', '5.mp3', NOW - 6 * 86400_000), kind: 'word' as const }] };
  it('一栏', () => { expect(idsOf('notes', l, null, NOW, undefined, 'word')).toEqual(['5.mp3']); });
  it('最近一天记的：今天刚记的不算', () => { expect(idsOf('notes', l, null, NOW, undefined, 'last')).toEqual(['2.mp3', '1.mp3']); });
});
describe('回来接着放', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('走开一会儿，还在那一条；顺序照旧', () => { expect(pickUp('here', ['d', 'a', 'b', 'c'], { ids, at: 2, t: NOW - 1000 }, NOW)).toEqual({ ids, at: 2 }); });
  it('隔久了，或者里面的东西变了，重新排', () => {
    expect(pickUp('here', ['d', 'a', 'b', 'c'], { ids, at: 2, t: NOW - 2 * 3600_000 }, NOW)).toEqual({ ids: ['d', 'a', 'b', 'c'], at: 0 });
    expect(pickUp('later', ['a', 'b'], { ids, at: 2, t: NOW }, NOW)).toEqual({ ids: ['a', 'b'], at: 0 });
  });
  it('句子：新记的先，再从上次停的那句接着', () => { expect(pickUp('notes', ['new', 'a', 'b', 'd'], { ids, at: 2, t: NOW - 9 * 3600_000 }, NOW)).toEqual({ ids: ['new', 'd', 'a', 'b'], at: 0 }); });
});
