import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { emptyLearn } from '../store/shape';
import type { Filter, Line, Note } from '../types';
import { DAY, addNote, dayNo, dropNote, editNote, hear, laterClips, levelCounts, listenMore, lastNotes, metIn, orderOf, pass, poolOf, reorder, said, sayAgain, study, tiny, toggleLater, turnsOf, setFilter, spotOf, visit, setSure, sureClips, startOf, stopAt, unstop, halfClips } from '.';

const NOW = new Date(2026, 11, 24, 10).getTime();
const R: Filter = { places: ['2'], levels: [2], fresh: false, order: 'mix' };
const has = (m: Record<string, string[]>) => (c: string) => new Set(m[c] ?? []);
const note = (id: string, clip = '1.1-01'): Omit<Note, 'at' | 'again'> => ({ id, kind: 'word', ja: 'x', zh: 'y', from: { clip, line: 0, ja: 'x', zh: 'y', recording: '' } });
const E = emptyLearn();

describe('挑哪些、排成列表', () => {
  it('只有挑中的地方和难度，一段不多一段不少', () => {
    for (const lv of [1, 2, 3, 4] as const) {
      const f = { ...R, levels: [lv] }, ids = orderOf(E, f);
      expect(new Set(ids).size).toBe(poolOf(E, f).length);
      for (const id of ids) { const h = UNITS[unitOf(id)].clips.find((c) => c.id === id)!; expect([h.lv, UNITS[unitOf(id)].scene]).toEqual([lv, 2]); }
    }
  });
  it('地方可以混着多选；什么都不选就是哪里都行、什么难度都要', () => {
    const units = new Set(orderOf(E, { ...R, places: ['5', '1.1'] }).map(unitOf));
    expect([...units].sort()).toEqual(['1.1', ...SCENES.find((s) => s.no === 5)!.units].sort());
    expect(orderOf(E, { ...R, places: [], levels: [] }).length).toBe(Object.values(UNITS).reduce((n, u) => n + u.clips.length, 0) + LONGS.length);
  });
  it('难度旁边的数字对得上', () => { const f = { ...R, levels: [1 as const, 3 as const] }, n = levelCounts(E, f); expect(n.get(1)! + n.get(3)!).toBe(poolOf(E, f).length); });
  it('轮着来：前几段不出自同一件事；排出来一直不变，听过、跳过都不动位置', () => {
    const ids = orderOf(E, R), us = ids.map(unitOf);
    expect(new Set(us.slice(0, 6)).size).toBeGreaterThan(4);
    let l = hear(E, ids[0], 9, NOW); l = pass(l, ids[1], NOW); l = toggleLater(l, ids[5], NOW);
    expect(orderOf(l, R)).toEqual(ids);
    expect(orderOf(l, { ...R, fresh: true })).not.toContain(ids[0]);
  });
  it('从第一段没听过的开始放；只剩跳过的就从跳过的；都听过了从最久没听的', () => {
    const ids = orderOf(E, R).slice(0, 4), [a, b, c, d] = ids; let l = pass(hear(E, a, 9, NOW), b, NOW);
    expect(startOf(l, ids)).toBe(2);
    l = hear(hear(l, c, 9, NOW - DAY), d, 9, NOW); expect(startOf(l, ids)).toBe(1);
    l = hear(l, b, 9, NOW); expect(startOf(l, ids)).toBe(2);
  });
  it('点了会了的，怎么挑都没有；放回来就又有了', () => {
    const [a] = orderOf(E, R), l = setSure(E, a, NOW);
    expect([orderOf(l, R).includes(a), orderOf(l, { ...R, levels: [] }).includes(a), sureClips(l)]).toEqual([false, false, [a]]);
    expect(orderOf(setSure(l, a, NOW, false), R)).toContain(a);
  });
  it('没听完的记得停在第几句，最近的在前；一句都没听完就走的不算', () => {
    let l = stopAt(E, '1.1-01', 3, NOW - 5); l = stopAt(l, '5.L1', 18, NOW); l = stopAt(l, '1.1-02', 0, NOW);
    expect(halfClips(l)).toEqual(['5.L1', '1.1-01']); expect(l.clips['5.L1'].stop).toBe(18);
    expect(halfClips(unstop(l, '5.L1'))).toEqual(['1.1-01']);
  });
  it('有手帐里的先：哪段里有记过的东西，排在前面；记住了的不算', () => {
    const last = orderOf(E, R).at(-1)!, l = addNote(E, note('w:予約'), NOW - DAY), h = has({ [last]: ['w:予約'] }), f = { ...R, order: 'met' as const };
    expect(orderOf(l, f, h)[0]).toBe(last);
    expect(orderOf(editNote(l, 'w:予約', { known: NOW }), f, h)).toEqual(orderOf(E, R));
  });
  it('按顺序就是目录的顺序；打乱每次不一样，段数不变', () => {
    const seq = orderOf(E, { ...R, order: 'seq' }), r1 = orderOf(E, { ...R, order: 'rand' }, undefined, 1), r2 = orderOf(E, { ...R, order: 'rand' }, undefined, 2);
    expect(seq.map(unitOf)).toEqual([...seq].map(unitOf).sort((a, b) => SCENES.flatMap((s) => s.units).indexOf(a) - SCENES.flatMap((s) => s.units).indexOf(b)));
    expect(r1).not.toEqual(r2); expect([...r1].sort()).toEqual([...r2].sort());
  });
  it('边放边换顺序：正在放的那段不动，一段不丢', () => {
    const ids = orderOf(E, R);
    for (const o of ['seq', 'rand', 'mix'] as const) { const x = reorder(ids, 7, o, 3); expect(x.ids[x.at]).toBe(ids[7]); expect([...x.ids].sort()).toEqual([...ids].sort()); }
  });
});

