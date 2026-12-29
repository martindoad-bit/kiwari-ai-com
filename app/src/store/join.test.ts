/** 两台设备各用了几天的两份学习记录合成一份（join.ts）。先拿照真样子用出来的记录试，再一样一样看 */
import { describe, expect, it } from 'vitest';
import { starsOf } from '../atlas/stars';
import { UNITS } from '../content';
import { DAY, dayNo } from '../engine';
import type { Card, Learn, Note, Tried } from '../types';
import { text } from './box';
import { joinLearn } from './join';
import { CLIPS, live, T0, twoDevices, wordNote } from './join.fixture';
import { emptyLearn, fixLearn } from './shape';

const [C1, C2] = CLIPS, D = dayNo(T0), SEEDS = Array.from({ length: 40 }, (_, i) => i * 13 + 7);
const with_ = (x: Partial<Learn>): Learn => ({ ...emptyLearn(), ...x });
const note = (id: string, x: Partial<Note> = {}): Note => ({ ...wordNote(id), at: T0, again: 0, ...x });

describe('照真样子用出来的两份', () => {
  it('造出来的不是空壳：每样都有，存了再读一样', () => {
    const { phone, desk } = twoDevices();
    for (const l of [phone, desk]) { expect(fixLearn(JSON.parse(JSON.stringify(l)))).toEqual(JSON.parse(JSON.stringify(l))); for (const k of ['clips', 'book', 'days', 'stays', 'cards', 'recent'] as const) expect(Object.keys(l[k]).length, k).toBeGreaterThan(2); }
    expect(text(phone)).not.toBe(text(desk));
  });
  it('交换 a、b，一个字都不差；自己跟自己合，不变', () => {
    for (const s of SEEDS) {
      const { phone, desk } = twoDevices(s), j = joinLearn(phone, desk);
      expect(JSON.stringify(joinLearn(desk, phone))).toBe(JSON.stringify(j));
      for (const l of [phone, desk, j]) expect(joinLearn(l, l)).toEqual(JSON.parse(JSON.stringify(l)));
    }
  });
  it('合过的再跟其中一份合，也不变：同步停得下来', () => {
    for (const s of SEEDS) { const { phone, desk } = twoDevices(s), j = joinLearn(phone, desk); for (const l of [phone, desk]) { expect(text(joinLearn(j, l)) === text(j), `${s}`).toBe(true); expect(text(joinLearn(l, j)) === text(j), `${s}`).toBe(true); } }
  });
  it('三台轮着来：各推各的、再各拉一回，三台一模一样', () => {
    for (const s of SEEDS) {
      const { was, phone, desk } = twoDevices(s), pad = live(was, s + 3000, 11, 4); let cloud = was;
      for (const l of [phone, desk, pad]) cloud = joinLearn(l, cloud);
      const now = [phone, desk, pad].map((l) => joinLearn(l, cloud)); for (const l of now) expect(text(l) === text(cloud), `${s}`).toBe(true);
    }
  });
  it('谁也不丢：听过的、收藏的、复习的、答过的每一次、花、过了的事，两边的都在', () => {
    for (const s of SEEDS) {
      const { phone, desk } = twoDevices(s), j = joinLearn(phone, desk);
      for (const l of [phone, desk]) {
        for (const k of ['clips', 'asks', 'tests', 'bank', 'days', 'stays', 'cards', 'blooms', 'done', 'tries'] as const) expect(Object.keys(j[k])).toEqual(expect.arrayContaining(Object.keys(l[k])));
        const ids = j.book.map((n) => n.id); expect(ids).toEqual(expect.arrayContaining(l.book.map((n) => n.id))); expect(new Set(ids).size).toBe(ids.length);
        for (const [id, c] of Object.entries(l.clips)) { expect(j.clips[id].heard).toBeGreaterThanOrEqual(c.heard); expect(j.clips[id].at).toBeGreaterThanOrEqual(c.at); if (c.later) expect(j.clips[id].later).toBeTruthy(); if (c.saidN) expect(j.clips[id].saidN).toBeGreaterThanOrEqual(c.saidN); }
        for (const [k, c] of Object.entries(l.cards)) { const got = j.cards[k].tried.map(text); for (const t of c.tried) expect(got).toContain(text(t)); expect(j.cards[k].tried.map((t) => t.day)).toEqual(j.cards[k].tried.map((t) => t.day).sort((a, b) => a - b)); }
        for (const [d, x] of Object.entries(l.days)) expect(j.days[d].secs).toBeGreaterThanOrEqual(x.secs);
        if (starsOf(l, '1').been) expect(starsOf(j, '1').been).toBe(true);
      }
      // 收藏的，新的在前
      expect(j.book.map((n) => n.at)).toEqual(j.book.map((n) => n.at).sort((a, b) => b - a));
      // 合出来的存得下、读得回
      expect(fixLearn(JSON.parse(JSON.stringify(j)))).toEqual(j);
    }
  });
  it('跟一份空的合，就是原来那份：新手机刚登录', () => { for (const s of SEEDS) { const { phone } = twoDevices(s); expect(text(joinLearn(emptyLearn(), phone))).toBe(text(phone)); } });
  it('不改传进来的两份', () => { const { phone, desk } = twoDevices(), was = [text(phone), text(desk)]; joinLearn(phone, desk); expect([text(phone), text(desk)]).toEqual(was); });
});

