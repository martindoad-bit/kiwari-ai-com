/** 自测、题库的题 → 同一种卡片，一套画面就够了。纯函数，测试在 cards.test.ts */
import type { BankItem, Level, Phrase, Test, Unit } from '../types';
import { shuffle } from './options';

export interface CardOpt { text: string; right: boolean; ruby?: string; zh?: string; ja?: boolean; recording?: string }
export interface Card {
  id: string;
  /** ear 听着选；read 看着选；say 看着自己说 */
  how: 'ear' | 'read' | 'say';
  /** 问什么：怎么答、哪个对、什么意思、听到哪个、怎么读、怎么说 */
  ask: 'reply' | 'which' | 'meaning' | 'heard' | 'read' | 'say';
  /** 听之前要知道的场合 */
  place: string | null;
  /** 看着做的题，看的是什么 */
  show: string;
  p: Phrase;
  /** 题库的读音写成整句假名，放在上面 */
  line: boolean;
  opts: CardOpt[];
  /** 正确答案，做完列出来时用。答案就是这句话的意思时没有 */
  right: CardOpt | null;
  why: string;
  /** 别说成什么 */
  not: string[];
  group?: string;
}
const kana = (s: string) => /[ぁ-んァ-ヶ]/.test(s);
/** 整句都是假名：0.6 这类题的 ok 自带断开的空格，比 read 好读 */
const kanaOnly = (s: string) => /^[ぁ-んー\s]+$/.test(s);

export function testCard(t: Test, seed: string): Card {
  const opts = [t.correct, ...t.wrong].map((o): CardOpt => ({ text: o.ja, ruby: o.ruby, zh: o.zh, recording: o.recording, right: o === t.correct }));
  return { id: t.id, how: 'ear', ask: kana(t.correct.ja) ? 'reply' : 'which', place: t.context, show: '', p: t.listen, line: false, opts: shuffle(opts, seed + t.id), right: opts[0], why: t.why, not: [] };
}
const HOW = { 听: 'ear', 看: 'read', 说: 'say' } as const, EAR = Object.keys(HOW)[0] as BankItem['mode'];
export function bankCard(b: BankItem, seed: string): Card {
  const how = HOW[b.mode], all = [b.ok, ...b.ng], ja = all.some(kana) || b.audio.includes(b.ok);
  const ask = how === 'say' ? 'say' : how === 'read' && all.every(kanaOnly) ? 'read' : how === 'ear' && (ja || /\d/.test(b.ok)) ? 'heard' : 'meaning';
  const opts = how === 'say' ? [] : all.map((text, i): CardOpt => ({ text, right: !i, ja }));
  return {
    id: b.id, how, ask, place: how === 'ear' && b.show ? b.show : null, show: how === 'ear' ? '' : b.show, line: true, group: b.group, why: b.why, not: how === 'say' ? b.ng : [], right: null,
    p: { ja: b.audio, ruby: b.ruby, kana: how === 'say' && kanaOnly(b.ok) ? b.ok : b.kana ?? b.read, zh: b.zh, recording: b.recording }, opts: shuffle(opts, seed + b.id),
  };
}

/** 一道题，听力题和题库的都算。group：哪一种；几件事一起做时，听力题按是哪件事的算一种 */
export interface Quiz { id: string; group: string; mode: BankItem['mode']; lv: Level; card(seed: string): Card }
/** groupOf：几件事一起时，题库的一种前面写上是哪件事的 */
export const quizzesOf = (units: Unit[], groupOf: (unit: string, group: string) => string): Quiz[] => units.flatMap((u): Quiz[] => [
  ...u.tests.map((t): Quiz => ({ id: t.id, group: u.name, mode: EAR, lv: t.lv, card: (seed) => testCard(t, seed) })),
  ...u.bank.map((b): Quiz => { const group = units.length > 1 ? groupOf(u.name, b.group) : b.group; return { id: b.id, group, mode: b.mode, lv: b.lv, card: (seed) => ({ ...bankCard(b, seed), group }) }; }),
]);
/** 挑哪些：怎么做的、只要没答对的。空 = 都要 */
export interface QuizPick { modes: BankItem['mode'][]; wrong: boolean }
export const quizPool = (all: Quiz[], solved: (id: string) => boolean, p: QuizPick, group = '*') => all.filter((q) => (group === '*' || q.group === group) && (!p.modes.length || p.modes.includes(q.mode)) && (!p.wrong || !solved(q.id)));
/** 没答对过的在前，容易的先；答对过的在后，最久没做的先 */
export const quizOrder = (xs: Quiz[], was: (id: string) => { last: boolean; at: number } | undefined): Quiz[] => {
  const todo = xs.filter((q) => !was(q.id)?.last).sort((a, b) => a.lv - b.lv), done = xs.filter((q) => was(q.id)?.last).sort((a, b) => was(a.id)!.at - was(b.id)!.at);
  return [...todo, ...done];
};
