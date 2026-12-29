// 【系统：页·单词】学新词的一组：看哪几个、什么时候考、学到一半停在哪。先读 docs/系统.md。
/**
 * 没有画面，可是 .ts 归【单词】，所以写成 .tsx。今天学哪几个、怎么问，都问【单词】；这里只管一组走到哪了。
 * 一组：一个一个看，说「不认识」的攒够几个就考；说「认识」的当场考过，不在这几个里面。
 * 考过一回的词马上记进学习记录，就不再是新词了。所以停在哪都算数：没考到的，下次还是新词。
 */
import { ask, keyOf, learned, lesson, news, type Ask, type Q, type Vocab, type Word } from '.';
import type { MemBox } from '../store';

/** 看几个考一回。三种问法各一回，五个就是十五道，一分多钟 */
export const FEW = 5;
/** 认识的多，攒不够几个的：翻过这么多张，有几个考几个。隔太久，头一个就忘了 */
export const LONG = 10;
/** 学够了还想学，一份几个：照他每天的，最多十个 */
export const extraOf = (box: MemBox): number => Math.min(10, box.set.words || 10);

export interface Group {
  /** 哪天的，dayNo。过了夜就不接了：没考过的词今天还会从头出 */
  day: number;
  /** 今天学到第几个算够 */
  goal: number;
  /** 这一组要几个 */
  want: number;
  /** 不认识的，等着考的 */
  ids: string[];
  /** 翻过几张 */
  seen: number;
  /** 开始考了 */
  quiz?: true;
  /** 考过的，w:会社/ear */
  asked: string[];
  seed: string;
}

/** 一个都没学过的，照先后。跟每天几个没关系 */
export const unseen = (box: MemBox, all: Vocab, day: number): string[] => news(box, all, day, Infinity);
/** 开一组。goal 到了还来的，是他自己要再学：再给一组，goal 跟着往后挪。没有没学过的了，给 null。不留一个的尾巴：一个词连着问三回，不像样 */
export function open(box: MemBox, all: Vocab, day: number, goal: number): Group | null {
  const have = unseen(box, all, day).length, did = learned(box, day), n = Math.min(have, goal > did ? goal - did : FEW);
  return n ? { day, goal: Math.max(goal, did + n), want: n <= FEW + 1 ? n : FEW, ids: [], seen: 0, asked: [], seed: Math.random().toString(36).slice(2) } : null;
}
/** 下一张。攒够了，或者没有了，是 null：该考了 */
export function nextWord(g: Group, box: MemBox, all: Vocab, day: number): Word | null {
  if (g.quiz || g.ids.length >= g.want || (g.ids.length && g.seen >= LONG)) return null;
  const id = unseen(box, all, day).find((x) => !g.ids.includes(x)); return id === undefined ? null : all.words[id];
}
interface Asked { id: string; k: string }
const nameOf = (q: Asked) => `${q.id}/${q.k}`;
/** 要考的，考过的不再来 */
export const questions = (g: Group, all: Vocab, o: Omit<Ask, 'way'>): Q[] => lesson(g.ids, all, g.seed, o).filter((q) => !g.asked.includes(nameOf(q)));
export const answered = (g: Group, q: Asked): Group => (g.asked.includes(nameOf(q)) ? g : { ...g, asked: [...g.asked, nameOf(q)] });
/** 开考时定下的那几道都考过了。中途点了「不方便出声」，能问的会变，所以照当时的数，不重算 */
export const allAsked = (g: Group, qs: Asked[]): boolean => qs.every((q) => g.asked.includes(nameOf(q)));
/** 还有几个词没考完，一样都没剩的不算。跟接着考的时候顶上写的「还剩几个」是一个数 */
export const waiting = (g: Group, all: Vocab, o: Omit<Ask, 'way'>): number => new Set(questions(g, all, o).map((q) => q.id)).size;
/** 开考之前，今天已经错过一回的：说「认识」却选错的，上半截考错了、中途走开又回来的。后面都答对了，做完那页也列进「需要再练」 */
export const missedOf = (g: Group, box: MemBox, day: number): string[] => g.ids.map(keyOf).filter((k) => { const t = box.items[k]?.tries.at(-1); return t?.day === day && t.g === 1; });
/** 说「认识」的当场考一题：听音选意思，出不了声的换别的问法 */
export const check = (w: Word, all: Vocab, box: MemBox, seed: string, o: Omit<Ask, 'way'>): Q | null => ask(w.id, all, box, seed, { ...o, way: 'ear' });
/**
 * 还有几个没学。考过一回才算学过，看过、还没考的还在里头：首页、单词页、学新词，三处一个数。
 * more：今天的份额学完了，这几个是他自己加学的。加学的不算今天的，不写「今天还有几个新词」
 */
export function restOf(goal: number, box: MemBox, all: Vocab, day: number): { n: number; more: boolean } {
  const fresh = news(box, all, day).length; return fresh ? { n: fresh, more: false } : { n: Math.max(0, Math.min(goal - learned(box, day), unseen(box, all, day).length)), more: true };
}

/* ---------- 学到一半 ---------- */
/** 只是翻到哪了，不是学习记录：没了，也只是没考的几个词再看一遍。所以自己一个键，不进备份 */
const KEY = 'kiwari.words.on';
const isList = (x: unknown): x is string[] => Array.isArray(x) && x.every((y) => typeof y === 'string');
const isN = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const fine = (x: unknown): x is Group => { const g = x as Group | null; return !!g && typeof g === 'object' && [g.day, g.goal, g.want, g.seen].every(isN) && isList(g.ids) && isList(g.asked) && typeof g.seed === 'string' && (g.quiz === undefined || g.quiz === true); };
const read = (day: number): Group | null => { try { const g: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return fine(g) && g.day === day ? g : null; } catch { return null; } };
/** 每走一步记一次。一个都没攒下的也记：加学到第几个（goal），隔着一组也接得上 */
export const leave = (g: Group): void => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* 存不进去，下次从头看 */ } };
/** 这一组考完了：只留下学到第几个算够 */
export const finish = (g: Group): void => leave({ ...g, ids: [], asked: [], seen: 0, quiz: undefined });
/** 上次停在哪，手上攒着词的。过了夜、都考完了、记录清空过、在别处学过了的，不算 */
export function resume(box: MemBox, all: Vocab, day: number): Group | null {
  const g = read(day); if (!g?.ids.length) return null;
  const at = (id: string) => box.items[keyOf(id)], asked = new Set(g.asked.map((x) => x.slice(0, x.lastIndexOf('/'))));
  return g.ids.every((id) => Object.hasOwn(all.words, id) && (at(id) ? at(id).from === day : !asked.has(keyOf(id)))) ? g : null;
}
/** 今天的学完了，还想学：上回加学的没学完，是剩下的几个；不然是新的一份。goal 是学到第几个 */
export function extraFor(box: MemBox, all: Vocab, day: number): { goal: number; n: number } {
  const was = read(day)?.goal ?? 0, did = learned(box, day), goal = was > did && was > box.set.words ? was : did + extraOf(box); return { goal, n: Math.min(goal - did, unseen(box, all, day).length) };
}
