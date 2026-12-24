/**
 * 他要说的一句，对方先说的是哪一句。练说、复习都照它：配错了，他会照着背错的（二轮老师：29 处）。
 *
 * 三种都是人看过的，别的一律不配、不放对方那句：
 *   1. 问法自己带着的答法（内容里逐句配的）
 *   2. data/pairs.json：「怎么答」里没有哪种问法带着的那几句，还有拆到别的问里去了的（老记录里有）。手写的，一句一句念过；null 是念过了、配哪句都接不上
 *   3. data/leads.json：「你要怎么说」。tools/leads.mjs 找的，逐句念过；找错的写在它的 NOT、USE 里
 * 加了新的答法，pairs.test.ts 会报出来：念一遍，再写进 pairs.json。
 */
import leads from '../data/leads.json';
import table from '../data/pairs.json';
import type { Phrase, Unit } from '../types';

const pairs = table as Record<string, string | null>;
/** 哪一句：「1.1-Q1/9」一问的第几种问法 ／ 「6.2-01/4」对话里的第几句 */
export const pairOf = (id: string): string | null => (id in pairs ? pairs[id] : (leads as Record<string, string>)[id] ?? null);
/** 同一件事里的那一句。撤了的、没有录音的不算 */
export function lineAt(unit: Unit, place: string | null): Phrase | undefined {
  if (!place) return undefined; const i = place.lastIndexOf('/'), at = place.slice(0, i), n = Number(place.slice(i + 1));
  const ask = unit.asks.find((a) => a.id === at), v = ask?.variants[n], p = ask ? (v?.off ? undefined : v) : unit.clips.find((c) => c.id === at)?.lines[n];
  return p?.recording ? p : undefined;
}
