/** 学习记录：存在本机 localStorage「kiwari.14」。存不进去时照样能用，只是关掉就没了。 */
import { useSyncExternalStore } from 'react';
import type { Learn, Line, Prefs, SavedLine, Session, Unit } from '../types';
import { emptyLearn, fillSaved, fixLearn, fixSession, fromV13, isObj, unitIds } from './shape';

export { emptyLearn };
const KEY = 'kiwari.14', SESSION = 'kiwari.14.session', GROUPS = 'kiwari.14.groups', HINT = 'kiwari.14.hint', V13 = 'kiwari.11.personal.1';
const WAIT = 400, SESSION_LIFE = 6 * 3600000;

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
  const old = parse(read(V13));
  if (!isObj(old)) return emptyLearn();
  const l = fromV13(old); // 旧的留着不动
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
export const LOST = '记录存不进这台设备，关掉页面就没了。先去设置里导出备份。';

/* ---------- 常用改动 ---------- */
/** 换到另一节练（写进 unit 和 recent） */
export const chooseUnit = (id: string) => update((l) => ({ ...l, unit: id, recent: [id, ...l.recent.filter((x) => x !== id)].slice(0, 8) }));
export const setPrefs = (p: Partial<Prefs>) => update((l) => ({ ...l, prefs: { ...l.prefs, ...p } }));
export const isSaved = (l: Learn, clip: string, line: number, why: SavedLine['why'] = 'saved') => l.saved.some((s) => s.clip === clip && s.line === line && s.why === why);
/** 收藏 / 取消。why 'missed' = 没听清的句子。新的在前 */
export const toggleSaved = (clip: string, i: number, line: Pick<Line, 'ja' | 'zh' | 'kana' | 'ruby' | 'recording'> & { isMe?: boolean }, why: SavedLine['why'] = 'saved') => {
  const { ja, zh, kana, ruby, isMe, recording } = line, at = Date.now(), had = isSaved(state, clip, i, why);
  update((l) => {
    const rest = l.saved.filter((s) => !(s.clip === clip && s.line === i && s.why === why));
    return { ...l, saved: had ? rest : [{ clip, line: i, ja, zh, kana, ...(ruby ? { ruby } : {}), ...(isMe === undefined ? {} : { isMe }), recording, at, why }, ...rest] };
  });
};
/** 读到一节的内容时，把以前收藏的句子缺的读音补上 */
export const completeSaved = (unit: Unit) => update((l) => { const saved = fillSaved(l.saved, unit); return saved === l.saved ? l : { ...l, saved }; });

/* ---------- 没做完的一组 ---------- */
/** 没做完的一组，关掉再打开可以接着做。放了 6 小时以上的不要了 */
export const loadSession = (): Session | null => {
  const x = parse(read(SESSION));
  return isObj(x) && typeof x.at === 'number' && Date.now() - x.at < SESSION_LIFE ? fixSession(x.session) : null;
};
export const saveSession = (s: Session | null) => { write(SESSION, s && JSON.stringify({ at: Date.now(), session: s })); };
/** 练完一组：数一下，再请浏览器别自动清掉记录（不一定答应，不答应也不管） */
export const endSession = () => {
  saveSession(null);
  const n = groups() + 1;
  write(GROUPS, String(n));
  // 浏览器可能一开始不答应、用久了才答应；有的会弹窗问，别每次都问
  if (n === 1 || n === 5 || n === 20) try { void navigator.storage?.persist?.().catch(() => {}); } catch { /* 老浏览器没有 */ }
};
/** 在这台设备上一共练完过几组 */
export const groups = () => Number(read(GROUPS)) || 0;
/** 「加到主屏幕」的提示点过「知道了」没有 */
export const hintSeen = () => read(HINT) !== null;
export const closeHint = () => { write(HINT, '1'); };

/* ---------- 备份 ---------- */
export const exportBackup = (): Blob => new Blob([JSON.stringify({ app: 'kiwari', version: 14, at: Date.now(), learn: state })], { type: 'application/json' });
/** 检查备份文件，返回里面有什么；不合格就抛错（中文说明）。上一版（V13）的备份也能读 */
export const readBackup = async (f: File): Promise<{ learn: Learn; units: number; clips: number; saved: number; at: number | null }> => {
  const x = parse(await f.text().catch(() => { throw new Error('这个文件读不出来，换一个试试'); }));
  if (!isObj(x)) throw new Error('这不是 Kiwari 的备份文件');
  let learn: Learn, at: unknown;
  if (x.type === 'kiwari-learning' && isObj(x.history)) { learn = fromV13(x.history); at = x.created; }
  else if (x.app === 'kiwari' && isObj(x.learn)) {
    if (typeof x.version === 'number' && x.version > 14) throw new Error('这份备份来自更新的版本，先刷新页面再试');
    if (x.learn.v !== 14) throw new Error('这份备份不完整，没法恢复');
    learn = fixLearn(x.learn); at = x.at;
  } else throw new Error('这不是 Kiwari 的备份文件');
  return { learn, units: unitIds(learn).size, clips: Object.values(learn.clips).filter((c) => c.heard > 0).length, saved: learn.saved.length, at: typeof at === 'number' ? at : null };
};
/** 换掉全部记录，马上写。没做完的一组是按旧记录走的，不留 */
const replaceAll = (l: Learn) => { update(() => l); flush(); saveSession(null); };
export const restoreBackup = (l: Learn) => replaceAll(fixLearn(l));
export const clearAll = () => replaceAll(emptyLearn());
