/** 哪天再来：跟 ts-fsrs 直接算的一天不差；一天只认头一回；记录坏了、手机时间不对，照样算得出来 */
import { createEmptyCard, fsrs, type Card } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { fixMem, joinMem, type Grade, type Mem, type MemBox } from '../store';
import { DAY } from '../engine/day';
import { GONE } from '../vocab/data';
import { count, due, gap, gone, next, seed, stateOf } from './index';

const D = 20816;
const lib = fsrs({ request_retention: 0.9, enable_fuzz: false, enable_short_term: false, maximum_interval: 365 });
const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 每回都等到那天才答 */
const walk = (gs: Grade[]) => { let m: Mem | undefined, day = D; const waits: number[] = []; for (const g of gs) { m = next(m, g, day, 'ear'); waits.push(m.due - day); day = m.due; } return { m: m!, waits }; };
const box = (items: Record<string, Mem>): MemBox => ({ items, set: { words: 10, lines: 5 } });
const mem = (x: Partial<Mem>): Mem => ({ s: 10, d: 5, due: D, last: D - 10, from: D - 20, n: 2, tries: [{ day: D - 20, g: 3, k: 'ear' }, { day: D - 10, g: 3, k: 'zh' }], ...x });

describe('隔几天', () => {
  it('几种常见的答法', () => {
    expect(walk([3, 3, 3]).waits).toEqual([3, 14, 57]);
    expect(walk([2, 3, 3]).waits).toEqual([2, 7, 23]);
    expect(walk([4, 3]).waits).toEqual([8, 39]);
    expect(walk([1, 1, 1]).waits).toEqual([1, 1, 1]);
    expect(Math.max(...walk([3, 3, 3, 3, 3, 3, 3]).waits)).toBe(365);
  });
  it('随便怎么答，早来晚来，跟 ts-fsrs 直接算的一样', () => {
    const rand = dice(126); let n = 0;
    for (let i = 0; i < 300; i++) {
      let m: Mem | undefined, day = D, card: Card = createEmptyCard(new Date(day * DAY));
      for (let j = 0; j < 12; j++) {
        const g = (1 + Math.floor(rand() ** 0.7 * 4)) as Grade; card = lib.next(card, new Date(day * DAY), g).card; m = next(m, g, day, 'ear'); n++;
        expect([m.s, m.d, m.due, m.last]).toEqual([card.stability, card.difficulty, card.due.getTime() / DAY, day]);
        day += Math.max(1, Math.round((m.due - day) * (0.3 + rand() * 2)));
      }
    }
    expect(n).toBe(3600);
  });
  it('晚来了还记得，照真的隔了几天算，比准时来的往后推得更远', () => {
    const { m } = walk([3, 3]); expect(gap(m, 3, m.due + 30)).toBeGreaterThan(gap(m, 3, m.due)); expect(gap(m, 3, m.last + 2)).toBeLessThan(gap(m, 3, m.due));
  });
  it('记下来的几样：哪天开始、答过几次、最近十二次、哪种问法', () => {
    const { m } = walk(Array.from({ length: 15 }, () => 1 as Grade)); expect(m).toMatchObject({ from: D, n: 15, last: D + 14, due: D + 15 }); expect(m.tries).toHaveLength(12); expect(m.tries.at(-1)).toEqual({ day: D + 14, g: 1, k: 'ear' });
  });
  it('学的时候就认识的（头一回就是「太简单」）记一笔；后来的不算', () => {
    expect(next(undefined, 4, D, 'ear').easy).toBe(true); expect(next(undefined, 3, D, 'ear')).not.toHaveProperty('easy'); expect(walk([3, 4]).m).not.toHaveProperty('easy'); expect(walk([4, 1]).m.easy).toBe(true);
  });
  it('「不再复习」、不认识的字段，答一回还在；原来那份不动', () => {
    const was = { ...mem({ off: true }), later: 1 } as Mem, copy = structuredClone(was); expect(next(was, 3, D, 'ear')).toMatchObject({ off: true, later: 1 }); expect(was).toEqual(copy);
  });
});

