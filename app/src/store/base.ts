// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 底子：词、小节、说三句学到哪了。自己一个键（kiwari.base），不在学习记录里。
 * 这里不读、不写 kiwari.17 那三份，也不认识 Learn。旧版不认识这个键，读不到也弄不丢：程序退回去再升上来，都还在。
 * 只管存取。过几关、哪天再来、算不算听得出，是 src/review/words.ts 算的。
 * 读坏了当空的；存不进去照样能用，只是关掉就没了。读写的办法跟 awards.ts 一样；改动是一个个函数，别处先写过的话，照 index.ts 那样在它的上面重做一遍。
 * 格式只加字段。非改不可就换一个键，别在这个键上改：旧版读不懂会当空的，再答一个词就把新的盖掉了。
 */
import { useSyncExternalStore } from 'react';

/** 一样东西的一条线：过了几关、第几天再来（dayNo）、哪几天头一回答对没对（旧的在前，留最近 12 次） */
export interface Lane { step: number; due: number; tried: { day: number; ok: boolean }[] }
/** 一个词 */
export interface WordMark { /** 筛的时候说的：yes 认识，no 不认识，第几天 */ sift?: { yes: boolean; day: number }; /** 听 */ ear?: Lane; /** 说 */ say?: Lane; /** 不再复习 */ off?: true }
/** 学到一半的一节 */
interface Doing { lesson: string; at: number }
export interface Base { /** 键是词的编号（course.ts 的 CourseWord.id） */ words: Record<string, WordMark>; /** 小节的「换着说」：'1-03/2' */ says: Record<string, Lane>; /** 哪天头一回学完 */ lessons: Record<string, number>; /** 说过三句的话题，最近哪天 */ topics: Record<string, number>; /** 最近一次在课程里做事（学课、挑词、词汇复习）的时刻，毫秒 */ at?: number; /** 正学到一半的那一节，at 是最近学它的时刻，毫秒。学完就没有 */ on?: Doing }

const KEY = 'kiwari.base';
/** 一条线上留最近几次 */
const KEEP = 12;
const empty = (): Base => ({ words: {}, says: {}, lessons: {}, topics: {} });

/* ---------- 读写 ---------- */
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const nat = (x: unknown) => (isNum(x) ? Math.max(0, Math.floor(x)) : 0);
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

/* 下面几个检查存着的：坏的字段补上，坏的条目扔掉。不认识的字段原样留着：以后的版本加的，退回这一版也不丢 */
/** 一张表，一条一条看 */
const each = <T,>(x: unknown, f: (v: unknown) => T | null): Record<string, T> => (isObj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]): [string, T][] => { const y = f(v); return y === null ? [] : [[k, y]]; })) : {});
const day = (x: unknown): number | null => (isNum(x) ? x : null);
/** 几关封顶这里不管，那是 review/words.ts 定的 */
const lane = (x: unknown): Lane | null => (isObj(x) ? { ...x, step: nat(x.step), due: nat(x.due), tried: (Array.isArray(x.tried) ? x.tried : []).flatMap((t: unknown) => (isObj(t) && isNum(t.day) ? [{ ...t, day: t.day, ok: t.ok === true }] : [])).slice(-KEEP) } : null);
function word(x: unknown): WordMark | null {
  if (!isObj(x)) return null;
  const { sift: s, ear, say, off, ...rest } = x, a = lane(ear), b = lane(say);
  const w: WordMark = { ...rest, ...(isObj(s) && typeof s.yes === 'boolean' && isNum(s.day) ? { sift: { ...s, yes: s.yes, day: s.day } } : {}), ...(a ? { ear: a } : {}), ...(b ? { say: b } : {}), ...(off === true ? { off } : {}) };
  return Object.keys(w).length ? w : null;
}
/** 时刻，毫秒：不是正数就是坏的 */
const isAt = (x: unknown): x is number => isNum(x) && x > 0;
const doing = (x: unknown): Doing | null => (isObj(x) && typeof x.lesson === 'string' && x.lesson && isAt(x.at) ? { ...x, lesson: x.lesson, at: x.at } : null);
/** 检查一份（存着的、备份里的）。不是一份记录，是 null。只给 store/index.ts 读备份用 */
export function fixBase(x: unknown): Base | null {
  if (!isObj(x)) return null;
  const { at, on, ...rest } = x, d = doing(on);
  return { ...rest, words: each(x.words, word), says: each(x.says, lane), lessons: each(x.lessons, day), topics: each(x.topics, day), ...(isAt(at) ? { at } : {}), ...(d ? { on: d } : {}) };
}
/** 存成什么样 */
const pack = (b: Base) => JSON.stringify({ v: 1, got: b });
/** 没有、读不懂是 null */
const open = (s: string | null): Base | null => { const x = parse(s); return isObj(x) ? fixBase(x.got) : null; };

