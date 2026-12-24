/** 正在放的是哪儿的什么事：「便利店 · 结账」。顶上、小播放条、锁屏都写它 */
import { common } from '../copy';
import { nameOf } from '../world/names';
import type { DeckView } from './deck';
import { isMade, unitAt } from './list';

export function whereOf({ src, ids, at }: Pick<DeckView, 'src' | 'ids' | 'at'>): string {
  const id = ids[at]; if (!id) return '';
  if (isMade(id)) return common.names.review;
  return nameOf(unitAt(src, ids, at));
}