describe('一天只认头一回', () => {
  it('同一天再答，不比前面差的，还是原来那个对象；第二天才算', () => {
    const a = next(undefined, 1, D, 'ear'); expect(next(a, 3, D, 'zh')).toBe(a); expect(gap(a, 3, D)).toBe(1); expect(next(a, 3, D + 1, 'zh')).not.toBe(a);
  });
  it('换了时区，今天比昨天还早一天：也算答过了', () => { const a = next(undefined, 3, D, 'ear'); expect(next(a, 1, D - 1, 'ear')).toBe(a); });
  it('先问几天后、再改主意：问了不记', () => { const a = mem({}); expect(gap(a, 3, D)).toBeGreaterThan(gap(a, 2, D)); expect(gap(a, 1, D)).toBeLessThan(gap(a, 2, D)); expect(a.last).toBe(D - 10); });
});

describe('头一回学的那天，最差的一回算数（裁决 138）', () => {
  /** 学的那天，一样一样答下来 */
  const learn = (gs: Grade[], from?: Mem) => gs.reduce<Mem | undefined>((m, g, i) => next(m, g, D, ['ear', 'zh', 'read'][i % 3]), from)!;
  const plan = ({ s, d, due, last, from }: Mem) => ({ s, d, due, last, from });
  it('三样怎么答、谁先谁后，排的都跟只答了最差的那回一样', () => {
    const all = [1, 2, 3, 4] as Grade[]; for (const a of all) for (const b of all) for (const c of all) { const m = learn([a, b, c]), low = Math.min(a, b, c) as Grade; expect(plan(m), `${a}${b}${c}`).toEqual(plan(next(undefined, low, D, ''))); expect(stateOf(m)).toBe('learning'); }
  });
  it('「几天后」跟着变：先对了是 3 天，再错就是明天；错过以后答对，还是明天', () => {
    const a = learn([3]); expect([a.due - D, gap(a, 3, D), gap(a, 2, D), gap(a, 1, D)]).toEqual([3, 3, 2, 1]); const b = next(a, 1, D, 'zh'); expect([1, 2, 3, 4].map((g) => gap(b, g as Grade, D))).toEqual([1, 1, 1, 1]);
  });
  it('答错以后又答对的不往回加，同一种问法、换了问法都一样：还是原来那个对象', () => { const a = learn([3, 1]); expect(next(a, 3, D, 'zh')).toBe(a); expect(next(a, 3, D, 'read')).toBe(a); expect(next(a, 1, D, 'read')).toBe(a); });
  it('记着的：更差的接在后面，前面的不改；没更差的不记；原来那份不动', () => {
    const a = learn([3]), copy = structuredClone(a), b = next(a, 1, D, 'zh'); expect(a).toEqual(copy); expect([b.n, b.tries]).toEqual([2, [{ day: D, g: 3, k: 'ear' }, { day: D, g: 1, k: 'zh' }]]); expect(learn([3, 3, 3])).toMatchObject({ n: 1, tries: [{ g: 3, k: 'ear' }] }); expect(learn([3, 2, 1]).tries.map((t) => t.g)).toEqual([3, 2, 1]);
  });
  it('点了「蒙的」报来的是 2：前面是 3 的照 2 重算，已经错过的不往回加', () => { expect(learn([3, 2]).due - D).toBe(2); expect(learn([1, 2]).due - D).toBe(1); });
  it('说「认识」又考对了的，当天就答得更差：不算「学的时候就认识」了；「不再复习」、不认识的字段还在', () => {
    expect(learn([4]).easy).toBe(true); expect(learn([4, 3])).not.toHaveProperty('easy'); expect(next({ ...learn([4]), off: true, later: 1 } as Mem, 1, D, 'zh')).toMatchObject({ off: true, later: 1, due: D + 1 });
  });
  it('第二天起照旧只认头一回；以前学的、搬家来今天才头一回考的，也只认头一回', () => {
    const a = learn([3, 1]), b = next(a, 3, D + 1, 'read'); expect(next(b, 1, D + 1, 'ear')).toBe(b); expect(next(a, 3, D + 1, 'read').s).toBe(next({ ...a, tries: [] }, 3, D + 1, '').s);
    const old = next(mem({}), 3, D, 'ear'); expect(next(old, 1, D, 'zh')).toBe(old); const moved = next(mem({ s: 0, d: 0, n: 0, tries: [], last: D - 1, from: D - 1 }), 3, D, 'ear'); expect(next(moved, 1, D, 'zh')).toBe(moved);
  });
  it('学完换了时区：今天早了一天、晚了一天又回来，都不重算', () => { const a = learn([3]); expect(next(a, 1, D - 1, 'zh')).toBe(a); const b = next(a, 3, D + 1, 'zh'); expect(next(b, 1, D, 'read')).toBe(b); });
  it('今天答了几分没记着的（记录坏过），不动', () => { const a = { ...learn([3]), tries: [] }; expect(next(a, 1, D, 'zh')).toBe(a); });
  it('练到一半同步过：云上那份还是「会」，合起来照差的，跟这台的一样', () => { const a = learn([3]), b = next(a, 1, D, 'zh'); for (const j of [joinMem(box({ a }), box({ a: b })), joinMem(box({ a: b }), box({ a }))]) expect(j.items.a).toEqual(b); });
  it('两台设备同一天学了同一个词：合起来先后乱了，也还认最差的，答得好一点的加不回去', () => {
    const j = joinMem(box({ a: next(undefined, 3, D, 'ear') }), box({ a: next(undefined, 1, D, 'zh') })).items.a; expect(j.due).toBe(D + 1); expect(j.tries).toHaveLength(2); expect(next(j, 2, D, 'read')).toBe(j); expect(next({ ...j, tries: [...j.tries].reverse() }, 2, D, 'read').due).toBe(D + 1);
  });
});

