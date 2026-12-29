/** 播放页上的难度（裁决 129）：现在放的是几档，「太难」「太简单」拨到几，段尾请不请他换，播放列表怎么分 */
import { describe, expect, it } from 'vitest';
import { UNITS } from '../content';
import { isLong } from '../engine';
import { gradeOf, STEPS, type Step } from '../grade';
import { queueOf, stepClips, stepIn, stepsFor, unitAt } from '../play/list';
import { fellTo, groupsOf, inStep, keyAt, keysAt, nowAt, sidesOf, turnAt, type Now } from './PlayPiles';

const units = Object.keys(UNITS).filter((u) => stepsFor(u).length), like = (xs: Step[]) => units.find((u) => stepsFor(u).join() === xs.join())!;
/** 1.1 五档都有；high 最容易的是 3；low 没有 5；gap 中间缺 */
const high = like([3, 4, 5]), low = like([1, 2, 3, 4]), gap = units.find((u) => { const s = stepsFor(u); return s.length > 1 && s.at(-1)! - s[0] >= s.length; })!;
const at = (k: string, want: Step, hold: Step = stepIn(k, want)!): Now => nowAt(k, stepClips(k, hold)[0], want)!, went = { misses: 0, done: false, streak: 0, wrong: false };
it('拿来试的几件事', () => { expect(stepsFor('1.1')).toEqual([1, 2, 3, 4, 5]); for (const u of [high, low, gap]) expect(u).toBeTruthy(); expect(stepsFor(gap).every((s) => gradeOf(stepClips(gap, s)[0]) === s)).toBe(true); });

describe('现在放的是几档', () => {
  it('说的是这一段自己的档；拨的那一档没有，才说退到了几', () => {
    expect(at('1.1', 2)).toMatchObject({ hold: 2, want: 2, got: 2 }); expect(fellTo(at('1.1', 2))).toBeNull();
    expect(at(high, 1)).toMatchObject({ hold: 3, want: 1, got: 3 }); expect(fellTo(at(high, 1))).toBe(3); expect(fellTo(at(low, 5))).toBe(4);
  });
  it('从单子上点了别的档的一段：写它自己的档，不说「没有」', () => { expect(at('1.1', 2, 4)).toMatchObject({ hold: 4, got: 2 }); expect(fellTo(at('1.1', 2, 4))).toBeNull(); expect(fellTo(at(high, 1, 5))).toBeNull(); });
  it('随机播放的，照整个地方算', () => { expect(keyAt({ by: 'mix', scene: 1, level: 2 }, '1.4')).toBe('s1'); expect(keyAt({ by: 'unit', unit: '1.1', level: 2 }, '1.4')).toBe('1.4'); expect(keyAt(null, '1.4')).toBe('1.4'); });
});

describe('太难、太简单', () => {
  it('各挪一档；1 上没有「太难」，5 上没有「太简单」', () => { expect(STEPS.map((s) => sidesOf(at('1.1', s)))).toEqual([{ easier: null, harder: 2 }, { easier: 1, harder: 3 }, { easier: 2, harder: 4 }, { easier: 3, harder: 5 }, { easier: 4, harder: null }]); });
  it('这件事没有的跳过去；没有更容易的，不给「太难」：点了还是这几段', () => {
    expect(sidesOf(at(high, 1))).toEqual({ easier: null, harder: 4 }); expect(sidesOf(at(low, 5))).toEqual({ easier: 3, harder: null });
    const has = stepsFor(gap); has.forEach((s, i) => expect(sidesOf(at(gap, s))).toEqual({ easier: has[i - 1] ?? null, harder: has[i + 1] ?? null }));
  });
  it('听的是别的档的一段：拨着的已经在他要的那一边，就回拨着的那一档', () => {
    expect(sidesOf(at('1.1', 2, 4))).toEqual({ easier: 2, harder: 5 }); expect(sidesOf(at('1.1', 4, 1))).toEqual({ easier: null, harder: 4 }); expect(sidesOf(at(high, 1, 5))).toEqual({ easier: 1, harder: null });
  });
  it('每件事、拨在每一档：给了的键，点了一定换得动，而且往他要的那一边', () => {
    for (const u of units) for (const want of STEPS) for (const hold of stepsFor(u)) {
      const { easier, harder } = sidesOf(at(u, want, hold)); if (easier) expect(stepIn(u, easier)!).toBeLessThan(hold); if (harder) expect(stepIn(u, harder)!).toBeGreaterThan(hold);
    }
  });
});

