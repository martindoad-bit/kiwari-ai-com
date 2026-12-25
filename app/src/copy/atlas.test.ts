/**
 * 图鉴的字（copy/atlas.ts）是不是真的：造几份假记录，让星级的规矩（atlas/stars.ts）算，再看卡上出的是哪一句。
 * 屏幕上写的话必须是真的。这里拦三样：名字跟位置表、规矩对得上；什么时候出哪一句；照雾那句、二星那句做真的到，少做一样就不到。
 * 星级的规矩一变（RULE 加一），这里多半会红：先重写句子，再改这里。
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STARRED, starsOf, TASKS, type Ask1 } from '../atlas/stars';
import { SCENES, UNITS } from '../content';
import { dayNo } from '../engine/day';
import { emptyLearn } from '../store/shape';
import type { Asked, Card, Learn, Tried } from '../types';
import { AREAS } from '../world/atlas';
import { atlas } from './atlas';
import { askName } from './phrases';
import { practice } from './practice';
import { things } from './things';

/* 假记录的造法跟 atlas/stars.test.ts 一样 */
const on = (d: number) => new Date(2026, 5, d, 12).getTime(), D = (d: number) => dayNo(on(d));
const t = (d: number, v: number, ok = true, kind: Asked = 'intent', more: Partial<Tried> = {}): Tried => ({ day: D(d), ok, how: 'pick', kind, v, pace: 'normal', ...more });
const card = (d: number, tried: Tried[]): Card => ({ from: 'drill', at: on(d), step: 1, due: D(d) + 3, tried });
const cards = (l: Learn, more: Record<string, Card>): Learn => ({ ...l, cards: { ...l.cards, ...Object.fromEntries(Object.entries(more).map(([ask, c]) => [`q:${ask}`, c])) } });
const heard = (l: Learn, clip: string): Learn => ({ ...l, clips: { ...l.clips, [clip]: { heard: 1, at: on(1) } } });
const done = (l: Learn, ...units: string[]): Learn => ({ ...l, done: { ...l.done, ...Object.fromEntries(units.map((u) => [u, on(25)])) } });

const BAG = '1.1-Q1', CARD = '1.1-Q2', WARM = '1.2-Q1';
const PAIR = TASKS['1'].hear[0] as Extract<Ask1, { a: readonly number[] }>;
/** 一号在便利店听完一段 */
const came = () => heard(emptyLearn(), '1.1-01');
/** 照二星那句做：一号三问都练过；四号店员再问，没放慢，连着两回都听懂；五号问带没带袋子，没答反 */
const asSaid = (): Record<string, Card> => ({
  [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3), t(5, 6, true, 'yes')]),
  [CARD]: card(1, [t(1, 0), t(4, 3), t(4, 4)]),
  [WARM]: card(1, [t(1, 0), t(4, 1), t(4, 2)]),
});
/** 一号把这一问的十种说法练了个遍 */
const allOn1 = () => Array.from({ length: 10 }, (_, v) => t(1, v));
const two = () => cards(came(), asSaid());
/** 卡上那一句。得过的星跟现在算出来的一样多：平常都是这样 */
const next = (l: Learn, place = '1') => { const s = starsOf(l, place); return atlas.next(place, s, s.lv); };
const spots = AREAS.flatMap((a) => a.spots);
/** 内容里这一问叫什么（「对方会怎么说」那一页的名字） */
const intents = JSON.parse(readFileSync(new URL('../../tools/intents.json', import.meta.url), 'utf8')) as Record<string, string>;
/** 句子里写的是短的（积分卡），得是全名（有没有积分卡）后半截，不另起名字 */
const named = (said: string, ask: string) => { const full = askName(intents[ask]); return Array.from({ length: full.length - 1 }, (_, i) => full.slice(i)).some((x) => said.includes(x)); };
const FOG = next(emptyLearn()), TWO = next(came()), THREE = next(two());

