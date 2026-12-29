/** 自己加的一条，从添加到第二天复习：句子明天来，词、只有中文的不来；改字不动日子，改主意了从明天重新排 */
import { expect, it } from 'vitest';
import { addNote, dayNo } from '../engine';
import { ownCount } from '../phrases';
import { answer, noteKey } from '../review';
import { itemsIn } from '../review/list';
import { emptyLearn, fixLearn } from '../store/shape';
import type { Learn } from '../types';
import { addBare, editOwn, guessWay, isBare, ownFrom, tidy, wayOf, type Typed, type Way } from './ReviewOwn';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), JA = 'こちらで召し上がりますか、お持ち帰りですか', ZH = '在这儿吃，还是带走？';
const typed = (way: Way, x: Partial<Typed> = {}): Typed => ({ ja: JA, zh: ZH, way, ...x });
/** 那天要考几句 */
const comes = (l: Learn, now: number): number => ownCount(l, { items: {}, set: { words: 10, lines: 5 } }, dayNo(now));
const added = (t: Typed, now = NOW): { l: Learn; k: string } => { const n = ownFrom(t, now); return { l: addNote(emptyLearn(), n, now), k: noteKey(n.id) }; };

it('加了一句：当天不来，明天来；词、说法、只有中文的不来', () => {
  for (const [way, n] of [['ear', 1], ['say', 1], ['word', 0]] as const) { const { l } = added(typed(way)); expect([comes(l, NOW), comes(l, NOW + DAY)], way).toEqual([0, n]); }
});
it('程序先替他选：长的、带标点的当句子，短的、词典里有的当词；他拨成别的，照他的', () => {
  expect([guessWay(JA), guessWay('微妙'), guessWay('〜てもいい'), guessWay('楽しみにしています', { kind: 'line' }), guessWay('もうけっこうですので', { kind: 'word' })]).toEqual(['ear', 'word', 'word', 'ear', 'word']);
  const kind = (ja: string, way: Way) => { const n = ownFrom(typed(way, { ja }), NOW); return [n.kind, wayOf(n)]; };
  // 「わかりません」这样短的一句，照样能让他说
  expect([kind('わかりません', 'say'), kind('わかりません', 'ear'), kind('微妙', 'word'), kind('〜てもいい', 'word'), kind(JA, 'word')]).toEqual([['line', 'say'], ['line', 'ear'], ['word', 'word'], ['say', 'word'], ['word', 'word']]);
});
it('对话里有一模一样的：放那句的录音，中文是他写的那句；他没写的，用那句的', () => {
  const from = { clip: '', line: 0, ja: '楽しみにしてます。', zh: '那我等着啦。', recording: 'a.mp3' }, n = ownFrom(typed('ear', { ja: '楽しみにしてます', zh: '我很期待', from }), NOW);
  expect(n.from).toEqual({ ...from, zh: '我很期待' }); expect(ownFrom(typed('ear', { zh: '', from }), NOW).from.zh).toBe(from.zh);
});
it('改字：还是那一条，日子不动，文桑答过的留着；中文自己改过，就不写 AI 生成', () => {
  const { l } = added(typed('ear', { ai: true })), old = { ...l.book[0], why: '什么意思\n问在哪儿吃' }, had = { ...l, book: [old] };
  const same = editOwn(had, old, typed('ear', { zh: '堂食还是外带？' }), NOW + DAY); expect(same.id).toBe(old.id); expect(same.learn.cards).toBe(had.cards); expect(same.learn.book[0]).toMatchObject({ zh: '堂食还是外带？', why: old.why }); expect(same.learn.book[0].ai).toBeUndefined();
  expect(editOwn(had, old, typed('ear'), NOW).learn.book[0].ai).toBe(true); expect(editOwn(had, old, typed('ear', { ja: '別の文です。' }), NOW).learn.book[0].why).toBeUndefined();
});
it('哪种换了：换一个编号，明天就来；备注跟着走，原来那条不留', () => {
  const { l, k } = added(typed('ear')), heard = answer(l, k, { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW + DAY), old = { ...heard.book[0], mine: '收银员说的' }, now = NOW + 2 * DAY;
  const { learn, id } = editOwn({ ...heard, book: [old] }, old, typed('say'), now); expect(id).not.toBe(old.id); expect(learn.book.map((n) => [n.id, n.mine, wayOf(n)])).toEqual([[id, '收银员说的', 'say']]);
  expect(Object.keys(learn.cards)).toEqual([noteKey(id)]); expect([comes(learn, now), comes(learn, now + DAY)]).toEqual([0, 1]);
  // 说的改回听的也一样；改成词，还是原来那条
  expect(wayOf(editOwn(learn, learn.book[0], typed('ear'), now + 1).learn.book[0])).toBe('ear'); const word = editOwn(learn, learn.book[0], typed('word'), now); expect([word.id, word.learn.book[0].kind]).toEqual([id, 'word']);
});

it('只有中文的：单子上有，哪天都不来考；存下去再读回来还在', () => {
  const l = fixLearn(JSON.parse(JSON.stringify(addBare(emptyLearn(), ZH, NOW)))), [n] = l.book; expect(isBare(n)).toBe(true); expect(n.zh).toBe(ZH);
  expect(itemsIn(l, NOW)).toMatchObject([{ key: noteKey(n.id), tab: 'line', kept: true, scene: null }]);
  for (const d of [0, 1, 2, 30, 90]) expect(comes(l, NOW + d * DAY)).toBe(0);
});
it('补上日文：换成新的一条，从明天排；只改中文，还是那一条，照样不来考', () => {
  const l = addBare(emptyLearn(), ZH, NOW), old = l.book[0], now = NOW + 5 * DAY; const { learn, id } = editOwn(l, old, typed('ear'), now); expect(learn.book.map((n) => [n.id, n.ja, n.zh, isBare(n)])).toEqual([[id, JA, ZH, false]]); expect(Object.keys(learn.cards)).toEqual([noteKey(id)]);
  expect([comes(learn, now), comes(learn, now + DAY)]).toEqual([0, 1]);
  const again = addBare(l, '堂食还是外带？', now, old); expect(again.book).toEqual([{ ...old, ja: '堂食还是外带？', zh: '堂食还是外带？' }]); expect(comes(again, now + DAY)).toBe(0);
  // 取消了又放回来：还是那一条，还是不来考
  const back = addBare({ ...l, book: [], cards: {} }, old.zh, now, old); expect(back.book).toEqual(l.book); expect(comes(back, now + DAY)).toBe(0);
});
it('收藏了文桑说的一种：同一句中文、还没有日文的那条不留；没收藏的、别的中文的不动', () => {
  const l = addBare(addBare(emptyLearn(), ZH, NOW), '谢谢你陪我', NOW + 1), kept = addNote(l, { ...ownFrom(typed('say'), NOW + 2), id: 's:x' }, NOW + 2); expect(tidy(l, ZH, NOW + 3)).toBe(l); expect(tidy(kept, '', NOW + 3)).toBe(kept);
  expect(tidy(kept, ZH, NOW + 3).book.map((n) => n.zh)).toEqual([ZH, '谢谢你陪我']); expect(tidy(kept, ZH, NOW + 3).book.some((n) => isBare(n) && n.zh === ZH)).toBe(false);
  // 打开着的那条，改了中文再问的，也算
  expect(tidy(kept, ZH, NOW + 3, `z:${NOW + 1}`).book.filter(isBare)).toEqual([]);
});