describe('掌握', () => {
  it('三种样子；答错就掉回在学', () => {
    expect(stateOf(undefined)).toBe('new'); expect(stateOf(walk([3, 3]).m)).toBe('learning'); expect(stateOf(walk([3, 3, 3]).m)).toBe('mastered'); expect(stateOf(walk([3, 3, 3, 1]).m)).toBe('learning');
  });
  it('准时来的，怎么答都是：最近一次答对，隔 21 天以上', () => {
    let n = 0; const go = (m: Mem | undefined, day: number, left: number) => { for (const g of [1, 2, 3, 4] as Grade[]) { const x = next(m, g, day, ''); if ((stateOf(x) === 'mastered') !== (g > 1 && x.due - day >= 21)) n++; if (left) go(x, x.due, left - 1); } };
    go(undefined, D, 5); expect(n).toBe(0);
  });
  it('记得很牢的，隔了很久才答错：再来的日子远，也不算掌握', () => { const m = next(mem({ s: 36500, d: 1, last: D - 365 }), 1, D, ''); expect(m.due - D).toBeGreaterThan(20); expect(stateOf(m)).toBe('learning'); });
  it('只是说了「认识」，一回没考过：在学', () => expect(stateOf(mem({ s: 21, n: 0, tries: [], easy: true }))).toBe('learning'));
});

describe('今天要复习的', () => {
  const b = box({
    'w:刚到': mem({}), 'w:昨天错': mem({ s: 0.2, last: D - 1, due: D }), 'w:晚了很久': mem({ due: D - 30, last: D - 40 }), 'w:明天': mem({ due: D + 1 }), 'w:今天答过': mem({ last: D, due: D + 3 }), 'w:不再复习': mem({ off: true }),
    's:1-01': mem({ last: D - 11, due: D - 1 }), 'l:1.1-01/2': mem({}),
  });
  it('到日子的，最可能忘了的在前；分得开单词和句子', () => {
    expect(due(b, 'w:', D)).toEqual(['w:昨天错', 'w:晚了很久', 'w:刚到']); expect(due(b, 's:', D)).toEqual(['s:1-01']); expect(due(b, '', D)).toHaveLength(5); expect(due(box({}), 'w:', D)).toEqual([]);
  });
  it('都答完了就空了，不管对错，也不管存着的日子对不对', () => {
    let x = box({ ...b.items, 'w:日子坏的': mem({ last: D, due: D - 5 }) }); for (const id of due(x, '', D)) x = box({ ...x.items, [id]: next(x.items[id], 1, D, '') }); expect(due(x, '', D)).toEqual([]);
  });
  it('数个数：不再复习的，掌握了的照算，没掌握的不算在学', () => {
    const big = mem({ s: 60 }); expect(count(box({ 'w:a': big, 'w:b': { ...big, off: true }, 'w:c': mem({}), 'w:d': mem({ off: true }), 's:1-01': big }), 'w:')).toEqual({ learning: 1, mastered: 2 });
  });
});

