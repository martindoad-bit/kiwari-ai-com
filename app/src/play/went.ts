// 【系统：播放｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 这一档放完了，请不请他往难的去：放完不等于听懂，还得这件事最近答的对得够多（裁决 129）。纯函数，测试在 went.test.ts。
 * 给不给、给到哪一档还是 level.ts 的 turnTo 定；这里只把「放完了」说准：答得不够好的，不算。
 * 错得多，也不倒过来请他「简单点」：练一练里各档的句子都有，错了不等于这一档太难；没过的明天自己会来复习。这一段刚没听懂的，turnTo 本来就请他简单点。
 */
import { askGrade, gradeOf, type Step } from '../grade';
import { askKey } from '../review';
import { placeOf } from '../review/cards';
import type { Learn } from '../types';
import { stepOf, type Went } from './level';
import { stepIn } from './list';

/** 看最近几句；至少答过几句才说得准；对几成算够。跟「试 5 句，对 4 句」是一把尺：不到五句的，要全对 */
const LAST = 10, LEAST = 2, MOST = 0.8;

/** 答过的一句。step 放的那句几档，说不上来的是 0 */
interface Told { day: number; ok: boolean; step: Step | 0; /** 那天这一问后来又答过几回 */ later: number }
/** 放的是哪一句 → 几档：1.1-01/0 对话里的，1.1-Q1/3 一种说法 */
function sizeOf(at: string | null): Step | 0 { if (!at) return 0; const i = at.lastIndexOf('/'), id = at.slice(0, i); return /-Q\d+$/.test(id) ? askGrade(id, Number(at.slice(i + 1))) : gradeOf(id); }
/**
 * 这件事听着答的，新的在前：放完那一问、练一练，按的「没听懂」也算没过。补空不算（裁决 135）：不听也猜得出一半，记录里没写考什么的就是它。
 * 记录只写到哪天，一问一张卡。同一天里各问谁先谁后说不准，照各问倒数第几回排；还分不出的，错的在前，宁可不劝。
 */
function toldOf(learn: Learn, unit: string): Told[] {
  const own = askKey(`${unit}-Q`);
  return Object.keys(learn.cards).filter((k) => k.startsWith(own)).flatMap((k) => learn.cards[k].tried.filter((t) => t.kind && (t.how === 'pick' || t.kind === 'hear')).map((t, i, xs): Told => ({ day: t.day, ok: t.ok, step: sizeOf(placeOf(learn, k, t)), later: xs.slice(i + 1).filter((x) => x.day === t.day).length })))
    .sort((a, b) => b.day - a.day || a.later - b.later || Number(a.ok) - Number(b.ok));
}
const most = (all: Told[]) => { const xs = all.slice(0, LAST); return xs.filter((x) => x.ok).length >= xs.length * MOST; };
/** 对得够多。放着的这一档（和更难的）答过的，自己也得够：1 档全对，盖不住 2 档错的 */
const good = (xs: Told[], step: Step) => xs.length >= LEAST && most(xs) && most(xs.filter((x) => x.step >= step));

/**
 * 段尾那一排照它亮（level.ts 的 Went）：放完了、可是答得不够好，或者没怎么答过的，不算放完。
 * 连着答对几段是练之前数的：今天又错了一堆，也不算了；以前哪天错的，不抹掉今天的
 */
export function wentOn(learn: Learn, unit: string, went: Went): Went {
  const step = went.done && stepIn(unit, stepOf(learn.prefs)); if (!step) return went;
  const xs = toldOf(learn, unit); if (good(xs, step)) return went;
  return { ...went, done: false, streak: good(xs.filter((x) => x.day === xs[0].day), step) ? went.streak : 0 };
}
