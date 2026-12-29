/** 下面那张单子：摆的跟会考的是同一批；没听懂的，答对一回还在，掌握了才拿走；哪天再来写得准 */
import { expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { lost, mute, reviewed } from '../review';
import type { Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import { next } from '../memory';
import { memId, ownIn, whenOf } from './ReviewList';
import { addBare, ownFrom } from './ReviewOwn';

const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW), DAY = 86400000, NONE = new Set<string>(), JA = 'レジ袋はご利用になりますか？';
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 9, n: 1, tries: [{ day: D - 3, g: 3, k: 'mean' }], ...x });
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
const ids = (l: ReturnType<typeof emptyLearn>, m = box(), now = NOW) => ownIn(l, m, now).map((x) => memId(l, x));

it('没听懂的，答对一回还在单子上，写着听懂了；掌握了才拿走', () => {
  const l = lost(emptyLearn(), '1.1-01', 0, NOW), id = 'l:1.1-01/0'; expect(ids(l)).toEqual([id]);
  const day = D + 1, now = NOW + DAY, m = box({ [id]: next(undefined, 3, day, 'mean') }), after = reviewed(l, { id, k: 'mean' }, 3, now);
  for (const d of [0, 1]) { const [x, ...rest] = ownIn(after, m, now + d * DAY); expect(rest).toEqual([]); expect(x).toMatchObject({ tab: 'line', missed: 'ear', mended: true, unit: '1.1' }); expect(memId(after, x)).toBe(id); }
  expect(ids(after, box({ [id]: mem({ s: 40, due: D + 40, last: D, tries: [{ day: D, g: 3, k: 'mean' }] }) }), now + DAY)).toEqual([]);
  // 点了不再复习的，拿走
  const key = Object.keys(after.cards)[0]; expect(ids(mute(after, key, now), m, now + DAY)).toEqual([]);
});
it('以前「没说出来」的不摆：这里不考说，摆着永远拿不走；收藏的都在', () => {
  const l = lost(emptyLearn(), '1.1-01', 0, NOW), key = Object.keys(l.cards)[0], said = { ...l, cards: { [key]: { ...l.cards[key], tried: l.cards[key].tried.map((t) => ({ ...t, kind: 'say' as const })) } } }; expect(ids(said)).toEqual([]);
  const own = addNote(said, ownFrom({ ja: JA, zh: '要袋子吗？', way: 'ear' }, NOW), NOW); expect(ids(own)).toEqual([`n:o:${NOW}`]); expect(ids(addBare(own, '想说的一句', NOW + 1)).length).toBe(2);
});
it('200 句里答错了的，不当成他收来的：它自己会来', () => {
  const l = reviewed(emptyLearn(), { id: 's:2-01', k: 'mean' }, 1, NOW), wrong = mem({ last: D, due: D + 1, tries: [{ day: D, g: 1, k: 'mean' }] }); expect(ids(l, box({ 's:2-01': wrong }))).toEqual([]);
  // 同一句，他自己听的时候没听懂，是他的
  expect(ids(l, box({ 's:2-01': mem() }))).toHaveLength(1);
});
it('哪天再来：今天要考的是 0，考过的照记忆曲线，今天刚收的明天来；还没排上的不写', () => {
  const id = 'l:1.1-01/0'; expect(whenOf(id, box(), D, new Set([id]), NONE)).toBe(0); expect(whenOf(id, box({ [id]: mem({ due: D + 5 }) }), D, NONE, NONE)).toBe(5);
  expect(whenOf(id, box(), D, NONE, new Set([id]))).toBe(1); expect(whenOf(id, box(), D, NONE, NONE)).toBeNull(); expect(whenOf(null, box(), D, NONE, NONE)).toBeNull(); expect(whenOf(id, box({ [id]: mem({ due: D + 5, off: true }) }), D, NONE, NONE)).toBeNull();
});
