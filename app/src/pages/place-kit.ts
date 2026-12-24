/** 地方、一件事两页的几条规则。纯函数，测试在 place-kit.test.ts */
import { SCENES, UNITS } from '../content';
import { headOf } from '../engine';
import { clipsOf } from '../play/list';
import type { ClipHead, Learn, UnitHead } from '../types';

/** 一个地方的那几格 */
export const tilesOf = (scene: number): string[] => SCENES.find((s) => s.no === scene)?.units ?? [];
/** 一排几格：四件的排成两排两格，三件的一排放大，别的一排三格 */
export const shapeOf = (n: number): '' | 'two' | 'few' => (n === 4 || n === 2 ? 'two' : n < 4 ? 'few' : '');

/** 有没有「你要怎么说」。店员一直在问的（结账、买单），那一页列的是每一问怎么答，也有。没人问话、你也不用开口的（广播、机器、题）没有 */
const NO_SAY = new Set('1.3 1.9 4.4 4.5 4.6 8.5 0.3 0.4 0.5 0.6 0.7 0.8 0.9 0.10 0.11 0.12'.split(' '));
export const hasSay = (unit: string): boolean => !!UNITS[unit] && !NO_SAY.has(unit);
/** 只有题，没有对话：价格、片假名 */
export const onlyQuiz = (h: UnitHead): boolean => !h.clips.length;
/** 广播和机器，没有人问话 */
export const nobody = (h: UnitHead): boolean => h.type === '只听';

/** 对话分三堆：平常的、难一点的、长的。跟放的时候是同一张单子 */
export function pilesOf(unit: string): Record<'easy' | 'twist' | 'long', ClipHead[]> {
  const { easy, twist, long } = clipsOf(unit), heads = (ids: string[]) => ids.flatMap((id) => headOf(id) ?? []);
  return { easy: heads(easy), twist: heads(twist), long: heads(long) };
}

/** 没网的时候，这件事有没有放得出来的：下载过，或者听过（听过的录音浏览器自己留着） */
export const playable = (unit: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => { const { easy, twist, long } = clipsOf(unit); return [...easy, ...twist, ...long].some((id) => have.has(id) || learn.clips[id]?.heard); };
