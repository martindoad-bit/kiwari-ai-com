/**
 * 找起点：听一句，四选一「他在说什么」，八到十句，落在一档。纯函数，测试在 index.test.ts。
 * 从 2 档起，对了往上一档，错了往下一档。最后不看停在哪（碰巧蒙对一句就差一档），看答的这几句合起来最像哪一档的人。
 * 头一句只从标了 first 的几道里挑：便利店、吃饭这种谁都碰到过的事，短，关键词清楚。开头就听懵的人，后面也没心思答了。
 * 为什么是 2 档起，不是 1 档：五种水平的人照同一个模型算，2 档起平均 8.5 句、差 0.31 档，1 档起 8.7 句、差 0.34 档。
 * 题是人写的：tools/grade/start.json。每档四道，2 档多三道头一句的，跨不同的地方。
 */
import quiz from '../../tools/grade/quiz.json';
import type { Step } from './index';

export interface Saying { ja: string; zh: string; kana: string; ruby?: string; recording: string }
/** 一道题。字段的名字跟答题（src/quiz/）的 Q 一样，少 k、form、ask、right，由页面补上 */
export interface Start { /** 哪一句：'2.1-18/0' */ id: string; step: Step; /** 能当头一句 */ first?: true; /** 放之前先给他看的场合 */ where: string; hear: Saying; opts: { zh: string; right?: true }[] }
/** 答过的一道。点「没听懂」算错 */
export interface Answer { id: string; ok: boolean }

const ALL = quiz as Start[], BY = new Map(ALL.map((q) => [q.id, q]));
const FROM: Step = 2, LEAST = 8, MOST = 10, SURE = 3, ENOUGH = 3;
/** 听力到 u 档的人，s 档的题答对的机会：够得着的八九成，高一档的不到一半，再高就是四个里蒙一个 */
const chance = (u: number, s: number) => (s < u ? 0.95 : s === u ? 0.85 : s === u + 1 ? 0.45 : 0.28);

const known = (answers: Answer[]) => answers.flatMap((a) => { const q = BY.get(a.id); return q ? [{ s: q.step, ok: a.ok }] : []; });
/** 每一档的人答成这样有多像（没归一）。第一个是 1 档 */
const like = (answers: Answer[]) => [1, 2, 3, 4, 5].map((u) => known(answers).reduce((p, { s, ok }) => p * (ok ? chance(u, s) : 1 - chance(u, s)), 1));
/** 答到这儿，他在哪一档。一样像的取低的那档：先容易些，比一进去就听不懂好。一句没答是 2 */
export function landing(answers: Answer[]): Step {
  if (!known(answers).length) return FROM;
  const p = like(answers), top = Math.max(...p); return (p.findIndex((x) => x >= top * (1 - 1e-9)) + 1) as Step;
}
/**
 * 听到一半点了「跳过」，从几档开始（裁决 129：头一回找起点，能跳过）。was 是他原来的档。
 * 不到三句看不出什么，对一句可能是蒙的：照原来的。三句以上照答的算，可是不高过答对过的最难一档：
 * 连对几句，landing 会往上猜到还没问过的那档，没听懂过那么难的，不从那儿开始。一句没对的，照算的
 */
export function skipAt(answers: Answer[], was: Step): Step {
  if (answers.length < ENOUGH) return was;
  const at = landing(answers), got = known(answers).filter((x) => x.ok).map((x) => x.s);
  return got.length ? Math.min(at, Math.max(...got)) as Step : at;
}
/** 问够了没有：十句；八句以后已经看得清；或者最难的连对三句、最容易的连错三句，再问也是一样 */
function enough(answers: Answer[]): boolean {
  if (answers.length >= MOST) return true;
  const last = known(answers).slice(-3); if (last.length === 3 && (last.every((x) => x.s === 5 && x.ok) || last.every((x) => x.s === 1 && !x.ok))) return true;
  if (answers.length < LEAST) return false;
  const [a, b] = like(answers).sort((x, y) => y - x); return a >= b * SURE;
}
/** 全部的题，给页面先把录音取好 */
export const startAt = (): Start[] => ALL;
/** 接着问哪一道，或者够了、落在哪一档。answers 是到现在答的，照先后。seed 换一个，同一档里先出的题就不一样（他隔些日子再找一次） */
export function nextStart(answers: Answer[], seed = 0): { q: Start } | { at: Step } {
  if (enough(answers)) return { at: landing(answers) };
  const pick = (xs: Start[]) => ({ q: xs[Math.abs(Math.trunc(seed)) % xs.length] }), last = known(answers).at(-1);
  if (!last) return pick(ALL.filter((q) => q.first));
  const want = Math.min(5, Math.max(1, last.s + (last.ok ? 1 : -1))), used = new Set(answers.map((a) => a.id));
  // 这一档的题出完了，拿最近的一档，先往容易的找
  const near = [0, -1, 1, -2, 2, -3, 3, -4, 4].map((d) => ALL.filter((q) => q.step === want + d && !used.has(q.id))).find((xs) => xs.length);
  return near ? pick(near) : { at: landing(answers) };
}
