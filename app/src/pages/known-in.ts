/** 「会了的」里有什么：最上面是以前没听懂、没说出来，现在会了的那几句；再是开了花的问、熟了的事，按地方摆，最近开的在最前。纯函数，测试在 known-in.test.ts */
import { SCENES, UNITS } from '../content';
import { dayNo } from '../engine/day';
import { bloomed } from '../review';
import { fateOf, topicOf, wonAs } from '../review/cards';
import type { Learn } from '../types';

export interface KnownUnit { unit: string; /** 开了花的几问，新的在前 */ asks: { id: string; day: number }[]; /** 熟了：整枝 */ done: boolean; /** 最近一次是第几天 */ day: number }
export interface KnownPlace { scene: number; units: KnownUnit[]; day: number }
export function knownIn(learn: Pick<Learn, 'blooms' | 'done'>): KnownPlace[] {
  const units = new Map<string, KnownUnit>(), at = (unit: string, day: number) => { let u = units.get(unit); if (!u) units.set(unit, u = { unit, asks: [], done: false, day }); u.day = Math.max(u.day, day); return u; };
  for (const { ask: id, unit, at: day } of bloomed(learn)) at(unit, day).asks.push({ id, day });
  for (const [unit, t] of Object.entries(learn.done)) if (UNITS[unit]) at(unit, dayNo(t)).done = true;
  const late = (a: { day: number }, b: { day: number }) => b.day - a.day;
  return SCENES.flatMap(({ no, units: us }): KnownPlace[] => {
    const xs = us.flatMap((u) => units.get(u) ?? []).map((u) => ({ ...u, asks: [...u.asks].sort(late) })).sort(late);
    return xs.length ? [{ scene: no, units: xs, day: xs[0].day }] : [];
  }).sort(late);
}

/** 以前没听懂、没说出来、没答对的一句，后来过了。how：听懂了 ／ 自己说出来了 ／ 答对了（说的是三句里选对的，也是它），跟本子的小签一个说法 */
export interface Won { /** 哪一句：1.1-01/3 */ at: string; how: 'ear' | 'say' | 'wrong'; /** 过了的那天 */ day: number }
/** 离开本子的每一句都在这儿（review/cards.ts 的 fateOf），一句不少：它自己换一天对了的，这一问开了花的，换着说法两天没再错的。最近的在前 */
export function wonIn(learn: Learn): Won[] {
  const out = new Map<string, Won>(), topics = new Set<string>();
  for (const key of Object.keys(learn.cards)) {
    const topic = topicOf(learn, key); if (topics.has(topic)) continue; topics.add(topic);
    for (const x of fateOf(learn, key)) if (x.won !== undefined && x.line && x.lane !== 'word') { const id = `${x.lane} ${x.at}`; if (x.won > (out.get(id)?.day ?? 0)) out.set(id, { at: x.line, how: wonAs(x) as Won['how'], day: x.won }); }
  }
  return [...out.values()].sort((a, b) => b.day - a.day);
}
