/** 练一练、练说、试 5 句、寺子屋的题 → 同一种卡，一套画面就够了。纯函数，测试在 cards.test.ts */
import type { Asked, BankItem, Learn, Level, Phrase, Test, Unit } from '../types';
import type { Speak } from './walk';
import { dayNo } from '../engine/day';
import { askKey } from '../review';
import TRIES from '../data/tries.json';
import { kindsLeft, kindsOf, optionsFor, softerOf, type Kind, type Quiz, type QuizOpt } from './kinds';
import type { Mate } from './mates';
import { shuffle } from './options';

export interface Card {
  /** 同一样东西是同一个：哪一问、哪道题、哪句话 */
  id: string;
  /** 一组里算不算同一样东西，看这个；不写就看 id。只有一问的，各种说法各算各的 */
  kin?: string;
  /** 哪种说法 */
  v?: number;
  /** ear 听着选；read 看着选；say 自己说 */
  how: 'ear' | 'read' | 'say';
  /** ear 对方说的；read 看的那句；say 你要说的 */
  p: Phrase;
  /** ear：头一次没听懂，对方换成这么说。没有的，慢放一遍 */
  soft?: Phrase & { v: number };
  /** 场合，一开始就给 */
  place?: string;
  /** place 是哪段对话的场合 */
  at?: string;
  /** read、say：看着什么。say 不写就是中文 */
  show?: string;
  /** say：对方先开口的那句 */
  them?: Phrase;
  opts: QuizOpt[];
  /** 题面，放在选项上面：「你不要袋子」「几点有位？」 */
  q?: string;
  /** 考的是什么，记在记录里 */
  kind?: Asked;
  /** 这句答「はい」等于什么 */
  yes?: string;
  /** 怎么答 */
  reply?: Phrase;
  why?: string;
  /** 读音写成整句假名，放在上面（寺子屋的题） */
  line?: true;
}
const kana = (s: string) => /[ぁ-んァ-ヶ]/.test(s);

/** 问一句。题是 kinds.ts 出的；答完放的那句，跟题面说的是一回事 */
export function askCard(unit: Unit, ask: string, v: number, quiz: Quiz): Card {
  const { variants } = unit.asks.find((a) => a.id === ask)!, p = variants[v], soft = softerOf(unit, ask, v, quiz);
  return { id: askKey(ask), ...(unit.asks.length < 2 ? { kin: `${ask}/${v}` } : {}), v, how: 'ear', p, ...(soft === null ? {} : { soft: { ...variants[soft], v: soft } }), kind: quiz.kind, ...(quiz.q ? { q: quiz.q } : {}), opts: quiz.opts, ...(p.yes ? { yes: p.yes } : {}), ...(quiz.say ? { reply: quiz.say } : {}) };
}
export const speakCard = (x: Speak): Card => ({ id: x.key, how: 'say', kind: 'say', p: x.p, opts: [], ...(x.them ? { them: x.them } : {}), ...(x.scene ? { place: x.scene, at: x.at } : {}) });

type Said = Pick<Phrase, 'ja' | 'zh' | 'ruby'>;
const { wrong: WRONG, lend: LEND } = TRIES as { wrong: Record<string, string[]>; lend: Record<string, { ja: string; zh?: string; ruby?: string }> };
/**
 * 错的两个：同一件事里别的题的正解，不够的从同一个地方借（data/tries.json，一道一道念过，接得上的没写）。
 * 原来那些是听岔了的笑话，不听、光看字就排得掉。没写的是只差一个号码、一个钟点的，本来就得听。
 */
function wrongFor(t: Test, unit: Unit, seed: string): Said[] {
  const pool = (WRONG[t.id] ?? []).flatMap((ja): Said[] => { const x = unit.tests.find((y) => y.correct.ja === ja)?.correct ?? LEND[ja]; return x ? [{ zh: ja, ...x }] : []; }), n = [...t.correct.ja].length, far = (x: Said) => Math.floor(Math.abs([...x.ja].length - n) / 6);
  return pool.length < 2 ? t.wrong : shuffle(pool, `${seed}?${t.id}`).sort((a, b) => far(a) - far(b)).slice(0, 2);
}
/** 没听过的题：听一句，选怎么答（广播、机器是选哪个对） */
export function testCard(t: Test, unit: Unit, seed: string): Card {
  const opts = [t.correct as Said, ...wrongFor(t, unit, seed)].map((o): QuizOpt => ({ text: o.ja, ...(kana(o.ja) ? { ja: true } : {}), ...(o.ruby ? { ruby: o.ruby } : {}), ...(o.zh && o.zh !== o.ja ? { zh: o.zh } : {}), right: o === t.correct })), { ja, zh, ruby, recording } = t.correct;
  return { id: t.id, how: 'ear', p: t.listen, ...(t.context ? { place: t.context } : {}), opts: shuffle(opts, seed + t.id), why: t.why, ...(kana(ja) ? { reply: { ja, zh, ruby, recording, kana: t.correct.kana ?? '' } } : {}) };
}
const HOW = { 听: 'ear', 看: 'read', 说: 'say' } as const;
/** 整句都是假名 */
const kanaOnly = (s: string) => /^[ぁ-んー\s]+$/.test(s);
export function bankCard(b: BankItem, seed: string): Card {
  const how = HOW[b.mode], all = [b.ok, ...b.ng], ja = all.some(kana) || b.audio.includes(b.ok);
  return {
    // 要他开口的：对方先说一句，再给他看想要什么。给他看「客气一点」这种说明，他是在答题，不是在说话
    id: b.id, how, line: true, why: b.why, ...(b.show ? (how === 'ear' ? { place: b.show } : { show: how === 'say' && b.you ? b.you : b.show }) : {}), ...(how === 'say' && b.lead ? { them: b.lead } : {}),
    p: { ja: b.audio, ruby: b.ruby, kana: how === 'say' && kanaOnly(b.ok) ? b.ok : b.kana ?? b.read, zh: b.zh, recording: b.recording },
    opts: how === 'say' ? [] : shuffle(all.map((text, i): QuizOpt => ({ text, right: !i, ...(ja ? { ja: true } : {}) })), seed + b.id),
  };
}