describe('图鉴的名字', () => {
  it('三片街区各有名字，跟位置表是同一套', () => {
    expect(Object.keys(atlas.areas).sort()).toEqual(AREAS.map((a) => a.id).sort());
    expect(new Set(Object.values(atlas.areas)).size).toBe(AREAS.length);
  });
  it('有几个样子的地方，每个样子都有名字；只有定了规矩的地方有', () => {
    expect(Object.keys(atlas.levels).sort()).toEqual(spots.filter((s) => s.levels).map((s) => s.place).sort());
    expect(Object.keys(atlas.levels).sort()).toEqual([...STARRED].sort());
    for (const xs of Object.values(atlas.levels)) expect(new Set([atlas.fog, ...xs!]).size).toBe(4);
  });
  it('读屏：盖着雾的说得出是雾，来过的只念名字，有样子的带上样子；暗着的样子说得出还没到', () => {
    expect([atlas.spot('车站', false), atlas.spot('车站', true), atlas.spot('便利店', true, '老街小店')]).toEqual(['车站，盖着雾', '车站', '便利店，老街小店']);
    expect(atlas.spot('便利店', false, '老街小店')).toBe('便利店，盖着雾');
    expect([atlas.look('老街小店', true), atlas.look('社区便利店', false)]).toEqual(['老街小店', '社区便利店，还没到']);
  });
});

describe('卡上那一句：什么时候出哪一句', () => {
  it('盖着雾的：哪个地方都是怎么雾才散。光练题、一段没听完的也是这一句，不说他没来过', () => {
    expect(FOG).toContain('雾');
    for (const s of spots) expect(next(emptyLearn(), s.place), s.place).toBe(FOG);
    const drilled = { ...done(two(), ...TASKS['1'].pass), clips: {} };
    expect(next(drilled)).toBe(FOG);
    expect(FOG).not.toMatch(/没来过/);
  });
  it('照雾那句做（听完这里的一段），雾真的散；在别处听的不算', () => {
    expect(starsOf(came(), '1').been).toBe(true);
    expect(starsOf(came(), '4').been).toBe(false);
  });
  it('全是雾的时候地图下面那一句：图上哪一处都是，在哪儿听完一段，哪儿的雾散，别处的不散', () => {
    expect(atlas.hint).toContain('雾');
    expect(atlas.hint).not.toMatch(/没来过/);
    for (const s of spots) {
      const l = heard(emptyLearn(), UNITS[SCENES.find((x) => String(x.no) === s.place)!.units[0]].clips[0].id);
      expect(spots.filter((x) => starsOf(l, x.place).been).map((x) => x.place), s.place).toEqual([s.place]);
    }
  });
  it('来过的别的地方：没有话', () => {
    const l = heard(emptyLearn(), '4.1-01');
    expect(starsOf(l, '4').been).toBe(true);
    expect(next(l, '4')).toBeNull();
  });
  it('便利店来过、二星没到：出二星那句，规矩里看的每一问都点了名，袋子的另一边也在', () => {
    expect(TWO).not.toBe(FOG);
    for (const x of TASKS['1'].hear) expect(named(TWO!, x.ask), x.ask).toBe(true);
    expect(TASKS['1'].hear.map((x) => x.ask)).toEqual([BAG, CARD, WARM]);
    expect(TWO).toContain('带没带袋子');
  });
  it('「带没带袋子」只有一种说法、一回就算：单放在后半句，不说它连着几回。屏幕上不写待验证，也不写别的说法', () => {
    expect(PAIR.b).toHaveLength(1);
    const [head, tail] = TWO!.split('。');
    expect(head).toContain('连着');
    expect(head).not.toContain('带没带');
    expect(tail).toContain('带没带袋子');
    expect(tail).not.toContain('连着');
    expect(TWO).not.toMatch(/待验证|说法/);
  });
  it('二星到了、三星没到：出三星那句，规矩里看的两件事都点了名，用的是「熟了」这个现成的词', () => {
    expect(starsOf(two(), '1').lv).toBe(2);
    expect(THREE).not.toBe(TWO);
    for (const u of TASKS['1'].pass) expect(THREE, u).toContain(things[u]);
    expect(THREE).toContain(practice.passed);
  });
  it('一级压一级：两件事早就熟了、二星没到，出的还是二星那句', () => {
    const l = done(came(), ...TASKS['1'].pass);
    expect(starsOf(l, '1').lv).toBe(1);
    expect(next(l)).toBe(TWO);
  });
  it('照三星那句做（两件事都熟了），真的到；只熟一件不到。都到了：没有话', () => {
    expect(starsOf(done(two(), TASKS['1'].pass[0]), '1').lv).toBe(2);
    expect(next(done(two(), TASKS['1'].pass[0]))).toBe(THREE);
    const l = done(two(), ...TASKS['1'].pass);
    expect(starsOf(l, '1').lv).toBe(3);
    expect(next(l)).toBeNull();
  });
  it('得过的星比现在算出来的多：不出。亮着的样子底下不写它还没到', () => {
    const s = starsOf(came(), '1');
    expect(s.lv).toBe(1);
    expect([atlas.next('1', s, 2), atlas.next('1', s, 3)]).toEqual([null, null]);
    expect(atlas.next('1', starsOf(emptyLearn(), '1'), 1)).toBeNull();
    expect(atlas.next('4', starsOf(emptyLearn(), '4'), 1)).toBeNull();
    // 还没来得及记下得过的（传得比算出来的少）：照算出来的写
    expect(atlas.next('1', s, 0)).toBe(TWO);
  });
  it('便利店不再有量不了：一问的说法头一天就全练过了，出的还是二星那句，不说到不了', () => {
    for (const [ask, tried] of Object.entries({ [BAG]: PAIR.a.map((v) => t(1, v)), [CARD]: allOn1(), [WARM]: allOn1() })) {
      const l = cards(came(), { [ask]: card(1, tried) });
      expect(starsOf(l, '1').steps[1].na, ask).toBeUndefined();
      expect(next(l), ask).toBe(TWO);
    }
    expect(TWO).not.toMatch(/到不了|量不了/);
  });
  it('没定规矩的地方（量不了）、万一哪天便利店又量不了：没有话', () => {
    const l = heard(came(), '4.1-01'), s = starsOf(l, '1');
    expect(starsOf(l, '4').steps[1].na).toBe(true);
    expect(next(l, '4')).toBeNull();
    expect(atlas.next('1', { ...s, steps: [s.steps[0], { ...s.steps[1], na: true }, s.steps[2]] }, 1)).toBeNull();
  });
});

