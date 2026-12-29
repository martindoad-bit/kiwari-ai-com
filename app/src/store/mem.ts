// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 单词和句子记到哪了。自己一个键（kiwari.mem），不在学习记录里；怎么存看 box.ts。
 * 编号：w:会社 单词，s:1-03 句子，l:1.1-01/2 他自己收来的，n:… 手动添加的。
 * 只管存取。哪天再来、算不算掌握，是 src/memory/ 算的。
 * 格式只加字段。非改不可就换一个键，别在这个键上改：旧版读不懂会当空的，再答一个就把新的盖掉了。
 */
import { box, both, each, isNum, isObj, order, text, tries } from './box';

/** 1 不会、2 模糊、3 会、4 太简单 */
export type Grade = 1 | 2 | 3 | 4;
export interface Try { day: number; g: Grade; /** 哪种问法 */ k: string }
/** 一样东西。s 稳定度（天）、d 难度，都是 FSRS 的；due、last、from 是 dayNo：哪天再来、最近哪天答的、哪天开始学的 */
export interface Mem { s: number; d: number; due: number; last: number; from: number; /** 答过几次 */ n: number; /** 最近 12 次，旧的在前 */ tries: Try[]; /** 学的时候就认识 */ easy?: true; /** 不再复习 */ off?: true }
export interface MemBox { items: Record<string, Mem>; /** 每天几个新的；正在学哪一本 */ set: { words: number; lines: number; book?: string } }

const KEEP = 12, WORDS = 10, LINES = 5;
const empty = (): MemBox => ({ items: {}, set: { words: WORDS, lines: LINES } });

/* 检查存着的：坏的字段补上，坏的条目扔掉。不认识的字段原样留着：以后的版本加的，退回这一版也不丢 */
const count = (x: unknown, d: number) => (isNum(x) && x >= 0 ? Math.floor(x) : d);
const tried = (x: unknown): Try[] => (isObj(x) && isNum(x.day) && (x.g === 1 || x.g === 2 || x.g === 3 || x.g === 4) ? [{ ...x, day: x.day, g: x.g, k: typeof x.k === 'string' ? x.k : '' }] : []);
function item(x: unknown): Mem | null {
  if (!isObj(x)) return null;
  const { easy, off, ...rest } = x, ts = (Array.isArray(x.tries) ? x.tries : []).flatMap(tried).slice(-KEEP);
  const last = [x.last, ts.at(-1)?.day, x.due].find(isNum), due = isNum(x.due) ? x.due : last;
  // 哪天答的、哪天再来，都说不出：当没学过
  if (last === undefined || due === undefined) return null;
  // 稳定度坏了照隔了几天补：记得住九成的那个天数，就是它；难度坏了用中间的
  return { ...rest, s: isNum(x.s) && x.s >= 0 ? x.s : Math.max(1, due - last), d: isNum(x.d) && x.d >= 0 ? x.d : 5, due, last, from: isNum(x.from) ? x.from : ts[0]?.day ?? last, n: Math.max(count(x.n, 0), ts.length), tries: ts, ...(easy === true ? { easy } : {}), ...(off === true ? { off } : {}) };
}
/** 检查一份（存着的、备份里的、别的设备来的）。不是一份记录，是 null */
export function fixMem(x: unknown): MemBox | null {
  if (!isObj(x)) return null;
  const { book, ...set } = isObj(x.set) ? x.set : {};
  return { ...x, items: each(x.items, item), set: { ...set, words: count(set.words, WORDS), lines: count(set.lines, LINES), ...(typeof book === 'string' && book ? { book } : {}) } };
}

/* ---------- 两份合成一份 ---------- */
/** 同一样，两边都答过：排到哪天，听后答的那边；同一天答的，听早来的那边。答的几次并起来；哪边点过「不再复习」都算 */
function join(a: Mem, b: Mem): Mem {
  const [x, y] = order(a, b, a.last - b.last || b.due - a.due || b.s - a.s), ts = tries(x.tries, y.tries, KEEP), from = [x.from, y.from].filter((d) => d > 0);
  return { ...y, ...x, from: from.length ? Math.min(...from) : x.from, n: Math.max(x.n, y.n, ts.length), tries: ts };
}
/** 两台设备各用了几天的两份：交换 a、b 结果一样，谁也不丢。每天几个、哪一本，听最近用过的那台；它一样都没动过，就用另一台的 */
export function joinMem(a: MemBox, b: MemBox): MemBox {
  const last = (m: MemBox) => Object.values(m.items).reduce((n, i) => Math.max(n, i.last), 0), n = last(a) - last(b), [x, y] = order(a, b, n), [p, q] = order(a.set, b.set, n);
  return { ...y, ...x, items: both(x.items, y.items, join), set: text(p) === text(empty().set) ? q : p };
}

export const { get: getMem, use: useMem, update: updateMem, clear: clearMem } = box('kiwari.mem', fixMem, empty);
