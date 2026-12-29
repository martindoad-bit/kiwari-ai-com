/** 今天要复习的怎么数、怎么混、怎么排成一组：数的跟做的是同一批；停在哪都算数；没网的不当成没有 */
import { existsSync, readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { dayNo } from '../engine/day';
import { next } from '../memory';
import { getOwn, ownCount, type Phrases } from '../phrases';
import { todays } from '../progress';
import { GROUP } from '../quiz';
import { answer, lost, replyKey, reviewed, turnKey } from '../review';
import type { Grade, Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import type { Clip, Learn, Unit } from '../types';
import type { Vocab } from '../vocab';
import { ownIn } from './ReviewList';
import { againOf, askedOf, countOf as count, mixed, roundOf, twinsOf, type Stock } from './ReviewStock';

vi.setConfig({ testTimeout: 60000 });
const J = <T>(f: string): T => { const p = `../content/${f}.json`; if (!existsSync(p)) throw new Error(f); return JSON.parse(readFileSync(p, 'utf8')); };
const read = { unit: async (u: string) => J<Unit>(u), clip: async (id: string) => J<Unit>(id.split('-')[0]).clips.find((c) => c.id === id) as Clip ?? null, words: async () => J<never>('words'), vocab: async () => vocab };
const vocab = J<Vocab>('vocab'), base = J<Phrases>('phrases'), ORDER = vocab.books.flatMap((b) => b.sets.flatMap((s) => s.words)), LINES = base.groups.flatMap((g) => g.lines);
const NOW = Date.UTC(2026, 11, 1, 3), D = dayNo(NOW), DAY = 86400000, can = () => true;
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 9, n: 1, tries: [{ day: D - 3, g: 3, k: 'ear' }], ...x });
const box = (words: number, lines: number): MemBox => ({ items: Object.fromEntries([...ORDER.slice(0, words).map((id) => [`w:${id}`, mem()]), ...LINES.slice(0, lines).map((id) => [id, mem()])]), set: { words: 10, lines: 5 } });
/** 听对话的时候按了几句没听懂，九天前 */
const heard = (n: number, at = NOW - 9 * DAY): Learn => { let l = emptyLearn(), i = 0; for (const c of J<Unit>('1.1').clips) for (const [k, x] of c.lines.entries()) if (!x.isMe && i < n) { l = lost(l, c.id, k, at, { ja: x.ja, ...(x.q ? { q: x.q } : {}) }); i++; } return l; };
const stock = async (l: Learn, m: MemBox, day = D): Promise<Stock> => ({ vocab, lines: { ...base, own: await getOwn(l, m, day, base, read) } });
const countOf = (s: Stock | null, l: Learn, m: MemBox, day: number) => count(s, todays(l, m, day), m, day);
const deal = (l: Learn, m: MemBox) => ({ learn: l, mem: m, day: D, seed: 'x', can });

