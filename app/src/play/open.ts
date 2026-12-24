/** 从别的页面开始放：排好列表，去播放页。都要在点击里直接叫，不然 iPhone 不让出声 */
import { getHas } from '../content';
import { headOf, orderOf, poolOf, reorder, sceneNoOf, setFilter, setMix, startOf, visit, type Has } from '../engine';
import { stored } from '../offline';
import { later } from '../quiet';
import { go } from '../router';
import { getLearn, update } from '../store';
import { UNITS, unitOf } from '../content';
import type { Filter, Order, Place } from '../types';
import { deck, type Source } from './deck';

let has: Has | undefined;
/** 地方页、找打开时叫一次：排列表时知道哪段里有手帐记过的东西，读好了叫一下 then。只有「记过的先」用得上，别的顺序等有空了再读 */
export function ready(order: Order, then: () => void): () => void {
  const get = () => getHas().then((h) => { has = h; then(); }, () => {});
  if (order !== 'met') return later(get);
  void get(); return () => {};
}
const placeOf = (id: string): Place => ({ scene: sceneNoOf(id), unit: id.includes('.L') ? null : unitOf(id) });

/** 照这些条件排出来的列表 */
export const listFor = (f: Filter, seed = 0): string[] => orderOf(getLearn(), f, has, seed);
/** 按挑好的条件放。没网时只放存着的几段。id：从列表里的这一段开始。记住这次挑的；mix：在「找」里挑的、存下的一组，跟地方页各记各的。没有一段对得上时返回 false */
export function playFilter(f: Filter, o: { id?: string; seed?: number; mix?: true } = {}): boolean {
  const seed = o.seed ?? (f.order === 'rand' ? Math.floor(Math.random() * 1e6) : 0), all = listFor(f, seed), here = stored(all), ids = o.id && !here.includes(o.id) ? all : here, at = o.id ? Math.max(0, ids.indexOf(o.id)) : startOf(getLearn(), ids);
  if (!ids.length) return false;
  update((l) => { const n = (o.mix ? setMix : setFilter)(l, f); return f.places.length === 1 ? visit(n, /\./.test(f.places[0]) ? { scene: UNITS[f.places[0]].scene, unit: f.places[0] } : { scene: Number(f.places[0]), unit: null }) : n; });
  deck.open({ by: 'filter', filter: f, seed, ...(o.mix ? { mix: true } : {}) }, ids, at); go('/play');
  return true;
}
/** 从找、听过的、手帐这些地方点开一段：临时插进来，放完这一段就回到原来那张列表。line：直接到第几句；不写，上次停在半路的就从那里接 */
export function playList(by: Exclude<Source, { by: 'filter' }>, ids: string[], id: string, line?: number) {
  const at = Math.max(0, ids.indexOf(id));
  if (headOf(id)) update((l) => visit(l, placeOf(id)));
  deck.open(by, ids, at, { line }); go('/play');
}
/** 「听这些」：整张从头放完，再回到原来那张 */
export const playAll = (by: Exclude<Source, { by: 'filter' }>, ids: string[]) => { deck.open(by, ids, 0, { all: true }); go('/play'); };
/** 手帐里的句子（'book'、'book/last'…）、一件事的各种问法（'ask/1.1-Q1'）、你要说的（'say/1.1'） */
export const playMade = (id: string, by: 'book' | 'ask') => { deck.open({ by }, [id], 0); go('/play'); };

/** 只换顺序。去掉了的不会因此回来 */
export function reorderNow(order: Order) {
  const { ids, at, src } = deck.view, seed = Math.floor(Math.random() * 1e6), now = ids[at];
  if (src?.by !== 'filter') { const x = reorder(ids, at, order, seed); deck.relist(x.ids, x.at); return; }
  // 照条件挑的：「轮着来」要按听过没有重新排，不只是把地方错开
  const f = { ...src.filter, order }, on = new Set(ids), all = listFor(f, seed).filter((x) => on.has(x)), i = order === 'seq' ? all.indexOf(now) : -1, got = new Set(all);
  const rest = [...all.filter((x) => x !== now), ...ids.filter((x) => x !== now && !got.has(x))];
  if (i >= 0) deck.relist([...rest.slice(0, i), now, ...rest.slice(i)], i, { ...src, filter: f, seed }); else deck.relist([now, ...rest], 0, { ...src, filter: f, seed });
  update((l) => (src.mix ? setMix : setFilter)(l, { order }));
}
export { poolOf };
