/** 一段放完问一句（裁决 106）：什么时候问、连着答对几段、五句停一下、走开多久重新数 */
import { describe, expect, it } from 'vitest';
import { STEPS } from '../grade';
import { turnTo } from '../play/level';
import { AWAY, canAsk, enter, flowsOn, FULL, isFull, leave, opened, streakOf, tally, turnOver, type Round } from './PlayRound';

const NOW = Date.UTC(2026, 11, 27), p = { ja: '袋は？', zh: '袋子呢？', kana: 'ふくろは？' };
const said = (r: Round, clip: string, ok = true, line = 0) => tally(r, { at: `${clip}/${line}`, clip, ok, p });
const start = () => enter(null, '1.1', NOW), run = (...xs: [string, boolean][]) => xs.reduce((r, [c, ok]) => said(r, c, ok), start());

describe('连着答对几段', () => {
  it('答对一段加一，没对的清零；没答的不来这里，不算也不断', () => {
    expect(streakOf(run(['a', true], ['b', true]), '1.1')).toBe(2); expect(streakOf(run(['a', true], ['b', false]), '1.1')).toBe(0); expect(streakOf(run(['a', false], ['b', true], ['c', true]), '1.1')).toBe(2);
  });
  it('同一段再来一遍又答对，还是一段：凑不出「难一点」', () => { const r = said(said(start(), 'a', true, 0), 'a', true, 2); expect(streakOf(r, '1.1')).toBe(1); expect(turnTo({ step: 2, steps: STEPS, misses: 0, done: false, streak: streakOf(r, '1.1'), wrong: false })).toBeNull(); });
  it('只数现在放的这一档里的：别的档里答对的不算，也不断', () => { const r = run(['e1', true], ['e2', true], ['h1', true]); expect([streakOf(r, '1.1', (c) => c[0] === 'e'), streakOf(r, '1.1', (c) => c[0] === 'h'), streakOf(said(r, 'h2', false), '1.1', (c) => c[0] === 'e')]).toEqual([2, 1, 0]); });
  it('连着两段，给「难一点」；换了一件事，从头数', () => { const r = run(['a', true], ['b', true]), of = (u: string) => turnTo({ step: 2, steps: STEPS, misses: 0, done: false, streak: streakOf(r, u), wrong: false }); expect([of('1.1'), of('1.2')]).toEqual([3, null]); expect(streakOf(null, '1.1')).toBe(0); });
});
describe('五句停一下', () => {
  const four = () => run(['a', true], ['b', false], ['c', true], ['d', true]);
  it('答满五句才停，先答的在前', () => { expect([FULL, isFull(four(), '1.1'), isFull(null, '1.1')]).toEqual([5, false, false]); const r = said(four(), 'e', false); expect(isFull(r, '1.1')).toBe(true); expect(r.rows.map((x) => [x.clip, x.ok])).toEqual([['a', true], ['b', false], ['c', true], ['d', true], ['e', false]]); });
  it('同一句答了两回：还是一句，照后一回的', () => { const r = said(four(), 'b', true); expect(r.rows).toHaveLength(4); expect(r.rows[1].ok).toBe(true); });
  it('满了没看就又往下听的，一句都不丢；看过了清掉，连着答对几段接着数', () => { const r = said(said(four(), 'e'), 'f'); expect(r.rows).toHaveLength(6); const n = turnOver(r)!; expect([n.rows.length, isFull(n, '1.1'), streakOf(n, '1.1')]).toEqual([0, false, 4]); });
  it('别的事的五句，不在这件事里停', () => { expect(isFull(said(four(), 'e'), '1.2')).toBe(false); });
});
describe('走开、换一件', () => {
  const r = { ...run(['a', true], ['b', true]), last: '1.1-Q1' };
  it('一直在看，或者走开不到十分钟：接着', () => { expect(enter(r, '1.1', NOW)).toBe(r); expect(enter(leave(r, NOW), '1.1', NOW + AWAY - 1)).toEqual(r); });
  it('走开十分钟、换了一件事：重新数', () => { for (const x of [enter(leave(r, NOW), '1.1', NOW + AWAY), enter(r, '1.2', NOW)]) expect([x.right, x.rows, x.last, x.left]).toEqual([[], [], undefined, null]); });
  it('先离开这一页、后来又锁了屏：从头一次离开算', () => { const x = leave(leave(r, NOW), NOW + 5 * 60_000); expect(x!.left).toBe(NOW); expect(leave(null, NOW)).toBeNull(); });
});
it('什么时候问：题读好了、没开着弹层', () => { expect([canAsk({ ready: true, sheet: false, long: false }), canAsk({ ready: false, sheet: false, long: false }), canAsk({ ready: true, sheet: true, long: false })]).toEqual([true, false, false]); });
it('长对话放完不问这一句：后面摆的是听力题，一次只摆一样', () => { expect(canAsk({ ready: true, sheet: false, long: true })).toBe(false); });
it('这一句的字揭开过了，不问；揭开的是别的句子，照问', () => { expect([opened({ ja: [2], zh: [] }, 2), opened({ ja: [], zh: [2] }, 2), opened({ ja: [0], zh: [0] }, 2)]).toEqual([true, true, false]); });
it('答对了才自己往下接；答满了、他又碰过屏幕的，停着', () => { expect([flowsOn({ ok: true, full: false, poked: false }), flowsOn({ ok: false, full: false, poked: false }), flowsOn({ ok: true, full: true, poked: false }), flowsOn({ ok: true, full: false, poked: true })]).toEqual([true, false, false, false]); });
