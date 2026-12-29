// 【系统：进度】学到哪了、今天练了什么、今天要复习几个。只算，不存、不显示。先读 docs/系统.md。
/** 都是纯函数：记录、第几天（dayNo）由外面传进来。名字在内容里的（对话、话题），这里只给编号 */
import { UNIT_ORDER, unitOf } from '../content';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { count } from '../memory';
import { allOf } from '../play/list';
import type { Base, Mem, MemBox } from '../store';
import type { Learn } from '../types';
import { nextOf, todays, type Mine } from './cap';

/** 一共几个。词库、句库在 content/ 里，九百 KB，不为一个数去读；对不上了测试会报 */
export const ALL = { words: 2000, lines: 200, things: UNIT_ORDER.length };

/* ---------- 学到哪了 ---------- */
/**
 * 一样东西学到哪了。两个数要一起写，条画成两截（深的 known，浅的到 seen），不能只写「已掌握」：
 * 掌握要隔 21 天以上才用再考，从头学的词最快第十三天、回回都答对的第十八天才算，头一个多星期怎么练都是 0；学满以后又总有几十个忘了在重学，到不了 2000，答对七成五的人停在一千四五。
 * seen 天天在涨，答错了不掉，学完就满：掉的只是深浅。known 是现在真记得住的，照实报，不改成「掌握过」。
 */
export interface Bar { /** 已掌握，现在的 */ known: number; /** 学习中 */ learning: number; /** 学过的，known、learning 和「不再复习」的都在里面 */ seen: number; all: number }
const barOf = (mem: MemBox, prefix: string, all: number): Bar => { const { learning, mastered } = count(mem, prefix); return { known: mastered, learning, seen: Object.keys(mem.items).filter((id) => id.startsWith(prefix)).length, all }; };
/** 单词 */
export const wordsOf = (mem: MemBox): Bar => barOf(mem, 'w:', ALL.words);
/** 200 句。他自己收来的不在里面 */
export const linesOf = (mem: MemBox): Bar => barOf(mem, 's:', ALL.lines);
/**
 * 会办几件事。known 只认 learn.done：没听过的五句，只放一遍、原速、机器判，对了四句；有人问话的事，还要先有六成的问在三个不同的日子都答对过。没听过的也应付得了，才叫会办；也就是地方页上开着花的那几件，两边的数一样。
 * 别的都配不上：听完一段（clips）是来过；答对过（cards）、一问开了花（blooms）是会这一问，不是会这件事；星（awards）是一个地方的，二星三星只有便利店有。
 * learning 是碰过还没会办的：听完过一段，只有题的答过一道。过了不收回，所以这一行只涨不掉
 */
export function thingsOf(learn: Learn): Bar {
  const quiz = new Set(Object.keys(learn.bank).map(unitOf)), met = (u: string) => { const clips = allOf(u); return clips.length ? clips.some((id) => learn.clips[id]?.heard) : quiz.has(u); };
  const known = UNIT_ORDER.filter((u) => learn.done[u]).length, learning = UNIT_ORDER.filter((u) => !learn.done[u] && met(u)).length;
  return { known, learning, seen: known + learning, all: ALL.things };
}

/* ---------- 今天练了什么 ---------- */
export interface Did { /** 新学的 */ fresh: number; /** 复习的 */ again: number; /** 头一回见就认识的（点「认识」，考一题也对了），不算新学 */ knew: number }
export interface Today {
  /** 听完的几段，最近听的在前。一段听几遍算一段 */
  clips: string[];
  words: Did;
  /** 200 句和他自己收来的。收来的本来就见过，都算复习，跟「今天要复习 5 个句子」是同一个算法 */
  lines: Did;
  /** 聊完了的话题 */
  topics: string[];
  /** 今天一秒没练，上面几样也都没有。练一练、听后回答、和文桑聊只记了时间：上面是空的，也不能说今天没练 */
  none: boolean;
}
/** 今天考过它：学过还没考的、搬家搬来的不算 */
const met = (m: Mem, day: number) => m.tries.at(-1)?.day === day;
function did(mem: MemBox, day: number, on: (id: string) => boolean): Did {
  const n: Did = { fresh: 0, again: 0, knew: 0 };
  for (const [id, m] of Object.entries(mem.items)) if (on(id) && met(m, day)) n[m.from !== day || !/^[ws]:/.test(id) ? 'again' : m.easy ? 'knew' : 'fresh']++;
  return n;
}
/** secs 今天练了几秒 */
export function todayOf({ learn, mem, base }: { learn: Learn; mem: MemBox; base: Base }, day: number, secs: number): Today {
  const isWord = (id: string) => id.startsWith('w:'), words = did(mem, day, isWord), lines = did(mem, day, (id) => !isWord(id));
  const clips = Object.entries(learn.clips).filter(([id, c]) => c.heard && dayNo(c.at) === day && headOf(id)).sort(([, a], [, b]) => b.at - a.at).map(([id]) => id), topics = Object.keys(base.topics).filter((id) => base.topics[id] === day);
  return { clips, words, lines, topics, none: !(secs > 0) && !clips.length && !topics.length && [words, lines].every((d) => !(d.fresh + d.again + d.knew)) };
}

/* ---------- 今天要复习几个 ---------- */
/** 一个词、一句话答一回几秒 */
const SECS = { word: 5, line: 12 };
/** 答对几成：先当八成五（memory/sim.test.ts 也用它），当他已经答过二十回；他自己答得越多越照他的。只看最近三十天的复习 */
const RIGHT = 0.85, PRIOR = 20, LATELY = 30;
function missRate(mem: MemBox, day: number): number {
  let n = PRIOR, miss = PRIOR * (1 - RIGHT);
  for (const m of Object.values(mem.items)) for (const t of m.tries) if (t.day > day - LATELY && t.day > m.from) { n++; if (t.g === 1) miss++; }
  return miss / n;
}
/** 内容读到以后数出来的：出不了题的几句去掉了。只往少里改，比封顶的多的不认，所以给不给都不会超过一百 */
export interface Got { words?: number; lines?: number }
export interface Due {
  /** 今天还要复习几个，封过顶的（cap.ts 的 todays）。他自己收来的算在 lines 里 */
  words: number; lines: number;
  /** 也到了日子，排到后面几天的，一共几个 */
  later: number;
  /** 大约几分钟，答错了重来的也算。一个都没有是 0，有就至少 1 */
  mins: number;
  /** due 有要复习的 ／ done 今天复习过，做完了 ／ none 有学过的，今天没有到日子的 ／ empty 一个单词、一句话都没学过，也没收来的 */
  state: 'due' | 'done' | 'none' | 'empty';
  /** 往后最早的哪天来：离今天几天。都不再来了是 null */
  next: number | null;
}
export function dueOf(learn: Mine, mem: MemBox, day: number, got: Got = {}): Due {
  const t = todays(learn, mem, day), words = Math.min(t.words.length, got.words ?? Infinity), lines = Math.min(t.lines.length + t.own, got.lines ?? Infinity), n = words + lines, next = nextOf(learn, mem, day, t.later);
  // 答错的这一组里再来，直到对：头一回错了几成，后面就多几回
  const secs = (words * SECS.word + lines * SECS.line) * (1 + missRate(mem, day) / RIGHT);
  return { words, lines, later: t.later, mins: n ? Math.max(1, Math.round(secs / 60)) : 0, state: n ? 'due' : t.did ? 'done' : next !== null || Object.keys(mem.items).length ? 'none' : 'empty', next };
}
