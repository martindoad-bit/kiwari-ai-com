/** V18 学过的词搬过来：不丢、不从头来、不堆在一天、不搬两遍。老记录的各种样子 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Base, Lane, Mem, MemBox, WordMark } from '../store';
import { fixBase } from '../store/base';
import { fixMem } from '../store/mem';
import { GONE } from '../vocab/data';
import { count, due, next, seed, stateOf } from './index';
import { moveWords } from './move';

const D = 20820, T = Date.UTC(2027, 0, 1, 5);
const none: MemBox = { items: {}, set: { words: 10, lines: 5 } };
const lane = (step: number, at: number, ...tried: [number, boolean][]): Lane => ({ step, due: at, tried: tried.map(([day, ok]) => ({ day, ok })) });
const base = (words: Record<string, WordMark>): Base => ({ words, says: {}, lessons: {}, topics: {} });
const move = (words: Record<string, WordMark>, box = none, today = D) => moveWords(base(words), box, today);
const one = (w: WordMark, today = D): Mem | undefined => move({ 会社: w }, none, today).items['w:会社'];
/** 哪天来几个 */
const perDay = (b: MemBox) => { const n: Record<number, number> = {}; for (const m of Object.values(b.items)) { const i = Math.max(0, m.due - D); n[i] = (n[i] ?? 0) + 1; } return n; };
const many = (n: number, f: (i: number) => WordMark) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`词${i}`, f(i)]));

describe('一个词', () => {
  it('答过的几次照日子重放：听和说合在一条上，同一天的只认听的', () => {
    expect(one({ ear: lane(3, D + 11, [D - 20, true], [D - 17, true], [D - 10, true]), say: lane(1, D, [D - 13, false], [D - 10, false]) })).toEqual(seed([{ day: D - 20, ok: true }, { day: D - 17, ok: true }, { day: D - 13, ok: false }, { day: D - 10, ok: true }]));
  });
  it('学的那天听对了、说没说出来，或者当天又说「不认识」：还是照听的，搬过来的日子不跟着裁决 138 变', () => {
    const want = seed([{ day: D - 5, ok: true }]); expect(want!.due).toBe(D - 2); expect(one({ ear: lane(1, D, [D - 5, true]), say: lane(0, D, [D - 5, false]) })).toEqual(want); expect(one({ ear: lane(1, D, [D - 5, true]), sift: { yes: false, day: D - 5 } })).toEqual(want);
  });
  it('三个日子都答对的：隔得比以前还久，不是明天就来', () => {
    const m = one({ ear: lane(3, D + 20, [D - 11, true], [D - 8, true], [D - 1, true]) })!; expect(m.n).toBe(3); expect(m.from).toBe(D - 11); expect(m.due - D).toBeGreaterThan(20); expect(stateOf(m)).toBe('mastered');
  });
  it('只有两个日子答对的，隔得再久也先是在学；下回考对了就算，换不换问法都行', () => { const m = one({ ear: lane(3, D + 20, [D - 31, true], [D - 3, true]) })!; expect(Math.round(m.s)).toBeGreaterThan(20); expect(stateOf(m)).toBe('learning'); expect(m.due).toBe(D + 11); for (const k of ['ear', 'zh']) expect(stateOf(next(m, 3, m.due, k))).toBe('mastered'); });
  it('天天错的：明天来，后来答对了照样走得动', () => {
    const m = one({ ear: lane(0, D, ...Array.from({ length: 12 }, (_, i): [number, boolean] => [D - 11 + i, false])) })!; expect(m).toMatchObject({ n: 12, last: D, due: D + 1 }); expect(stateOf(m)).toBe('learning');
    let x = m; for (let i = 0; i < 10; i++) x = next(x, 3, x.due, 'ear'); expect(stateOf(x)).toBe('mastered');
  });
  it('只说过「认识」：从那天起隔 21 天考，以后跟新学的一样，三个日子都对才算掌握，没攒够的最远 14 天；说「不认识」、没学过的，还是新词', () => {
    const m = one({ sift: { yes: true, day: D - 5 } })!; expect(m).toEqual({ s: 21, d: 1, due: D + 16, last: D - 5, from: D - 5, n: 0, tries: [], easy: true }); expect(stateOf(m)).toBe('learning');
    const once = next(m, 3, m.due, 'ear'); expect(stateOf(once)).toBe('learning'); const two = next(once, 3, once.due, 'zh'), three = next(two, 3, two.due, 'read'); expect([once, two].map((x) => [stateOf(x), x.due - x.last])).toEqual([['learning', 14], ['learning', 14]]); expect(stateOf(three)).toBe('mastered'); expect(three.due - three.last).toBeGreaterThan(21); expect(next(m, 1, m.due, 'ear').due - m.due).toBe(1); expect(one({ sift: { yes: false, day: D - 5 } })).toBeUndefined();
  });
  it('答过几次才说认识：答过的留着，至少隔 21 天；说了认识又考错的，照错的算', () => {
    const w: WordMark = { sift: { yes: true, day: D - 5 }, ear: lane(3, D + 16, [D - 8, false]) }; expect(one(w)).toMatchObject({ due: D + 16, n: 1, from: D - 8, easy: true });
    expect(stateOf(one({ sift: { yes: true, day: D - 5 }, ear: lane(3, D + 16, [D - 8, true]) }))).toBe('learning');
    const slip = one({ sift: { yes: true, day: D - 30 }, ear: lane(0, D - 8, [D - 9, false]) })!; expect(slip.last).toBe(D - 9); expect(slip.s).toBeLessThan(5); expect(due(move({ 会社: { sift: { yes: true, day: D - 30 }, ear: lane(0, D - 8, [D - 9, false]) } }), 'w:', D)).toEqual(['w:会社']);
  });
  it('学过又说「不认识」：算答错一回', () => { expect(one({ ear: lane(0, D, [D - 9, true], [D - 6, true]), sift: { yes: false, day: D - 1 } })!.tries.map((t) => t.g)).toEqual([3, 3, 1]); });
  it('小节里学过、一回没复习：不丢，第二天来，头一回答的分说了算', () => {
    const m = one({ ear: lane(0, D + 1) })!; expect(m).toMatchObject({ n: 0, tries: [], last: D, due: D + 1 }); expect(stateOf(m)).toBe('learning'); expect(next(m, 3, D + 1, 'ear')).toMatchObject({ ...next(undefined, 3, D + 1, 'ear'), from: D });
    expect(one({ sift: { yes: false, day: D - 9 }, ear: lane(0, D - 2) })).toMatchObject({ last: D - 3, due: D - 2 });
  });
  it('「不再复习」的带过去，学到哪也留着；光点了这个的，也不会当新词再来', () => {
    expect(one({ off: true, ear: lane(1, D, [D - 3, true]) })).toMatchObject({ off: true, n: 1, last: D - 3 });
    const b = move({ 会社: { off: true } }); expect(b.items['w:会社']).toMatchObject({ off: true, n: 0 }); expect(due(b, 'w:', D)).toEqual([]); expect(count(b, 'w:')).toEqual({ learning: 0, mastered: 0 });
  });
  it('搬过来的，存一次再读还是这样', () => {
    const b = move({ a: { off: true }, b: { sift: { yes: true, day: D } }, c: { ear: lane(0, D + 1) }, d: { ear: lane(1, D, [D - 3, true]) } }); expect(fixMem(JSON.parse(JSON.stringify(b)))).toEqual(b);
  });
});

