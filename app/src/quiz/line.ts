// 【系统：答题】
/** 一组怎么排队：答过的走开，错了的隔几题换个问法再来。纯函数，测试在 line.test.ts */
import { shape } from './judge';
import { GROUP, type Grade, type Q } from './types';

/** 错了的，中间隔几题再来 */
export const APART = 3;
/** 一道题在一组里最多问几回，头一回也算 */
export const TIMES = 3;

export interface Slot { /** 这一组的第几样，从 0 起 */ no: number; /** 第几回问，从 1 起 */ nth: number; q: Q }
/** 一道题头一回答的：报上去的、最后数的都是它。days 是答完那时候算的，同一个词后面几样答得更差，会提前 */
export interface Log { no: number; q: Q; g: Grade; days: number }
export interface Round { /** 还要答的，头一个就是手上这道 */ line: Slot[]; count: number; log: Log[] }

export function deal(qs: Q[], quiet: boolean): Round {
  const line = qs.slice(0, GROUP).flatMap((q, no): Slot[] => (shape(q, quiet) ? [{ no, nth: 1, q }] : []));
  return { line, count: line.length, log: [] };
}
/** 还剩几个：一个词、一句话算一个，跟做完那页（tally）一个数法。学新的时候一个词问三样，三样都答完了才减；错了的还要再来，不减 */
export const left = (r: Round): number => new Set(r.line.map((s) => s.q.id)).size;
/** 走完了几成，照题算：同一个词答完一样，那条线也往前走一点 */
export const past = (r: Round): number => r.count - new Set(r.line.map((s) => s.no)).size;
/**
 * 手上这道打了 g 分，哪天再来定了没有。同一个词后面还有别的样要问的，没定：后面答得更差会提前（裁决 138），先写了「3 天后」，过一会儿又变「明天」。
 * 这个词今天错过一回的，不会更早了，定了
 */
export function fixed(r: Round, g: Grade): boolean {
  const [now, ...rest] = r.line; if (!now || g === 1) return true;
  return r.log.some((l) => l.q.id === now.q.id && l.g === 1) || !rest.some((s) => s.nth === 1 && s.q.id === now.q.id);
}
/** 答错了，这一组里还会不会再问 */
export const returns = (s: Slot): boolean => s.nth < TIMES;

/** 手上这道答完了，往下走 */
export function step(r: Round, g: Grade, days: number, again: (q: Q) => Q, quiet: boolean): Round {
  const [now, ...rest] = r.line; if (!now) return r;
  const log = now.nth === 1 ? [...r.log, { no: now.no, q: now.q, g, days }] : r.log;
  if (g > 1 || !returns(now)) return { ...r, line: rest, log };
  // 换出来的问法出不了，就还用原来的
  const other = again(now.q), next: Slot = { no: now.no, nth: now.nth + 1, q: shape(other, quiet) ? other : now.q };
  // 示范都听过了才点「不方便出声」的，又改不成拼的、选的：不再来了
  if (!shape(next.q, quiet)) return { ...r, line: rest, log };
  return { ...r, line: [...rest.slice(0, APART), next, ...rest.slice(APART)], log };
}
/** 点了「不方便出声」：改不成拼的、选的几道拿掉。一回都没答过的，这一组就当没有它。keep：手上这道答案已经出来了，留着让他判完 */
export function hush(r: Round, keep = false): Round {
  const out = r.line.filter((s, i) => !(keep && !i) && !shape(s.q, true)), line = r.line.filter((s) => !out.includes(s)), gone = out.filter((s) => s.nth === 1);
  return { ...r, line, count: r.count - gone.length };
}
/**
 * 做完怎么数：一样东西算一个。学新的时候，一组里同一个词要问好几样，单子上只出一次：最差的那回说了算，哪天再来拿最早的。
 * 跟记下来的对得上：头一回学的那天，几样里最差的一回算数（裁决 138，src/memory/index.ts）
 * missed：这一组开始之前，今天已经错过一回的（types.ts 的 RunProps）。后面都答对了，也算没答对
 */
export function tally(log: Log[], missed: readonly string[] = []): Log[] {
  const by = new Map<string, Log>();
  for (const l of log) { const was = by.get(l.q.id); by.set(l.q.id, was ? { ...was, g: Math.min(was.g, l.g) as Grade, days: Math.min(was.days, l.days) } : l); }
  return [...by.values()].map((l) => (missed.includes(l.q.id) ? { ...l, g: 1 } : l));
}
