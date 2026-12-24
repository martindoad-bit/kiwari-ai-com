/** 「找」里挑的一组：叫什么名字，存过没有。纯函数，测试在 find-kit.test.ts */
import { SCENES, UNITS } from '../content';
import { find, common, place } from '../copy';
import type { Filter } from '../types';

const { group } = find;
/** 三个以内一个一个写出来；再多，写有几处、几件 */
const FEW = 3;
/** 挑的这些叫什么：「公司、会议室、总机 · 实战」。整个地方写名牌，只挑了几件的写那几件 */
export function groupName({ places, levels, fresh }: Pick<Filter, 'places' | 'levels' | 'fresh'>): string {
  const on = SCENES.flatMap((s) => (places.includes(String(s.no)) ? [place.signs[s.no]] : s.units.filter((u) => places.includes(u)).map((u) => UNITS[u].name)));
  const scenes = new Set(places.map((p) => UNITS[p]?.scene ?? Number(p))), all = [...scenes].map((no) => place.signs[no]);
  const where = !places.length ? group.anywhere : on.length <= FEW ? on.join('、') : on.length > scenes.size && all.length <= FEW ? group.units(all, on.length) : group.places(scenes.size);
  return [where, levels.map((w) => common.levels[w].name).join('、'), fresh ? group.fresh : ''].filter(Boolean).join(' · ').slice(0, 40);
}
const key = (f: Filter) => JSON.stringify([[...f.places].sort(), [...f.levels].map(String).sort(), f.fresh, f.order]);
/** 挑的是不是一样。先后不算 */
export const sameFilter = (a: Filter, b: Filter) => key(a) === key(b);
