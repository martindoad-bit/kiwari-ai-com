// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 学习记录，存在本机 localStorage，三份：
 * kiwari.17 是完整的，平时只看它。kiwari.16、kiwari.15 是给旧版看的，每次一起写：退回哪一版都有得用。
 * kiwari.grade 只有听、说各在几档：V17、V18 写的就是 kiwari.17，存一次这两样就没了，从这里补。
 * 旧版存一次，就把它不认识的字段全扔掉。所以要分得出旧版用过没有：我们写的开头有个记号，它写的没有。用过就以它的为准，缺的从 kiwari.17 补。
 * 存不进去时照样能用，只是关掉就没了。
 */
import { useSyncExternalStore } from 'react';
import { onTime } from '../review/cards';
import { catchUp, moveIn } from '../review/move';
import type { Learn, Prefs } from '../types';
import { emptyLearn, fillGrades, fixLearn, follow, fromV13, fromV14, fromV15, fromV16, gradesOf, isObj, joinV15, oldPlaces, showOf15, toV15, type Show15 } from './shape';
import { clearAwards, fixAwards, getAwards, joinAwards, type Awards } from './awards';
import { clearBase, fixBase, getBase, joinBase, type Base } from './base';
import { same } from './box';
import { clearForms, fixForms, getForms, joinForms, updateForms, type FormBox } from './forms';
import { joinLearn } from './join';
import { clearMem, fixMem, getMem, joinMem, updateMem, type MemBox } from './mem';
import { clearTime, fixTime, getTime, moveTime, takeTime, type TimeBox } from './time';

export { emptyLearn };
/** 底子：词、小节、说三句学到哪了。自己一个键，不在 Learn 里（store/base.ts） */
export { getBase, updateBase, useBase, type Base, type Lane, type WordMark } from './base';
/** 单词和句子记到哪了、练了多久：各自一个键，也不在 Learn 里（store/mem.ts、store/time.ts） */
export { clearMem, fixMem, getMem, joinMem, updateMem, useMem, type Grade, type Mem, type MemBox, type Try } from './mem';
export { addTime, clearTime, fixTime, getTime, joinTime, useTime, type TimeBox, type What } from './time';
/** 变形练到哪了：也是自己一个键（store/forms.ts） */
export { addForm, clearForms, fixForms, getForms, joinForms, sawForm, updateForms, useForms, type FormBox, type FormTry } from './forms';
export { joinLearn };
const GRADE = 'kiwari.grade', FULL = 'kiwari.17', K16 = 'kiwari.16', K15 = 'kiwari.15', HINT = 'kiwari.14.hint', V14 = 'kiwari.14', V13 = 'kiwari.11.personal.1';
const WAIT = 400;

/* ---------- 读写 ---------- */
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，记录留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
/** 是我们写的，还是那一版自己写的。没有也算我们的。kiwari.15 上的记号是 16：V16 也认它 */
const ours16 = (s: string | null) => s === null || s.startsWith('{"seal":17'), ours15 = (s: string | null) => s === null || s.startsWith('{"seal":16');