describe('段尾请他换一档', () => {
  it('连着答对两段，请他难一点；这一档放完了，也请', () => { expect(turnAt(at('1.1', 2), { ...went, streak: 2 })).toEqual({ to: 3, up: true }); expect(turnAt(at('1.1', 4), { ...went, done: true })).toEqual({ to: 5, up: true }); });
  it('没听懂、刚答错，请他简单点', () => { expect(turnAt(at('1.1', 3), { ...went, misses: 1 })).toEqual({ to: 2, up: false }); expect(turnAt(at('1.1', 5), { ...went, wrong: true })).toEqual({ to: 4, up: false }); });
  it('什么都没碰，不请；5 听懂了，没有更难的', () => { expect(STEPS.map((s) => turnAt(at('1.1', s), went))).toEqual([null, null, null, null, null]); expect(turnAt(at('1.1', 5), { ...went, done: true, streak: 3 })).toBeNull(); });
  it('拨的那一档没有，放的已经比他要的难，又没听懂：不请他再往难里走', () => { expect(turnAt(at(high, 1), { ...went, misses: 1, done: true })).toBeNull(); expect(turnAt(at(low, 5), { ...went, misses: 1 })).toEqual({ to: 3, up: false }); });
  it('听的是别的档的一段：下一段本来就回拨着的，写的又跟旁边的「难度几」对不上，不请', () => {
    expect([turnAt(at('1.1', 2, 5), { ...went, misses: 1 }), turnAt(at('1.1', 2, 5), { ...went, misses: 1, done: true }), turnAt(at('1.1', 2, 5), { ...went, done: true }), turnAt(at('1.1', 3, 1), { ...went, misses: 1 })]).toEqual([null, null, null, null]);
    expect(turnAt(at('1.1', 3, 1), { ...went, done: true })).toEqual({ to: 4, up: true });
  });
  it('请他换的，跟写的一定对得上：难一点真的更难，简单点真的更容易', () => {
    for (const u of units) for (const want of STEPS) for (const hold of stepsFor(u)) for (const o of [{ misses: 1 }, { wrong: true }, { done: true }, { streak: 2 }, { done: true, misses: 1 }]) {
      const x = turnAt(at(u, want, hold), { ...went, ...o }); if (x) expect(x.up ? stepIn(u, x.to)! > hold : stepIn(u, x.to)! < hold).toBe(true);
    }
  });
});
describe('段尾那一排两头的键', () => {
  it('平常两头都在，他自己说；请他换的时候，只有那一头，亮着', () => {
    expect(keysAt(at('1.1', 2), went)).toEqual({ easier: { to: 1, lit: false }, harder: { to: 3, lit: false } });
    expect(keysAt(at('1.1', 2), { ...went, streak: 2 })).toEqual({ easier: null, harder: { to: 3, lit: true } }); expect(keysAt(at('1.1', 2), { ...went, wrong: true })).toEqual({ easier: { to: 1, lit: true }, harder: null });
  });
  it('刚没听懂，听的是单子上点的难的：能说「太难」，回拨着的那一档；不摆「太简单」', () => expect(keysAt(at('1.1', 2, 5), { ...went, wrong: true })).toEqual({ easier: { to: 2, lit: false }, harder: null }));
  const none = { easier: null, harder: null };
  it('刚没听懂、刚答错，这儿又没有更容易的：整排不出，不劝反；放完了、连着对过，也一样', () => {
    for (const o of [{ misses: 1 }, { misses: 5 }, { wrong: true }]) for (const x of [{}, { done: true }, { streak: 2 }, { done: true, streak: 4 }]) for (const now of [at('1.1', 1), at(high, 1), at('1.1', 3, 1)]) expect(keysAt(now, { ...went, ...o, ...x })).toEqual(none);
    expect(keysAt(at('1.1', 1), went)).toEqual({ easier: null, harder: { to: 2, lit: false } });
  });
  it('最难的一档也听懂了：不剩一个「太难」，整排不出；没怎么答的、单子上点的难的，「太难」还在', () => {
    for (const o of [{ streak: 2 }, { done: true }]) for (const now of [at('1.1', 5), at(low, 5)]) expect(keysAt(now, { ...went, ...o })).toEqual(none);
    expect(keysAt(at('1.1', 5), went)).toEqual({ easier: { to: 4, lit: false }, harder: null }); expect(keysAt(at('1.1', 5), { ...went, streak: 2, wrong: true })).toEqual({ easier: { to: 4, lit: true }, harder: null });
    expect(keysAt(at('1.1', 2, 5), { ...went, streak: 2 })).toEqual({ easier: { to: 2, lit: false }, harder: null });
  });
  it('不劝反：刚没听懂的，哪儿都没有往难的键；刚听懂的，正放着拨的那一档，没有往容易的键', () => {
    for (const u of units) for (const want of STEPS) for (const hold of stepsFor(u)) {
      const now = at(u, want, hold); for (const o of [{ misses: 1 }, { wrong: true }, { done: true, misses: 1 }, { done: true, streak: 3, wrong: true }]) expect(keysAt(now, { ...went, ...o }).harder, `${u} ${want} ${hold}`).toBeNull();
      if (hold === now.got) for (const o of [{ done: true }, { streak: 2 }]) expect(keysAt(now, { ...went, ...o }).easier, `${u} ${want} ${hold}`).toBeNull();
    }
  });
});
it('连着答对只数现在放的这一档：拨在它没有的那一档上，照实际放的算', () => { const all = STEPS.map((s) => stepClips('1.1', s)[0]); expect(STEPS.map((s) => all.filter(inStep('1.1', s)))).toEqual(all.map((x) => [x])); const c = stepClips(high, 3)[0]; expect([c].filter(inStep(high, 1))).toEqual([c]); });

