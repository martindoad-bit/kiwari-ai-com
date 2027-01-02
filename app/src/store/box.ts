// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 自己占一个键的记录怎么存：mem.ts（kiwari.mem）、time.ts（kiwari.time）、forms.ts（kiwari.forms）共用。读写、读坏了、别的标签页写过、存不进去，都照 base.ts 的办法。
 * 不读、不写 kiwari.17 那三份，也不认识 Learn。旧版不认识这些键，读不到也弄不丢：程序退回去再升上来，都还在。
 * 比 base.ts 多一样：存着的读不懂，盖掉它之前另留一份（键后面加 .broken）。
 * 下半截是两份记录合成一份要用的几样，join.ts 也用。
 */
import { useSyncExternalStore } from 'react';

export type Obj = Record<string, unknown>;
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
export const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** 一张表，一条一条看；坏的条目（null）扔掉 */
export const each = <T,>(x: unknown, f: (v: unknown, k: string) => T | null): Record<string, T> => (isObj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]): [string, T][] => { const y = f(v, k); return y === null ? [] : [[k, y]]; })) : {});

/* ---------- 读写 ---------- */
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export interface Box<T> { get: () => T; use: () => T; /** 改一样，马上写。f 是纯函数；给回原来那份就是没改，连存储都不写。别的标签页先写过，f 会在它的上面再做一遍 */ update: (f: (b: T) => T) => void; /** 「清空全部记录」时用 */ clear: () => void }
/** fix 检查一份：坏的补上、扔掉，不是一份记录是 null。empty 给一份空的 */
export function box<T extends object>(key: string, fix: (x: unknown) => T | null, empty: () => T): Box<T> {
  const BROKEN = `${key}.broken`, subs = new Set<() => void>(), tell = () => subs.forEach((f) => f());
  const pack = (b: T) => JSON.stringify({ v: 1, got: b }), open = (s: string | null): T | null => { const x = parse(s); return isObj(x) ? fix(x.got) : null; };
  /** 上次看到的那一份 */
  let raw = read(key);
  const disk = open(raw);
  let state: T = disk ?? empty();
  /** 读不懂的那一份，还没另外留着 */
  let bad = disk ? null : raw;
  /** 还没存进去的改动。别的标签页先写了的话，在它的上面重做一遍 */
  let pending: ((b: T) => T)[] = [];

  /** 没存进去的再写一次。存不进去就留着，下次再试 */
  const flush = () => {
    if (!pending.length || !write(key, pack(state))) return;
    pending = []; raw = read(key);
    if (bad) write(BROKEN, bad);
    bad = null;
  };
  /** 看看别处写过没有：写过就用它的，再补上这边还没存进去的 */
  const look = (cleared = false) => {
    const now = read(key); if (now === raw) return;
    raw = now; const got = open(now); bad = got ? null : now;
    // 没了、读不懂了：别处清掉的才算；不然是这台设备读不出来、被写乱了，别把眼前的也弄没
    if (!got && !(cleared && now === null)) return;
    state = pending.reduce((b, f) => f(b), got ?? empty()); tell();
  };
  /** 要关了、切走了：上次没存进去的再试一次 */
  const retry = () => { if (!pending.length) return; look(); flush(); };
  if (typeof window !== 'undefined') {
    addEventListener('storage', (e) => { if (e.key === key || e.key === null) look(true); });
    addEventListener('pagehide', retry);
    // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') retry(); else look(); });
  }
  const get = () => state, sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
  return {
    get, use: () => useSyncExternalStore(sub, get),
    update: (f) => {
      // 别的标签页刚写过，通知还没到：先看一眼，别盖掉
      look();
      const next = f(state); if (next === state) return;
      state = next; pending.push(f); flush(); tell();
    },
    // 写一份空的，别的标签页看得出是清掉了；本来就没有这个键，就不写
    clear: () => {
      state = empty(); pending = []; bad = null;
      if (read(key) !== null) { if (!write(key, pack(state))) write(key, null); raw = read(key); }
      if (read(BROKEN) !== null) write(BROKEN, null);
      tell();
    },
  };
}

/* ---------- 两份合成一份。几样都是：自己跟自己合不变；合过的再跟其中一份合，也不变 ---------- */
/** 写成字，拿来比是不是一模一样：字段谁先谁后不算 */
export const text = (x: unknown): string => JSON.stringify(x, (_, v: unknown) => (isObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
/** 一模一样。先照原样比，快得多；字段先后不一样的才排了再比 */
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b) || text(a) === text(b);
/** 合完没变，就还是原来那个对象：不用重写，页面也不用重画 */
export const same = <T,>(was: T, now: T): T => (eq(was, now) ? was : now);
/** 排个先后，跟谁写在前面没关系：n 大于 0 是 a 在前；分不出就比字 */
export const order = <T,>(a: T, b: T, n: number): [T, T] => ((n || (text(a) < text(b) ? -1 : 1)) > 0 ? [a, b] : [b, a]);
/** 两张表：都有的用 f 合（本来就一样的不用合），只有一边有的留着 */
export const both = <T,>(x: Record<string, T>, y: Record<string, T>, f: (a: T, b: T) => T): Record<string, T> => Object.fromEntries([...Object.entries(x).map(([k, a]) => [k, Object.hasOwn(y, k) && JSON.stringify(a) !== JSON.stringify(y[k]) ? f(a, y[k]) : a]), ...Object.entries(y).filter(([k]) => !Object.hasOwn(x, k))]);
/** a 里有、b 里没有的。一模一样的有两个，b 里只有一个，就多一个 */
export function more<T>(a: T[], b: T[]): T[] { const n = new Map<string, number>(); for (const t of b) { const k = text(t); n.set(k, (n.get(k) ?? 0) + 1); } return a.filter((t) => { const k = text(t), c = n.get(k) ?? 0; if (c) n.set(k, c - 1); return !c; }); }
/** 两串：x 的先后不动，y 多出来的接在后头 */
export const add = <T,>(x: T[], y: T[]): T[] => [...x, ...more(y, x)];
/** 一样，可是 y 全有 x 的就照 y：有先后的（答过的几次、一段段写的字），不打乱 */
export const weave = <T,>(x: T[], y: T[]): T[] => (more(x, y).length || x.length === y.length ? add(x, y) : y);
/** 答过的几次：并起来，照日子排，留最近 most 次 */
export function tries<T extends { day: number }>(x: T[], y: T[], most: number): T[] {
  const all = weave(x, y); if (all.length === x.length || all === y) return all.slice(-most);
  const on = (xs: T[], d: number) => xs.filter((t) => t.day === d);
  return [...new Set(all.map((t) => t.day))].sort((a, b) => a - b).flatMap((d) => weave(on(x, d), on(y, d))).slice(-most);
}
