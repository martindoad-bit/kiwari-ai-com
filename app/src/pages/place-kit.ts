/** 地方、一件事两页的几条规则。纯函数，测试在 place-kit.test.ts */
import { SCENES, UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import type { Step } from '../grade';
import { stepOf } from '../play/level';
import { allOf, firstOf, stayOf, stepClips, stepIn, stepsFor } from '../play/list';
import { unitState } from '../review';
import type { ClipHead, Learn, Phrase, UnitHead } from '../types';

/** 一个地方的那几格 */
export const tilesOf = (scene: number): string[] => SCENES.find((s) => s.no === scene)?.units ?? [];
/** 一排几格：四件的排成两排两格，三件的一排放大，别的一排三格 */
export const shapeOf = (n: number): '' | 'two' | 'few' => (n === 4 || n === 2 ? 'two' : n < 4 ? 'few' : '');

/** 有没有「你要怎么说」。店员一直在问的（结账、买单），那一页列的是每一问怎么答，也有。没人问话、你也不用开口的（广播、机器、题）没有 */
const NO_SAY = new Set('1.3 1.9 4.4 4.5 4.6 8.5 0.3 0.4 0.5 0.6 0.7 0.8 0.9 0.10 0.11 0.12'.split(' '));
export const hasSay = (unit: string): boolean => !!UNITS[unit] && !NO_SAY.has(unit);
/** 「放不出来」那句话跟在哪一句下面：放不了的头一句，一眼就看见；一页只说一次。都放得了，没有 */
export const muteAt = (xs: { id: string; p: Phrase }[], can: (p: Phrase) => boolean): string | undefined => xs.find((x) => !can(x.p))?.id;
/** 只有题，没有对话：价格、片假名 */
export const onlyQuiz = (h: UnitHead): boolean => !h.clips.length;
/** 广播和机器，没有人问话 */
export const nobody = (h: UnitHead): boolean => h.type === '只听';

/** 对话照难度分开，由易到难，没有的那一档不列。每一档里的先后，跟放的时候是同一张单子 */
export const pilesOf = (unit: string): { step: Step; xs: ClipHead[] }[] => stepsFor(unit).map((step) => ({ step, xs: stepClips(unit, step).flatMap((id) => headOf(id) ?? []) }));

/** 比他拨的高这么多档，点进去就是吓一跳 */
const FAR = 2;
/**
 * 点进去会放几档，要是比他拨的高两档以上；没高这么多的是 null，不用提醒。k 是一件事（'5.1'），或者一个地方随便听听（'s5'）。
 * 放的比拨的难，只会是因为它最容易的一段都比拨的难（list.ts：先往容易的退），所以这个数就是它最低的那一档
 */
export function farOf(k: string, step: Step): Step | null { const at = stepIn(k, step); return at !== null && at - step >= FAR ? at : null; }

/** 没网的时候，这件事有没有放得出来的：下载过，或者听过（听过的录音浏览器自己留着） */
export const playable = (unit: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => allOf(unit).some((id) => have.has(id) || learn.clips[id]?.heard);

/** 做题的地址：of 是哪一种，* 是混着来 */
export const quizPath = (unit: string, of = '*') => `/unit/${unit}/bank?of=${encodeURIComponent(of)}`;

/** 听过：这件事里听完过一段。格子角上那个小勾看的就是它 */
export const heardIn = (learn: Pick<Learn, 'clips'>, unit: string): boolean => allOf(unit).some((id) => learn.clips[id]?.heard);
/** 碰过：听过；只有题的，答过一道。它没有「听过」，不打勾，可也不能老当成没开始 */
const begun = (learn: Learn, unit: string): boolean => heardIn(learn, unit) || (onlyQuiz(UNITS[unit]) && Object.keys(learn.bank).some((k) => unitOf(k) === unit));

/** 「从这里开始」是哪件事。way 键上写什么；clip 点了会放哪一段，只有题的没有 */
export interface Begin { unit: string; way: 'resume' | 'start' | 'drill'; clip?: string }
/**
 * 画下面那一条放哪件（docs/裁决.md 112）：停在半路的，最近的那件 → 头一件没听过的 → 头一件没掌握的。都掌握了，没有。
 * 停没停、从哪段起，看的是拨着的那一档（没有的，看退到的那一档），跟点下去真放的（play/open 的 playUnit）是同一段。
 * have：没网的时候，存着的几段；有网是 null。没网只挑点下去真放得出的：存着的，或者听过的
 */
export function beginOf(learn: Learn, units: string[], have: ReadonlySet<string> | null): Begin | null {
  const done = (u: string) => unitState(learn, u).done, step = stepOf(learn.prefs); if (units.every(done)) return null;
  const all = units.flatMap((unit): (Begin & { at: number })[] => {
    if (onlyQuiz(UNITS[unit])) return have ? [] : [{ unit, way: 'drill', at: 0 }];
    const stay = stayOf(learn, unit, step), clip = stay?.clip ?? firstOf(learn, stepClips(unit, step));
    return clip && (!have || have.has(clip) || learn.clips[clip]?.heard) ? [{ unit, way: stay ? 'resume' : 'start', clip, at: stay?.at ?? 0 }] : [];
  });
  const x = all.filter((o) => o.way === 'resume').sort((a, b) => b.at - a.at)[0] ?? all.find((o) => !begun(learn, o.unit) && !done(o.unit)) ?? all.find((o) => !done(o.unit));
  return x ? { unit: x.unit, way: x.way, clip: x.clip } : null;
}
