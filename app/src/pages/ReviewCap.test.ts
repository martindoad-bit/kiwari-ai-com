/** 一天最多一百个（裁决 136）：最该复习的在前；在哪一页做、先做哪样，今天轮到的都是同一批；做完就是做完了，不会又冒出来；排在后面的一个不少 */
import { expect, it } from 'vitest';
import { dayNo } from '../engine/day';
import { due, next } from '../memory';
import { ownCount } from '../phrases';
import { lost } from '../review';
import type { Grade, Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { MOST, todays } from './ReviewCap';

const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW), DAY = 86400000;
const mem = (ago: number, s: number, x: Partial<Mem> = {}): Mem => ({ s, d: 5, due: D - 1, last: D - ago, from: D - ago - 9, n: 1, tries: [{ day: D - ago, g: 3, k: 'ear' }], ...x });
/** 停了三个星期：几个单词、几句 200 句里的，忘的程度各不一样 */
const back = (words: number, lines: number): MemBox => ({ items: Object.fromEntries([...Array.from({ length: words }, (_, i) => [`w:${i}`, mem(21, 1 + ((i * 7) % 19))]), ...Array.from({ length: lines }, (_, i) => [`s:1-${i}`, mem(21, 1 + ((i * 5) % 17))])]), set: { words: 10, lines: 5 } });
/** 听对话的时候没听懂的几句。old：都考过，今天又到日子了 */
const heard = (n: number, box: MemBox, old = false): [Learn, MemBox] => { let l = emptyLearn(); const items = { ...box.items }; for (let i = 0; i < n; i++) { const clip = `1.${1 + (i % 5)}-0${1 + (Math.floor(i / 5) % 6)}`, line = Math.floor(i / 30); l = lost(l, clip, line, NOW - 40 * DAY); if (old) items[`l:${clip}/${line}`] = mem(21, 5); } return [l, { ...box, items }]; };
const all = (l: Learn, m: MemBox, day = D) => { const t = todays(l, m, day); return t.words.length + t.lines.length + t.own; };
const did = (m: MemBox, ids: string[], g: Grade = 3, day = D): MemBox => ({ ...m, items: { ...m.items, ...Object.fromEntries(ids.map((id) => [id, next(m.items[id], g, day, 'ear')])) } });

it('不到一百个的，一个不少，没有排在后面的', () => { const [l, m] = heard(3, back(12, 4)), t = todays(l, m, D); expect([t.words.length, t.lines.length, t.own, t.later, t.did]).toEqual([12, 4, 3, 0, 0]); });
it('停了三个星期回来：一百个，最可能忘了的在前；他自己收来的几句都在里头；写着后面还有几个', () => {
  const [l, m] = heard(12, back(286, 41)), t = todays(l, m, D), own = ownCount(l, m, D); expect(own).toBe(10); expect(t.own).toBe(own); expect(all(l, m)).toBe(MOST); expect(t.later).toBe(286 + 41 + own - MOST);
  expect(new Set([...t.words, ...t.lines])).toEqual(new Set(due(m, '', D).slice(0, MOST - own))); expect(t.words).toEqual(due(m, 'w:', D).slice(0, t.words.length)); expect(t.lines).toEqual(due(m, 's:', D).slice(0, t.lines.length));
});
it('先做单词、先做句子、对的错的混着：今天轮到的还是那一批，数一路往下，到 0 为止；后面几天的不会补上来', () => {
  const l = emptyLearn(); let m = back(286, 41); const t = todays(l, m, D), first = [...t.words, ...t.lines].sort();
  for (const [ids, g] of [[t.words.slice(0, 7), 1], [t.lines, 3], [t.words.slice(7, 30), 2], [t.words.slice(30), 3]] as [string[], Grade][]) {
    const was = all(l, m); m = did(m, ids, g); const now = todays(l, m, D); expect(all(l, m)).toBe(was - ids.length); expect(now.later).toBe(t.later); for (const id of [...now.words, ...now.lines]) expect(first).toContain(id);
  }
  expect(todays(l, m, D)).toEqual({ words: [], lines: [], own: 0, later: 227, did: 100 });
  // 还想做：再来一组二十个，做完还是「做完了」
  const more = todays(l, m, D, 20); expect(more.words.length + more.lines.length).toBe(20); expect(more.later).toBe(207); m = did(m, [...more.words, ...more.lines]); expect(all(l, m)).toBe(0); expect(todays(l, m, D)).toMatchObject({ later: 207, did: 120 });
});
it('第二天接着来，几天就清完了，一个没漏', () => {
  const l = emptyLearn(), seen = new Set<string>(); let m = back(286, 41), days = 0;
  for (; days < 9; days++) { const t = todays(l, m, D + days), ids = [...t.words, ...t.lines]; expect(ids.length).toBeLessThanOrEqual(MOST); for (const id of ids) seen.add(id); m = did(m, ids, 3, D + days); if (!t.later) break; }
  expect(seen.size).toBe(327); expect(days).toBeLessThan(6);
});
it('今天新学的不占名额；没考过的、点了不再复习的不来', () => {
  const m = back(120, 0), fresh = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`w:新${i}`, next(undefined, 3, D, 'ear')])); expect(todays(emptyLearn(), { ...m, items: { ...m.items, ...fresh } }, D)).toMatchObject({ did: 0, later: 20 });
  const off = Object.fromEntries(Object.entries(m.items).map(([id, x], i) => [id, i < 50 ? { ...x, off: true as const } : x])); expect(todays(emptyLearn(), { ...m, items: off }, D)).toMatchObject({ later: 0 });
});
it('他自己收来的很多：最多占一半，单词也排得上；单词少，空出来的给它', () => {
  const [l, m] = heard(80, back(286, 0), true), n = ownCount(l, m, D); expect(n).toBeGreaterThan(60); expect(todays(l, m, D)).toMatchObject({ own: 50, later: 286 + n - MOST }); expect(todays(l, m, D).words).toHaveLength(50);
  const [k, few] = heard(80, back(30, 0), true); expect(todays(k, few, D).words).toHaveLength(30); expect(todays(k, few, D).own).toBe(Math.min(70, ownCount(k, few, D)));
});