describe('空的、坏的', () => {
  it('没学过：给回原来那份，什么都不写', () => { expect(move({})).toBe(none); expect(move({ 会社: { sift: { yes: false, day: D } } })).toBe(none); });
  it('读得出来的都搬得动：缺的、乱写的、日子不对的，都不抛错，都在一年里会来', () => {
    const got = fixBase({ words: {
      空: {}, 字: 'x', 没: null, 缺: { ear: {} }, 乱: { ear: { step: 'x', due: 'y', tried: [null, 3, { day: 'a' }, { day: D - 2, ok: 1 }] } }, 零: { say: { step: 4, due: 0, tried: [] } },
      以后: { ear: { step: 1, due: D + 400, tried: [{ day: D + 399, ok: true }] } }, 从前: { ear: { step: 1, due: 5, tried: [{ day: 2, ok: true }, { day: D - 4, ok: true }] } }, 小数: { ear: { step: 1, due: D, tried: [{ day: D - 3.5, ok: true }] } }, 认识: { sift: { yes: true, day: D + 90 } }, 认: { sift: { yes: true, day: 0 } },
    } })!;
    const b = moveWords(got, none, D); expect(Object.keys(b.items).sort()).toEqual(['w:乱', 'w:以后', 'w:从前', 'w:小数', 'w:缺', 'w:认', 'w:认识', 'w:零'].sort());
    for (const [id, m] of Object.entries(b.items)) { expect([m.s, m.d].every(Number.isFinite), id).toBe(true); expect([m.due, m.last, m.from].every(Number.isInteger) && m.last <= D && m.due <= D + 365, id).toBe(true); expect(next(m, 3, D + 365, 'ear').due, id).toBeGreaterThan(D + 365); }
    expect(moveWords(got, b, D + 1)).toBe(b);
  });
  it('手机没对好时间：这回不搬，对好了再搬', () => { const w = { 会社: { ear: lane(1, D, [D - 3, true]) } }; expect(move(w, none, 3)).toBe(none); expect(due(move(w), 'w:', D)).toEqual(['w:会社']); });
});

