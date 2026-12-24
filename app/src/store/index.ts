/**
 * 学习记录，存在本机 localStorage，两份：
 * kiwari.16 是完整的，平时只看它。kiwari.15 是给 V15 看的，每次一起写：退回 V15 也有得用。
 * V15 存一次就把它不认识的字段全扔掉，所以从 kiwari.15 分得出它用过没有：我们写的开头有个记号，它写的没有。用过就以它的为准，缺的从 kiwari.16 补。
 * 存不进去时照样能用，只是关掉就没了。
 */
import { useSyncExternalStore } from 'react';
import type { Learn, Prefs } from '../types';
import { emptyLearn, fixLearn, fromV13, fromV14, fromV15, isObj, joinV15, showOf15, toV15, type Show15 } from './shape';

export { emptyLearn };
const FULL = 'kiwari.16', KEY = 'kiwari.15', FROM15 = 'kiwari.book.from15', HINT = 'kiwari.14.hint', V14 = 'kiwari.14', V13 = 'kiwari.11.personal.1';
const WAIT = 400;

/* ---------- 读写 ---------- */
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，记录留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
/** kiwari.15 是我们写的，还是 V15 写的 */
const ours = (s: string | null) => s === null || s.startsWith('{"seal":16');

const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
/** 最近一次没存进去 */
let lost = false;
/** 上次看到的两份 */
let raw = read(FULL), raw15 = read(KEY);
/** V15 的「打开原文时」，V16 用不上，替它记着 */
let show15: Show15 = 'ja';
let state: Learn = first();
/** 还没写进去的改动。别的标签页先写了的话，在它的基础上重做一遍 */
let pending: ((l: Learn) => Learn)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** 两份合起来。都没有、都坏了是 null */
function open(a: string | null, b: string | null): Learn | null {
  const mine = parse(a), x = isObj(mine) && ours(b) ? null : parse(b);
  show15 = showOf15(x) ?? (isObj(mine) ? showOf15({ prefs: { show: mine.show15 } }) : null) ?? show15;
  if (!isObj(mine)) return isObj(x) ? fixLearn(x) : null;
  const l = fixLearn(mine);
  return isObj(x) ? (mine.alone === true ? joinV15 : fromV15)(x, l) : l;
}
/** alone：写这一份的时候，给 V15 的那份没放下 */
function full(l: Learn, alone: boolean) { return JSON.stringify({ ...l, show15, ...(alone ? { alone } : {}) }); }
function put(l: Learn): boolean {
  const was = read(KEY); let a = full(l, false), ok = write(FULL, a);
  // 放不下了：先保住完整的，给 V15 的那份让出地方
  if (!ok && was !== null) { write(KEY, null); ok = write(FULL, a); if (!ok) write(KEY, was); }
  if (ok) {
    if (!write(KEY, JSON.stringify({ seal: 16, ...toV15(l, show15) }))) {
      // 里面还是 V15 写的那份就拿掉：留着的话，下次会当成它又用过，拿旧的盖掉新的
      if (!ours(read(KEY))) write(KEY, null);
      if (read(KEY) === null) { const b = full(l, true); if (write(FULL, b)) a = b; }
    }
    raw = a; raw15 = read(KEY);
  }
  if (lost === ok) { lost = !ok; tell(); }
  return ok;
}
function first(): Learn {
  const now = open(raw, raw15);
  if (now) {
    if (raw === null || !ours(raw15)) {
      // 从 V15 来的，那时手帐叫「学习本」：第一次打开手帐时说一声都在
      const x = parse(raw15); if (raw === null && isObj(x) && !isObj(x.filter) && now.book.length) write(FROM15, '1');
      put(now);
    }
    return now;
  }
  // 第一次打开这一版：接着上一版的记录，旧的留着不动
  const a = parse(read(V14)), b = isObj(a) ? null : parse(read(V13));
  if (!isObj(a) && !isObj(b)) return emptyLearn();
  const l = isObj(a) ? fromV14(a) : fromV13(b as Record<string, unknown>);
  put(l);
  return l;
}
/** 马上写。没写进去的留着，下次改动时再试 */
export function flush() {
  clearTimeout(timer); timer = undefined;
  if (!pending.length) return;
  // 别的标签页、还开着的 V15 刚写过，通知还没到：先合上，别盖掉
  look();
  if (put(state)) pending = [];
}
/** 看看别处写过没有：写过就用它的，再补上这边还没写的 */
function look(cleared = false) {
  // V15 写的那份刚被别的标签页换成我们的：两次通知之间合出来的可能旧了，再看一遍
  const a = read(FULL), b = read(KEY), news = a !== raw || (b !== raw15 && !(ours(b) && ours(raw15)));
  raw = a; raw15 = b;
  if (!news) return;
  // 两份都没了：别处清掉的才算；不然是这台设备读不出来，别把眼前的也弄没
  if (a === null && b === null && !cleared) return;
  state = pending.reduce((s, f) => f(s), open(a, b) ?? emptyLearn());
  tell();
}
if (typeof window !== 'undefined') {
  addEventListener('storage', (e) => { if (e.key === FULL || e.key === KEY || e.key === null) look(e.key === null); });
  addEventListener('pagehide', flush);
  // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else look(); });
}

