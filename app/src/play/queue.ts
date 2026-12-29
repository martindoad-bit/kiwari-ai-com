/** 存着的「正在放什么」（kiwari.queue）。读进来先查一遍：坏的修好，修不好的当没有，绝不让界面白屏。测试在 queue.test.ts */
import { SCENES, UNITS } from '../content';
import { headOf } from '../engine';
import { gradeOf } from '../grade';
import { isObj } from '../store/shape';
import { asStep, PILES, type Dial } from './level';
import { homeOf, isMade, levelOf, queueOf, type Source } from './list';

/** 列表不存，照 src 再排一遍就是；内容改过也不会对不上。id 是正在放的那一段 */
export interface Spot { src: Source; id: string; line: number; /** 停在这一段的结尾 */ end?: true }
export interface Saved extends Spot { t: number; /** 从搜索、复习点进来看一眼的 */ peek?: true; /** 从播放页里点出去听别的之前 */ before?: Spot & { live?: true } }

const nat = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.floor(x) || 0 : 0);
/** 存着的「拨在哪」怎么读，一段自己算哪一档 */
interface Read { dial(x: unknown): Dial | null; own(id: string): Dial }
const STEP: Read = { dial: asStep, own: gradeOf };
/** 【页面换完就删】 */
const PILE: Read = { dial: (x) => PILES.find((p) => p === x) ?? null, own: levelOf };
function fixSrc(x: unknown, id: string, as: Read): Source {
  if (isMade(id)) return { by: 'made' };
  // 早先存的没写拨在哪：看这一段是哪一档
  const level = (isObj(x) && as.dial(x.level)) || as.own(id);
  if (isObj(x) && x.by === 'mix' && SCENES.some((s) => s.no === x.scene)) return { by: 'mix', scene: x.scene as number, level };
  if (isObj(x) && x.by === 'unit' && typeof x.unit === 'string' && UNITS[x.unit]) return { by: 'unit', unit: x.unit, level };
  // 旧版挑出来的、搜索点进来的：就当是从那件事里放的
  return { by: 'unit', unit: homeOf(id), level };
}
function fixSpot(x: unknown, as: Read): Spot | null {
  if (!isObj(x)) return null;
  // 旧版存的是一整张列表
  const id = typeof x.id === 'string' ? x.id : Array.isArray(x.ids) ? x.ids[nat(x.at)] : null;
  if (typeof id !== 'string' || !(isMade(id) || headOf(id))) return null;
  let src = fixSrc(x.src, id, as);
  if (src.by !== 'made' && !queueOf(src).includes(id)) {
    // 还是那件事、那个地方，只是分法换了：旧版的容易、难一点里各档都有，照这一段自己的档找，停着的这一段不丢；还没有，才当是从它那件事里放的
    const level = as.own(id), same: Source = { ...src, level }; src = queueOf(same).includes(id) ? same : { by: 'unit', unit: homeOf(id), level };
  }
  return { src, id, line: nat(x.line), ...(x.end === true ? { end: true } : {}) };
}
function fix(x: unknown, as: Read): Saved | null {
  const now = fixSpot(x, as); if (!now || !isObj(x)) return null;
  const was = isObj(x.before) && typeof x.before.id === 'string' ? fixSpot(x.before, as) : null;
  return { ...now, t: nat(x.t), ...(x.peek === true ? { peek: true } : {}), ...(was ? { before: { ...was, ...((x.before as { live?: unknown }).live === true ? { live: true } : {}) } } : {}) };
}
/** 读进来，level 一律是 1 到 5 档：旧版存的 easy、hard、long 换过来 */
export const readSaved = (x: unknown): Saved | null => fix(x, STEP);
/** 【页面换完就删】换成 readSaved。level 还是老的三堆 */
export const fixSaved = (x: unknown): Saved | null => fix(x, PILE);
