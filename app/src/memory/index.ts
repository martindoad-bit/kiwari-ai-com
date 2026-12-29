// 【系统：记忆曲线】打了分以后，哪天再来，算不算掌握。改之前先出方案。先读 docs/系统.md。
/**
 * 规矩在 docs/练到哪了.md「怎么算会」（裁决 126）。单词、句子、他自己收来的，都用这一套。
 * 全是纯函数：日子一律是 dayNo（第几天），由外面传进来，这里不看钟、不碰时区，也不碰存取。记下来的两个（mark、daysOf）在 mark.ts，从这里一起给出去。
 * 算法是 FSRS-6，直接用 ts-fsrs 里的模型和默认参数：给它「上次的稳定度、难度、隔了几天、打几分」，它给回新的。
 * 隔几天的取法跟 ts-fsrs 的 fsrs() 一样（不用当天的短步，不加随机），index.test.ts 里一条一条对过。
 *
 * 一天认哪一回：
 *   平常只认头一回。答错了当天再答对，不算。
 *   头一回学的那天，几样里最差的一回算数（裁决 138）：学新词一个词当场问三样，头一样对了、后面错了，照错的排。比已经算数的差才重算，从没学过算起；不比它差的，什么都不动。只比分，不看是哪种问法：同一种问法错了再来，【答题】本来就不报。
 * tries 怎么记：差的那回接在后面，前面那回不改不删，都是真答过的。所以那天可以有两三条，算数的是里头最差的，不一定是最后一条：两台设备合起来，先后会乱。
 * 点「蒙的」不另走一条路：【答题】等他离开那一题才报，一题只报一回，点了就报 2，不报 3。报来的 2 跟别的分一样比：今天前面是 3 的，照 2 重算；已经是 1 的，不往回加。
 *
 * 词库换了词：拿掉的，【词库】写进 vocab/data.ts 的 GONE。学过它的，记录留着不删（删了，别的设备一同步又回来），数的时候当没有：due、count 不给，搬家也不搬。
 *   不反过来「只认词库里有的」：词库要另外取，九百 KB，没取到、没网的时候，会把学过的全数成 0。
 *   自己翻 mem.items 数的，先问 gone。哪天又把它放回词库，从 GONE 里拿出来，学到哪的都还在。
 */
import { FSRS6_DEFAULT_WEIGHTS, FSRS6_MODEL_BOUNDS as LIMIT, FSRS6Algorithm } from 'ts-fsrs/models/fsrs-6';
import type { Grade, Mem, MemBox, Try } from '../store';
import { GONE } from '../vocab/data';

export { daysOf, mark } from './mark';

/** 目标：再来的那天，十个里记得九个。最长隔一年 */
const RATE = 0.9, MOST = 365;
/** 隔 21 天以上才用再考，算掌握 */
const MASTER = 21;
/** 留最近几次，跟 store/mem.ts 一样 */
const KEEP = 12;
/** 第二个参数：不用当天的短步 */
const fsrs = new FSRS6Algorithm([...FSRS6_DEFAULT_WEIGHTS], false, LIMIT);
const within = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** 2026-06-01，这个 App 还没有的日子。比它还早，是手机没对好时间 */
export const SINCE = 20605;
/** 手机的时间调快过，记成了以后的日子：真等到那天，它就一直不来了。当昨天答的，今天该来。差一天的是换了时区，不动 */
function sane(m: Mem, day: number): Mem {
  if (day < SINCE || m.last <= day + 1) return m;
  const back = (d: number) => Math.min(d, day - 1); return { ...m, due: day, last: day - 1, from: back(m.from), tries: m.tries.map((t) => ({ ...t, day: back(t.day) })) };
}
/** 今天答过了。学过、还没考过的（n 是 0），不算答过 */
const done = (m: Mem, day: number) => m.n > 0 && m.last >= day;
/** 今天才头一回学的，这回比今天答过的哪一回都差：要重算。今天答了几分没记着的（记录坏过），不动 */
function worse(m: Mem, g: Grade, day: number): boolean {
  const today = m.from === day && m.last === day ? m.tries.filter((t) => t.day === day) : []; return today.length > 0 && today.every((t) => g < t.g);
}