describe('二星那句是真的：照它做就到，少做一样就不到', () => {
  const lv = (more: Record<string, Card>) => starsOf(cards(came(), { ...asSaid(), ...more }), '1').lv;
  it('照着做：到', () => { expect(lv({})).toBe(2); });
  it('「练过以后，改天」：头一回练的那天就连着听懂了，不到', () => {
    expect(lv({ [CARD]: card(4, [t(4, 3), t(4, 4)]) })).toBe(1);
  });
  it('「不放慢」：慢着听懂的，不到', () => {
    const slow = { pace: 'slow' } as const;
    expect(lv({ [CARD]: card(1, [t(1, 0), t(4, 3, true, 'intent', slow), t(4, 4, true, 'intent', slow)]) })).toBe(1);
  });
  it('「连着几回」：只听懂一回，不到', () => {
    expect(lv({ [CARD]: card(1, [t(1, 0), t(4, 3)]) })).toBe(1);
  });
  it('「连着」：中间有一回没听懂，前面的不算；接着又连着听懂，到', () => {
    expect(lv({ [CARD]: card(1, [t(1, 0), t(4, 3), t(5, 4, false), t(6, 5)]) })).toBe(1);
    expect(lv({ [CARD]: card(1, [t(1, 0), t(4, 3), t(5, 4, false), t(6, 5), t(6, 6)]) })).toBe(2);
  });
  it('「听得懂」：那天先没听懂、看过答案再对的，不到', () => {
    expect(lv({ [CARD]: card(1, [t(1, 0), t(4, 3, false), t(4, 4), t(4, 5)]) })).toBe(1);
  });
  it('句子里没写「别的说法」：说法头一天就全练过的人，改天连着听懂，照样到，只是要多几回', () => {
    const again = (n: number) => Array.from({ length: n }, (_, v) => t(4, v));
    expect(lv({ [CARD]: card(1, [...allOn1(), ...again(4)]) })).toBe(1);
    expect(lv({ [CARD]: card(1, [...allOn1(), ...again(5)]) })).toBe(2);
  });
  it('三问少一问，不到', () => {
    for (const ask of [CARD, WARM]) expect(lv({ [ask]: card(1, [t(1, 0)]) }), ask).toBe(1);
    expect(lv({ [BAG]: card(1, [t(1, 0), t(5, 6, true, 'yes')]) })).toBe(1);
  });
  it('「问带没带袋子，也不会答反」：这一边没答过、答反了，不到；只是听出在问袋子，也不到。答对一回就算', () => {
    expect(lv({ [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3)]) })).toBe(1);
    expect(lv({ [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3), t(5, 6, false, 'yes')]) })).toBe(1);
    expect(lv({ [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3), t(5, 6, true, 'intent')]) })).toBe(1);
    expect(lv({ [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3), t(5, 6, true, 'yes')]) })).toBe(2);
  });
});
