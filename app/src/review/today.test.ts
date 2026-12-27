import { expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { answer, askKey, clipKey, groupOf, knowsLine, lineKey, lost, mute, replyKey, todayOf, turnKey } from './index';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, pace = 'normal' as const;
const pick = (ok: boolean, v = 0, kind: 'intent' | 'yes' = 'intent') => ({ ok, how: 'pick' as const, kind, v, pace }), say = (ok: boolean, how: 'pick' | 'self' = 'pick', ja = '大丈夫です。') => ({ ok, how, kind: 'say' as const, ja, pace }), Q = askKey('1.1-Q1');
/** 到了日子的都答一遍 */
const all = (l: Learn, d: number, ok = true) => groupOf(l, on(d)).reduce((s, k) => answer(s, k, k[0] === 'c' ? { ok, how: 'self', kind: 'talk', pace } : pick(ok, 5), on(d)), l);

it('一样都没有；都点了不再复习的，也是没有', () => {
  expect(todayOf(emptyLearn(), NOW)).toEqual({ state: 'none', n: 0 }); expect(todayOf(mute(lost(emptyLearn(), '1.1-01', 0, NOW), Q, NOW), on(1))).toEqual({ state: 'none', n: 0 });
});
it('今天才放进来的，明天复习；明天到了日子，写这一组几张；答完了，写下次哪天', () => {
  const l = lost(lost(emptyLearn(), '1.1-01', 0, NOW), '2.1-02', 0, NOW); expect(todayOf(l, NOW)).toEqual({ state: 'later', n: 0, next: 1 }); expect(todayOf(l, on(1))).toEqual({ state: 'due', n: groupOf(l, on(1)).length }); expect(todayOf(l, on(1)).n).toBe(3); // 两句，加最后一段接话
  const done = all(l, 1); expect(todayOf(done, on(1))).toEqual({ state: 'done', n: 0, next: Math.min(...Object.values(done.cards).map((c) => c.due)) - dayNo(on(1)) });
  // 答错了的也算答完，明天再来
  expect(todayOf(all(l, 1, false), on(1))).toMatchObject({ state: 'done', next: expect.any(Number) as number });
  // 做了一半：还有到日子的
  expect(todayOf(answer(l, Q, pick(true, 5), on(1)), on(1))).toEqual({ state: 'due', n: 2 }); // 剩一句，加接话
});
it('一组最多 8 张：还剩的，下一组接着是今天的', () => {
  let l = emptyLearn(); for (const u of ['1.1', '1.2', '2.1', '2.2', '2.3', '3.1', '3.2', '4.1', '4.2', '4.3', '5.1', '5.2']) l = lost(l, `${u}-01`, 0, NOW); expect(todayOf(l, on(1))).toEqual({ state: 'due', n: 8 });
  const once = all(l, 1); expect(todayOf(once, on(1)).state).toBe('due'); expect(todayOf(all(once, 1), on(1)).state).toBe('done');
});
it('没到日子，只是听的时候答了一问、练一练练了几句：不说「今天的复习完成了」', () => {
  const l = answer(emptyLearn(), Q, pick(true), NOW); expect(todayOf(l, NOW)).toMatchObject({ state: 'later', next: 3 });
  expect(todayOf(answer(l, Q, { ...pick(true), at: '1.1-15/0' }, on(1)), on(1))).toEqual({ state: 'later', n: 0, next: 2 }); expect(todayOf(answer(l, askKey('1.1-Q2'), pick(false), on(1)), on(1))).toMatchObject({ state: 'later', next: 1 });
  // 「换你说」选的，也不算复习过
  expect(todayOf(answer(l, turnKey('1.1-01', 1), say(true), on(1)), on(1)).state).toBe('later');
  // 又没听懂了一次：也不算
  expect(todayOf(answer(l, Q, pick(false), on(1)), on(1)).state).toBe('later');
});
it('没到日子，自己点「现在复习」练了：有接话、自己点「听懂了」的，算今天复习过', () => {
  const l = answer(emptyLearn(), Q, pick(true), NOW); expect(todayOf(answer(l, clipKey('1.1-01'), { ok: true, how: 'self', kind: 'talk', pace }, on(1)), on(1))).toMatchObject({ state: 'done', next: 2 });
});
it('隔了好多天才来、到了抽查那一关的，答完也是完成了', () => {
  let l = lost(emptyLearn(), '1.1-01', 0, NOW); for (const d of [1, 4, 11, 32, 92, 152]) { expect(todayOf(l, on(d)).state, String(d)).toBe('due'); l = all(l, d); expect(todayOf(l, on(d)).state, String(d)).toBe('done'); } expect(todayOf(all(l, 300), on(300)).state).toBe('done');
});
it('写着几天后，那天就真的有；前一天还没有', () => {
  let l = emptyLearn(); for (const [i, u] of ['1.1', '2.1', '5.2'].entries()) l = lost(l, `${u}-01`, 0, on(i)); for (let d = 1; d < 40; d++) { const t = todayOf(l, on(d)); if (t.state === 'due') { l = all(l, d, d % 3 !== 0); continue; } expect(t.next).toBeGreaterThan(0); expect(groupOf(l, on(d + t.next!)).length).toBeGreaterThan(0); for (let k = 1; k < t.next!; k++) expect(groupOf(l, on(d + k))).toEqual([]); }
});
it('「换你说」：以前哪天选对过、说出来过，这次盖住；今天才选对的、只选错过的，还是三句里选', () => {
  const k = turnKey('1.1-01', 1); expect(k).toBe(lineKey('1.1-01', 1)); const yes = answer(emptyLearn(), k, say(true), NOW), knows = (l: Learn, d: number, clip = '1.1-01', line = 1, ja?: string) => knowsLine(l, clip, line, on(d), ja);
  expect([knows(emptyLearn(), 0), knows(yes, 0), knows(yes, 1), knows(yes, 9)]).toEqual([false, false, true, true]); expect(knows(answer(emptyLearn(), k, say(false), NOW), 1)).toBe(false); expect(knows(answer(emptyLearn(), k, say(true, 'self'), NOW), 1)).toBe(true);
  // 一字不差的别处那句：给了日文就认得
  expect(knows(yes, 1, '1.1-03', 1, '大丈夫です')).toBe(true); expect(knows(yes, 1, '1.1-03', 1, '現金で。')).toBe(false); expect(knows(answer(emptyLearn(), replyKey('1.1-Q1', 0), say(true, 'self'), NOW), 1, '1.1-01', 1, '大丈夫です。')).toBe(true);
  // 听懂了，不等于说得出
  expect(knows(answer(emptyLearn(), k, { ok: true, how: 'self', kind: 'hear', ja: '大丈夫です。', pace }, NOW), 1)).toBe(false);
  // 收藏过、说出来过的那句也算
  const n: Omit<Note, 'at' | 'again'> = { id: 'l:1.1-01/1', kind: 'line', ja: '大丈夫です。', zh: '', from: { clip: '1.1-01', line: 1, ja: '大丈夫です。', zh: '', recording: '' } }; expect(knows(answer(addNote(emptyLearn(), n, NOW), 'n:l:1.1-01/1', { ok: true, how: 'self', kind: 'say', pace }, on(1)), 2, '1.1-01', 1, '大丈夫です。')).toBe(true);
});
it('只看，不改记录', () => { const l = lost(emptyLearn(), '1.1-01', 0, NOW), was = JSON.stringify(l); todayOf(l, on(1)); knowsLine(l, '1.1-01', 1, on(1)); expect(JSON.stringify(l)).toBe(was); });
