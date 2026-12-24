/** 存着的播放列表（kiwari.queue）。读进来先查一遍：坏的修好，修不好的当没有，绝不让界面白屏。测试在 queue.test.ts */
import { UNITS } from '../content';
import { headOf } from '../engine';
import { fixFilter, isObj } from '../store/shape';
import type { Before, Source } from './deck';
import { isMade } from './virtual';

export interface Saved { src: Source | null; ids: string[]; at: number; line: number; t: number; /** 停在这一段的结尾 */ end?: boolean; before?: Before }

const BYS = ['search', 'heard', 'later', 'book', 'ask', 'link'] as const, nat = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.floor(x) || 0 : 0);
/** 是哪儿来的，认不出就当不知道：列表照样能放，顶上写现在这一段在哪 */
function fixSrc(x: unknown): Source | null {
  if (!isObj(x)) return null;
  if (x.by === 'filter') return isObj(x.filter) && Array.isArray(x.filter.places) ? { by: 'filter', filter: fixFilter(x.filter, null), seed: nat(x.seed), ...(x.mix === true ? { mix: true } : {}) } : null;
  if (x.by === 'unit') return typeof x.unit === 'string' && UNITS[x.unit] ? { by: 'unit', unit: x.unit } : null;
  const by = BYS.find((b) => b === x.by); return by ? { by } : null;
}
/** 撤掉了的、编号不对的几段拿掉；停着的那一段不在了，就停在它原来的位置。一段都不剩返回 null */
function fixList(x: unknown): { src: Source | null; ids: string[]; at: number; line: number; end?: true } | null {
  if (!isObj(x) || !Array.isArray(x.ids)) return null;
  const was = nat(x.at), good = (id: unknown): id is string => typeof id === 'string' && (isMade(id) || !!headOf(id)), ids = x.ids.filter(good); if (!ids.length) return null;
  const at = x.ids.slice(0, was).filter(good).length, same = good(x.ids[was]);
  return { src: fixSrc(x.src), ids, at: Math.min(at, ids.length - 1), line: same ? nat(x.line) : 0, ...(same && x.end === true ? { end: true } : {}) };
}
export function fixSaved(x: unknown): Saved | null {
  const list = fixList(x); if (!list || !isObj(x)) return null;
  const b = isObj(x.before) ? x.before : null, was = fixList(b);
  return { ...list, t: nat(x.t), ...(b && was ? { before: { ...was, loop: b.loop === 'clip' || b.loop === 'line' ? b.loop : 'list', ...(b.live === true ? { live: true } : {}), ...(b.once === true ? { once: true } : {}), ...(b.trial === true ? { trial: true } : {}) } } : {}) };
}
