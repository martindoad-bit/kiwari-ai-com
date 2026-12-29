// 【系统：难度】全 App 一把尺，1 到 5，量的是听起来难不难。档是 tools/build-grade.mjs 算好的，这里只查表。先读 docs/系统.md。
/**
 * 1 几个字，一听就懂；2 一问一答；3 一句里两件事；4 要解释、有意外；5 又长又快又绕。
 * 便利店的 2 和医院的 2 一样难：看对方最长一句几拍、有几个生词、一口气几件事，不看是什么事。
 * 只有纯函数，不读学习记录：他现在是几档，由叫的人从 prefs.grade、prefs.sayGrade 拿。
 */
import air from '../../tools/grade/air.json';
import eg from '../../tools/grade/eg.json';
import type { Saying } from './start';
import { ASKS, CLIPS, LONGS, SAYS } from './table';

export type Step = 1 | 2 | 3 | 4 | 5;
export const STEPS: readonly Step[] = [1, 2, 3, 4, 5];
/** 表里没有的（他自己加的、AI 写的）当中间那档：不说它容易，也不拦着 */
const MIDDLE: Step = 3;
const at = (row: string | undefined, i: number): Step => { const n = Number(row?.[i] ?? 0); return n ? n as Step : MIDDLE; };

/** 一段对话几档。长的（1.L1）、短的（1.1-01）都认 */
export function gradeOf(clipId: string): Step {
  if (clipId in LONGS) return LONGS[clipId] as Step;
  const [unit, no] = clipId.split('-'); return at(CLIPS[unit], Number(no) - 1);
}
/** 一问的某种说法几档：askGrade('1.1-Q1', 0) */
export function askGrade(askId: string, variant: number): Step {
  const [unit, q] = askId.split('-Q'); return at(ASKS[unit]?.split(' ')[Number(q) - 1], variant);
}
/** 「你要怎么说」（1.4-say/3）前面对方先问的那句几档。他先开口的，前面没有人问，null */
export function leadGrade(sayId: string): Step | null {
  const [unit, i] = sayId.split('-say/'), n = Number(SAYS[unit]?.[Number(i)] ?? 0); return n ? n as Step : null;
}
/** 太难挪下一档（-1），太简单挪上一档（1）。到头了就不动 */
export const shift = (step: Step, by: 1 | -1): Step => Math.min(5, Math.max(1, step + by)) as Step;

type Five = Record<Step, Saying & { at: string }>;
const five = (xs: typeof eg): Five => Object.fromEntries(xs.map(({ step, ...x }) => [step, x])) as Five;
/** 每档一句对方说的，给他看、给他听这一档大概什么样。都是对话里的原话，有录音 */
export const EG = five(eg);
/** 一样的五句，换成广播、机器、叫号说的：只听的那几件事（车上广播、自助收银……）用它，那儿没有店员 */
export const EG_AIR = five(air);

export { landing, nextStart, skipAt, startAt, type Answer, type Saying, type Start } from './start';
