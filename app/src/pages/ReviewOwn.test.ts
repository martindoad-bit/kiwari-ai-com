/** 自己加的一条，从添加到第二天复习：没听懂的先听，没说出来的看中文说，不认识的当词；改主意了从明天重新排 */
import { expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { answer, groupOf, noteKey } from '../review';
import { howOf } from '../review/group';
import { show } from '../review/show';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { editOwn, guessWay, ownFrom, wayOf, type Typed, type Way } from './ReviewOwn';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), JA = 'こちらで召し上がりますか、お持ち帰りですか', ZH = '在这儿吃，还是带走？';
const typed = (way: Way, x: Partial<Typed> = {}): Typed => ({ ja: JA, zh: ZH, way, ...x });
const added = (t: Typed, now = NOW): { l: Learn; k: string } => { const n = ownFrom(t, now); return { l: addNote(emptyLearn(), n, now), k: noteKey(n.id) }; };

it('没听懂的：明天来，先听；没说出来的：明天来，看中文说。头一天都不来', async () => {
  for (const [way, how] of [['ear', 'ear'], ['say', 'say']] as const) {
    const { l, k } = added(typed(way)); expect([groupOf(l, NOW), groupOf(l, NOW + DAY)]).toEqual([[], [k]]); expect(howOf(l, k)).toBe(how);
    expect(await show(k, {}, l)).toMatchObject({ how, scene: null, to: null, said: { ja: JA, zh: ZH, recording: '' } });
    // 过了往后排，没过明天再来
    const done = (ok: boolean) => answer(l, k, { ok, how: 'self', kind: way === 'ear' ? 'hear' : 'say', pace: 'normal' }, NOW + DAY).cards[k].due - dayNo(NOW + DAY); expect(done(true)).toBeGreaterThan(1); expect(done(false)).toBe(1);
  }
});
it('程序先替他选：长的、带标点的当句子，短的、词典里有的当词；他拨成别的，照他的', () => {
  expect([guessWay(JA), guessWay('微妙'), guessWay('〜てもいい'), guessWay('楽しみにしています', { kind: 'line' }), guessWay('もうけっこうですので', { kind: 'word' })]).toEqual(['ear', 'word', 'word', 'ear', 'word']);
  const kind = (ja: string, way: Way) => { const n = ownFrom(typed(way, { ja }), NOW); return [n.kind, wayOf(n)]; };
  // 「わかりません」这样短的一句，照样能让他说
  expect([kind('わかりません', 'say'), kind('わかりません', 'ear'), kind('微妙', 'word'), kind('〜てもいい', 'word'), kind(JA, 'word')]).toEqual([['line', 'say'], ['line', 'ear'], ['word', 'word'], ['say', 'word'], ['word', 'word']]);
});
it('对话里有一模一样的：放那句的录音，中文是他写的那句', async () => {
  const from = { clip: '', line: 0, ja: '楽しみにしてます。', zh: '那我等着啦。', recording: 'a.mp3' }, { l, k } = added(typed('say', { ja: '楽しみにしてます', zh: '我很期待', from }));
  expect(await show(k, {}, l)).toMatchObject({ how: 'say', said: { ja: from.ja, zh: '我很期待', recording: 'a.mp3' } });
  expect(ownFrom(typed('say', { zh: '', from }), NOW).from.zh).toBe(from.zh);
});
it('改字：还是那一条，日子不动，文桑答过的留着；中文自己改过，就不写 AI 生成', () => {
  const { l } = added(typed('ear', { ai: true })), old = { ...l.book[0], why: '什么意思\n问在哪儿吃' }, had = { ...l, book: [old] };
  const same = editOwn(had, old, typed('ear', { zh: '堂食还是外带？' }), NOW + DAY); expect(same.id).toBe(old.id); expect(same.learn.cards).toBe(had.cards); expect(same.learn.book[0]).toMatchObject({ zh: '堂食还是外带？', why: old.why }); expect(same.learn.book[0].ai).toBeUndefined();
  expect(editOwn(had, old, typed('ear'), NOW).learn.book[0].ai).toBe(true); expect(editOwn(had, old, typed('ear', { ja: '別の文です。' }), NOW).learn.book[0].why).toBeUndefined();
});
it('听懂了，想练着说：换成说的，明天就来；备注跟着走，原来那条不留', () => {
  const { l, k } = added(typed('ear')), heard = answer(l, k, { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW + DAY), old = { ...heard.book[0], mine: '收银员说的' }, now = NOW + 2 * DAY;
  const { learn, id } = editOwn({ ...heard, book: [old] }, old, typed('say'), now); expect(id).not.toBe(old.id); expect(learn.book.map((n) => [n.id, n.mine, wayOf(n)])).toEqual([[id, '收银员说的', 'say']]);
  expect(Object.keys(learn.cards)).toEqual([noteKey(id)]); expect(groupOf(learn, now + DAY)).toEqual([noteKey(id)]);
  // 说的改回听的也一样；改成词，还是原来那条
  expect(wayOf(editOwn(learn, learn.book[0], typed('ear'), now + 1).learn.book[0])).toBe('ear'); const word = editOwn(learn, learn.book[0], typed('word'), now); expect([word.id, word.learn.book[0].kind]).toEqual([id, 'word']);
});