it('两样匀着混：各自的先后不动，多的那样多出几个，前二十个里两样都有', () => {
  const a = Array.from({ length: 40 }, (_, i) => `w${i}`), b = Array.from({ length: 10 }, (_, i) => `s${i}`), m = mixed(a, b); expect(m.filter((x) => x[0] === 'w')).toEqual(a); expect(m.filter((x) => x[0] === 's')).toEqual(b);
  expect(m.slice(0, 20).filter((x) => x[0] === 's')).toHaveLength(4); expect(mixed(a, [])).toEqual(a); expect(mixed([], b)).toEqual(b);
});
it('一组二十个，三样都有；写的是几个，做的就是几个；再来一组，做到没有为止', async () => {
  let l = heard(3), m = box(41, 6); const n = countOf(await stock(l, m), l, m, D); expect(n).toEqual({ words: 41, lines: 9, own: 3 }); expect(countOf(null, l, m, D)).toEqual(n);
  const seen: string[] = []; let left = 50;
  for (let i = 0; i < 9 && left; i++) {
    const s = await stock(l, m), r = roundOf(s, deal(l, m)); expect(r.qs.length).toBe(Math.min(GROUP, left)); expect(r.left).toBe(left - r.qs.length); if (!i) expect(new Set(r.qs.map((q) => q.id[0]))).toEqual(new Set(['w', 's', 'l'])); left = r.left;
    // 一半答错：错的明天再来，今天不再算
    r.qs.forEach((q, k) => { const g: Grade = k % 2 ? 1 : 3; seen.push(q.id); m = { ...m, items: { ...m.items, [q.id]: next(m.items[q.id], g, D, q.k) } }; l = reviewed(l, q, g, NOW); const x = againOf(s, q, { seed: 'y', can }); expect(x.id).toBe(q.id); expect(x.right.ja.length).toBeGreaterThan(0); });
  }
  expect(left).toBe(0); expect(new Set(seen).size).toBe(50); expect(countOf(await stock(l, m), l, m, D)).toEqual({ words: 0, lines: 0, own: 0 });
});
it('做到一半关掉：剩下的还在，做过的不再来', async () => {
  const l = heard(0); let m = box(25, 0); const r = roundOf(await stock(l, m), deal(l, m)); for (const q of r.qs.slice(0, 7)) m = { ...m, items: { ...m.items, [q.id]: next(m.items[q.id], 3, D, q.k) } };
  expect(countOf(await stock(l, m), l, m, D)).toEqual({ words: 18, lines: 0, own: 0 }); const did = new Set(r.qs.slice(0, 7).map((q) => q.id)); expect(roundOf(await stock(l, m), deal(l, m)).qs.some((q) => did.has(q.id))).toBe(false);
});
it('只有句子的、只有单词的，都排得出；一个都没有的，是空的', async () => {
  const l = heard(3); expect(roundOf(await stock(l, box(0, 0)), deal(l, box(0, 0)))).toMatchObject({ left: 0, qs: [{}, {}, {}] }); expect(roundOf(await stock(emptyLearn(), box(3, 0)), deal(emptyLearn(), box(3, 0))).qs).toHaveLength(3);
  expect(roundOf(await stock(emptyLearn(), box(0, 0)), deal(emptyLearn(), box(0, 0)))).toEqual({ qs: [], left: 0, later: 0, did: 0 });
});
it('没网：读到哪样做哪样，没读到的算在「今天还剩」里，不当成没有', async () => {
  const l = heard(3), m = box(4, 5), s = await stock(l, m); expect(roundOf({ vocab, lines: null }, deal(l, m))).toMatchObject({ left: 8 }); expect(roundOf({ vocab: null, lines: s.lines }, deal(l, m))).toMatchObject({ left: 4 }); expect(roundOf({ vocab: null, lines: null }, deal(l, m))).toEqual({ qs: [], left: 12, later: 0, did: 0 });
  const away: Stock = { vocab, lines: { ...base, own: { lines: {}, due: [], cant: [], away: s.lines!.own.due } } }; expect(countOf(away, l, m, D)).toEqual({ words: 4, lines: 8, own: 3 }); expect(roundOf(away, deal(l, m)).left).toBe(3);
});
it('手机放不出声的，没有录音的词不考听音', async () => {
  const mute = Object.values(vocab.words).filter((w) => !w.recording).slice(0, 12), m: MemBox = { ...box(0, 0), items: Object.fromEntries(mute.map((w) => [`w:${w.id}`, mem({ tries: [] })])) }, l = emptyLearn(); if (!mute.length) return;
  expect(roundOf(await stock(l, m), { ...deal(l, m), can: (p) => !!p.recording }).qs.some((q) => q.k === 'ear')).toBe(false); expect(roundOf(await stock(l, m), deal(l, m)).qs.every((q) => q.k === 'ear')).toBe(true);
});
it('到日子的过了一百个：写一百，做五组就完；还想做的再来一组二十个；不方便出声的，不考听音、不用开口', async () => {
  let m = box(200, 60), sum = 0; const l = heard(12); expect(countOf(await stock(l, m), l, m, D)).toEqual(countOf(null, l, m, D)); const all = countOf(null, l, m, D); expect(all.words + all.lines).toBe(100);
  for (let i = 0; i < 9; i++) { const r = roundOf(await stock(l, m), deal(l, m)); if (!r.qs.length) break; sum += r.qs.length; expect(r.left).toBe(100 - sum); for (const q of r.qs) m = { ...m, items: { ...m.items, [q.id]: next(m.items[q.id], 3, D, q.k) } }; }
  expect(sum).toBe(100); const more = roundOf(await stock(l, m), { ...deal(l, m), more: GROUP }); expect(more.qs).toHaveLength(GROUP); expect(more).toMatchObject({ left: 0, did: 100 }); expect(more.later).toBeGreaterThan(0);
  const hush = roundOf(await stock(l, box(20, 60)), { ...deal(l, box(20, 60)), can: () => false, quiet: true }).qs; expect(hush.some((q) => q.k === 'ear' || q.form === 'say')).toBe(false);
});

