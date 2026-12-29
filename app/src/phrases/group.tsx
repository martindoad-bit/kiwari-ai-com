// 【系统：页·句子】学新句子的一组：看哪几句、什么时候考、学到一半停在哪。先读 docs/系统.md。
/**
 * 没有画面，可是 .ts 归【句子】，所以写成 .tsx。今天学哪几句、怎么问，都问【句子】；这里只管一组走到哪了。
 * 一组：一句一句看完，再考，每句两样。考过一回的马上记进学习记录，就不再是新的了。所以停在哪都算数：没考到的，下次还是新的。
 */
import { learn, learned, news, type Phrases, type Q } from '.';
import type { MemBox } from '../store';

/** 看几句考一回。五句十道题，一分多钟 */
export const FEW = 5;
/** 学够了还想学，一份几句：照他每天的，最多十句 */
export const extraOf = (box: MemBox): number => Math.min(10, box.set.lines || FEW);
/** 只在一组里找新的。没写哪一组、没有这一组，就是全部 */
export const scopeOf = (all: Phrases, from?: string): Phrases => { const g = from === undefined ? undefined : all.groups.find((x) => x.id === from); return g ? { ...all, groups: [g] } : all; };
/** 一句都没学过的，照先后。跟每天几句没关系 */
export const unseen = (box: MemBox, all: Phrases, day: number): string[] => news(box, all, day, Infinity);

export interface Group {
  /** 哪天的，dayNo。过了夜就不接了：没考过的，今天还会从头出 */
  day: number;
  /** 今天学到第几句算够 */
  goal: number;
  ids: string[];
  /** 看过几句。看完了就考 */
  at: number;
  /** 考过的，s:1-03/mean */
  asked: string[];
  seed: string;
  /** 他从哪一组点进来的，新的只从那一组里出 */
  from?: string;
}
/** 开一组。goal 到了还来的，是他自己要再学：再给一组，goal 跟着往后挪。那一组学完了，照先后往下。全学过了，是 null。六句分成三句三句：一句话连着问两回，不像样 */
export function open(box: MemBox, all: Phrases, day: number, goal: number, from?: string): Group | null {
  const mine = unseen(box, scopeOf(all, from), day), have = mine.length ? mine : unseen(box, all, day), did = learned(box, day), n = Math.min(have.length, goal > did ? goal - did : FEW); if (!n) return null;
  return { day, goal: Math.max(goal, did + n), ids: have.slice(0, n === FEW + 1 ? 3 : Math.min(n, FEW)), at: 0, asked: [], seed: Math.random().toString(36).slice(2), ...(from !== undefined && mine.length ? { from } : {}) };
}
interface Asked { id: string; k: string }
const nameOf = (q: Asked) => `${q.id}/${q.k}`;
/** 要考的，考过的不再来 */
export const questions = (g: Group, all: Phrases): Q[] => learn(g.ids, all, g.seed).filter((q) => !g.asked.includes(nameOf(q)));
export const answered = (g: Group, q: Asked): Group => (g.asked.includes(nameOf(q)) ? g : { ...g, asked: [...g.asked, nameOf(q)] });
/**
 * 还有几句没学。考过一回才算学过，看过、还没考的还在里头：首页、句子页、学新句子，三处一个数（跟【页·单词】一样）。
 * more：今天的份额学完了，这几句是他自己加学的。加学的不算今天的，不写「今天还剩几个」
 */
export function restOf(goal: number, box: MemBox, all: Phrases, day: number): { n: number; more: boolean } {
  const fresh = news(box, all, day).length; return fresh ? { n: fresh, more: false } : { n: Math.max(0, Math.min(goal - learned(box, day), unseen(box, all, day).length)), more: true };
}

/* ---------- 学到一半 ---------- */
/** 只是翻到哪了，不是学习记录：没了，也只是没考的几句再看一遍。所以自己一个键，不进备份 */
const KEY = 'kiwari.lines.on';
const isList = (x: unknown): x is string[] => Array.isArray(x) && x.every((y) => typeof y === 'string');
const isN = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const fine = (x: unknown): x is Group => { const g = x as Group | null; return !!g && typeof g === 'object' && [g.day, g.goal, g.at].every(isN) && isList(g.ids) && isList(g.asked) && typeof g.seed === 'string' && (g.from === undefined || typeof g.from === 'string'); };
const read = (day: number): Group | null => { try { const g: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return fine(g) && g.day === day ? g : null; } catch { return null; } };
/** 每走一步记一次。一句都没看过的也记：加学到第几句（goal），隔着一组也接得上 */
export const leave = (g: Group): void => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* 存不进去，下次从头看 */ } };
/** 这一组考完了：只留下学到第几句算够 */
export const finish = (g: Group): void => leave({ ...g, ids: [], asked: [], at: 0 });
/** 上次停在哪，看过几句的。过了夜、都考完了、记录清空过、在别处学过了的，不算；这回点的是别的一组，也不算 */
export function resume(box: MemBox, all: Phrases, day: number, from?: string): Group | null {
  const g = read(day); if (!g?.at || !g.ids.length || (from !== undefined && g.from !== from)) return null;
  const { ids, asked } = g, done = new Set(asked.map((x) => x.slice(0, x.lastIndexOf('/'))));
  return ids.every((id) => Object.hasOwn(all.lines, id) && (box.items[id] ? box.items[id].from === day && done.has(id) : !done.has(id))) ? g : null;
}
/** 今天的学完了，还想学：上回加学的没学完，是剩下的几句；不然是新的一份。从一组里点进来的（from），最多到那一组学完。goal 是学到第几句 */
export function extraFor(box: MemBox, all: Phrases, day: number, from?: string): { goal: number; n: number } {
  const was = read(day)?.goal ?? 0, did = learned(box, day), n = Math.min(was > did && was > box.set.lines ? was - did : extraOf(box), unseen(box, scopeOf(all, from), day).length); return { goal: did + n, n };
}