/* ---------- 两份合起来：走得远的留下。什么都没变，还是 mine 那个对象 ---------- */
const join = <T,>(mine: Record<string, T>, other: Record<string, T>, pick: (a: T, b: T) => T): Record<string, T> => {
  const more = Object.entries(other).flatMap(([k, b]): [string, T][] => { if (!Object.hasOwn(mine, k)) return [[k, b]]; const c = pick(mine[k], b); return c === mine[k] ? [] : [[k, c]]; });
  return more.length ? { ...mine, ...Object.fromEntries(more) } : mine;
};
const lately = (l: Lane) => l.tried[l.tried.length - 1]?.day ?? 0;
/** 整条留，不拆开拼：过的关多的；一样多，最近答过的；再一样，用 a */
const far = (a: Lane, b: Lane): Lane => (b.step > a.step || (b.step === a.step && lately(b) > lately(a)) ? b : a);
const either = (a?: Lane, b?: Lane) => (a && b ? far(a, b) : a ?? b);
/** 听、说各比各的；筛的用后说的那回；哪边点过「不再复习」都算 */
function joinWord(a: WordMark, b: WordMark): WordMark {
  const sift = b.sift && (!a.sift || b.sift.day > a.sift.day) ? b.sift : a.sift, ear = either(a.ear, b.ear), say = either(a.say, b.say);
  const c: WordMark = { ...b, ...a, ...(sift ? { sift } : {}), ...(ear ? { ear } : {}), ...(say ? { say } : {}) };
  return c.sift === a.sift && c.ear === a.ear && c.say === a.say && Object.keys(c).length === Object.keys(a).length ? a : c;
}
/** 小节记的是头一回，用早的；话题、做事的时刻记的是最近一回，用晚的。学到一半的：哪边学完过的都不算，剩下的用晚的，一样晚用 a */
function merge(a: Base, b: Base): Base {
  const { at: _at, on: _on, ...rest } = { ...b, ...a }, lessons = join(a.lessons, b.lessons, Math.min), at = Math.max(a.at ?? 0, b.at ?? 0);
  const on = [a.on, b.on].reduce((x, y) => (y && !Object.hasOwn(lessons, y.lesson) && (!x || y.at > x.at) ? y : x), undefined);
  const c: Base = { ...rest, words: join(a.words, b.words, joinWord), says: join(a.says, b.says, far), lessons, topics: join(a.topics, b.topics, Math.max), ...(at ? { at } : {}), ...(on ? { on } : {}) };
  return c.on === a.on && (Object.keys(c) as (keyof Base)[]).every((k) => c[k] === a[k]) ? a : c;
}
/** 什么都没有：四张表都是空的，也没有别的（时刻、学到一半的、不认识的） */
const none = (b: Base) => Object.keys(b).length === 4 && [b.words, b.says, b.lessons, b.topics].every((x) => !Object.keys(x).length);

const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
/** 上次看到的那一份 */
let raw = read(KEY);
let state: Base = open(raw) ?? empty();
/** 还没存进去的改动。别的标签页先写了的话，在它的上面重做一遍 */
let pending: ((b: Base) => Base)[] = [];

/** 没存进去的再写一次。存不进去就留着，下次再试 */
function flush() {
  if (!pending.length) return;
  if (write(KEY, pack(state))) { pending = []; raw = read(KEY); }
}
/** 看看别处写过没有：写过就用它的，再补上这边还没存进去的 */
function look(cleared = false) {
  const now = read(KEY);
  if (now === raw) return;
  raw = now;
  const disk = open(now);
  // 没了、读不懂了：别处清掉的才算；不然是这台设备读不出来、被写乱了，别把眼前的也弄没
  if (!disk && !(cleared && now === null)) return;
  state = pending.reduce((b, f) => f(b), disk ?? empty());
  tell();
}
/** 要关了、切走了：上次没存进去的再试一次 */
const retry = () => { if (!pending.length) return; look(); flush(); };
if (typeof window !== 'undefined') {
  // 别的标签页答了词、清空了
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) look(true); });
  addEventListener('pagehide', retry);
  // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') retry(); else look(); });
}

export const getBase = (): Base => state;
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useBase = (): Base => useSyncExternalStore(sub, getBase);
/** 改一样，马上写。f 是纯函数，给回一份新的；给回原来那份就是没改，连存储都不写。别的标签页先写过，f 会在它的上面再做一遍 */
export const updateBase = (f: (b: Base) => Base): void => {
  // 别的标签页刚写过，通知还没到：先看一眼，别盖掉
  look();
  const next = f(state);
  if (next === state) return;
  state = next; pending.push(f);
  flush(); tell();
};

/* ---------- 备份、清空：只给 store/index.ts 用 ---------- */
/** 备份里的还原进来：跟手上的合起来，走得远的留下 */
export const joinBase = (other: Base): void => updateBase((b) => merge(b, other));
/** 「清空全部记录」时一起清。写一份空的，别的标签页看得出是清掉了；本来就没有这个键，就不写 */
export const clearBase = (): void => {
  const had = !none(state);
  if (had) state = empty();
  pending = [];
  if (read(KEY) !== null) { if (!write(KEY, pack(state))) write(KEY, null); raw = read(KEY); }
  if (had) tell();
};
