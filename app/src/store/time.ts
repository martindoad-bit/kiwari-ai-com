// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 练了多久。自己一个键（kiwari.time），不在学习记录里；怎么存看 box.ts。
 * 各设备分开记，合的时候同一台同一天取大的：不会盖掉，也不会数两遍。什么算练、今天几分钟，是 src/time/ 算的。
 * 格式只加字段。非改不可就换一个键，别在这个键上改。
 */
import { dayNo } from '../engine/day';
import { box, both, each, isNum, isObj, same } from './box';

/** 听、开口、做题 */
export type What = 'hear' | 'say' | 'quiz';
type Spent = Partial<Record<What, number>>;
/** 哪天（dayNo）→ 哪台设备 → 三样各几秒。me 是这台设备。`${me}-old` 是 V19 以前记在 learn.days 里的 */
export interface TimeBox { me: string; days: Record<string, Record<string, Spent>> }

const newMe = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const empty = (): TimeBox => ({ me: newMe(), days: {} });
/** 空的不留 */
const some = <T extends object>(x: T): T | null => (Object.keys(x).length ? x : null);
/** 检查一份（存着的、备份里的、别的设备来的）：坏的扔掉。不是一份记录，是 null */
export const fixTime = (x: unknown): TimeBox | null => (isObj(x) ? {
  ...x, me: typeof x.me === 'string' && x.me ? x.me : newMe(),
  days: each(x.days, (on, d) => (/^\d+$/.test(d) ? some(each(on, (one) => some(each(one, (n) => (isNum(n) && n > 0 ? n : null)) as Spent))) : null)),
} : null);
/** 两份合成一份：同一台同一天的同一样，取大的。除了 me（用 a 的：a 是这台设备上的），交换 a、b 结果一样 */
export const joinTime = (a: TimeBox, b: TimeBox): TimeBox => ({ ...b, ...a, days: both(a.days, b.days, (p, q) => both(p, q, (m, n) => both(m as Record<string, number>, n as Record<string, number>, Math.max))) });

const { get, use, update, clear } = box('kiwari.time', fixTime, empty);
export { get as getTime, use as useTime, clear as clearTime };
const put = (t: TimeBox, d: string, who: string, what: What, secs: number): TimeBox => ({ ...t, days: { ...t.days, [d]: { ...t.days[d], [who]: { ...t.days[d]?.[who], [what]: secs } } } });
/** 练了几秒，记到这台设备今天的账上，马上写。每叫一次写一次：攒几秒再报。不是正数的不记 */
export const addTime = (what: What, secs: number, now: number = Date.now()): void => {
  if (!isNum(secs) || secs <= 0 || !isNum(now)) return;
  const d = String(dayNo(now)); update((t) => put(t, d, t.me, what, Math.round(((t.days[d]?.[t.me]?.[what] ?? 0) + secs) * 1000) / 1000));
};

/* ---------- 只给 store/index.ts 用 ---------- */
/** 备份里的、别的设备的并进来 */
export const takeTime = (other: TimeBox): void => update((t) => same(t, joinTime(t, other)));
/**
 * learn.days 里听的秒数搬进来，记在 `${me}-old` 上。只搬这边一秒听的都没有的那些天，所以叫几次都一样：
 * 头一回建是全部；退回旧版听了几天再升上来、还原了 V18 以前的备份，补的是那几天。
 */
export const moveTime = (days: Record<string, { secs: number }>): void => update((t) => Object.entries(days).reduce((b, [d, { secs }]) => (secs > 0 && !Object.values(b.days[d] ?? {}).some((x) => x.hear) ? put(b, d, `${b.me}-old`, 'hear', secs) : b), t));