describe('记录', () => {
  it('听一段：次数、日子、今天多少秒；跳过不算听过', () => {
    let l = hear(emptyLearn(), '1.1-01', 12.4, NOW); l = hear(l, '1.1-01', 10, NOW + 1);
    expect(l.clips['1.1-01']).toMatchObject({ heard: 2, at: NOW + 1 });
    expect(l.days[dayNo(NOW)]).toMatchObject({ clips: 2, secs: 22 });
    expect(pass(emptyLearn(), '1.1-02', NOW).clips['1.1-02']).toMatchObject({ heard: 0, passed: NOW });
    expect(pass(l, '1.1-01', NOW)).toBe(l);
  });
  it('学习本里的东西在别的对话里又听到，加一次；记它的那段、同一天重放不算', () => {
    const h = has({ '1.1-01': ['w:袋'], '1.1-02': ['w:袋'] }); let l = addNote(emptyLearn(), note('w:袋'), NOW);
    l = hear(l, '1.1-01', 9, NOW, h); expect(l.book[0].again).toBe(0);
    expect(metIn(l, '1.1-02', h).map((n) => n.id)).toEqual(['w:袋']);
    l = hear(l, '1.1-02', 9, NOW, h); l = hear(l, '1.1-02', 9, NOW + 1, h); expect(l.book[0].again).toBe(1);
    l = hear(l, '1.1-02', 9, NOW + DAY, h); expect(l.book[0].again).toBe(2);
  });
  it('同一条不记两次；取消了数字也退回去', () => {
    let l = addNote(emptyLearn(), note('w:袋'), NOW); expect(addNote(l, note('w:袋'), NOW)).toBe(l);
    expect(l.days[dayNo(NOW)].notes).toBe(1);
    l = dropNote(l, 'w:袋', NOW); expect([l.book.length, l.days[dayNo(NOW)].notes]).toEqual([0, 0]);
  });
  it('首页那几条：回头再听、昨天记的、前几天练过说的', () => {
    let l = toggleLater(emptyLearn(), '1.1-01', NOW - DAY); l = toggleLater(l, '1.1-02', NOW); expect(laterClips(l)).toEqual(['1.1-02', '1.1-01']);
    l = addNote(l, note('w:a'), NOW - 3 * DAY); l = addNote(l, note('w:b'), NOW - DAY); l = addNote(l, note('w:c'), NOW);
    expect(lastNotes(l, NOW).map((n) => n.id)).toEqual(['w:b']);
    l = said(l, '1.1-01', NOW - DAY); l = said(l, '1.1-02', NOW); expect(sayAgain(l, NOW)).toEqual(['1.1-01']);
    expect(sayAgain(l, NOW + 20 * DAY)).toEqual([]);
  });
  it('细学一天只算一次', () => { const l = study(emptyLearn(), '1.1-01', NOW); expect(study(l, '1.1-01', NOW + 5)).toBe(l); expect(l.days[dayNo(NOW)].study).toBe(1); });
  it('最近去过的地方不重复，新的在前', () => {
    let l = visit(emptyLearn(), { scene: 5, unit: null }); l = visit(l, { scene: 2, unit: '2.1' }); l = visit(l, { scene: 5, unit: null });
    expect(l.recent).toEqual([{ scene: 5, unit: null }, { scene: 2, unit: '2.1' }]);
  });
  it('每个地方各记各的；头一回来的地方，难度跟着最近一次用的，长对话不跟', () => {
    let l = setFilter(emptyLearn(), { places: ['5'], levels: ['long'], fresh: true, order: 'rand' });
    expect(spotOf(l, 5)).toEqual({ levels: ['long'], fresh: true, order: 'rand' });
    expect(spotOf(l, 1)).toEqual({ levels: [1, 2], fresh: false, order: 'mix' });
    l = setFilter(l, { places: ['7.1', '7.2'], levels: [4], fresh: false, order: 'mix' });
    expect([spotOf(l, 5).levels, spotOf(l, 7).levels, spotOf(l, 1).levels]).toEqual([['long'], [4], [4]]);
    l = setFilter(l, { places: ['1', '2'], levels: [3] }); expect(l.spots[1]).toBeUndefined();
  });
  it('挑的条件只有他自己改得动', () => {
    let l = setFilter(emptyLearn(), R); for (const id of orderOf(l, R).slice(0, 30)) l = hear(l, id, 9, NOW);
    expect(l.filter).toEqual(R);
  });
});

describe('练说和答题', () => {
  const line = (isMe: boolean, ja: string) => ({ isMe, ja }) as Line;
  it('只应一声的不停下来；全是短句时才停', () => {
    expect([tiny('はい。'), tiny('あ、はい'), tiny('はい、お願いします')]).toEqual([true, true, false]);
    expect(turnsOf([line(false, 'a'), line(true, 'はい'), line(false, 'b'), line(true, '袋はいりません'), line(false, 'c')])).toEqual([{ them: [0, 1, 2], me: 3 }, { them: [4], me: null }]);
    expect(turnsOf([line(false, 'a'), line(true, 'はい')])).toEqual([{ them: [0], me: 1 }]);
  });
  });
it('听过以后又放的几秒只加时间，不多算一段', () => {
  const l = listenMore(hear(emptyLearn(), '1.1-01', 10, NOW), 25.4, NOW);
  expect(l.days[dayNo(NOW)]).toMatchObject({ clips: 1, secs: 35 }); expect(l.clips['1.1-01'].heard).toBe(1);
});
