/** 学习记录：存在本机 localStorage「kiwari.15」。存不进去时照样能用，只是关掉就没了。 */
import { useSyncExternalStore } from 'react';
import type { Learn, Prefs } from '../types';
import { emptyLearn, fixLearn, fromV13, fromV14, isObj } from './shape';

export { emptyLearn };
const KEY = 'kiwari.15', HINT = 'kiwari.14.hint', V14 = 'kiwari.14', V13 = 'kiwari.11.personal.1';
const WAIT = 400;

/* ---------- 读写 ---------- */
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，记录留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const put = (l: Learn) => {
  const s = JSON.stringify(l), ok = write(KEY, s);
  if (ok) raw = s;
  if (lost === ok) { lost = !ok; tell(); }
  return ok;
};
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
/** 最近一次没存进去 */
let lost = false;
let raw = read(KEY);
let state: Learn = first();
/** 还没写进去的改动。别的标签页先写了的话，在它的基础上重做一遍 */
let pending: ((l: Learn) => Learn)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function first(): Learn {
  const now = parse(raw);
  if (isObj(now)) return fixLearn(now);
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
  if (pending.length && put(state)) pending = [];
}
/** 别的标签页写过了：用它的，再补上这边还没写的 */
function pull(next: string | null) {
  if (next === raw) return;
  raw = next;
  const l = parse(next);
  state = pending.reduce((s, f) => f(s), isObj(l) ? fixLearn(l) : emptyLearn());
  tell();
}
if (typeof window !== 'undefined') {
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) pull(e.key === null ? null : e.newValue); });
  addEventListener('pagehide', flush);
  // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else { const s = read(KEY); if (s !== null) pull(s); } });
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
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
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

/* ---------- 备份 ---------- */
export const exportBackup = (): Blob => new Blob([JSON.stringify({ app: 'kiwari', version: 15, at: Date.now(), learn: state })], { type: 'application/json' });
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
export const clearAll = () => replaceAll(emptyLearn());