describe('词库里拿掉了的词', () => {
  const cut = [...GONE], big = mem({ s: 60 });
  it('学过的记录还在，可是不来、不算：今天复习八个里有三个拿掉了，就是五个，做完是 0', () => {
    const left = Array.from({ length: 5 }, (_, i) => `w:词${i}`), items = Object.fromEntries([...left, ...cut.slice(0, 3).map((x) => `w:${x}`)].map((id) => [id, mem({})])); let b = box(items); const was = structuredClone(b);
    expect(due(b, 'w:', D).sort()).toEqual(left); expect(due(b, '', D)).toHaveLength(5); expect(count(b, 'w:')).toEqual({ learning: 5, mastered: 0 }); expect(b).toEqual(was);
    for (const id of due(b, 'w:', D)) b = box({ ...b.items, [id]: next(b.items[id], 3, D, 'ear') }); expect(due(b, 'w:', D)).toEqual([]); expect(due(b, 'w:', D + 400)).toHaveLength(5); expect(Object.keys(b.items)).toHaveLength(8);
  });
  it('掌握了的、点过「不再复习」的，拿掉了也不算', () => { expect(count(box({ [`w:${cut[0]}`]: big, [`w:${cut[1]}`]: { ...big, off: true }, 'w:会社': big }), 'w:')).toEqual({ learning: 0, mastered: 1 }); });
  it('只看单词：句子、他自己收来的，写法碰巧一样也不算拿掉；名字里带着它的别的词也不算', () => {
    const w = cut[0]; expect([`w:${w}`, `s:${w}`, `l:${w}`, `n:${w}`, w, `w:${w}（别的）`, 'w:'].map(gone)).toEqual([true, false, false, false, false, false, false]); expect(due(box({ [`n:${w}`]: mem({}) }), '', D)).toEqual([`n:${w}`]);
  });
});

describe('坏了也算得出来', () => {
  it('手机时间调快过一年：调回来，今天就该来，答一回就正常了', () => {
    const far = next(undefined, 3, D + 365, 'ear'); expect(due(box({ 'w:a': far }), 'w:', D)).toEqual(['w:a']);
    const m = next(far, 3, D, 'zh'); expect(m.last).toBe(D); expect(m.due - D).toBeLessThan(10); expect(m.from).toBeLessThan(D); expect(m.tries.map((t) => t.day)).toEqual([D - 1, D]); expect(m.tries.at(-1)!.k).toBe('zh');
  });
  it('手机没对好时间，回到了 1970 年：不照它改', () => { const a = mem({}); expect(next(a, 1, 3, 'ear')).toBe(a); expect(due(box({ 'w:a': a }), 'w:', 3)).toEqual([]); });
  it('稳定度、难度是 0、大得离谱、补出来的，都不抛错', () => {
    for (const x of [{ s: 0, d: 0 }, { s: 0, d: 7 }, { s: 1e-9, d: 0 }, { s: 1e300, d: 99 }, { s: 5, d: 0.2 }, { last: -1e15, due: -1e15 }]) for (const g of [1, 2, 3, 4] as Grade[]) {
      const m = next(mem(x), g, D, 'ear'); expect([m.s, m.d, m.due].every(Number.isFinite)).toBe(true); expect(m.due).toBeGreaterThan(D); expect(m.due).toBeLessThanOrEqual(D + 365);
    }
    const fixed = fixMem({ items: { 'w:a': { due: D, last: D - 3 }, 'w:b': { last: D } } })!; for (const m of Object.values(fixed.items)) expect(next(m, 3, D + 1, 'ear').due).toBeGreaterThan(D + 1);
  });
});

describe('老记录重放：学的那天也只认头一回', () => {
  it('跟一天一天答过来的一样；先后乱了照日子排；同一天的认前面那个', () => {
    const m = next(next(next(undefined, 3, D, ''), 1, D + 1, ''), 3, D + 4, '');
    expect(seed([{ day: D + 4, ok: true }, { day: D, ok: true }, { day: D + 1, ok: false }, { day: D, ok: false }])).toEqual(m); expect(seed([])).toBeUndefined();
  });
});
