import { describe, expect, it } from 'vitest';
import { addNote, dayNo, dropNote, editNote } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Note } from '../types';
import { dayLabel, findNotes, pagesOf, scenesOf, sourceOf, textOf, undrop } from './book-kit';
import { beforeOf, daysOf, heardByScene } from './Records';

const NOW = new Date(2026, 11, 24, 21).getTime(), DAY = 86400000;
const note = (id: string, clip: string, line: number, at: number, x: Partial<Note> = {}): Note => ({ id, kind: 'word', ja: id.slice(2), zh: '', from: { clip, line, ja: '原句', zh: '', recording: 'a.mp3' }, at, again: 0, ...x });

describe('学习本', () => {
  it('哪天：早上 4 点换天，7 天以前写日期，跨年写年份', () => {
    const t = dayNo(NOW);
    expect([0, 1, 2, 3, 7, 8].map((n) => dayLabel(t - n, t))).toEqual(['今天', '昨天', '前天', '3 天前', '7 天前', '12 月 16 日']);
    expect(dayLabel(dayNo(new Date(2026, 11, 24, 2).getTime()), t)).toBe('昨天');
    expect(dayLabel(dayNo(new Date(2025, 10, 3, 12).getTime()), t)).toBe('2025 年 11 月 3 日');
  });
  it('一天一页，新的在前；同一天从同一段记的放一起，照对话里的先后；没留日子的在最后', () => {
    const xs = [note('w:a', '5.3-01', 6, NOW), note('w:b', '5.3-01', 2, NOW - 1000), note('w:c', '1.1-01', 0, NOW - 500), note('w:d', '5.3-01', 1, NOW - DAY), note('l:e', '5.3-02', 0, 0)];
    const p = pagesOf(xs, [{ id: '2.1-01', at: NOW - DAY + 5 }]);
    expect(p.map((d) => d.parts.map((x) => [x.key, x.later, x.notes.map((n) => n.id).join()]))).toEqual([
      [['5.3-01', null, 'w:b,w:a'], ['1.1-01', null, 'w:c']], [['2.1-01', '2.1-01', ''], ['5.3-01', null, 'w:d']], [['5.3-02', null, 'l:e']],
    ]);
    expect(p.at(-1)!.day).toBe(0);
  });
  it('从对话、长对话、常用句、题里记的，都知道回哪去', () => {
    const at = (clip: string) => sourceOf({ clip, line: 2 });
    expect(at('5.3-01')).toMatchObject({ to: '/play/5.3-01/2', clip: true, scene: '看病' });
    expect(at('5.L1')).toMatchObject({ to: '/play/5.L1/2', clip: true, scene: '看病' });
    expect(at('1.1-Q1')).toMatchObject({ to: '/unit/1.1/phrases?at=1.1-Q1%2F2', clip: false, scene: '买东西' });
    expect(at('1.1-T3').to).toBe('/unit/1.1/test');
    expect(at('0.3-001').to).toBe('/unit/0.3/bank');
    expect(at('9.99-01')).toMatchObject({ name: '', to: null });
  });
  it('找：日文、读音、中文、备注、场景都行，片假名平假名不分，几个词要都有', () => {
    const xs = [note('w:飲み込む', '5.3-01', 2, NOW, { read: 'のみこむ', zh: '咽下去', mine: '牙医也问过' }), note('g:toku', '1.1-01', 0, NOW, { kind: 'say', ja: '〜といて', zh: '先……好放着' })];
    const ids = (q: string) => findNotes(xs, q).map((n) => n.id).join();
    expect(ids('ノミコ')).toBe('w:飲み込む'); expect(ids('咽')).toBe('w:飲み込む'); expect(ids('牙医')).toBe('w:飲み込む'); expect(ids('看病')).toBe('w:飲み込む');
    expect(ids('〜といて')).toBe('g:toku'); expect(ids('看病 といて')).toBe(''); expect(ids(' ')).toBe('w:飲み込む,g:toku');
    expect(scenesOf(xs)).toEqual([{ name: '看病', n: 1 }, { name: '买东西', n: 1 }]);
  });
  it('复制：一条一行，句子不再写一遍原句，备注里的换行去掉', () => {
    const xs = [note('w:薬', '5.3-01', 9, NOW, { read: 'くすり', zh: '药', mine: '第一行\n第二行' }), note('l:x', '5.3-01', 1, NOW, { kind: 'line', ja: 'はい。', read: 'はい。', zh: '好。' })];
    expect(textOf(xs)).toBe('薬（くすり）　药　原句：原句　备注：第一行 第二行\nはい。　好。');
  });
  it('删掉再放回来：日子、备注、又听到几次、今天记了几条都跟原来一样', () => {
    const base = addNote(addNote(emptyLearn(), note('w:a', '5.3-01', 1, 0), NOW - DAY), note('w:b', '5.3-01', 2, 0), NOW), l = editNote(editNote(base, 'w:a', { again: 3, mine: '备注' }), 'w:b', { again: 1 });
    for (const id of ['w:a', 'w:b']) { const n = l.book.find((x) => x.id === id)!, back = undrop(dropNote(l, id, NOW + 5), n, NOW + 9); expect(back).toEqual(l); expect(undrop(back, n, NOW)).toBe(back); }
  });
});

describe('练习记录', () => {
  it('空着的日子不列；上一版听过的单独数；按场景数，长对话也算', () => {
    const l = emptyLearn(), t = dayNo(NOW);
    l.days = { [t]: { clips: 2, secs: 90, study: 0, notes: 0 }, [t - 3]: { clips: 0, secs: 0, study: 0, notes: 0 }, [t - 5]: { clips: 0, secs: 0, study: 0, notes: 2 } };
    l.clips = { '5.3-01': { heard: 1, at: NOW }, '5.L1': { heard: 2, at: NOW }, '1.1-01': { heard: 1, at: 0 }, '1.1-02': { heard: 1, at: NOW - 20 * DAY }, '1.1-03': { heard: 0, at: 0, passed: NOW } };
    expect(daysOf(l).map((d) => d.day)).toEqual([t, t - 5]);
    expect(beforeOf(l)).toBe(2);
    expect(heardByScene(l).map((s) => [s.name, s.n])).toEqual([['买东西', 2], ['看病', 2]]);
    expect(beforeOf({ ...l, days: {} })).toBe(4);
  });
});
