/**
 * 星级的规矩（atlas/stars.ts）：造几份假记录，看算出来几星。
 * 最要紧的四样：骗不过（当天的、同一句的、自己点的、碰对一回的都不算）；老实练的人不卡住、不被告诉到不了；加了内容老记录的星不掉；只读记录，同样的进去同样的出来。
 * 照几种用法走几个星期、各有多少人到，是拿 App 自己的出题模拟的：脚本不在仓库里，数写在那回改动的交账里。这里只留看得懂的几个例子。
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import catalog from '../data/catalog.json';
import { hear, pass as skip } from '../engine';
import { dayNo } from '../engine/day';
import { answer, lost, pass } from '../review';
import { kindsOf } from '../steps/kinds';
import { emptyLearn } from '../store/shape';
import { emptyLearn15 } from '../store/v15.fixture';
import type { Asked, Card, Learn, Tried, Unit } from '../types';
import { RULE, STARRED, starsOf, TASKS, type Ask1, type Stars } from './stars';

/** 六月的第几号，中午。日子照手机当地的算，写成当地的中午，哪个时区跑都一样 */
const on = (d: number) => new Date(2026, 5, d, 12).getTime(), D = (d: number) => dayNo(on(d));
/** 答了一次：第几号、哪种问法、对没对、考的什么 */
const t = (d: number, v: number, ok = true, kind: Asked = 'intent', more: Partial<Tried> = {}): Tried => ({ day: D(d), ok, how: 'pick', kind, v, pace: 'normal', ...more });
/** 一个问的那张卡：d 号头一回碰它 */
const card = (d: number, tried: Tried[]): Card => ({ from: 'drill', at: on(d), step: 1, due: D(d) + 3, tried });
const cards = (l: Learn, more: Record<string, Card>): Learn => ({ ...l, cards: { ...l.cards, ...Object.fromEntries(Object.entries(more).map(([ask, c]) => [`q:${ask}`, c])) } });
const heard = (l: Learn, clip: string, d = 1): Learn => ({ ...l, clips: { ...l.clips, [clip]: { heard: 1, at: on(d) } } });
const done = (l: Learn, ...units: string[]): Learn => ({ ...l, done: { ...l.done, ...Object.fromEntries(units.map((u) => [u, on(25)])) } });

const BAG = '1.1-Q1', CARD = '1.1-Q2', WARM = '1.2-Q1';
/** 袋子那一对在表里怎么写的 */
const PAIR = TASKS['1'].hear[0] as Extract<Ask1, { a: readonly number[] }>;
/** 来过便利店：1 号听完一段 */
const came = () => heard(emptyLearn(), '1.1-01');
/** 二星刚好够：1 号都练过一种；4 号、5 号各连着两种没考过的答对；5 号「带袋子了吗」考答はい还是いえ答对 */
const two = () => cards(came(), {
  [BAG]: card(1, [t(1, 0), t(4, 2), t(4, 3, true, 'yes'), t(5, 6, true, 'yes')]),
  [CARD]: card(1, [t(1, 0), t(4, 3), t(4, 4, true, 'yes')]),
  [WARM]: card(1, [t(1, 0), t(4, 1, true, 'yes'), t(5, 2)]),
});
const three = () => done(two(), '1.1', '1.3');
const at = (l: Learn, place = '1') => starsOf(l, place);
/** 二星里那个问到了没有 */
const got = (l: Learn, ask: string) => at(l).steps[1].tasks.find((x) => x.id === ask)!;
const sides = (l: Learn) => got(l, BAG).parts!.map((p) => p.done);

afterEach(() => { vi.restoreAllMocks(); vi.doUnmock('../data/catalog.json'); vi.resetModules(); });

describe('一星：来过', () => {
  it('全新的人：哪儿都是雾，零星', () => {
    for (const s of SCENES) expect(at(emptyLearn(), String(s.no))).toMatchObject({ been: false, lv: 0 });
    expect(at(emptyLearn()).steps.map((s) => [s.lv, s.done])).toEqual([[1, false], [2, false], [3, false]]);
  });
  it('完整听过一段，就是一星；别的地方还是雾', () => {
    const l = came();
    expect(at(l)).toMatchObject({ been: true, lv: 1 });
    expect(SCENES.filter((s) => at(l, String(s.no)).been).map((s) => s.no)).toEqual([1]);
  });
  it('没听完的不算：跳过的、停在半路的、收藏了的、点了「会了」的', () => {
    const l: Learn = { ...emptyLearn(), clips: { '1.1-01': { heard: 0, at: 0, passed: on(1) }, '1.1-02': { heard: 0, at: 0, stop: 2, stopAt: on(1) }, '1.1-03': { heard: 0, at: 0, later: on(1) }, '1.1-04': { heard: 0, at: 0, sure: on(1) } } };
    expect(at(l)).toMatchObject({ been: false, lv: 0 });
  });
  it('看了地图、练了题，一段没听完：不算来过，零星', () => {
    const l = { ...three(), clips: {} };
    expect(at(l)).toMatchObject({ been: false, lv: 0 });
    // 练到的照样看得见，只是星不给
    expect(at(l).steps.map((s) => [s.done, s.tasks.every((x) => x.done)])).toEqual([[false, true], [false, true], [false, true]]);
  });
  it('长对话算它自己那个地方；搬去药店的事算药店，不算便利店', () => {
    const long = LONGS.find((x) => x.scene === 1)!;
    expect(at(heard(emptyLearn(), long.id))).toMatchObject({ been: true, lv: 1 });
    expect(UNITS['1.6'].scene).toBe(17);
    const l = heard(emptyLearn(), '1.6-01');
    expect([at(l).been, at(l, '17').been]).toEqual([false, true]);
  });
  it('用 App 真的记法：听完才算（engine 的 hear），跳过不算', () => {
    expect(at(skip(emptyLearn(), '1.1-01', on(1))).been).toBe(false);
    expect(at(hear(emptyLearn(), '1.1-01', 20, on(1)))).toMatchObject({ been: true, lv: 1 });
  });
});

