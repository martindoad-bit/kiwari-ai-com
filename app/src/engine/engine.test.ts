import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { emptyLearn } from '../store/shape';
import type { Line, Note } from '../types';
import { DAY, addNote, clipsAt, dayNo, dropNote, halfClips, hear, listenMore, pass, said, stopAt, tiny, turnsOf, unstop, visit } from '.';

const NOW = new Date(2026, 11, 24, 10).getTime();
const has = (m: Record<string, string[]>) => (c: string) => new Set(m[c] ?? []);
const note = (id: string, clip = '1.1-01'): Omit<Note, 'at' | 'again'> => ({ id, kind: 'word', ja: 'x', zh: 'y', from: { clip, line: 0, ja: 'x', zh: 'y', recording: '' } });

it('这几处全部的对话：大场景、一件事混着写；长对话有一截在这儿的也算', () => {
  const ids = clipsAt(['5', '1.1']).map((c) => c.id), short = ids.filter((x) => !x.includes('.L')); expect(new Set(short.map(unitOf))).toEqual(new Set(['1.1', ...SCENES.find((s) => s.no === 5)!.units]));
  expect(short.length).toBe([...new Set(short.map(unitOf))].reduce((n, u) => n + UNITS[u].clips.length, 0)); expect(ids.length - short.length).toBe(LONGS.filter((l) => l.units.some((u) => u === '1.1' || UNITS[u].scene === 5)).length); expect(clipsAt([]).length).toBe(Object.values(UNITS).reduce((n, u) => n + u.clips.length, 0) + LONGS.length);
});
describe('记录', () => {
  it('没听完的记得停在第几句，最近的在前；一句都没听完就走的不算', () => {
    let l = stopAt(emptyLearn(), '1.1-01', 3, NOW - 5); l = stopAt(l, '5.L1', 18, NOW); l = stopAt(l, '1.1-02', 0, NOW);
    expect(halfClips(l)).toEqual(['5.L1', '1.1-01']); expect(l.clips['5.L1'].stop).toBe(18); expect(halfClips(unstop(l, '5.L1'))).toEqual(['1.1-01']);
  });
  it('复述一天只算一次', () => { let l = said(emptyLearn(), '1.1-01', NOW); l = said(l, '1.1-01', NOW + 5); expect(l.clips['1.1-01']).toMatchObject({ said: NOW + 5, saidN: 1 }); expect(said(l, '1.1-01', NOW + DAY).clips['1.1-01'].saidN).toBe(2); });
  it('听一段：次数、日子、今天多少秒；跳过不算听过', () => {
    let l = hear(emptyLearn(), '1.1-01', 12.4, NOW); l = hear(l, '1.1-01', 10, NOW + 1);
    expect(l.clips['1.1-01']).toMatchObject({ heard: 2, at: NOW + 1 });
    expect(l.days[dayNo(NOW)]).toMatchObject({ clips: 2, secs: 22 });
    expect(pass(emptyLearn(), '1.1-02', NOW).clips['1.1-02']).toMatchObject({ heard: 0, passed: NOW });
    expect(pass(l, '1.1-01', NOW)).toBe(l);
  });
  it('收藏过的词在别的对话里又听到，加一次；记它的那段、同一天重放不算', () => {
    const h = has({ '1.1-01': ['w:袋'], '1.1-02': ['w:袋'] }); let l = addNote(emptyLearn(), note('w:袋'), NOW);
    l = hear(l, '1.1-01', 9, NOW, h); expect(l.book[0].again).toBe(0);
    l = hear(l, '1.1-02', 9, NOW, h); l = hear(l, '1.1-02', 9, NOW + 1, h); expect(l.book[0].again).toBe(1);
    l = hear(l, '1.1-02', 9, NOW + DAY, h); expect(l.book[0].again).toBe(2);
  });
  it('同一条不收藏两次；取消了数字也退回去', () => {
    let l = addNote(emptyLearn(), note('w:袋'), NOW); expect(addNote(l, note('w:袋'), NOW)).toBe(l);
    expect(l.days[dayNo(NOW)].notes).toBe(1);
    l = dropNote(l, 'w:袋', NOW); expect([l.book.length, l.days[dayNo(NOW)].notes]).toEqual([0, 0]);
  });
  it('最近去过的地方不重复，新的在前', () => {
    let l = visit(emptyLearn(), { scene: 5, unit: null }); l = visit(l, { scene: 2, unit: '2.1' }); l = visit(l, { scene: 5, unit: null });
    expect(l.recent).toEqual([{ scene: 5, unit: null }, { scene: 2, unit: '2.1' }]);
  });
});

describe('练说', () => {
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