const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
/** 最近一次没存进去 */
let lost = false;
type Three = [string | null, string | null, string | null];
const look3 = (): Three => [read(FULL), read(K16), read(K15)];
/** 上次看到的三份 */
let raw = look3();
/** V15 的「打开原文时」，后来用不上了，替它记着 */
let show15: Show15 = 'ja';
let state: Learn = first();
/** 还没写进去的改动。别的标签页先写了的话，在它的基础上重做一遍 */
let pending: ((l: Learn) => Learn)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** 旧版那两份合起来，照 V16 自己的办法。都没有、都坏了是 null */
function old(b: string | null, c: string | null): Learn | null {
  const mine = parse(b), x = isObj(mine) && ours15(c) ? null : parse(c);
  show15 = showOf15(x) ?? (isObj(mine) ? showOf15({ prefs: { show: mine.show15 } }) : null) ?? show15;
  if (!isObj(mine)) return isObj(x) ? fixLearn(x) : null;
  const l = fixLearn(mine);
  return isObj(x) ? (mine.alone === true ? joinV15 : fromV15)(x, l) : l;
}
/** 三份合起来。听、说各在几档，旧版扔掉了的补上 */
function open(x: Three): Learn | null { const l = open3(x); return l && regrade(l); }
function regrade(l: Learn): Learn { return fillGrades(l, gradesOf(parse(read(GRADE)))); }
function open3([a, b, c]: Three): Learn | null {
  const x = parse(a), now = Date.now();
  if (!isObj(x)) {
    const l = old(b, c); if (!l) return null;
    // 完整的那份坏了，给 V16 的那份也是我们写的：复习的几样都在。不然就是从旧版来的，搬一次
    const y = parse(b); return isObj(y) && isObj(y.cards) ? l : moveIn(l, now);
  }
  const mine = fixLearn(x), y = ours16(b) ? null : parse(b), z = ours15(c) ? null : parse(c);
  show15 = showOf15({ prefs: { show: x.show15 } }) ?? show15;
  // 那份当时没放下，旧版是从空的开始用的：两边都留
  if (isObj(y)) return catchUp(x.alone === 16 ? joinV15(y, mine) : fromV16(old(b, c)!, mine), mine, now);
  if (isObj(z)) { show15 = showOf15(z) ?? show15; return catchUp((x.alone ? joinV15 : fromV15)(z, mine), mine, now); }
  return mine;
}
/** 每一份怎么写。alone：给旧版的哪几份没放下（16：两份都没有；15：只差 V15 的） */
function full(l: Learn, alone?: 15 | 16) { return JSON.stringify({ ...l, show15, ...(alone ? { alone } : {}) }); }
function for16(l: Learn, alone: boolean) { return JSON.stringify({ seal: 17, ...l, recent: oldPlaces(l).recent, show15, ...(alone ? { alone } : {}) }); }
function for15(l: Learn) { return JSON.stringify({ seal: 16, ...toV15(l, show15) }); }
function save(l: Learn): boolean {
  // 先写这一样：别的标签页看见完整的那份变了，来读的时候已经是新的
  const g = gradesOf(l.prefs), s = Object.keys(g).length ? JSON.stringify(g) : null; if (read(GRADE) !== s) write(GRADE, s);
  const was = look3(), a = full(l); let ok = write(FULL, a);
  // 放不下了：先保住完整的，给旧版的那两份让出地方
  if (!ok) { write(K15, null); ok = write(FULL, a); }
  if (!ok) { write(K16, null); ok = write(FULL, a); }
  if (!ok) { write(K16, was[1]); write(K15, was[2]); } else {
    // 写不进去的拿掉：留着旧的，退回去就是拿旧的接着用，回来还会盖掉新的
    if (!write(K16, for16(l, false))) write(K16, null);
    if (!write(K15, for15(l))) write(K15, null);
    const no16 = read(K16) === null, no15 = read(K15) === null;
    if (no15 && !no16 && !write(K16, for16(l, true))) write(K16, null);
    if (no15) write(FULL, full(l, read(K16) === null ? 16 : 15));
    raw = look3();
  }
  if (lost === ok) { lost = !ok; tell(); }
  return ok;
}
function first(): Learn {
  const old = open(raw), now = old && onTime(old, Date.now());
  if (now) { if (raw[0] === null || !ours16(raw[1]) || !ours15(raw[2]) || !isObj(parse(raw[0]))) save(now); return now; }
  // 第一次打开这一版：接着更早的记录，旧的留着不动
  const a = parse(read(V14)), b = isObj(a) ? null : parse(read(V13));
  if (!isObj(a) && !isObj(b)) return regrade(emptyLearn());
  const l = moveIn(isObj(a) ? fromV14(a) : fromV13(b as Record<string, unknown>), Date.now());
  save(l);
  return l;
}
/** 马上写。没写进去的留着，下次改动时再试 */
export function flush() {
  clearTimeout(timer); timer = undefined;
  if (!pending.length) return;
  // 别的标签页、还开着的旧版刚写过，通知还没到：先合上，别盖掉
  look();
  if (save(state)) pending = [];
}
/** 看看别处写过没有：写过就用它的，再补上这边还没写的 */
function look(cleared = false) {
  // 旧版写的那份刚被别的标签页换成我们的：几次通知之间合出来的可能旧了，再看一遍
  const now = look3(), news = now[0] !== raw[0] || (now[1] !== raw[1] && !(ours16(now[1]) && ours16(raw[1]))) || (now[2] !== raw[2] && !(ours15(now[2]) && ours15(raw[2])));
  raw = now;
  if (!news) return;
  // 都没了：别处清掉的才算；不然是这台设备读不出来，别把眼前的也弄没
  if (now.every((x) => x === null) && !cleared) return;
  state = pending.reduce((s, f) => f(s), open(now) ?? emptyLearn());
  tell();
}
if (typeof window !== 'undefined') {
  addEventListener('storage', (e) => { if (e.key === FULL || e.key === K16 || e.key === K15 || e.key === null) look(e.key === null); });
  addEventListener('pagehide', flush);
  // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else look(); });
}

