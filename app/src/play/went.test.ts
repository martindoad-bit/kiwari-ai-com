/** 放完了，请不请他往难的去（裁决 129）。答的都用记录自己的函数一句一句记，句子是真的 */
import { describe, expect, it } from 'vitest';
import { DAY } from '../engine';
import { askGrade, gradeOf, STEPS, type Step } from '../grade';
import { answer, askKey, lost } from '../review';
import { emptyLearn } from '../store/shape';
import type { Asked, Learn } from '../types';
import { turnTo, type Went } from './level';
import { stepClips, stepsFor } from './list';
import { wentOn } from './went';

const T0 = Date.UTC(2026, 11, 1, 4);
/** 答了一句：哪一问；第几种说法（练一练），或者哪一段的第几句（放完那一问）；对没对；第几天 */
type One = [ask: string, at: number | string, ok: boolean, day?: number, kind?: Asked];
const learn = (grade: Step, ...xs: One[]): Learn => xs.reduce<Learn>((l, [ask, at, ok, day = 0, kind = 'intent'], i) => answer(l, askKey(ask), { ok, how: 'pick', kind, ...(typeof at === 'number' ? { v: at } : { at }), pace: 'normal' }, T0 + day * DAY + i * 1000), { ...emptyLearn(), prefs: { ...emptyLearn().prefs, grade } });
const END: Went = { misses: 0, done: true, streak: 0, wrong: false };
/** 段尾请他拨到几档；null 不请 */
const asks = (l: Learn, o: Partial<Went> = {}, unit = '1.1') => turnTo({ step: l.prefs.grade!, steps: stepsFor(unit), ...wentOn(l, unit, { ...END, ...o }) });

/** 盲试的那一天（217、218）：放完那一问六段全对，接着练一练 11 句错 5 */
const ENDS: One[] = [['1.1-Q1', '1.1-01/0', true], ['1.1-Q5', '1.1-15/4', true], ['1.1-Q2', '1.1-16/0', true], ['1.1-Q3', '1.1-19/1', true], ['1.1-Q4', '1.1-05/4', true], ['1.1-Q2', '1.1-25/2', true]];
const DRILL: One[] = [['1.1-Q1', 0, false], ['1.1-Q5', 1, false], ['1.1-Q2', 5, false], ['1.1-Q3', 5, true], ['1.1-Q4', 0, false], ['1.1-Q6', 0, true], ['1.1-Q1', 8, true], ['1.1-Q5', 0, false], ['1.1-Q2', 0, true], ['1.1-Q3', 2, true], ['1.1-Q4', 4, true]];
const RIGHT = DRILL.map(([a, v]): One => [a, v, true]);

describe('盲试查出来的两处', () => {
  it('结账练一练 11 句错 5，回来不劝他往难的去；练之前连着答对的六段也不算数了', () => { expect(asks(learn(1, ...ENDS, ...DRILL), { streak: 6 })).toBeNull(); expect(asks(learn(1, ...ENDS), { streak: 6 })).toBe(2); });
  it('炸鸡和咖啡三句错一句，不劝；三句都对，劝', () => {
    const at = (ok: boolean) => learn(1, ['1.2-Q1', '1.2-03/0', true], ['1.2-Q1', '1.2-14/0', true], ['1.2-Q2', '1.2-08/2', ok]); expect([asks(at(false), {}, '1.2'), asks(at(true), {}, '1.2')]).toEqual([null, 2]);
  });
  it('错得多，也不倒过来请他简单点：每一档都一样', () => { for (const s of STEPS) expect(asks(learn(s, ...ENDS, ...DRILL), { streak: 6 }), `${s}`).toBeNull(); });
});

describe('对得够多', () => {
  it('五句对四句够，四句对三句不够；只答过一句、一句没答，说不准，不劝', () => {
    const at = (...oks: boolean[]) => asks(learn(1, ...oks.map((ok, i): One => [`1.1-Q${i + 1}`, 0, ok])));
    expect([at(true, true, true, true, false), at(true, true, true, false), at(true, true), at(true), at()]).toEqual([2, null, 2, null, null]);
  });
  it('练一练全对，劝', () => expect(asks(learn(1, ...RIGHT))).toBe(2));
  it('看最近的：隔天重新练，都对了，前一天错的不再拦着；前一天都对、今天错一堆，不劝', () => {
    const next = (xs: One[]) => xs.map(([a, v, ok]): One => [a, v, ok, 1]); expect([asks(learn(1, ...DRILL, ...next(RIGHT))), asks(learn(1, ...RIGHT, ...next(DRILL)))]).toEqual([2, null]);
  });
  it('同一天又练一组，都对了，也劝', () => expect(asks(learn(1, ...DRILL, ...RIGHT))).toBe(2));
  it('前一天错得多，今天连着答对两段：老规矩，照样劝；没连着的，不劝', () => { const l = learn(1, ...DRILL, ['1.1-Q1', '1.1-34/0', true, 1], ['1.1-Q2', '1.1-36/0', true, 1]); expect([asks(l, { streak: 2 }), asks(l, { streak: 1 })]).toEqual([2, null]); });
  it('1 档都对，2 档三句错一句：不拿 1 档的盖过去；2 档的都对，劝', () => {
    const two = stepClips('1.1', 2), easy = RIGHT.filter(([a, v]) => askGrade(a, v as number) === 1), at = (ok: boolean) => learn(2, ...easy, ['1.1-Q1', `${two[0]}/0`, true], ['1.1-Q2', `${two[1]}/0`, true], ['1.1-Q3', `${two[2]}/0`, ok]);
    expect(easy.length).toBeGreaterThan(6); expect(gradeOf(two[2])).toBe(2); expect([asks(at(false)), asks(at(true))]).toEqual([null, 3]);
  });
  it('按了「没听懂」的算没过；补空的不算：记录里没写考什么', () => {
    const two = learn(1, ['1.1-Q1', 0, true], ['1.1-Q2', 0, true]), miss = lost(two, '1.1-16', 0, T0 + 9e4), gap = answer(two, askKey('1.1-Q3'), { ok: false, how: 'pick', v: 0, pace: 'normal' }, T0 + 9e4);
    expect(miss.cards[askKey('1.1-Q2')].tried).toHaveLength(2); expect([asks(two), asks(miss), asks(gap)]).toEqual([2, null, 2]);
  });
  it('别的事答得怎样，不算在这件事头上', () => expect([asks(learn(1, ...RIGHT), {}, '1.2'), asks(learn(1, ...RIGHT, ['1.2-Q1', 0, false], ['1.2-Q2', 0, false]))]).toEqual([null, 2]));
});

describe('别的不动', () => {
  it('还没放完的，原样还回去：连着答对两段照样劝', () => { const w = { ...END, done: false, streak: 2 }; expect(wentOn(learn(1, ...DRILL), '1.1', w)).toBe(w); expect(asks(learn(1, ...DRILL), { done: false, streak: 2 })).toBe(2); });
  it('这一段刚没听懂、刚答错的，照样请他简单点', () => { const l = learn(3, ...DRILL); expect([asks(l, { misses: 1 }), asks(l, { wrong: true })]).toEqual([2, 2]); });
  it('没有这件事的，不出错', () => { const w = { ...END }; expect(wentOn(learn(1), 'x', w)).toBe(w); });
});
