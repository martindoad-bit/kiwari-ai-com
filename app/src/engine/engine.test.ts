import { describe, expect, it } from 'vitest';
import { SCENES, UNITS, unitOf } from '../content';
import { emptyLearn } from '../store/shape';
import type { Learn, Line, Note, Range, Unit } from '../types';
import { DAY, addNote, answered, countOf, dayNo, dropNote, editNote, fitWant, hear, laterClips, listenMore, lastNotes, metIn, nextClip, pass, poolOf, quickItems, said, sayAgain, setRange, study, tiny, toggleLater, turnsOf, bankItems } from '.';

const NOW = new Date(2026, 11, 24, 10).getTime();
const R: Range = { scene: 2, unit: null, want: 2 };
const has = (m: Record<string, string[]>) => (c: string) => new Set(m[c] ?? []);
const note = (id: string, clip = '1.1-01'): Omit<Note, 'at' | 'again'> => ({ id, kind: 'word', ja: 'x', zh: 'y', from: { clip, line: 0, ja: 'x', zh: 'y', recording: '' } });
/** 一直点「开始听、听完、下一段」 */
function run(l: Learn, r: Range, n: number, h = has({}), at = NOW) {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) { const x = nextClip(l, r, at + i * 60000, ids.slice(-1), h)!; ids.push(x.id); l = hear(l, x.id, 15, at + i * 60000, h); }
  return { ids, l };
}