describe('二星：隔天，连着两种没考过的问法都听得出', () => {
  /** 积分卡这一问：1 号练过第 0 种，后面照 xs */
  const card2 = (...xs: Tried[]) => got(cards(came(), { [CARD]: card(1, [t(1, 0), ...xs]) }), CARD).done;
  it('当天就答对，不算', () => {
    expect(card2(t(1, 3), t(1, 4, true, 'yes'), t(1, 5))).toBe(false);
  });
  it('隔天答对同一种问法，不算', () => {
    expect(card2(t(1, 1), t(2, 0), t(2, 1), t(5, 0, true, 'yes'), t(5, 1, true, 'yes'))).toBe(false);
  });
  it('隔天答对没考过的问法：一种不够，连着两种才算；同一天、不同天都行', () => {
    expect(card2(t(2, 3))).toBe(false);
    expect(card2(t(2, 3), t(2, 4))).toBe(true);
    expect(card2(t(2, 3), t(5, 4, true, 'yes'))).toBe(true);
  });
  it('得是两种说法：同一种对两回，算一回', () => {
    expect(card2(t(2, 3), t(3, 3), t(4, 3, true, 'yes'))).toBe(false);
  });
  it('考过的不管对错都算考过：昨天错的那句，今天对了也不算', () => {
    expect(card2(t(2, 3, false), t(3, 3), t(3, 4))).toBe(false);
    expect(card2(t(2, 3, false), t(3, 3), t(3, 4), t(3, 5))).toBe(true);
  });
  it('不用是当天头一回考：先考到练过的说法（答对了），后面连着两种没考过的也对，算', () => {
    // 从「积分卡」那一页点练一练，一组里这一问来三回，头一回常常是练过的
    expect(card2(t(1, 1, true, 'yes'), t(2, 1, true, 'yes'), t(2, 8, true, 'yes'), t(2, 6, true, 'yes'))).toBe(true);
  });
  it('当天这一问先错了，后面再对的不算（看过答案了）；换一天连着两种对的算', () => {
    expect(card2(t(2, 3, false), t(2, 4), t(2, 5))).toBe(false);
    expect(card2(t(2, 0, false), t(2, 4), t(2, 5))).toBe(false);
    expect(card2(t(2, 3, false), t(2, 4), t(2, 5), t(3, 6), t(3, 7))).toBe(true);
  });
  it('要连着：两回中间这一问错过，前面攒的不算，从头数', () => {
    expect(card2(t(2, 3), t(3, 4, false), t(4, 5))).toBe(false);
    expect(card2(t(2, 3), t(3, 4, false), t(4, 5), t(4, 6))).toBe(true);
    // 错在练过的说法上、点了「没听懂」、慢着听错的，一样
    expect(card2(t(2, 3), t(3, 0, false), t(4, 5))).toBe(false);
    expect(card2(t(2, 3), t(3, 0, false, 'hear', { how: 'self' }), t(4, 5))).toBe(false);
    expect(card2(t(2, 3), t(3, 0, false, 'yes', { pace: 'slow' }), t(4, 5))).toBe(false);
    // 当天对了一种，接着就错：那一种也不算了
    expect(card2(t(2, 3), t(2, 4, false), t(3, 5))).toBe(false);
    // 错的那回日子写坏了，也是错过
    expect(card2(t(2, 3), { ...t(3, 4, false), day: undefined as unknown as number }, t(3, 5))).toBe(false);
    expect(card2(t(2, 3), { ...t(3, 4), day: undefined as unknown as number }, t(3, 5))).toBe(true);
  });
  it('中间夹着答对了、可是不算数的（练过的说法、慢着听的、自己点的），不碍事', () => {
    expect(card2(t(2, 3), t(3, 0), t(3, 9, true, 'intent', { pace: 'slow' }), t(3, 8, true, 'hear', { how: 'self' }), t(4, 5))).toBe(true);
  });
  it('到过的不收回：后来又错了，还是到了', () => {
    expect(card2(t(2, 3), t(2, 4), t(3, 5, false), t(4, 6, false))).toBe(true);
  });
  it('自己点的不算机器判的；点过的那句也算考过了', () => {
    const self = (d: number, v: number) => t(d, v, true, 'hear', { how: 'self' });
    expect(card2(self(2, 3), self(2, 4))).toBe(false);
    expect(card2(self(2, 3), t(3, 3), t(3, 4))).toBe(false);
    expect(card2(self(2, 3), t(3, 4), t(3, 5))).toBe(true);
  });
  it('慢着听的不算；考数字的不算', () => {
    const slow = (d: number, v: number) => t(d, v, true, 'intent', { pace: 'slow' }), fast = (d: number, v: number) => t(d, v, true, 'intent', { pace: 'fast' });
    expect(card2(slow(2, 3), slow(2, 4))).toBe(false);
    expect(card2(slow(2, 3), slow(2, 4), t(3, 3), t(3, 4))).toBe(false);
    expect(card2(fast(2, 3), fast(2, 4))).toBe(true);
    expect(sides(cards(came(), { [BAG]: card(1, [t(1, 0), t(2, 9, true, 'number'), t(2, 2)]) }))).toEqual([false, false]);
    expect(sides(cards(came(), { [BAG]: card(1, [t(1, 0), t(2, 9), t(2, 2)]) }))).toEqual([true, false]);
  });
  it('听的时候按了「没听懂」，那天算头一回碰；隔天换两种问法答对，算', () => {
    const l = lost(came(), '1.1-01', 0, on(1)), q = (x: Learn, d: number, v: number) => answer(x, `q:${BAG}`, { ok: true, how: 'pick', kind: 'intent', v, pace: 'normal' }, on(d));
    expect(l.cards[`q:${BAG}`].tried).toHaveLength(1);
    expect(sides(q(q(l, 1, 1), 1, 2))).toEqual([false, false]);
    expect(sides(q(q(l, 2, 1), 2, 2))).toEqual([true, false]);
  });
  it('V16 里练过的问法，也算考过', () => {
    const l = { ...came(), asks: { [`${CARD}/3`]: { lv: 1 as const, right: 1, wrong: 0, streak: 1, at: on(1) } } };
    expect(got(cards(l, { [CARD]: card(1, [t(2, 3), t(2, 4)]) }), CARD).done).toBe(false);
    expect(got(cards(l, { [CARD]: card(1, [t(2, 3), t(2, 4), t(2, 5)]) }), CARD).done).toBe(true);
  });
  it('放的是哪种问法，写在 at 里的也认（1.1-Q2/3）；别的问的、对话里的原句不认', () => {
    const by = (at: string) => card2(t(2, 4), { day: D(2), ok: true, how: 'pick', kind: 'intent', at, pace: 'normal' });
    expect([by(`${CARD}/3`), by(`${CARD}/0`), by(`${BAG}/3`), by('1.1-05/2'), by(`${CARD}/r/1`)]).toEqual([true, false, false, false, false]);
  });
  it('一种说法三个星期没再考，再碰到又算没考过的；不到三个星期不算', () => {
    expect(card2(t(1, 1), t(21, 0), t(21, 1))).toBe(false);
    expect(card2(t(1, 1), t(22, 0), t(22, 1))).toBe(true);
    // 中间又考过，从那回起重新算
    expect(card2(t(1, 1), t(10, 0), t(22, 0), t(22, 1))).toBe(false);
  });

  describe('没考过的说法用光了的：连着五种说法都听得出，也算', () => {
    /** 积分卡十种说法，1 号全练过了 */
    const all = Array.from({ length: 10 }, (_, v) => t(1, v)), worn = (...xs: Tried[]) => got(cards(came(), { [CARD]: card(1, [...all, ...xs]) }), CARD).done;
    it('改天连着五种都对，到；四种不到；同一天、跨几天都行', () => {
      expect(worn(t(2, 0), t(2, 1), t(2, 2), t(2, 3))).toBe(false);
      expect(worn(t(2, 0), t(2, 1), t(2, 2), t(2, 3), t(2, 4, true, 'yes'))).toBe(true);
      expect(worn(t(2, 0), t(2, 1), t(3, 2), t(3, 3), t(5, 4, true, 'reply'))).toBe(true);
    });
    it('得是五种：同一种对几回算一种', () => {
      expect(worn(t(2, 0), t(2, 1), t(3, 0), t(3, 1), t(4, 0), t(4, 2), t(5, 1), t(5, 3))).toBe(false);
    });
    it('要连着：中间错一回，从头数', () => {
      expect(worn(t(2, 0), t(2, 1), t(2, 2), t(3, 3, false), t(4, 4), t(4, 5))).toBe(false);
      expect(worn(t(2, 0), t(2, 1), t(2, 2), t(3, 3, false), t(4, 4), t(4, 5), t(5, 6), t(5, 7), t(5, 8))).toBe(true);
      // 当天先错了，那天后面对的不算
      expect(worn(t(2, 9, false), t(2, 0), t(2, 1), t(2, 2), t(2, 3), t(2, 4))).toBe(false);
    });
    it('头一回练的那天的、慢着听的、自己点的、考数字的，不算', () => {
      const five = (more: Partial<Tried>, kind: Asked = 'intent') => [0, 1, 2, 3, 4].map((v) => t(2, v, true, kind, more));
      expect(got(cards(came(), { [CARD]: card(1, [...all, ...[0, 1, 2, 3, 4].map((v) => t(1, v))]) }), CARD).done).toBe(false);
      expect(worn(...five({ pace: 'slow' }))).toBe(false);
      expect(worn(...five({ how: 'self' }, 'hear'))).toBe(false);
      expect(worn(...five({}, 'number'))).toBe(false);
      expect(worn(...five({}))).toBe(true);
    });
    it('袋子「要不要」那一边也一样，只数那一边的说法', () => {
      const bag = (...xs: Tried[]) => sides(cards(came(), { [BAG]: card(1, [...PAIR.a.map((v) => t(1, v)), t(1, 6, true, 'yes'), ...xs]) }));
      expect(bag(t(2, 0), t(2, 1), t(2, 2), t(2, 3), t(2, 6, true, 'yes'))).toEqual([false, true]);
      expect(bag(t(2, 0), t(2, 1), t(2, 2), t(2, 3), t(2, 6, true, 'yes'), t(2, 5))).toEqual([true, true]);
    });
  });

  describe('袋子：两边都要听得出', () => {
    const bag = (...xs: Tried[]) => cards(came(), { [BAG]: card(1, [t(1, 0), ...xs]) });
    it('只会「要不要袋子」那一边，不算', () => {
      const l = bag(t(4, 2), t(4, 3, true, 'yes'), t(6, 5, true, 'yes'));
      expect([sides(l), got(l, BAG).done]).toEqual([[true, false], false]);
    });
    it('只会「带袋子了吗」那一边，不算', () => {
      const l = bag(t(5, 6, true, 'yes'));
      expect([sides(l), got(l, BAG).done]).toEqual([[false, true], false]);
    });
    it('「要不要」那一边也得连着两种；「带了」只有一句，一回', () => {
      expect(sides(bag(t(4, 2), t(5, 6, true, 'yes')))).toEqual([false, true]);
      expect(sides(bag(t(4, 2), t(5, 6, true, 'yes'), t(5, 3)))).toEqual([true, true]);
    });
    it('两边都到了，才算；哪边先到都行', () => {
      expect(got(bag(t(4, 2), t(4, 3), t(5, 6, true, 'yes')), BAG)).toMatchObject({ done: true, parts: [{ id: '1.1-Q1/0', done: true }, { id: '1.1-Q1/6', done: true }] });
      expect(got(bag(t(4, 6, true, 'yes'), t(5, 2), t(5, 3)), BAG).done).toBe(true);
    });
    it('「带了」那句答反了，「要不要」那边攒的也清掉：袋子是一个问', () => {
      expect(sides(bag(t(4, 2), t(4, 6, false, 'yes'), t(5, 3)))).toEqual([false, false]);
      expect(sides(bag(t(4, 2), t(4, 6, true, 'yes'), t(5, 3)))).toEqual([true, true]);
    });
    it('「带袋子了吗」考「他在说什么」「该怎么回」答对不算：考「他在说什么」选的是「问袋子」，分不出这两边', () => {
      expect(sides(bag(t(4, 2), t(4, 3), t(5, 6), t(6, 6, true, 'reply')))).toEqual([true, false]);
    });
    it('「带袋子了吗」只有一句，考过了再对也算；可是当天的、当天这一问先错过的、慢着听的、自己点的不算', () => {
      const b = (...xs: Tried[]) => sides(bag(...xs))[1];
      expect(b(t(2, 6, false, 'yes'), t(3, 6, true, 'yes'))).toBe(true);
      expect(b(t(2, 6, true, 'reply'), t(2, 6, true, 'yes'))).toBe(true);
      expect(b(t(1, 6, true, 'yes'))).toBe(false);
      expect(b(t(2, 6, false, 'yes'), t(2, 6, true, 'yes'))).toBe(false);
      expect(b(t(2, 2, false), t(2, 6, true, 'yes'))).toBe(false);
      expect(b(t(2, 6, true, 'yes', { pace: 'slow' }))).toBe(false);
      expect(b(t(2, 6, true, 'yes', { how: 'self' }))).toBe(false);
    });
    it('「不用袋子，对吧」那几句（4、8、10）问的也是要不要店里的袋子：算那一边，不算「带了」', () => {
      for (const v of [4, 8, 10]) expect(sides(bag(t(2, v, true, 'yes'), t(2, 2))), String(v)).toEqual([true, false]);
      // 会了「要」「不要」两种，还是同一边：没听出「带了」，不算
      const l = bag(t(2, 2, true, 'yes'), t(3, 4, true, 'yes'), t(4, 8, true, 'yes'));
      expect([sides(l), got(l, BAG).done]).toEqual([[true, false], false]);
    });
    it('「带了」那句答对了，不算进「要不要」那边的两种里', () => {
      expect(sides(bag(t(2, 6, true, 'yes'), t(2, 2)))).toEqual([false, true]);
    });
    it('哪句算哪边，照编号：内容里 yes 写的字改了（不要 → 带了），算出来一样', () => {
      // 记录里没有 yes，这里也不读内容：同一份记录，两边各是各的
      expect(sides(bag(t(4, 2), t(4, 3), t(5, 6, true, 'yes')))).toEqual([true, true]);
      expect(readFileSync(new URL('./stars.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')).not.toMatch(/[\u4e00-\u9fff]/);
    });
    it('「带了」这一边只有一句，「换一种没考过的问法」量不了：标待验证，不硬算；别的问不带这个记号', () => {
      for (const l of [emptyLearn(), came(), two(), three()]) {
        const s = at(l).steps;
        expect(s.map((x) => x.unproven)).toEqual([undefined, true, undefined]);
        expect(s[1].tasks.map((x) => x.unproven)).toEqual([true, undefined, undefined]);
        expect(got(l, BAG).parts!.map((x) => x.unproven)).toEqual([undefined, true]);
      }
      // 待验证不是量不了：能量的都到了，星照给
      expect(at(two())).toMatchObject({ lv: 2, steps: [{}, { done: true, unproven: true }, {}] });
      expect(at(two()).steps[1].na).toBeUndefined();
    });
  });

  it('三个问都到了，二星；差一个都不行', () => {
    expect(at(two())).toMatchObject({ been: true, lv: 2 });
    expect(at(two()).steps[1]).toMatchObject({ lv: 2, done: true, tasks: [{ id: BAG, done: true }, { id: CARD, done: true }, { id: WARM, done: true }] });
    for (const ask of [BAG, CARD, WARM]) { const { [`q:${ask}`]: _, ...rest } = two().cards; expect(at({ ...two(), cards: rest }).lv).toBe(1); }
  });
});

describe('三种人', () => {
  /** 一天里照先后答的几回：「3 yes」是第 3 种说法、考答はい还是いえ、答对；后面带 × 是答错 */
  const day = (d: number, xs: string): Tried[] => xs.split(' ').map((x) => { const [, v, kind, miss] = /^(\d+)([a-z]+)(×?)$/.exec(x)!; return t(d, Number(v), !miss, ({ i: 'intent', y: 'yes', r: 'reply', n: 'number' } as const)[kind as 'i']); });
  const went = (by: Record<string, string[]>) => (n: number) => cards(came(), Object.fromEntries(Object.entries(by).map(([ask, ds]) => [ask, card(1, ds.slice(0, n).flatMap((xs, i) => day(i + 1, xs)))])));
  const says = (l: Learn) => { const s = at(l); return [s.lv, s.steps[1].na, s.steps[1].tasks.some((x) => x.na)]; };

  it('老实练、全答对的：每天从袋子、积分卡、加热三页各练一组（审查员在真页面上点出来的那四天）——第 2 天到，哪天都不说量不了', () => {
    // 他那四天的日志里这三问的每一回，一回不少。头一版规矩（只认当天这一问头一回考的那题）下，这份记录第 4 天是量不了
    const he = went({
      [BAG]: ['1i 6y 9n 7i', '8r 6y 10r 4y', '8r 0y 6r 6y', '10r 3y 6r 4y'],
      [CARD]: ['0i 1y 5i 3y', '1y 8y 1y 6y', '1y 2y 1y 7y', '1y 4y 1y 9y'],
      [WARM]: ['1i 7y 2i', '5i 0y 7r', '4i 7y 3i', '8y 7r 6y'],
    });
    expect([1, 2, 3, 4].map((n) => says(he(n)))).toEqual([[1, undefined, false], [2, undefined, false], [2, undefined, false], [2, undefined, false]]);
    expect(at(he(2)).steps[1].tasks.map((x) => x.done)).toEqual([true, true, true]);
  });
  it('乱点的：三回里蒙对一回，对的那回还是没考过的说法——第 1 版这样就到了；现在连不上两种，两个星期也到不了', () => {
    const he = went({
      [BAG]: ['0i×', '1i 2y×', '3i× 5y', '4y 6y×', '8r× 7i', '10y 9i×', '6y 0y×', '1y× 2y', '3y 5y×', '6y× 4y', '7i 8y×', '9i× 10y', '0y 1y×', '6y 2y×'],
      [CARD]: ['0i×', '1i 2y×', '3y× 4y', '5i 6y×', '7y× 8y', '9y 0y×', '1y× 2y', '3y 4y×', '5i× 6y', '7y 8y×', '9y× 0y', '1y 2y×', '3y× 4y', '5i 6y×'],
      [WARM]: ['0i×', '1i 2y×', '3y× 4i', '5i 6y×', '7y× 8y', '9y 0y×', '1y× 2y', '3y 4i×', '5i× 6y', '7y 8y×', '9y× 0y', '1y 2y×', '3y× 4i', '5i 6y×'],
    });
    for (const n of [2, 4, 7, 14]) expect(says(he(n)), `第 ${n} 天`).toEqual([1, undefined, false]);
    // 「带了」那句他蒙对过（第 7、14 天，当天这一问还没错过），这一边到了；卡住他的是那三个「连着两种」
    expect(sides(he(14))).toEqual([false, true]);
  });
  it('头一天猛练的：三页各练三组，全对——说法头一天用掉一大半，第 2 天照样到', () => {
    const he = went({
      [BAG]: ['1i 6y 9n 7i 0y 6r 2y 8r 6y 3y', '10r 6y 4y 5y'],
      [CARD]: ['0i 1y 5i 3y 2y 1y 8y 1y 6y', '1y 4y 7y 9y'],
      [WARM]: ['1i 7y 2i 0y 7r 5i 3i 7y', '4i 7r 6y 8y'],
    });
    expect([says(he(1)), says(he(2))]).toEqual([[1, undefined, false], [2, undefined, false]]);
  });
  it('头一天把说法全练光了的：没有没考过的可量了，不说量不了——接着练，连着五种说法都对，到；歇了三个星期再来，连着两种对，也到', () => {
    const ten = Array.from({ length: 10 }, (_, v) => v), all = (vs: readonly number[]) => vs.map((v) => `${v}i`).join(' ');
    const first: Record<string, string> = { [BAG]: `${all(PAIR.a)} 6y`, [CARD]: all(ten), [WARM]: all(ten) };
    /** 后来哪几天又练了哪几种；袋子那一问每天多考一回「带了」 */
    const he = (...days: [number, string][]) => cards(came(), Object.fromEntries([BAG, CARD, WARM].map((ask) => [ask, card(1, [...day(1, first[ask]), ...days.flatMap(([d, xs]) => day(d, ask === BAG ? `${xs} 6y` : xs))])])));
    expect(says(he())).toEqual([1, undefined, false]);
    // 第 2 天对了四种：还差一种。「带了」那一边不要求没考过，已经到了
    expect(says(he([2, '0y 1y 2y 3y']))).toEqual([1, undefined, false]);
    expect(sides(he([2, '0y 1y 2y 3y']))).toEqual([false, true]);
    expect(says(he([2, '0y 1y 2y 3y'], [3, '4y 5y']))).toEqual([2, undefined, false]);
    // 老是那四种，练几天都不到
    expect(says(he([2, '0y 1y 2y 3y'], [3, '0y 1y 2y 3y'], [4, '0y 1y 2y 3y']))).toEqual([1, undefined, false]);
    expect(says(he([23, '0y 1y']))).toEqual([2, undefined, false]);
  });
  it('定了规矩的地方，哪份记录都不出量不了', () => {
    const many = Array.from({ length: 12 }, (_, v) => t(1, v)), l = cards(two(), { [CARD]: card(1, many), [WARM]: card(1, many) });
    for (const x of [emptyLearn(), came(), two(), three(), l]) { const s = at(x); expect(s.steps.map((y) => y.na)).toEqual([undefined, undefined, undefined]); expect(s.steps.flatMap((y) => y.tasks).filter((y) => y.na)).toEqual([]); }
    expect(got(l, CARD)).toEqual({ id: CARD, done: false });
    // 内容里加了新问法，连着两种答对，照样算
    expect(got(cards(l, { [CARD]: card(1, [...many, t(2, 12), t(2, 13)]) }), CARD)).toEqual({ id: CARD, done: true });
  });
});

describe('三星：没听过的话', () => {
  it('二星到了，结账和自助收银的「试 5 句」都过了，才是三星', () => {
    expect(at(three())).toMatchObject({ been: true, lv: 3, steps: [{ done: true }, { done: true }, { lv: 3, done: true, tasks: [{ id: '1.1', done: true }, { id: '1.3', done: true }] }] });
    expect(at(done(two(), '1.1')).lv).toBe(2);
    expect(at(done(two(), '1.3')).lv).toBe(2);
    expect(at(done(two(), '1.2', '1.4', '1.9')).lv).toBe(2);
  });
  it('二星没到，试 5 句都过了也只有一星：一级压一级', () => {
    const l = done(came(), '1.1', '1.3');
    expect(at(l)).toMatchObject({ lv: 1, steps: [{ done: true }, { done: false }, { done: false, tasks: [{ done: true }, { done: true }] }] });
  });
  it('自己点的（换你说、接话）不算：只认 App 记下的「试 5 句过了」', () => {
    const say = (ok: boolean): Tried => ({ day: D(9), ok, how: 'self', kind: 'talk', pace: 'normal' });
    const l: Learn = { ...two(), cards: { ...two().cards, 'c:1.1-01': { from: 'keep', at: on(1), step: 4, due: D(60), tried: [say(true), say(true)] }, 'c:1.3-01': { from: 'keep', at: on(1), step: 4, due: D(60), tried: [say(true)] } }, clips: { ...two().clips, '1.3-01': { heard: 9, at: on(9), said: on(9), saidN: 5 } } };
    expect(at(l).lv).toBe(2);
    expect(at(pass(pass(l, '1.1', on(20)), '1.3', on(21))).lv).toBe(3);
  });
});

describe('照 App 真的记法走一遍', () => {
  const pick = (v: number, kind: Asked, ok = true) => ({ ok, how: 'pick' as const, kind, v, pace: 'normal' as const });
  const q = (l: Learn, ask: string, d: number, v: number, kind: Asked = 'intent', ok = true) => answer(l, `q:${ask}`, pick(v, kind, ok), on(d));
  it('听 → 练 → 隔天复习 → 试 5 句：零星到三星', () => {
    let l = emptyLearn(); expect(at(l).lv).toBe(0);
    l = hear(l, '1.1-01', 20, on(1)); expect(at(l).lv).toBe(1);
    for (const ask of [BAG, CARD, WARM]) l = q(l, ask, 1, 0);
    expect(at(l).lv).toBe(1);
    l = q(q(q(l, BAG, 4, 2, 'yes'), CARD, 4, 3, 'yes'), WARM, 4, 1, 'yes');
    // 各听出一种：还不够
    expect([at(l).lv, sides(l), at(l).steps[1].tasks.map((x) => x.done)]).toEqual([1, [false, false], [false, false, false]]);
    l = q(q(q(l, BAG, 4, 3, 'yes'), CARD, 5, 4, 'yes'), WARM, 5, 2, 'intent');
    expect([at(l).lv, sides(l), at(l).steps[1].tasks.map((x) => x.done)]).toEqual([1, [true, false], [false, true, true]]);
    // 「带袋子了吗」头一回答反了，第二天才对
    l = q(l, BAG, 11, 6, 'yes', false); expect(sides(l)).toEqual([true, false]);
    l = q(l, BAG, 12, 6, 'yes'); expect([at(l).lv, sides(l)]).toEqual([2, [true, true]]);
    l = pass(l, '1.1', on(20)); expect(at(l).lv).toBe(2);
    l = pass(l, '1.3', on(27)); expect(at(l).lv).toBe(3);
  });
});

describe('只读、只算', () => {
  /** 冻住：谁改了就报错 */
  const freeze = <T,>(x: T): T => { if (typeof x === 'object' && x !== null) { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  it('同一份记录算两次，结果一样；记录一个字不动', () => {
    for (const l of [emptyLearn(), came(), two(), three()]) {
      const copy = structuredClone(l), a = at(freeze(copy)), b = at(copy);
      expect(a).toEqual(b); expect(a).toEqual(at(l)); expect(copy).toEqual(l);
    }
  });
  it('不读时间：钟拨到哪天都一样', () => {
    const l = three(), was = at(l);
    vi.useFakeTimers(); vi.setSystemTime(new Date(2040, 0, 1));
    try { const now = vi.spyOn(Date, 'now'); expect(at(l)).toEqual(was); expect(now).not.toHaveBeenCalled(); } finally { vi.useRealTimers(); }
  });
  it('不在 STARRED 的地方最多一星：练得再多，二星、三星写量不了', () => {
    expect([RULE, [...STARRED]]).toEqual([1, ['1']]);
    const rich = cards(done(heard(emptyLearn(), '2.1-01'), ...SCENES.find((s) => s.no === 2)!.units), { '2.1-Q1': card(1, [t(1, 0), t(4, 1), t(5, 2, true, 'yes')]) });
    expect(at(rich, '2')).toEqual({ been: true, lv: 1, steps: [{ lv: 1, done: true, tasks: [] }, { lv: 2, done: false, na: true, tasks: [] }, { lv: 3, done: false, na: true, tasks: [] }] });
    for (const s of SCENES.filter((x) => x.no !== 1)) expect(at(heard(rich, s.units.flatMap((u) => UNITS[u].clips)[0].id), String(s.no)).lv).toBe(1);
  });
  it('不认识的地方：没来过，不抛错', () => {
    for (const p of ['', '99', 'x', '01', '1.1', 'constructor', '__proto__']) expect(at(three(), p)).toMatchObject({ been: false, lv: 0 });
  });
  it('空记录、缺字段的旧记录、写坏了的记录：不抛错', () => {
    const odd: unknown[] = [{}, null, undefined, 7, 'x', [], { clips: null, cards: 'x', done: 3, asks: [] },
      { clips: { '1.1-01': null, '1.1-02': { heard: '3' }, 'x': { heard: 1 }, constructor: { heard: 1 } }, cards: { [`q:${BAG}`]: null, [`q:${CARD}`]: { tried: 'x' }, [`q:${WARM}`]: { at: 'x', tried: [null, 3, 'x', {}, { day: 'x', v: 1 }, { day: D(2), ok: true, how: 'pick', kind: 'intent', v: -1 }, { day: D(2), ok: true, how: 'pick', kind: 'intent', v: 1.5 }] } }, done: { '1.1': 'yes', '1.3': null } }];
    for (const l of odd) for (const p of ['1', '2', 'x']) expect(() => at(l as Learn, p)).not.toThrow();
    expect(odd.map((l) => at(l as Learn).lv)).toEqual(odd.map(() => 0));
    // 「试 5 句过了」写坏了的，不当过了
    expect(at({ ...two(), done: { '1.1': 'yes', '1.3': null } } as unknown as Learn)).toMatchObject({ lv: 2, steps: [{}, {}, { done: false, tasks: [{ done: false }, { done: false }] }] });
    // V15 的记录没有 cards、done：听过的照样一星
    const old = { ...emptyLearn15(), clips: { '1.1-01': { heard: 2, at: on(1) } } } as unknown as Learn;
    expect(at(old)).toMatchObject({ been: true, lv: 1 });
    // 卡上没写哪天进来的：从头一回答的那天起算
    const { at: _, ...bare } = card(1, [t(1, 0), t(2, 3), t(2, 4)]);
    expect(got(cards(came(), { [CARD]: bare as Card }), CARD).done).toBe(true);
    expect(got(cards(came(), { [CARD]: { ...bare, tried: [t(2, 3), t(2, 4)] } as Card }), CARD).done).toBe(false);
  });
});

describe('加了新内容，老记录的星不掉', () => {
  /** 目录里多放几样：结账多两个问、多三段对话，便利店多一件事、多一段长对话，自助收银多几道题 */
  function bigger() {
    const c = structuredClone(catalog) as unknown as { scenes: { no: number; units: string[] }[]; units: Record<string, { id: string; asks: number; tests: number; clips: { id: string }[] }>; longs: { id: string; scene: number }[] };
    const u = c.units['1.1'];
    c.units['1.1'] = { ...u, asks: u.asks + 2, tests: u.tests + 4, clips: [...u.clips, ...['97', '98', '99'].map((n) => ({ ...u.clips[0], id: `1.1-${n}` }))] };
    c.units['1.3'] = { ...c.units['1.3'], tests: c.units['1.3'].tests + 6 };
    c.units['1.99'] = { ...c.units['1.2'], id: '1.99', clips: c.units['1.2'].clips.map((x, i) => ({ ...x, id: `1.99-${String(i + 1).padStart(2, '0')}` })) };
    c.scenes.find((s) => s.no === 1)!.units.push('1.99');
    c.longs.push({ ...c.longs[0], id: '1.L99', scene: 1 });
    return c;
  }
  it('零星、一星、二星、三星的四份记录，目录变大以后一颗不少', async () => {
    const ls = [emptyLearn(), came(), two(), three()], was = ls.map((l) => at(l));
    expect(was.map((s) => s.lv)).toEqual([0, 1, 2, 3]);
    vi.resetModules(); vi.doMock('../data/catalog.json', () => ({ default: bigger() }));
    const more = await import('./stars'), world = await import('../content');
    expect([world.UNITS['1.99']?.scene, world.UNITS['1.1'].asks, world.UNITS['1.1'].clips.length]).toEqual([1, UNITS['1.1'].asks + 2, UNITS['1.1'].clips.length + 3]);
    expect(ls.map((l): Stars => more.starsOf(l, '1'))).toEqual(was);
    // 新加的那件事听了一段，也算来过
    expect(more.starsOf(heard(emptyLearn(), '1.99-01'), '1').lv).toBe(1);
  });
  it('看的是写死的几件事，不是「练完了几成」：这张表不跟着目录变', () => {
    expect(TASKS['1'].hear.map((x) => x.ask)).toEqual([BAG, CARD, WARM]);
    expect(TASKS['1'].pass).toEqual(['1.1', '1.3']);
  });
});

describe('表里写的编号，对着内容', () => {
  const dir = new URL('../../site/content/', import.meta.url), unit = (id: string) => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8')) as Unit;
  it('每个地方都有；问、事都在这个地方里', () => {
    for (const [place, plan] of Object.entries(TASKS)) {
      const s = SCENES.find((x) => String(x.no) === place)!;
      expect(s, place).toBeDefined();
      for (const x of plan.hear) expect(s.units, x.ask).toContain(unitOf(x.ask));
      for (const u of plan.pass) { expect(s.units, u).toContain(u); expect(UNITS[u].tests, `${u} 有「试 5 句」的题`).toBeGreaterThan(0); }
    }
  });
  it('问还在，写的问法还在、还能考', () => {
    for (const plan of Object.values(TASKS)) for (const x of plan.hear) {
      const u = unit(unitOf(x.ask)), a = u.asks.find((y) => y.id === x.ask)!;
      expect(a, x.ask).toBeDefined();
      const ways = 'a' in x ? [...x.a, ...x.b] : a.variants.map((_, v) => v);
      expect(new Set(ways).size, x.ask).toBe(ways.length);
      // 量得了：连着两种没考过的，得有好几种问法考得了「他在说什么」这一类
      expect(ways.filter((v) => kindsOf(u, x.ask, v).includes('intent')).length, x.ask).toBeGreaterThan(4);
      if ('a' in x) {
        for (const v of ways) expect(kindsOf(u, x.ask, v), `${x.ask}/${v}`).toContain('intent');
        // 只有一句的那边，靠的是它考得了「答はい还是いえ」。题库把它改成不这么考，这一对就量不了了：回来改规矩
        for (const v of x.b) expect(kindsOf(u, x.ask, v), `${x.ask}/${v}`).toContain('yes');
      }
    }
  });
  it('袋子那一对，写的还是那两边：一边在问要不要店里的，一边在问自己带没带', () => {
    const bag = PAIR, ways = unit('1.1').asks.find((a) => a.id === bag.ask)!.variants, ja = (v: number) => ways[v].ja;
    expect(bag.ask).toBe(BAG);
    expect([[...bag.a].sort((x, y) => x - y), bag.b]).toEqual([[0, 1, 2, 3, 4, 5, 7, 8, 9, 10], [6]]);
    for (const v of bag.a) expect(ja(v), String(v)).not.toMatch(/お持ち/);
    for (const v of bag.b) expect(ja(v), String(v)).toMatch(/バッグ.*お持ち/);
    // 写这张表的时候这一问就这十一种问法，一种不漏。以后加的，先哪边都不算，等星级的人看过再放
    expect(ways.length).toBeGreaterThanOrEqual(bag.a.length + bag.b.length);
  });
});