/* ---------- 做过没有 ---------- */
/** 一道题以前做过没有、上次对没对。题和寺子屋的题分开存，编号不会撞 */
export const didOf = (l: Learn, id: string): { last: boolean; at: number } | undefined => l.tests[id] ?? l.bank[id];
/** 记下来。听到就算见过，以后「没听过的」里不再出 */
export function did(l: Learn, id: string, ok: boolean, now: number): Learn {
  if (/-T\d+$/.test(id)) { const t = l.tests[id]; return { ...l, tests: { ...l.tests, [id]: { first: t?.first ?? ok, last: ok, at: now } } }; }
  const b = l.bank[id]; return { ...l, bank: { ...l.bank, [id]: { right: (b?.right ?? 0) + Number(ok), wrong: (b?.wrong ?? 0) + Number(!ok), last: ok, ms: b?.ms ?? 0, at: now } } };
}
/** 没做过的在前（容易的先），再是上次没对的，对过的最久没做的先。同样的打乱：一种挨着出，答案一猜就中 */
export function dueFirst<T extends { id: string; lv: Level }>(l: Learn, xs: T[], seed: string): T[] {
  const by = (x: T): number[] => { const d = didOf(l, x.id); return !d ? [0, x.lv] : d.last ? [2, d.at] : [1, d.at]; };
  return shuffle(xs, seed).sort((a, b) => { const x = by(a), y = by(b); return x[0] - y[0] || x[1] - y[1]; });
}

/* ---------- 没听过的，试 5 句 ---------- */
export const TRY = 5;
/** 考该怎么回、答はい还是いえ：光认出「在问什么」不够。都出不了的，最后才考在问什么 */
const HOWS: Kind[] = ['reply', 'yes', 'number', 'intent'];
/** 换着说法考的，一问先来一句。old 不写：他没听过的，绕的先；写了：听过的，最久没听的先 */
function strangeOf(l: Learn, unit: Unit, seed: string, mates: Mate[], old?: true): Card[] {
  const rows = unit.asks.map((a) => {
    const day = new Map((l.cards[askKey(a.id)]?.tried ?? []).map((t) => [t.v, t.day]));
    return shuffle(a.variants.map((p, v) => ({ ask: a.id, v, lv: p.lv, day: day.get(v) })), seed + a.id).filter((x) => (x.day !== undefined) === !!old).sort((x, y) => (old ? x.day! - y.day! : y.lv - x.lv));
  });
  // 三个选项凑不齐的，optionsFor 给的是 null，不出
  const all = Array.from({ length: Math.max(0, ...rows.map((r) => r.length)) }, (_, i) => shuffle(rows.flatMap((r) => r[i] ?? []), seed + i)).flat().flatMap((x) => { const left = kindsLeft(unit, x.ask, x.v, l.cards[askKey(x.ask)]?.tried), can = kindsOf(unit, x.ask, x.v).filter((k) => k !== 'number' || left.includes(k)), kind = HOWS.find((k) => can.includes(k)), quiz = kind && optionsFor(unit, x.ask, x.v, kind, seed + x.v, mates); return quiz ? [{ card: askCard(unit, x.ask, x.v, quiz), last: Number(quiz.kind === 'intent'), day: x.day ?? 0 }] : []; });
  return all.sort((x, y) => (old ? x.day - y.day : x.last - y.last)).map((x) => x.card);
}
/**
 * 总是 5 句：从没做过的题先；不够，用他没听过的说法补；还不够，才拿听过的，最久没见的先（题和说法一起排）。一句两句就算试完了，过了也不作数。
 * 没有听力题的（价格、片假名）用题库里听的。
 */
export function triesFor(l: Learn, unit: Unit, seed: string, mates: Mate[] = []): Card[] {
  const bank = unit.bank.filter((b) => b.mode === '听'), card = (id: string) => { const t = unit.tests.find((x) => x.id === id); return t ? testCard(t, unit, seed) : bankCard(bank.find((x) => x.id === id)!, seed); };
  const ids = (unit.tests.length ? unit.tests : bank).map((x) => x.id), fresh = shuffle(ids.filter((id) => !didOf(l, id)), seed).map(card); if (fresh.length >= TRY) return fresh.slice(0, TRY);
  const now = [...fresh, ...strangeOf(l, unit, seed, mates)]; if (now.length >= TRY) return now.slice(0, TRY);
  const olds = [...ids.flatMap((id) => { const d = didOf(l, id); return d ? [{ c: card(id), day: dayNo(d.at) }] : []; }), ...strangeOf(l, unit, seed, mates, true).map((c) => ({ c, day: l.cards[c.id].tried.filter((t) => t.v === c.v).at(-1)!.day }))];
  return [...now, ...olds.sort((x, y) => x.day - y.day).map((x) => x.c)].slice(0, TRY);
}
/** 过没过：5 句里对 4 句；不到 5 句的要全对 */
export const passed = (right: number, all: number) => all > 0 && right >= (all >= TRY ? TRY - 1 : all);
/** 还没做完，已经过不了了 */
export const failing = (wrong: number, all: number) => !passed(all - wrong, all);