describe('播放列表', () => {
  it('正放着的这件事五档都在，由易到难；别的事只有拨着的那一档；单子上的一段不少、不重', () => {
    for (const level of STEPS) {
      const src = { by: 'unit', unit: '1.1', level } as const, ids = queueOf(src), xs = groupsOf(src, ids, '1.1'), mine = xs.filter((g) => g.unit === '1.1'), all = xs.flatMap((g) => g.ids);
      expect(mine.map((g) => g.step)).toEqual(STEPS); expect(mine.map((g) => g.ids)).toEqual(STEPS.map((s) => stepClips('1.1', s)));
      expect(xs.filter((g) => g.unit !== '1.1').every((g) => g.ids.every((x) => ids.includes(x)))).toBe(true); expect(ids.filter((x) => !all.includes(x))).toEqual([]); expect(new Set(all).size).toBe(all.length);
      for (const g of xs) if (g.step) expect(g.ids.map(gradeOf).every((s) => s === g.step)).toBe(true);
    }
  });
  it('从中间那件事听起的，也是它展开；没说是哪件的，照单子分', () => {
    const src = { by: 'unit', unit: '1.1', level: 2 } as const, ids = queueOf(src), u = unitAt(src, ids, ids.length - 1); expect(u).not.toBe('1.1');
    const xs = groupsOf(src, ids, u); expect(xs.filter((g) => g.unit === u).map((g) => g.step)).toEqual(stepsFor(u)); expect(xs.filter((g) => g.unit === '1.1')).toHaveLength(1);
    const plain = groupsOf(src, ids, null); expect(plain.flatMap((g) => g.ids)).toEqual(ids); expect(new Set(plain.map((g) => g.unit)).size).toBe(plain.length);
  });
  it('只有一档的，不写是几档', () => { const u = units.find((x) => stepsFor(x).length === 1); if (!u) return; const src = { by: 'unit', unit: u, level: 1 } as const, ids = queueOf(src); expect(groupsOf(src, ids, u).find((g) => g.unit === u)?.step).toBeNull(); });
});
it('长对话都在 4、5 里：拨到 5，便利店结账放的就是长对话', () => { expect(stepClips('1.1', 5).some(isLong)).toBe(true); });