export const getLearn = () => state;
export const update = (f: (l: Learn) => Learn) => {
  const next = f(state);
  if (next === state) return;
  state = next;
  pending.push(f);
  timer ??= setTimeout(flush, WAIT);
  tell();
};
/** 记录一变就叫 f。返回的函数用来停 */
export const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useLearn = () => useSyncExternalStore(sub, getLearn);
/** 记录存不进这台设备，只在内存里 */
export const isLost = () => lost;
export const useLost = () => useSyncExternalStore(sub, isLost);
export const setPrefs = (p: Partial<Prefs>) => update((l) => ({ ...l, prefs: { ...l.prefs, ...p } }));

/** 请浏览器别自动清掉记录（不一定答应，不答应也不管）。记了东西、听过几段以后叫一次 */
let asked = false;
export const keep = () => { if (asked) return; asked = true; try { void navigator.storage?.persist?.().catch(() => {}); } catch { /* 老浏览器没有 */ } };
/** 在这台设备上一共听过几段 */
export const heardCount = (l: Learn = state) => Object.values(l.clips).filter((c) => c.heard).length;
/** 「加到主屏幕」的提示点过「知道了」没有 */
export const hintSeen = () => read(HINT) !== null;
export const closeHint = () => { write(HINT, '1'); };
/** 手帐里有从 V15 的「学习本」接过来的，还没说过 */
export const bookMoved = () => read(FROM15) === '1';
export const closeMoved = () => { write(FROM15, null); };

/* ---------- 备份 ---------- */
/** 写成 V15 也读得了的样子，V16 才有的都带着 */
export const exportBackup = (): Blob => new Blob([JSON.stringify({ app: 'kiwari', version: 15, at: Date.now(), learn: toV15(state, show15) })], { type: 'application/json' });
/** 备份读不了的原因，文字在 copy/settings.ts */
export type BadBackup = 'read' | 'other' | 'newer' | 'broken';
export class BackupError extends Error { constructor(public why: BadBackup) { super(why); } }
/** 检查备份文件，返回里面有什么；不合格就抛 BackupError。前两版的备份也能读 */
export const readBackup = async (f: File): Promise<{ learn: Learn; heard: number; notes: number; at: number | null }> => {
  const x = parse(await f.text().catch(() => { throw new BackupError('read'); }));
  if (!isObj(x)) throw new BackupError('other');
  let learn: Learn, at: unknown;
  if (x.type === 'kiwari-learning' && isObj(x.history)) { learn = fromV13(x.history); at = x.created; }
  else if (x.app === 'kiwari' && isObj(x.learn)) {
    if (typeof x.version === 'number' && x.version > 15) throw new BackupError('newer');
    if (x.learn.v === 15) learn = fixLearn(x.learn); else if (x.learn.v === 14) learn = fromV14(x.learn); else throw new BackupError('broken');
    at = x.at;
  } else throw new BackupError('other');
  return { learn, heard: heardCount(learn), notes: learn.book.length, at: typeof at === 'number' ? at : null };
};
const replaceAll = (l: Learn) => { update(() => l); flush(); };
export const restoreBackup = (l: Learn) => replaceAll(fixLearn(l));
export const clearAll = () => { closeMoved(); replaceAll(emptyLearn()); };
