import { describe, expect, it } from 'vitest';
import { SCENES } from '../content';
import { DAY, dayNo } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { answer, askKey, lineKey, lost, noteKey, put, turnKey } from './cards';
import { pass, unitState } from './group';
import { bloomsOf, homeHint } from './home';

const T = new Date(2026, 11, 1, 12).getTime(), at = (d: number) => T + d * DAY;
const pick = (l: Learn, id: string, d: number, v: number, ok = true) => answer(l, askKey(id), { ok, how: 'pick', v, pace: 'normal' }, at(d));
/** 结账六问的花都开了（第 4 天），怎么算开了归 cards.ts 管，这里直接摆上 */
const known = (): Learn => ({ ...['1', '2', '3', '4', '5', '6'].reduce((x, q) => pick(pick(x, `1.1-Q${q}`, 0, 0), `1.1-Q${q}`, 4, 1), emptyLearn()), blooms: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`1.1-Q${n}`, dayNo(at(4))])) });

describe('木头卡片底下那一行', () => {
  it('第一天没有；第二天是昨天没听懂的，日子说得对', () => {
    const l = lost(emptyLearn(), '1.1-01', 0, at(0));
    expect(homeHint(emptyLearn(), at(0))).toBeNull(); expect(homeHint(l, at(0))).toBeNull();
    for (const [d, when] of [[1, 1], [2, 2], [3, 'days'], [7, 'days'], [8, 'long'], [40, 'long']] as const) expect(homeHint(l, at(d)), String(d)).toEqual({ to: 'review', what: 'ear', when });
  });
  it('熬夜到一点还算今天', () => { const l = lost(emptyLearn(), '1.1-01', 0, new Date(2026, 11, 1, 23).getTime()); expect(homeHint(l, new Date(2026, 11, 2, 1).getTime())).toBeNull(); expect(homeHint(l, new Date(2026, 11, 2, 9).getTime())).toMatchObject({ when: 1 }); });
  it('没说出来的、只收藏了的，各是各的话', () => {
    expect(homeHint(answer(emptyLearn(), lineKey('1.4-say', 0), { ok: false, how: 'self', kind: 'say', pace: 'normal' }, at(0)), at(1))).toMatchObject({ what: 'say', when: 1 });
    const note = { id: 'w:袋', kind: 'word' as const, ja: '袋', zh: '袋子', from: { clip: '1.1-01', line: 0, ja: '', zh: '', recording: '' }, at: at(0), again: 0 }, l = put({ ...emptyLearn(), book: [note] }, noteKey('w:袋'), 'keep', at(0));
    expect(homeHint(l, at(2))).toEqual({ to: 'review', what: 'keep', when: 2 });
    // 又收藏、又有没听懂的：先说没听懂的
    expect(homeHint(lost(l, '1.1-02', 2, at(0)), at(1))).toMatchObject({ what: 'ear' });
    expect(homeHint(answer(l, noteKey('w:袋'), { ok: false, how: 'self', pace: 'normal' }, at(1)), at(2))).toEqual({ to: 'review', what: 'word', when: 1 });
  });
  it('「换你说」里选错了一句：没让他自己说，不写没说出来的；后来自己真没说出来，才写', () => {
    const k = turnKey('1.1-01', 1), l = answer(emptyLearn(), k, { ok: false, how: 'pick', kind: 'say', ja: '大丈夫です。', pace: 'normal' }, at(0)); expect(homeHint(l, at(1))).toEqual({ to: 'review', what: 'did', when: 1 });
    expect(homeHint(answer(l, k, { ok: false, how: 'self', kind: 'say', ja: '大丈夫です。', pace: 'normal' }, at(1)), at(4))).toMatchObject({ what: 'say', when: 'days' });
  });
  it('听的时候在自己那句上按了「没听懂」，是没听懂，不是没说出来', () => { expect(homeHint(lost(emptyLearn(), '1.1-02', 2, at(0)), at(1))).toMatchObject({ what: 'ear' }); });
  it('同一问，答法没说出来的是没说出来', () => { expect(homeHint(answer(emptyLearn(), askKey('1.1-Q1'), { ok: false, how: 'self', kind: 'say', v: 2, pace: 'normal' }, at(0)), at(1))).toMatchObject({ to: 'review', what: 'say', when: 1 }); });
  it('照最后一回说：当天补上了的，不说没听懂、没说出来；最后还是没过的，才说', () => {
    const l = answer(lost(emptyLearn(), '1.1-01', 0, at(0)), askKey('1.1-Q1'), { ok: true, how: 'pick', kind: 'intent', v: 5, pace: 'normal' }, at(0)); expect(homeHint(l, at(1))).toEqual({ to: 'review', what: 'did', when: 1 }); expect(homeHint(lost(l, '1.1-01', 0, at(0)), at(1))).toMatchObject({ what: 'did' });
    const say = (ok: boolean, x: Learn) => answer(x, lineKey('1.4-say', 0), { ok, how: 'self', kind: 'say', pace: 'normal' }, at(0)), no = say(false, emptyLearn()); expect([homeHint(no, at(1)), homeHint(say(true, no), at(1))]).toMatchObject([{ what: 'say' }, { what: 'did' }]);
  });
  it('组里最后那段接话没有卡片，不拿它说事', () => {
    const l = { ...lost(emptyLearn(), '1.1-01', 0, at(0)), clips: { '1.1-02': { heard: 1, at: at(0) } } }; expect(homeHint(l, at(1))).toEqual({ to: 'review', what: 'ear', when: 1 });
    expect(homeHint({ ...emptyLearn(), clips: l.clips }, at(1))).toBeNull();
  });
  it('上次都对的，到了日子写练过的；今天练完了就没有', () => {
    const l = answer(lost(emptyLearn(), '1.1-01', 0, at(0)), askKey('1.1-Q1'), { ok: true, how: 'self', kind: 'hear', at: '1.1-01/0', pace: 'normal' }, at(1)), d = l.cards['q:1.1-Q1'].due - dayNo(at(0));
    expect(homeHint(l, at(1))).toBeNull(); expect(homeHint(l, at(d))).toMatchObject({ to: 'review', what: 'did' });
  });
  it('能试的、该练的都有，隔天轮着出；只有一样的，天天是它；熟了就不提', () => {
    const l = known(), to = (x: Learn, d: number, can?: () => boolean) => homeHint(x, at(d), can)?.to; expect(unitState(l, '1.1', at(12)).tryNow).toBe(true);
    expect(new Set([to(l, 12), to(l, 13)])).toEqual(new Set(['try', 'review'])); expect(to(l, 12)).toBe(to(l, 14));
    // 没网、放不出来的不提，该练的照旧
    expect([12, 13].map((d) => to(l, d, () => false))).toEqual(['review', 'review']);
    const only = { ...l, cards: {} }; expect([12, 13].map((d) => homeHint(only, at(d)))).toEqual([{ to: 'try', unit: '1.1' }, { to: 'try', unit: '1.1' }]);
    expect(to(pass(only, '1.1', at(12)), 12)).toBeUndefined();
    // 试过没过的，隔七天再提
    const no = { ...only, tries: { '1.1': at(12) } }; expect([12, 15, 18, 19].map((d) => to(no, d))).toEqual([undefined, undefined, undefined, 'try']);
  });
});
it('名牌上的花：有会了的问落一朵，有熟了的事一枝，件件都熟了两枝', () => {
  const l = known(), all = SCENES.find((s) => s.no === 15)!.units;
  expect(bloomsOf(emptyLearn())).toEqual({}); expect(bloomsOf(pick(emptyLearn(), '1.1-Q1', 0, 0))).toEqual({});
  expect(bloomsOf(l)).toEqual({ 1: 'petal' });
  expect(bloomsOf(all.reduce((x, u) => pass(x, u, at(20)), pass(l, '1.1', at(12))))).toEqual({ 1: 'bloom', 15: 'full' });
});