/* ---------- 没说出来的（裁决 137） ---------- */
/** 「换你说」选错了：一件事里他说的头几句。ja 记在卡上 */
const unsaid = (l: Learn, unit: string, n: number, at: number): Learn => { let i = 0; for (const c of J<Unit>(unit).clips) for (const [k, x] of c.lines.entries()) if (x.isMe && i++ < n) l = answer(l, turnKey(c.id, k), { ok: false, kind: 'say', ja: x.ja, how: 'pick', pace: 'normal' }, at); return l; };
/** 考说的那一份归【句子】。它还没合进来的时候，这几条先不跑 */
const has = ownCount(unsaid(emptyLearn(), '1.1', 1, NOW - DAY), box(0, 0), D) > 0;
it.runIf(has)('单子上摆的，跟会考的是同一批：摆着的都来考，来考的都摆着；一句只有一条', async () => {
  let l = unsaid(unsaid(heard(6, NOW - 2 * DAY), '1.1', 6, NOW - DAY), '2.3', 8, NOW - 2 * DAY), m = box(0, 0); l = answer(l, replyKey('1.1-Q1', 0), { ok: false, kind: 'say', ja: J<Unit>('1.1').asks.find((a) => a.id === '1.1-Q1')!.replies[0].ja, how: 'self', pace: 'normal' }, NOW - DAY);
  const came = new Set<string>(), cant = new Set<string>(), listed = () => ownIn(l, m, NOW).map((x) => x.mem!), all = listed(); expect(new Set(all).size).toBe(all.length); expect(all.length).toBeGreaterThan(12);
  for (let d = D; d < D + 9; d++) { const s = await stock(l, m, d); s.lines!.own.cant.forEach((id) => cant.add(id)); for (const id of s.lines!.own.due) { came.add(id); m = { ...m, items: { ...m.items, [id]: next(m.items[id], 3, d, askedOf(id, s.lines, m) === 'say' ? 'pick' : 'mean') } }; } }
  expect([...came, ...cant].filter((id) => !all.includes(id))).toEqual([]); expect(all.filter((id) => !came.has(id) && !cant.has(id))).toEqual([]);
});
it.runIf(has)('考说的：头一回看中文选日文；不方便出声、又凑不出错的几句，算在「还剩」里，只剩它们的时候照样交给答题，由它说清', async () => {
  const JA = 'どう違いますか？', u = ['1.6-13', 2] as const; expect(J<Unit>('1.6').clips.find((c) => c.id === u[0])!.lines[u[1]].ja).toBe(JA);
  const only = answer(emptyLearn(), turnKey(...u), { ok: false, kind: 'say', ja: JA, how: 'pick', pace: 'normal' }, NOW - DAY), m = box(0, 0), quiet = (l: Learn, s: Stock) => roundOf(s, { ...deal(l, m), quiet: true, can: () => false });
  const s = await stock(only, m); expect(countOf(s, only, m, D)).toEqual({ words: 0, lines: 1, own: 1 }); expect(roundOf(s, deal(only, m)).qs).toMatchObject([{ form: 'say' }]); expect(quiet(only, s)).toMatchObject({ qs: [{ form: 'say' }], left: 0 });
  const two = unsaid(only, '1.1', 1, NOW - DAY), t = await stock(two, m); expect(roundOf(t, deal(two, m)).qs.map((q) => q.k).sort()).toEqual(['pick', 'say']); expect(quiet(two, t)).toMatchObject({ qs: [{ form: 'pick' }], left: 1 });
});
it('200 句里在学的，按是哪句话找得到；没学的不算', () => {
  const l = base.lines[LINES.find((id) => base.lines[id].side === 'me')!], m: MemBox = { ...box(0, 0), items: { [l.id]: mem() } }, lines = { ...base, own: { lines: {}, due: [], cant: [], away: [] } };
  expect([...twinsOf(lines, m).values()]).toEqual([{ id: l.id, side: 'say' }]); expect(twinsOf(lines, box(0, 0)).size).toBe(0); expect(twinsOf(null, m).size).toBe(0); expect(askedOf(l.id, lines, m)).toBe('say');
});