describe('别堆在一天', () => {
  it('一百个都到了日子：一天十个，十天排完，最可能忘了的先来', () => {
    const b = move(many(100, (i) => ({ ear: lane(1, D - 20, [D - 25 - i, true]) }))); expect(perDay(b)).toEqual(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 10])));
    expect(due(b, 'w:', D)).toEqual(Array.from({ length: 10 }, (_, i) => `w:词${99 - i}`));
  });
  it('往后推过的，答的时候照真的隔了几天算，推过也不算掌握', () => {
    const b = move(many(100, () => ({ ear: lane(1, D - 20, [D - 25, true]) }))), m = Object.values(b.items).find((x) => x.due === D + 9)!; expect(count(b, 'w:')).toEqual({ learning: 100, mastered: 0 }); expect(next(m, 3, m.due, '').s).toBe(next({ ...m, due: D }, 3, m.due, '').s);
  });
  it('八百个都到了日子：两个星期排完，一天最多的也就多一两成', () => { const n = perDay(move(many(800, () => ({ ear: lane(1, D - 20, [D - 25, true]) })))); expect(Math.max(...Object.keys(n).map(Number))).toBeLessThan(14); expect(Math.max(...Object.values(n))).toBeLessThan((800 / 14) * 1.25); });
  it('三个日子都答对的一百个：不到两个星期的一个都没有', () => { const n = perDay(move(many(100, () => ({ ear: lane(3, D + 20, [D - 12, true], [D - 9, true], [D - 1, true]) })))); expect(Math.min(...Object.keys(n).map(Number))).toBeGreaterThan(14); });
  it('一口气点了两百个「认识」：21 天后摊两个星期，不一起来，也不提前', () => { const n = perDay(move(many(200, () => ({ sift: { yes: true, day: D } })))), days = Object.keys(n).map(Number); expect(Math.min(...days)).toBe(21); expect(Math.max(...days)).toBeLessThan(35); expect(Math.max(...Object.values(n))).toBeLessThanOrEqual(18); });
  it('昨天才错的不让很久没见的挤到后头；已经排在那天的也算进去', () => {
    const b = move({ ...many(100, () => ({ ear: lane(3, D - 5, [D - 60, true], [D - 57, true], [D - 50, true]) })), 错: { ear: lane(0, D, [D - 1, false]) } }); expect(b.items['w:错'].due).toBe(D);
    const busy: MemBox = { ...none, items: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`s:1-${i}`, { ...one({ ear: lane(1, D, [D - 9, true]) })!, due: D }])) }; expect(Object.entries(move({ 会社: { ear: lane(1, D, [D - 9, true]) } }, busy).items).find(([id]) => id === 'w:会社')![1].due).toBe(D + 1);
  });
});

describe('词库里拿掉了的不搬', () => {
  const cut = [...GONE], right = { ear: lane(1, D, [D - 9, true]) };
  it('学过的、说过「认识」的、点过「不再复习」的，都不搬；只剩这些，什么都不写', () => {
    const w: Record<string, WordMark> = { [cut[0]]: right, [cut[1]]: { sift: { yes: true, day: D - 3 } }, [cut[2]]: { off: true } }; expect(move(w)).toBe(none); expect(Object.keys(move({ ...w, 会社: right }).items)).toEqual(['w:会社']);
  });
  it('以前搬过来了、别的设备同步来的：那一条不动，也不占别的词的日子', () => {
    const key = `w:${cut[0]}`, busy: MemBox = { ...none, items: Object.fromEntries(cut.slice(0, 10).map((x) => [`w:${x}`, { ...one(right)!, due: D }])) }, b = move({ 会社: right, [cut[0]]: { ear: lane(2, D + 3, [D - 9, true], [D - 1, false]) } }, busy);
    expect(b.items[key]).toBe(busy.items[key]); expect(b.items['w:会社'].due).toBeLessThanOrEqual(D); expect(due(b, '', D)).toEqual(['w:会社']);
  });
  it('V18 的 1500 个全学过的人：搬过来的个个词库里都有，再学满新的，正好是词库那么多', () => {
    const old = Object.keys((JSON.parse(readFileSync('tools/course/words.json', 'utf8')) as { words: object }).words), now = Object.keys((JSON.parse(readFileSync('../content/vocab.json', 'utf8')) as { words: object }).words), b = move(Object.fromEntries(old.map((id) => [id, right])));
    expect(old).toHaveLength(1500); expect(Object.keys(b.items).filter((id) => !now.includes(id.slice(2)))).toEqual([]); expect(Object.keys(b.items)).toHaveLength(1500 - GONE.size);
    const full: MemBox = { ...b, items: { ...Object.fromEntries(now.map((id) => [`w:${id}`, next(undefined, 3, D, '')])), ...b.items } }; expect(count(full, 'w:').learning + count(full, 'w:').mastered).toBe(now.length);
  });
});

