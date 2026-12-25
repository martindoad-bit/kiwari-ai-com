// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 图鉴里得过的星：只升不降。自己一个键（kiwari.awards），不在学习记录里。
 * 这里不读、不写 kiwari.17 那三份，也不认识 Learn。旧版不认识这个键，读不到也弄不丢：程序退回去再升上来，星还在。
 * 几颗星是 src/atlas/ 照学习记录算的，规矩会变、会重算；给出去的记在这里，不收回。
 * 读坏了当空的；存不进去照样能用，只是关掉就没了。读写的办法跟 store/index.ts 一样。
 * 格式只加字段。非改不可就换一个键，别在这个键上改：旧版读不懂会当空的，再给一颗星就把新的盖掉了。
 */
import { useSyncExternalStore } from 'react';

/** 图鉴里一个地方得过的：只升不降 */
export interface Award { /** 最高到过几星 */ lv: 1 | 2 | 3; /** 按哪一版规矩给的（最近一次升级时的） */ rule: number; /** 每一级是什么时候到的：at[0] 一星、at[1] 二星、at[2] 三星 */ at: number[] }
/** 键是地方的号：'1' */
export type Awards = Record<string, Award>;

const KEY = 'kiwari.awards';

/* ---------- 读写 ---------- */
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** 存不进去（满了、被禁用）返回 false，星留在内存里 */
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

/** 一个地方的。星数读不出来就不要；时间缺的照前一级补，多的不要。不认识的字段原样留着：以后的版本加的，退回这一版也不丢 */
function one(x: unknown): Award | null {
  if (!isObj(x) || (x.lv !== 1 && x.lv !== 2 && x.lv !== 3)) return null;
  const at = (Array.isArray(x.at) ? x.at : []).filter(isNum).slice(0, x.lv);
  while (at.length < x.lv) at.push(at[at.length - 1] ?? 0);
  return { ...x, lv: x.lv, rule: isNum(x.rule) ? x.rule : 0, at };
}
/** 检查一张表（存着的、备份里的）：坏的条目扔掉。不是一张表，是 null。只给 store/index.ts 读备份用 */
export const fixAwards = (x: unknown): Awards | null => (isObj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]) => { const a = one(v); return a ? [[k, a]] : []; })) : null);
/** 存成什么样 */
const pack = (a: Awards) => JSON.stringify({ v: 1, got: a });
/** 没有、读不懂是 null */
const open = (s: string | null): Awards | null => { const x = parse(s); return isObj(x) ? fixAwards(x.got) : null; };
const has = (a: Awards, k: string): Award | undefined => (Object.hasOwn(a, k) ? a[k] : undefined);
/** other 里比 mine 星多的那几个地方，mine 没有的也算。一样多的不算：用 mine 的 */
const higher = (mine: Awards, other: Awards): Awards => Object.fromEntries(Object.entries(other).filter(([k, b]) => { const a = has(mine, k); return !a || b.lv > a.lv; }));
const none = (a: Awards) => Object.keys(a).length === 0;

const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
/** 上次看到的那一份 */
let raw = read(KEY);
let state: Awards = open(raw) ?? {};
/** 还没存进去的那几个地方。别的标签页先写了的话，补在它的上面 */
let unsaved: Awards = {};

/** 没存进去的再写一次。存不进去就留着，下次再试 */
function flush() {
  if (none(unsaved)) return;
  if (write(KEY, pack(state))) { unsaved = {}; raw = read(KEY); }
}
/** 记下这几个地方，马上写：星不等，关掉页面也不丢 */
function put(more: Awards) {
  state = { ...state, ...more }; unsaved = { ...unsaved, ...more };
  flush(); tell();
}
/** 看看别处写过没有：写过就用它的，再补上这边还没存进去的 */
function look(cleared = false) {
  const now = read(KEY);
  if (now === raw) return;
  raw = now;
  const disk = open(now);
  // 没了、读不懂了：别处清掉的才算；不然是这台设备读不出来、被写乱了，别把眼前的也弄没
  if (!disk && !(cleared && now === null)) return;
  state = { ...disk, ...higher(disk ?? {}, unsaved) };
  tell();
}
/** 要关了、切走了：上次没存进去的再试一次 */
const retry = () => { if (none(unsaved)) return; look(); flush(); };
if (typeof window !== 'undefined') {
  // 别的标签页给了星、清空了
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) look(true); });
  addEventListener('pagehide', retry);
  // 手机上切走再回来，中间别的标签页写的收不到通知，自己看一眼
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') retry(); else look(); });
}

export const getAwards = (): Awards => state;
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useAwards = (): Awards => useSyncExternalStore(sub, getAwards);
/** 给到 lv。只升不降；已经有这一级再给一次，什么都不变（连存储都不写）；一次跳级，中间那几级的时间补成同一个 now */
export const award = (place: string, lv: 1 | 2 | 3, rule: number, now: number): void => {
  // 传错了就当没给：存进去也是下次打开被扔掉的
  if (typeof place !== 'string' || !place || (lv !== 1 && lv !== 2 && lv !== 3) || !isNum(rule) || !isNum(now)) return;
  // 别的标签页刚给过，通知还没到：先看一眼，别盖掉
  look();
  const old = has(state, place);
  if (old && old.lv >= lv) return;
  const at = old ? [...old.at] : [];
  while (at.length < lv) at.push(now);
  put({ [place]: { ...old, lv, rule, at } });
};

/* ---------- 备份、清空：只给 store/index.ts 用 ---------- */
/** 备份里的还原进来：跟手上的比，每个地方取星多的，一样多用手上的。只升不降 */
export const joinAwards = (other: Awards): void => {
  look();
  const more = higher(state, other);
  if (!none(more)) put(more);
};
/** 「清空全部记录」时一起清。写一份空的，别的标签页看得出是清掉了；本来就没有这个键，就不写 */
export const clearAwards = (): void => {
  const had = !none(state);
  if (had) state = {};
  unsaved = {};
  if (read(KEY) !== null) { if (!write(KEY, pack(state))) write(KEY, null); raw = read(KEY); }
  if (had) tell();
};
