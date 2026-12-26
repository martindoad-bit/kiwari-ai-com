/** 首页的几条判断：最上面那张大卡出什么，方图怎么分组。纯函数，测试在 Home.test.ts */
import { UNITS } from '../content';
import { home } from '../copy';
import { headOf } from '../engine';
import { baseOf, firstOf, lastStay, lastWay, pileOf, stayKey, stayOf } from '../play/list';
import type { DeckView } from '../play/deck';
import type { Learn } from '../types';
import { playable, tilesOf } from './place-kit';

/** 方图：六组，一组三个，照生活分。寺子屋（0）不在组里，单独一条，在最下面 */
export const GROUPS: { id: keyof typeof home.groups; places: number[] }[] = [
  { id: 'eat', places: [1, 2, 9] }, { id: 'out', places: [4, 15, 10] }, { id: 'sick', places: [5, 17, 8] },
  { id: 'house', places: [6, 3, 18] }, { id: 'paper', places: [11, 16, 12] }, { id: 'work', places: [7, 13, 14] },
];
export const TEMPLE = 0;

/** 一段都没听过的，从这件事开始 */
export const FIRST_UNIT = '1.1';
/** k 哪件事（'1.1'）或者哪个地方随机播放（'s1'）；way 键上写什么；clip 点了会放哪一段：开始听是头一段，继续听是停着的那段，别的没有；here 现在放着的就是它 */
export interface Card { k: string; way: 'start' | ReturnType<typeof lastWay>; clip?: string; here: boolean }
/** 大卡放哪件事。正放着的就是它，键是「继续听」：点了回播放页，不打断 */
export function cardOf(learn: Learn, v: Pick<DeckView, 'src' | 'ids' | 'at' | 'playing' | 'before'>): Card {
  const last = lastStay(learn), k = last ?? FIRST_UNIT, now = v.playing && !v.before ? stayKey(v.src, v.ids, v.at) : null;
  if (now && baseOf(now) === k) return { k, way: 'resume', clip: v.ids[v.at], here: true };
  const way = last ? lastWay(learn, k) : 'start', { level } = learn.prefs;
  return { k, way, clip: way === 'start' ? firstOf(learn, pileOf(k, level)) : way === 'resume' ? stayOf(learn, k, level)?.clip : undefined, here: false };
}
/** 名字底下那行小字：头一次写那个键怎么用，停在半路写停在哪一段。没有就不留空行 */
export const lineOf = ({ way, clip }: Pick<Card, 'way' | 'clip'>): string | undefined => (way === 'start' ? home.first : clip ? headOf(clip)?.s : undefined);
/** 没网的时候放不放得出来。随机播放的，看那个地方有没有一件放得出来 */
export const canPlay = (k: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => (UNITS[k] ? [k] : tilesOf(Number(k.slice(1)))).some((u) => playable(u, have, learn));