describe('不搬两遍', () => {
  const w = { 会社: { ear: lane(2, D, [D - 9, true], [D - 6, true]) }, 駅: { sift: { yes: true, day: D - 3 } }, 雨: { ear: lane(0, D + 1) }, 傘: { off: true as const, ear: lane(1, D, [D - 2, true]) } }, first = move(w);
  it('再搬一次、过几天再搬，还是原来那份', () => { expect(move(w, first)).toBe(first); expect(move(w, first, D + 40)).toBe(first); });
  it('搬完在新的里头答过、改过的，不盖掉', () => {
    const { off, ...kept } = first.items['w:傘'], b: MemBox = { ...first, items: { ...first.items, 'w:会社': next(first.items['w:会社'], 1, D, 'ear'), 'w:駅': next(first.items['w:駅'], 1, D, 'ear'), 'w:傘': kept } }; expect(off).toBe(true); expect(move(w, b, D + 1)).toBe(b);
  });
  it('退回 V18 又答了一回再回来：补上那一回，别的不动', () => {
    const more = { ...w, 会社: { ear: lane(3, D + 23, [D - 9, true], [D - 6, true], [D + 2, true]) }, 靴: { ear: lane(0, D + 3) } }, b = move(more, first, D + 3);
    expect(b.items['w:会社']).toEqual(next(first.items['w:会社'], 3, D + 2, '')); expect(b.items['w:靴']).toMatchObject({ n: 0 }); expect(b.items['w:駅']).toBe(first.items['w:駅']); expect(move(more, b, D + 4)).toBe(b);
  });
  it('另一台设备的先同步过来了：这台自己学过的照样搬', () => { const b = move({ ...w, 靴: { ear: lane(1, D, [D - 3, true]) } }, first); expect(b.items['w:靴'].n).toBe(1); });
});

describe('moveOnce', () => {
  let data: Map<string, string>, wrote: string[];
  const open = async () => { vi.resetModules(); return { store: await import('../store'), ...(await import('./move')) }; };
  beforeEach(() => {
    data = new Map([['kiwari.base', JSON.stringify({ v: 1, got: base({ 会社: { ear: lane(1, 20816, [20813, true]) } }) })]]); wrote = []; vi.useFakeTimers({ now: T });
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => data.delete(k), setItem: (k: string, v: string) => { wrote.push(k); data.set(k, v); } });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const mems = () => wrote.filter((k) => k === 'kiwari.mem').length;
  it('叫几次只写一次；老的那个键一个字不动', async () => {
    const was = data.get('kiwari.base'), a = await open(); a.moveOnce(); a.moveOnce(); expect(mems()).toBe(1); expect(a.store.getMem().items['w:会社']).toMatchObject({ n: 1, last: 20813 }); expect(data.get('kiwari.base')).toBe(was); expect(wrote).not.toContain('kiwari.base');
    (await open()).moveOnce(); expect(mems()).toBe(1);
  });
  it('两个标签页一起开着，都叫：后叫的看见搬过了，先叫的那边答过的也在', async () => {
    const a = await open(), b = await open(); a.moveOnce(); a.store.updateMem((x) => ({ ...x, items: { ...x.items, 'w:会社': next(x.items['w:会社'], 3, 20819, 'ear') } })); b.moveOnce(); expect(mems()).toBe(2); expect(b.store.getMem()).toEqual(a.store.getMem()); expect(b.store.getMem().items['w:会社'].n).toBe(2);
  });
  it('没学过的人：连键都不建', async () => { data.clear(); (await open()).moveOnce(); expect(mems()).toBe(0); });
});
