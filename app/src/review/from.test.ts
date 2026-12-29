/** 200 句的出处抄得对不对，和新复习里答的一句怎么记回那一问（reviewed.ts） */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Grade } from '../store';
import type { Learn, Note } from '../types';
import { answer, askKey, lineKey, lost, reviewed, unitState } from './index';
import { FROM } from './from';
import { itemsIn } from './list';
import { askAt } from './turns';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, pick = { how: 'pick' as const, pace: 'normal' as const };
/** 新复习里答的几回：[第几天, 哪一句, 怎么问, 打几分] */
const say = (l: Learn, ...xs: [d: number, id: string, k: string, g?: Grade][]): Learn => xs.reduce((s, [d, id, k, g = 3]) => reviewed(s, { id, k }, g, on(d)), l);
const tried = (l: Learn, key: string) => l.cards[key]?.tried.map(({ day, ok, kind, v, at, pace }) => ({ d: day - dayNo(NOW), ok, kind, v, at, pace })) ?? [];

it('200 句里对方说的，出处跟句库的稿一样', () => {
  const dir = 'tools/phrases', all = fs.readdirSync(dir).filter((f) => /^\d\d\.json$/.test(f)).sort().flatMap((f) => (JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')) as { lines: { id: string; side: string; at: string }[] }).lines), rows = all.filter((x) => x.side === 'them').map((x) => `${x.id}=${x.at}`);
  // 句库的稿改了：FROM=1 npx vitest run src/review/from.test.ts 会重写 from.ts
  if (process.env.FROM) { const p = 'src/review/from.ts', t = fs.readFileSync(p, 'utf8'), out = rows.reduce<string[]>((xs, x) => { const last = xs.at(-1); return last === undefined || last.length + x.length > 150 ? [...xs, x] : [...xs.slice(0, -1), `${last} ${x}`]; }, []); fs.writeFileSync(p, `${t.slice(0, t.indexOf('`') + 1)}\n${out.join('\n')}\n${t.slice(t.indexOf('`', t.indexOf('`') + 1))}`); return; }
  expect([...FROM].map(([id, at]) => `${id.slice(2)}=${at}`)).toEqual(rows); expect(rows.length).toBeGreaterThan(90);
});

describe('新复习里答的一句，记回那一问', () => {
  it('200 句里的：三个不同的日子都对，里头有一回考的不是「在说什么」，花就开，跟以前在复习里答对一样', () => {
    const l = say(emptyLearn(), [0, 's:2-01', 'mean'], [2, 's:2-01', 'gap']); expect(l.blooms).toEqual({}); expect(tried(l, 'q:1.1-Q1')).toEqual([{ d: 0, ok: true, kind: 'intent', v: 0, at: undefined, pace: 'normal' }, { d: 2, ok: true, kind: undefined, v: 0, at: undefined, pace: 'normal' }]);
    expect(say(l, [13, 's:2-01', 'back']).blooms).toEqual({ '1.1-Q1': dayNo(on(13)) });
    // 三天都只考了意思、补空：还差一回，不开。这条是老规矩
    expect(say(l, [13, 's:2-01', 'mean']).blooms).toEqual({}); const old = answer(say(l, [13, 's:2-01', 'mean']), askKey('1.1-Q1'), { ...pick, ok: true, kind: 'reply', v: 2 }, on(14)); expect(old.blooms).toEqual({ '1.1-Q1': dayNo(on(14)) });
  });
  it('跟听完一段那一问、练一练合着算：一天只认一天，哪边先答都行', () => {
    const at = '1.1-01/0', ask = askAt('1.1-01', 0)!, heard = answer(emptyLearn(), askKey(ask), { ...pick, ok: true, kind: 'intent', at }, NOW); expect(ask).toBe('1.1-Q1');
    expect(say(heard, [0, 's:2-01', 'back'], [0, 'l:1.1-01/0', 'mean'], [1, 'l:1.1-01/0', 'mean']).blooms).toEqual({}); expect(say(heard, [1, 'l:1.1-01/0', 'mean'], [2, 's:2-01', 'back']).blooms).toEqual({ '1.1-Q1': dayNo(on(2)) });
  });
  it('同一天同一句再答一回，不多算；先对后错的，错的照记', () => {
    const l = say(emptyLearn(), [0, 's:2-01', 'mean']); expect(say(l, [0, 's:2-01', 'mean'], [0, 's:2-01', 'gap'])).toBe(l); expect(tried(say(l, [0, 's:2-01', 'gap', 1], [0, 's:2-01', 'mean', 1]), 'q:1.1-Q1').map((t) => t.ok)).toEqual([true, false]);
    // 答错的那天不算，从头数
    expect(say(emptyLearn(), [0, 's:2-01', 'mean'], [2, 's:2-01', 'gap', 1], [3, 's:2-01', 'mean'], [5, 's:2-01', 'back']).blooms).toEqual({});
  });
  it('模糊的当慢着听的：算听懂了，不算开花的那三天，也不打断', () => {
    const l = say(emptyLearn(), [0, 's:2-01', 'mean'], [2, 's:2-01', 'back', 2], [4, 's:2-01', 'back']); expect(tried(l, 'q:1.1-Q1').map((t) => [t.ok, t.pace])).toEqual([[true, 'normal'], [true, 'slow'], [true, 'normal']]); expect(l.blooms).toEqual({}); expect(say(l, [9, 's:2-01', 'mean']).blooms).toEqual({ '1.1-Q1': dayNo(on(9)) });
  });
  it('他收来的：没听懂的那句听懂了，本子里拿走；手动添加的，对话里有一模一样的才认', () => {
    const l = lost(emptyLearn(), '1.1-01', 0, NOW); expect(itemsIn(l, on(1)).map((x) => x.line)).toEqual(['1.1-01/0']); const won = say(l, [1, 'l:1.1-01/0', 'mean']); expect(tried(won, 'q:1.1-Q1').at(-1)).toMatchObject({ d: 1, ok: true }); expect(itemsIn(won, on(1))[0].mended).toBe(true); expect(itemsIn(won, on(2))).toEqual([]);
    const own = (id: string, clip: string): Omit<Note, 'at' | 'again'> => ({ id, kind: 'line', ja: '袋、', zh: '中', own: true, from: { clip, line: 0, ja: '袋', zh: '中', recording: '' } }), two = addNote(addNote(emptyLearn(), own('o:1', '1.1-01'), NOW), own('o:2', ''), NOW + 1);
    expect(tried(say(two, [1, 'n:o:1', 'mean']), 'q:1.1-Q1')).toHaveLength(1); expect(say(two, [1, 'n:o:2', 'mean'], [1, 'n:o:9', 'mean'])).toBe(two);
  });
  it('对不上哪一问的：他收来的那张卡在，记在那张上，本子和「没听懂的」才跟着变；没有卡的，不记', () => {
    const line = [2, 3, 4, 5, 6].find((i) => !askAt('1.1-01', i))!, at = `1.1-01/${line}`, id = `l:${at}`, k = lineKey('1.1-01', line), l = lost(emptyLearn(), '1.1-01', line, NOW, { ja: '他说的一句' }); expect(Object.keys(l.cards)).toEqual([k]);
    const won = say(l, [1, id, 'gap']); expect(tried(won, k).at(-1)).toMatchObject({ d: 1, ok: true, kind: 'hear' }); expect(itemsIn(won, on(2))).toEqual([]); expect(won.blooms).toEqual({}); expect(say(emptyLearn(), [1, id, 'mean'])).toEqual(emptyLearn());
  });
  it('单词、他要说的，叫了也不动；一件事六成的问开了花，照样能试', () => {
    const l = emptyLearn(); expect(say(l, [0, 'w:会社', 'ear'], [0, 's:1-01', 'pick'], [0, 's:1-01', 'say'], [0, 's:9-99', 'mean'], [0, 'l:1.4-say/0', 'mean'])).toBe(l);
    const asks = ['2-01', '2-02', '2-03', '2-05'].map((x) => `s:${x}`), full = asks.reduce((s, id) => say(s, [0, id, 'mean'], [2, id, 'gap'], [13, id, 'back']), l); expect(unitState(full, '1.1', on(13))).toMatchObject({ known: 4, tryNow: true, done: false });
  });
});
