/** 存着的「正在放什么」（kiwari.queue）。读进来先查一遍：坏的修好，修不好的当没有，绝不让界面白屏。测试在 queue.test.ts */
import { SCENES, UNITS } from '../content';
import { headOf } from '../engine';
import { isObj } from '../store/shape';
import { PILES } from './level';
import { homeOf, isMade, levelOf, queueOf, type Source } from './list';

/** 列表不存，照 src 再排一遍就是；内容改过也不会对不上。id 是正在放的那一段 */
export interface Spot { src: Source; id: string; line: number; /** 停在这一段的结尾 */ end?: true }
export interface Saved extends Spot { t: number; /** 从搜索、复习点进来看一眼的 */ peek?: true; /** 从播放页里点出去听别的之前 */ before?: Spot & { live?: true } }

const nat = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.floor(x) || 0 : 0);
function fixSrc(x: unknown, id: string): Source {
  if (isMade(id)) return { by: 'made' };
  // 分堆以前存的没写是哪一堆：看这一段在哪一堆
  const level = (isObj(x) && PILES.find((p) => p === x.level)) || levelOf(id);
  if (isObj(x) && x.by === 'mix' && SCENES.some((s) => s.no === x.scene)) return { by: 'mix', scene: x.scene as number, level };
  if (isObj(x) && x.by === 'unit' && typeof x.unit === 'string' && UNITS[x.unit]) return { by: 'unit', unit: x.unit, level };
  // 旧版挑出来的、搜索点进来的：就当是从那件事里放的
  return { by: 'unit', unit: homeOf(id), level };
}
function fixSpot(x: unknown): Spot | null {
  if (!isObj(x)) return null;
  // 旧版存的是一整张列表
  const id = typeof x.id === 'string' ? x.id : Array.isArray(x.ids) ? x.ids[nat(x.at)] : null;
  if (typeof id !== 'string' || !(isMade(id) || headOf(id))) return null;
  let src = fixSrc(x.src, id);
  if (src.by !== 'made' && !queueOf(src).includes(id)) {
    // 还是那件事、那个地方，只是换了堆：V18 以前长对话接在稍难后面，存的是 hard。照这一段自己的堆找；还没有，才当是从它那件事里放的
    const same: Source = { ...src, level: levelOf(id) }; src = queueOf(same).includes(id) ? same : { by: 'unit', unit: homeOf(id), level: levelOf(id) };
  }
  return { src, id, line: nat(x.line), ...(x.end === true ? { end: true } : {}) };
}
export function fixSaved(x: unknown): Saved | null {
  const now = fixSpot(x); if (!now || !isObj(x)) return null;
  const was = isObj(x.before) && typeof x.before.id === 'string' ? fixSpot(x.before) : null;
  return { ...now, t: nat(x.t), ...(x.peek === true ? { peek: true } : {}), ...(was ? { before: { ...was, ...((x.before as { live?: unknown }).live === true ? { live: true } : {}) } } : {}) };
}