export const getLearn = () => state;
export const update = (g: (l: Learn) => Learn) => {
  const f = (l: Learn) => follow(g(l), l), next = f(state);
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

/* ---------- 备份 ---------- */
const VERSION = 17;
export const exportBackup = (): Blob => new Blob([JSON.stringify({ app: 'kiwari', version: VERSION, at: Date.now(), learn: { ...state, show15 }, awards: getAwards(), base: getBase(), mem: getMem(), time: getTime(), forms: getForms() })], { type: 'application/json' });
/** 备份读不了的原因，文字在 copy/settings.ts */
export type BadBackup = 'read' | 'other' | 'newer' | 'broken';
export class BackupError extends Error { constructor(public why: BadBackup) { super(why); } }
/** 备份里带着的图鉴的星（store/awards.ts，不在学习记录里）：跟着 readBackup 读出来的那份记录走，restoreBackup 时一起还原。老备份没有这一项，就只还原记录 */
const carried = new WeakMap<Learn, Awards>();
/** 备份里带着的底子（store/base.ts），一样的办法 */
const carriedBase = new WeakMap<Learn, Base>();
/** 单词和句子、练习时间、变形（store/mem.ts、time.ts、forms.ts），一样的办法 */
const carriedMem = new WeakMap<Learn, MemBox>(), carriedTime = new WeakMap<Learn, TimeBox>(), carriedForms = new WeakMap<Learn, FormBox>();
/** 检查备份文件，返回里面有什么；不合格就抛 BackupError。以前几版的备份也能读，收藏的、答过的照第一次打开这一版那样搬进复习 */
export const readBackup = async (f: File): Promise<{ learn: Learn; heard: number; notes: number; at: number | null }> => {
  const x = parse(await f.text().catch(() => { throw new BackupError('read'); }));
  if (!isObj(x)) throw new BackupError('other');
  let learn: Learn, at: unknown;
  if (x.type === 'kiwari-learning' && isObj(x.history)) { learn = fromV13(x.history); at = x.created; }
  else if (x.app === 'kiwari' && isObj(x.learn)) {
    if (typeof x.version === 'number' && x.version > VERSION) throw new BackupError('newer');
    if (x.learn.v === 15) learn = fixLearn(x.learn); else if (x.learn.v === 14) learn = fromV14(x.learn); else throw new BackupError('broken');
    at = x.at;
  } else throw new BackupError('other');
  if (!isObj(x.learn) || !isObj(x.learn.cards)) learn = moveIn(learn, Date.now());
  const stars = fixAwards(x.awards); if (stars) carried.set(learn, stars);
  const base = fixBase(x.base); if (base) carriedBase.set(learn, base);
  const mem = fixMem(x.mem), time = fixTime(x.time); if (mem) carriedMem.set(learn, mem); if (time) carriedTime.set(learn, time);
  const forms = fixForms(x.forms); if (forms) carriedForms.set(learn, forms);
  return { learn, heard: heardCount(learn), notes: learn.book.length, at: typeof at === 'number' ? at : null };
};
const replaceAll = (l: Learn) => { update(() => l); flush(); };
/** 不在记录里的几样：跟手上的合，谁也不丢。星取多的，底子取走得远的，单词和句子、练习时间、变形看 joinMem、joinTime、joinForms。没带练习时间的老备份，从它的 learn.days 里搬 */
const takeRest = (l: Learn) => { const stars = carried.get(l), base = carriedBase.get(l), mem = carriedMem.get(l), time = carriedTime.get(l), forms = carriedForms.get(l); if (stars) joinAwards(stars); if (base) joinBase(base); if (mem) updateMem((m) => same(m, joinMem(m, mem))); if (time) takeTime(time); if (forms) updateForms((f) => same(f, joinForms(f, forms))); moveTime(state.days); };
/** 记录换成备份里的。老备份没有听、说各在几档，留着手上的。别的几样不换，合起来 */
export const restoreBackup = (l: Learn) => { replaceAll(onTime(fillGrades(fixLearn(l), state.prefs), Date.now())); takeRest(l); };
/** 同步用：别的设备的一整份（写法跟备份一样，先过 readBackup）并进来，记录也是合，不是换 */
export const joinBackup = (l: Learn) => { update((mine) => same(mine, onTime(joinLearn(mine, l), Date.now()))); flush(); takeRest(l); };
/** 图鉴的星、底子、单词和句子、练习时间、变形一起清 */
export const clearAll = () => { replaceAll(emptyLearn()); clearAwards(); clearBase(); clearMem(); clearTime(); clearForms(); };
// 打开的时候：以前听的秒数搬进练习时间，搬过的天不再搬
moveTime(state.days);