describe('下一段', () => {
  it('只给选好的场景和难度，一段都不越界', () => {
    for (const want of [1, 2, 3, 4] as const) {
      const r = { ...R, want }, { ids } = run(emptyLearn(), r, Math.min(20, poolOf(r).length));
      for (const id of ids) { const h = UNITS[unitOf(id)].clips.find((c) => c.id === id)!; expect([h.lv, UNITS[unitOf(id)].scene]).toEqual([want, 2]); }
    }
  });
  it('难度从头到尾不变：听多少段、跳多少段，都还是用户选的', () => {
    let l = setRange(emptyLearn(), R);
    for (let i = 0; i < 40; i++) { const x = nextClip(l, l.range!, NOW + i * 1000)!; l = i % 3 ? hear(l, x.id, 9, NOW + i * 1000) : pass(l, x.id, NOW + i * 1000); }
    expect(l.range).toEqual(R);
  });
  it('没听过的先，全部听完之前不重复', () => {
    const n = poolOf(R).length, { ids, l } = run(emptyLearn(), R, n);
    expect(new Set(ids).size).toBe(n);
    expect(countOf(l, R)).toEqual({ all: n, heard: n });
    expect(nextClip(l, R, NOW + DAY)).toMatchObject({ again: true });
  });
  it('各小节轮着来：前几段不出自同一节，同一节不连着三段', () => {
    const { ids } = run(emptyLearn(), R, 24), us = ids.map(unitOf);
    expect(new Set(us.slice(0, 6)).size).toBeGreaterThan(4);
    for (let i = 2; i < us.length; i++) expect(us[i] === us[i - 1] && us[i] === us[i - 2]).toBe(false);
  });
  it('同一天退出再进来还是同一段；换一天可以不一样', () => {
    expect(nextClip(emptyLearn(), R, NOW)!.id).toBe(nextClip(emptyLearn(), R, NOW + 5 * 3600000)!.id);
    expect(new Set([0, 1, 2, 3, 4, 5].map((d) => nextClip(emptyLearn(), R, NOW + d * DAY)!.id)).size).toBeGreaterThan(1);
  });
  it('有学习本里东西的先给，但不是每段都绕着它转', () => {
    const pool = poolOf(R).map((c) => c.id), h = has(Object.fromEntries(pool.slice(-8).map((id) => [id, ['w:予約']])));
    const l = addNote(emptyLearn(), note('w:予約'), NOW - DAY), { ids } = run(l, R, 8, h), met = ids.map((id) => pool.slice(-8).includes(id));
    expect(met[0]).toBe(true);
    expect(met[1]).toBe(false);
    expect(met.filter(Boolean).length).toBeGreaterThan(2);
    const known = editNote(l, 'w:予約', { known: NOW });
    expect(nextClip(known, R, NOW, [], h)!.id).toBe(nextClip(emptyLearn(), R, NOW, [], h)!.id);
  });
  it('跳过去的排到没听过的最后面', () => {
    const a = nextClip(emptyLearn(), R, NOW)!.id, l = pass(emptyLearn(), a, NOW), n = poolOf(R).length;
    let x = l; const ids: string[] = [];
    for (let i = 0; i < n; i++) { const c = nextClip(x, R, NOW + i)!.id; ids.push(c); x = hear(x, c, 9, NOW + i); }
    expect(ids.at(-1)).toBe(a);
  });
  it('都听过了：想回头再听的先，然后最久没听的；今天刚听过的不急', () => {
    const r: Range = { ...R, unit: '2.1' }; let { l } = run(emptyLearn(), r, poolOf(r).length, undefined, NOW - 3 * DAY);
    const pick = poolOf(r).at(-1)!.id; l = toggleLater(l, pick, NOW - DAY);
    expect(nextClip(l, r, NOW)).toEqual({ id: pick, again: true });
    const l2 = hear(l, pick, 9, NOW);
    expect(nextClip(l2, r, NOW + 1)!.id).not.toBe(pick);
  });
  it('每个场景每个难度都有东西可听，没有的换到最近的一档', () => {
    for (const s of SCENES) for (const unit of [null, ...s.units.filter((u) => UNITS[u].clips.length)]) for (const want of [1, 2, 3, 4, 'long'] as const) { const r = fitWant({ scene: s.no, unit, want }); expect(nextClip(emptyLearn(), r, NOW), `${s.no} ${unit} ${want}`).not.toBeNull(); }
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
  it('换场景：最近选过的不重复', () => {
    let l = setRange(emptyLearn(), { scene: 5, unit: null, want: 3 }); l = setRange(l, { scene: 2, unit: '2.1', want: 3 }); l = setRange(l, { scene: 5, unit: null, want: 1 });
    expect(l.recent).toEqual([{ scene: 5, unit: null }, { scene: 2, unit: '2.1' }]);
  });
  it('去了没有这个难度的地方，先给最近的；选的那个不改，回来还是它', () => {
    const l = setRange(emptyLearn(), { scene: 0, unit: null, want: 'long' }), x = nextClip(l, l.range!, NOW)!;
    expect(l.range!.want).toBe('long'); expect(poolOf(fitWant(l.range!)).map((c) => c.id)).toContain(x.id);
  });
});

describe('练说和答题', () => {
  const line = (isMe: boolean, ja: string) => ({ isMe, ja }) as Line;
  it('只应一声的不停下来；全是短句时才停', () => {
    expect([tiny('はい。'), tiny('あ、はい'), tiny('はい、お願いします')]).toEqual([true, true, false]);
    expect(turnsOf([line(false, 'a'), line(true, 'はい'), line(false, 'b'), line(true, '袋はいりません'), line(false, 'c')])).toEqual([{ them: [0, 1, 2], me: 3 }, { them: [4], me: null }]);
    expect(turnsOf([line(false, 'a'), line(true, 'はい')])).toEqual([{ them: [0], me: 1 }]);
  });
  const variant = (lv: 1 | 2 | 3 | 4) => ({ ja: 'a', zh: 'b', kana: 'a', lv, reply: null });
  const unit = { id: '1.1', asks: [1, 2, 3].map((i) => ({ id: `1.1-Q${i}`, intent: '', replies: [], variants: [variant(1), variant(2), variant(3)] })) } as unknown as Unit;
  it('一问一答：先给难度合适的，听错的下次先出来，同一个问题不挨着', () => {
    const s = quickItems(emptyLearn(), unit, 2, NOW)!; expect(s.items).toHaveLength(5); expect(s.items.filter((x) => x.lv === 2)).toHaveLength(3);
    s.items.forEach((x, i) => i && expect(x.ask).not.toBe(s.items[i - 1].ask));
    const l = answered(emptyLearn(), { kind: 'quick', answers: [{ ask: '1.1-Q1', variant: 2, lv: 3, ok: false, ms: 900 }] }, NOW);
    expect(quickItems(l, unit, 2, NOW)!.items).toContainEqual({ ask: '1.1-Q1', variant: 2, lv: 3 });
  });
  it('题库：没做过的和做错的先', () => {
    const items = Array.from({ length: 14 }, (_, i) => ({ id: `0.3-${String(i + 1).padStart(3, '0')}`, lv: 1 as const })) as Parameters<typeof bankItems>[1];
    const l = answered(emptyLearn(), { kind: 'bank', answers: items.slice(0, 5).map((x, i) => ({ item: x.id, ok: i !== 2, ms: 1000 })) }, NOW);
    expect(bankItems(l, items, '0.3', NOW)!.items).toContain('0.3-003');
    expect(bankItems(l, items, '0.3', NOW)!.items).not.toContain('0.3-001');
  });
});
it('听过以后又放的几秒只加时间，不多算一段', () => {
  const l = listenMore(hear(emptyLearn(), '1.1-01', 10, NOW), 25.4, NOW);
  expect(l.days[dayNo(NOW)]).toMatchObject({ clips: 1, secs: 35 }); expect(l.clips['1.1-01'].heard).toBe(1);
});