describe('一样一样看', () => {
  const join = (a: Partial<Learn>, b: Partial<Learn>): Learn => { const x = joinLearn(with_(a), with_(b)); expect(joinLearn(with_(b), with_(a))).toEqual(x); return x; };
  const t = (day: number, ok: boolean, x: Partial<Tried> = {}): Tried => ({ day, ok, how: 'pick', kind: 'intent', v: 1, pace: 'normal', ...x }), card = (x: Partial<Card>): Card => ({ from: 'drill', at: T0, step: 1, due: D + 3, tried: [], ...x });
  const cards = (a: Partial<Card>, b: Partial<Card>): Card => join({ cards: { 'q:1.1-Q1': card(a) } }, { cards: { 'q:1.1-Q1': card(b) } }).cards['q:1.1-Q1'];

  it('同一张卡两边都答过：并起来，一样的只算一次；排到哪天听后答的那边', () => {
    const old = [t(D, true), t(D + 1, false)], a = { tried: [...old, t(D + 3, true)], step: 2, due: D + 10 }, b = { tried: [...old, t(D + 2, false), t(D + 5, true, { v: 4 })], step: 1, due: D + 8 };
    expect(cards(a, b)).toEqual(card({ step: 1, due: D + 8, tried: [...old, t(D + 2, false), t(D + 3, true), t(D + 5, true, { v: 4 })] }));
  });
  it('同一天两边都答过：两次都在，听早来的那边', () => {
    const c = cards({ tried: [t(D, true, { v: 2 })], step: 2, due: D + 7 }, { tried: [t(D, false, { v: 3 })], step: 0, due: D + 1 });
    expect([c.step, c.due, c.tried.length]).toEqual([0, D + 1, 2]);
  });
  it('一天里同样的对两次，不会并成一次；另一边答过的先后不乱', () => {
    const day = [t(D, false), t(D, true), t(D, true)]; expect(cards({ tried: day }, { tried: day.slice(0, 2) }).tried).toEqual(day);
    const a = [...day, t(D + 1, true)], b = [...day, t(D + 1, false)], got = cards({ tried: a }, { tried: b }).tried; expect(got.slice(0, 3)).toEqual(day); expect(got).toHaveLength(5);
  });
  it('为什么在复习里：收藏的最大，再是没听懂；「不用再问」哪边点过都算；进来的日子算早的', () => {
    expect(cards({ from: 'lost', at: T0 + 5, src: `${C1}/0` }, { from: 'keep', off: T0 + 9 })).toMatchObject({ from: 'keep', at: T0, off: T0 + 9, src: `${C1}/0` }); expect(cards({ from: 'drill' }, { from: 'lost' }).from).toBe('lost');
  });
  it('听过几遍取多的；收藏、会了、练过说，哪边有都算；没听完就跳过的，另一边听过了就不算', () => {
    const { clips } = join({ clips: { [C1]: { heard: 3, at: 50, later: 40, said: 30, saidN: 2 }, [C2]: { heard: 0, at: 0, passed: 60 } } }, { clips: { [C1]: { heard: 5, at: 45, sure: 44 }, [C2]: { heard: 1, at: 20 } } });
    expect(clips).toEqual({ [C1]: { heard: 5, at: 50, later: 40, sure: 44, said: 30, saidN: 2 }, [C2]: { heard: 1, at: 20 } });
  });
  it('停在哪：看后停的；另一边后来从头听完了，就没有停在哪了；每件事停在哪也是', () => {
    const at = (a: object, b: object) => join({ clips: { [C1]: { heard: 1, at: 5, ...a } } }, { clips: { [C1]: { heard: 1, at: 5, ...b } } }).clips[C1];
    expect(at({ stop: 2, stopAt: 10 }, { stop: 4, stopAt: 20 })).toMatchObject({ stop: 4, stopAt: 20 }); expect(at({ stop: 2, stopAt: 10 }, { at: 8 })).toMatchObject({ stop: 2, at: 8 }); expect(at({ stop: 2, stopAt: 10 }, { at: 30 })).toEqual({ heard: 1, at: 30 });
    expect(join({ stays: { 1.1: { clip: C1, line: 2, at: 5 }, 2.1: { clip: '2.1-01', line: 1, at: 1 } } }, { stays: { 1.1: { clip: C2, line: 0, at: 9 } } }).stays).toEqual({ 1.1: { clip: C2, line: 0, at: 9 }, 2.1: { clip: '2.1-01', line: 1, at: 1 } });
  });
  it('同一条收藏：他写的备注、问来的解释，两边写的都在，不重复', () => {
    const [n] = join({ book: [note('袋', { mine: '便利店', why: '要收费\n\n文桑说的', again: 2 })] }, { book: [note('袋', { mine: '便利店\n三円', why: '要收费\n\n另一次问的', known: T0 + 9, ai: true })] }).book;
    expect(n.mine).toBe('便利店\n三円'); expect(n.why!.split('\n\n').sort()).toEqual(['另一次问的', '文桑说的', '要收费'].sort()); expect(n).toMatchObject({ again: 2, known: T0 + 9, ai: true });
  });
  it('一边拿掉又重新收的，照新的日子排，备注还在', () => {
    const l = join({ book: [note('b', { at: T0 + 5 }), note('a', { at: T0 + 1, mine: '备注' })] }, { book: [note('a', { at: T0 + 9 }), note('b', { at: T0 + 5 })] }); expect(l.book.map((n) => [n.id, n.at])).toEqual([['w:a', T0 + 9], ['w:b', T0 + 5]]); expect(l.book[0].mine).toBe('备注');
  });
  it('收藏照日子排；同一组里的都留着', () => {
    const l = join({ book: [note('a', { at: T0 + 9 }), note('c', { at: T0 + 1 })], packs: [{ id: 'p:1', name: '明天看病', notes: ['w:a'], at: 1 }] }, { book: [note('b', { at: T0 + 5 })], packs: [{ id: 'p:1', name: '明天看病', notes: ['w:b'], at: 1 }, { id: 'p:2', name: '乙', notes: [], at: 2 }] });
    expect(l.book.map((n) => n.id)).toEqual(['w:a', 'w:b', 'w:c']); expect(l.packs.map((p) => [p.id, [...p.notes].sort()])).toEqual([['p:1', ['w:a', 'w:b']], ['p:2', []]]);
  });
  it('图鉴用的：花哪天开的、哪件事哪天过的算早的；上回试 5 句算晚的；答过的问、自测、题库', () => {
    const l = join({ blooms: { '1.1-Q1': 9, '1.1-Q2': 4 }, done: { 1.1: 50 }, tries: { 1.3: 7 }, asks: { x: { lv: 2, right: 3, wrong: 0, streak: 3, at: 9 } }, tests: { y: { first: true, last: false, at: 9 } } }, { blooms: { '1.1-Q1': 6 }, done: { 1.1: 40, 1.3: 60 }, tries: { 1.3: 8 }, asks: { x: { lv: 1, right: 1, wrong: 2, streak: -1, at: 5 } }, tests: { y: { first: false, last: true, at: 5 } }, bank: { z: { right: 1, wrong: 0, last: true, ms: 9, at: 1 } } });
    expect(l).toMatchObject({ blooms: { '1.1-Q1': 6, '1.1-Q2': 4 }, done: { 1.1: 40, 1.3: 60 }, tries: { 1.3: 8 }, asks: { x: { lv: 2, right: 3, wrong: 2, streak: 3, at: 9 } }, tests: { y: { first: false, last: false, at: 9 } }, bank: { z: { right: 1 } } });
  });
  it('每天听了几段、几秒：取多的，不相加（合过的再合会越加越多）', () => { const d = (clips: number, secs: number) => ({ clips, secs, study: 0, notes: 0 }); expect(join({ days: { [D]: d(3, 100), [D + 1]: d(1, 1) } }, { days: { [D]: d(2, 200) } }).days).toEqual({ [D]: d(3, 200), [D + 1]: d(1, 1) }); });
  it('设置听最近用过的那台；它一样都没动过，就用另一台的', () => {
    const at = (n: number) => ({ clips: { [C1]: { heard: 1, at: n } } }), p = (x: Partial<Learn['prefs']>) => ({ prefs: { ...emptyLearn().prefs, ...x } }), F = { places: ['5'], levels: [2 as const], fresh: false, order: 'seq' as const };
    expect(join({ ...at(9), ...p({ kana: false }) }, { ...at(5), ...p({ size: 2 }), filter: F })).toMatchObject({ prefs: { kana: false, size: 0 }, filter: F });
    expect(join(at(9), { ...at(5), ...p({ size: 2 }) }).prefs.size).toBe(2);
  });
  it('听、说各在几档：新的那台定过就用它的，没定过用另一台的；level 一直跟着听的那一档', () => {
    const at = (n: number, x: Partial<Learn['prefs']>) => ({ clips: { [C1]: { heard: 1, at: n } }, prefs: { ...emptyLearn().prefs, ...x } });
    expect(join(at(9, { grade: 3, level: 'hard' }), at(5, { grade: 5, level: 'long', sayGrade: 2, kana: false })).prefs).toMatchObject({ grade: 3, level: 'hard', sayGrade: 2, kana: false });
    expect(join(at(9, { size: 1, level: 'easy' }), at(5, { grade: 5, level: 'long' })).prefs).toMatchObject({ size: 1, grade: 5, level: 'long' });
    expect(join(at(9, {}), at(5, { level: 'hard' })).prefs).not.toHaveProperty('grade');
  });
  it('缺字段的老记录、坏的条目：先照 shape.ts 修，再合', () => {
    const l = joinLearn({ v: 15, clips: { [C1]: { heard: 1, at: 5 }, x: 3 }, book: [3] } as unknown as Learn, twoDevices().phone); expect(l.clips[C1].heard).toBeGreaterThan(0); expect(fixLearn(l)).toEqual(l);
  });
  it('一年的量也合得快', () => {
    let l = emptyLearn(); for (let i = 0; i < 12; i++) l = live(l, i + 1, i * 30, 30);
    const cs = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`m:${UNITS['1.1'].clips[0].id}/${i}`, card({ tried: Array.from({ length: 12 }, (_, d) => t(D + d, d % 3 > 0)) })])), a = { ...l, cards: { ...l.cards, ...cs } }, b = live(a, 99, 360, 5), was = performance.now();
    joinLearn(a, b); expect(performance.now() - was).toBeLessThan(5000); expect(DAY).toBe(86400000);
  });
});