/** 答了一回。今天答过了的，给回原来那份；只有头一回学的那天又答得更差，才重算。晚来了、早来了，都照真的隔了几天算 */
export function next(m: Mem | undefined, g: Grade, day: number, k: string): Mem {
  const was = m && sane(m, day), redo = !!was && done(was, day); if (redo && !worse(was, g, day)) return was;
  // 稳定度是 0：学过，一回都没考过，头一回的分说了算。重算的也从没学过算起
  const from = was && was.s > 0 && !redo ? { stability: within(was.s, LIMIT.sMin, LIMIT.sMax), difficulty: within(was.d, LIMIT.dMin, LIMIT.dMax) } : null;
  const gone = was ? Math.max(0, day - was.last) : 0; let to = { stability: 0, difficulty: 0 }, wait = 0;
  // 从「不会」一档一档算上来：分高的至少比分低的晚一天
  for (let x = 1; x <= g; x++) { to = fsrs.next_state(from, gone, x); wait = Math.min(MOST, Math.max(wait + 1, fsrs.next_interval(to.stability, RATE))); }
  const t: Try = { day, g, k };
  const got: Mem = { ...was, s: to.stability, d: to.difficulty, due: day + wait, last: day, from: was?.from || day, n: (was?.n ?? 0) + 1, tries: [...(was?.tries ?? []), t].slice(-KEEP), ...(!was && g === 4 ? { easy: true as const } : {}) };
  // 当天就答得更差，不是「学的时候就认识」了
  if (redo) delete got.easy; return got;
}
/** 重放老记录用的：学的那天也只认头一回。那时候没有一个词当场问三样，同一天后面的几回是重来的、自己判的，不拿它们改老账 */
export const replay = (m: Mem | undefined, g: Grade, day: number): Mem => (m && done(m, day) ? m : next(m, g, day, ''));
/** 这么答，几天后再来。今天已经排好、这回又改不动的，给的就是排好的那天。答完那一屏先拿它写「3 天后再来」，离开那一题再用 next 记：点了「蒙的」，还来得及改 */
export const gap = (m: Mem | undefined, g: Grade, day: number): number => next(m, g, day, '').due - day;

/**
 * 掌握：最近一次答对，而且隔 21 天以上才用再考。
 * 看稳定度，不看 due 减 last：稳定度四舍五入就是该隔的天数，而 due 搬家的时候往后摊过。
 * 最后那天只是说了「认识」、没有考的，还不算
 */
export function stateOf(m: Mem | undefined): 'new' | 'learning' | 'mastered' {
  if (!m) return 'new';
  const t = m.tries.at(-1); return t && t.day === m.last && t.g > 1 && Math.round(m.s) >= MASTER ? 'mastered' : 'learning';
}

/** 词库里拿掉了的单词：考不了，也不算学过几个。id 带着 w:；句子、他自己收来的都不是 */
export const gone = (id: string): boolean => id.startsWith('w:') && GONE.has(id.slice(2));
/** 忘得差不多了没有：过了几天，跟稳定度比。越大，记得住的把握越小 */
export const faded = (m: Mem, day: number) => (day - m.last) / (m.s || 1);
/** 到日子的，最该复习的（最可能忘了的）在前。prefix 是 'w:'、's:' 这样的，'' 是全部。今天答过的、不再复习的、词库里拿掉了的不在里面 */
export function due(box: MemBox, prefix: string, day: number): string[] {
  return Object.entries(box.items).flatMap(([id, x]) => { if (x.off || !id.startsWith(prefix) || gone(id)) return []; const m = sane(x, day); return m.due <= day && !done(m, day) ? [{ id, due: m.due, faded: faded(m, day) }] : []; })
    .sort((a, b) => b.faded - a.faded || a.due - b.due || (a.id < b.id ? -1 : 1)).map((x) => x.id);
}
/** 在学几个、掌握几个。点了「不再复习」的：掌握了的照算，没掌握的不算在学。词库里拿掉了的都不算 */
export function count(box: MemBox, prefix: string): { learning: number; mastered: number } {
  const n = { learning: 0, mastered: 0 };
  for (const [id, m] of Object.entries(box.items)) { if (!id.startsWith(prefix) || gone(id)) continue; if (stateOf(m) === 'mastered') n.mastered++; else if (!m.off) n.learning++; }
  return n;
}
/** 老记录里答过的几次，照日子重放一遍：对了算「会」，错了算「不会」，同一天的认前面那个。一次都没有是 undefined */
export const seed = (tries: { day: number; ok: boolean }[]): Mem | undefined => [...tries].sort((a, b) => a.day - b.day).reduce<Mem | undefined>((m, t) => replay(m, t.ok ? 3 : 1, t.day), undefined);
