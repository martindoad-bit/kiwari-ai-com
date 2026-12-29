/** 200 句的出处抄得对不对，和新复习里答的一句怎么记回那一问（reviewed.ts） */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Grade } from '../store';
import type { Learn, Note } from '../types';
import { answer, askKey, knowsLine, lineKey, lost, replyKey, reviewed, turnKey, unitState } from './index';
import { FROM } from './from';
import { itemsIn } from './list';
import { wonIn } from '../pages/known-in';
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
  it('单词，和没有卡的他要说的，叫了也不动；一件事六成的问开了花，照样能试', () => {
    const l = emptyLearn(); expect(say(l, [0, 'w:会社', 'ear'], [0, 's:1-01', 'pick'], [0, 's:1-01', 'say'], [0, 's:9-99', 'mean'], [0, 'l:1.4-say/0', 'mean'])).toBe(l);
    const asks = ['2-01', '2-02', '2-03', '2-05'].map((x) => `s:${x}`), full = asks.reduce((s, id) => say(s, [0, id, 'mean'], [2, id, 'gap'], [13, id, 'back']), l); expect(unitState(full, '1.1', on(13))).toMatchObject({ known: 4, tryNow: true, done: false });
  });
});

describe('没说出来的，在新复习里答了，记回那一句（裁决 137）', () => {
  const JA = '大丈夫です。', K = turnKey('1.1-01', 1), ID = 'l:1.1-01/1', miss = (how: 'pick' | 'self', key = K, ja = JA, l = emptyLearn()) => answer(l, key, { ok: false, how, kind: 'say', ja, pace: 'normal' }, NOW);
  const go = (l: Learn, ...xs: [d: number, k: string, g?: Grade, id?: string, ja?: string][]): Learn => xs.reduce((s, [d, k, g = 3, id = ID, ja = JA]) => reviewed(s, { id, k, right: { ja } }, g, on(d)), l);
  /** 单子上那一行：写什么，换过小签没有 */
  const row = (l: Learn, d: number) => itemsIn(l, on(d)).map((x) => `${x.missed}${x.mended ? ' 又对了' : ''}`), won = (l: Learn) => wonIn(l).map((x) => [x.at, x.how, x.day - dayNo(NOW)]);
  it('换你说选错 → 第二天选对 → 第四天说出来了：第二天写「答对了」，第三天拿走，在「会了的」里', () => {
    const l = miss('pick'); expect(row(l, 0)).toEqual(['wrong']); const two = go(l, [1, 'pick']); expect(two.cards[K].tried.at(-1)).toMatchObject({ ok: true, how: 'pick', kind: 'say' }); expect(two.cards[K].tried.at(-1)!.at).toBeUndefined();
    expect([row(two, 1), row(two, 2), won(two)]).toEqual([['wrong 又对了'], [], [['1.1-01/1', 'wrong', 1]]]); const four = go(two, [4, 'say']); expect(four.cards[K].tried.at(-1)).toMatchObject({ ok: true, how: 'self', kind: 'say' }); expect([row(four, 4), won(four)]).toEqual([[], [['1.1-01/1', 'wrong', 1]]]);
    // 下回听到那段，轮到他，盖住让他自己说
    expect([knowsLine(l, '1.1-01', 1, on(1)), knowsLine(two, '1.1-01', 1, on(2))]).toEqual([false, true]);
  });
  it('口语没说出来 → 第二天选对，还写「没说出来」→ 第四天说出来了，当天换掉，第五天拿走；说得卡住了也算说出来', () => {
    const l = go(miss('self'), [1, 'pick']); expect([row(l, 1), row(l, 3)]).toEqual([['say'], ['say']]); for (const g of [2, 3] as const) { const own = go(l, [4, 'say', g]); expect([row(own, 4), row(own, 5), won(own)]).toEqual([['say 又对了'], [], [['1.1-01/1', 'say', 4]]]); }
    expect(row(go(l, [4, 'say', 1]), 5)).toEqual(['say']);
  });
  it('过了又没说出来的，回到单子上；跟老复习里答的，卡上记得一样', () => {
    const l = go(miss('pick'), [1, 'pick'], [4, 'say', 1]); expect(row(l, 5)).toEqual(['say']); const old = ([[1, true, 'pick'], [4, false, 'self']] as const).reduce((s, [d, ok, how]) => answer(s, K, { ok, how, kind: 'say', ja: JA, pace: 'normal' }, on(d)), miss('pick')); expect(l).toEqual(old);
  });
  it('同一天重复的不多记；先选对、后来说出来了，照记；说过的那天，听的照样记', () => {
    const l = go(miss('pick'), [1, 'pick']); expect(go(l, [1, 'pick'])).toBe(l); const own = go(l, [1, 'say']); expect(row(own, 1)).toEqual(['say 又对了']); expect(go(own, [1, 'pick'], [1, 'say'])).toBe(own); const no = go(own, [1, 'say', 1]); expect(row(no, 1)).toEqual(['say']); expect(go(no, [1, 'pick', 1], [1, 'say', 1])).toBe(no);
    const both = go(miss('self', K, JA, lost(emptyLearn(), '1.1-01', 1, on(-1), { ja: JA })), [1, 'say']); expect(row(both, 1).sort()).toEqual(['ear', 'say 又对了']); expect(row(go(both, [1, 'mean']), 1).sort()).toEqual(['ear 又对了', 'say 又对了']); expect(row(go(both, [1, 'mean']), 2)).toEqual([]);
  });
  it('说的不开花，选对的也不开；也不碰听的那几天', () => {
    const days = [1, 3, 9, 20], xs = days.flatMap((d): [number, string][] => [[d, 'pick'], [d, 'say']]), key = replyKey('1.1-Q1', 0), l = xs.reduce((s, [d, k]) => go(s, [d, k, 3, 'l:1.1-Q1/r/0', 'お願いします。']), miss('self', key, 'お願いします。')); expect(l.blooms).toEqual({}); expect(Object.keys(l.cards)).toEqual([key]);
    // 对方问的话，他写成「想说」收着的：说不出口，听的花照开
    const them = addNote(emptyLearn(), { id: 's:1', kind: 'line', ja: '袋、', zh: '中', own: true, from: { clip: '1.1-01', line: 0, ja: '袋', zh: '中', recording: '' } }, NOW), ear = (s: Learn) => say(s, [1, 's:2-01', 'mean'], [3, 's:2-01', 'back']); const mid = ear(them); expect(go(mid, [4, 'say', 1, 'n:s:1', '袋'], [4, 'say', 3, 'n:s:1', '袋'])).toBe(mid); expect(say(mid, [5, 's:2-01', 'mean']).blooms).toEqual({ '1.1-Q1': dayNo(on(5)) });
  });
  it('收藏了的、一字不差的几处，记一处都算；老记录里没写日文的也认', () => {
    const at = { clip: '1.1-01', line: 1, ja: JA, zh: '中', recording: '' }, both = addNote(miss('self', replyKey('1.1-Q1', 0)), { id: ID, kind: 'line', ja: JA, zh: '中', from: at }, NOW); expect(row(both, 1)).toEqual(['say']); expect(row(go(both, [1, 'say']), 2)).toEqual(['undefined']);
    const { ja: _, ...bare } = miss('self').cards[K], old = addNote({ ...emptyLearn(), cards: { [K]: bare } }, { id: ID, kind: 'line', ja: JA, zh: '中', from: at }, NOW); expect(row(old, 1)).toEqual(['undefined', 'say']); expect(row(go(old, [1, 'say']), 2)).toEqual(['undefined']);
  });
  it('200 句里他要说的，跟没说出来的一字不差：过了也记回去；没过的、本来就没错过的，不记', () => {
    const l = miss('pick'), s = 's:3-09'; expect(row(go(l, [1, 'build', 3, s]), 2)).toEqual([]); expect(won(go(miss('self'), [1, 'say', 3, s]))).toEqual([['1.1-01/1', 'say', 1]]); const self = miss('self'); expect(go(self, [1, 'pick', 3, s], [1, 'build', 3, s], [1, 'say', 1, s])).toBe(self); expect(go(l, [1, 'say', 3, s, 'ほかの一言。'])).toBe(l);
    const done = go(l, [1, 'pick']); expect(go(done, [3, 'say', 1, s], [3, 'say', 3, s])).toBe(done);
  });
});
