/** 复习页下面的单子：他自己收来的，哪天再来。摆什么问 review/list.ts，哪天来问 mem 和【句子】。纯函数，测试在 ReviewList.test.ts */
import { dayNo, headOf, sceneNoOf } from '../engine';
import { stateOf } from '../memory';
import { bare, fateOf, idOf, noteOf, spotOf, wonAs, zhOnly } from '../review/cards';
import { FROM } from '../review/from';
import { homeUnit, unitIn } from '../review/group';
import { itemsIn, type Item } from '../review/list';
import type { Mem, MemBox } from '../store';
import type { Learn } from '../types';

/** 单子上的一条，在 kiwari.mem 里记成什么：l:1.1-01/2 内容里的一句，n:… 手动添加的（phrases/own.ts 是这么记的）。词、说法、对话没有 */
export function memId(learn: Learn, x: Pick<Item, 'key' | 'line'>): string | null {
  if (x.line) return `l:${x.line}`; const n = noteOf(learn, x.key); return x.key[0] !== 'n' || n?.kind !== 'line' ? null : n.id.startsWith('l:') ? n.id : x.key;
}
const DAY = 86400000, NONE: Twins = new Map();
/** 考听还是考说（phrases/own.ts 的 Lane）。答的时候，看着中文选、拼、说的，是说 */
export type Side = 'ear' | 'say';
export const sideOf = (k: string): Side => (k === 'pick' || k === 'build' || k === 'say' ? 'say' : 'ear');
/** 200 句里已经在学的，按是哪句话找（ReviewStock.ts 的 twinsOf） */
export type Twins = ReadonlyMap<string, { id: string; side: Side }>;
/** 单子上的一条 */
export interface Own extends Item { /** kiwari.mem 里是哪一条，哪天再来看它。词、说法、对话没有 */ mem: string | null; /** 考听还是考说。两样都考的，是最近没过的那样 */ side: Side }

/** 没过的是听还是说。itemsIn 的编号开头写着（「say s=お願いします」），收藏的看是怎么没过的。「はい还是いえ」、该怎么回没答对的是 null：不来考 */
function missSide(learn: Learn, x: Item): Side | null {
  if (x.missed === 'ear' || x.missed === 'say') return x.missed; if (x.missed !== 'wrong') return null;
  return (x.kept ? fateOf(learn, x.key).some((y) => y.lane === 'say' && y.pick) : x.id.startsWith('say ')) ? 'say' : null;
}
/** 200 句里的哪一句，原来是哪一问的哪种说法 */
const BY = new Map([...FROM].map(([id, at]) => [at, id]));
/** 200 句里答错了，也会记回原来那一问（review/reviewed.ts），看着像他收来的一句。它自己会来，不是他收的，不摆 */
const isEcho = (x: Item, side: Side, mem: MemBox) => { const id = x.line && BY.get(x.line); return !!id && !!mem.items[id]?.tries.some((t) => t.g === 1 && t.day * DAY === x.at && sideOf(t.k) === side); };
/** 是哪句话，去了标点。常用说法的一问里没记日文，不知道，是空的 */
function jaOf(learn: Learn, x: Pick<Item, 'key' | 'line'>): string { const n = x.line ? undefined : noteOf(learn, x.key); return n ? bare(n.from.ja || n.ja) : learn.cards[`m:${x.line}`]?.ja ?? ''; }

/** 一字不差的几处是同一句，只考一处，日子也记在那一处：考过的，再是收藏的，再是编号小的。跟【句子】一样挑（phrases/own.ts 的 merged） */
function placesIn(learn: Learn, mem: MemBox): Map<string, string> {
  const by = new Map<string, { id: string; note: boolean }[]>(), add = (ja: string, id: string, note: boolean) => { if (ja) by.set(ja, [...by.get(ja) ?? [], { id, note }]); }, last = (id: string) => mem.items[id]?.last ?? -1;
  for (const n of learn.book) if (n.kind === 'line' && !zhOnly(n.id) && !learn.cards[`n:${n.id}`]?.off) add(bare(n.from.ja || n.ja), memId(learn, { key: `n:${n.id}` })!, true);
  for (const [key, c] of Object.entries(learn.cards)) if (key[0] === 'm' && c.ja && !c.off && c.tried.some((t) => !t.ok)) add(c.ja, `l:${idOf(key)}`, false);
  return new Map([...by].map(([ja, xs]) => [ja, xs.sort((a, b) => last(b.id) - last(a.id) || Number(b.note) - Number(a.note) || (a.id < b.id ? -1 : 1))[0].id]));
}
/** 过了是哪天，怎么过的：自己说出来的（听懂的）、选对的 */
interface Won { day: number; how: Item['missed'] }
/** 换了一天又过了的几句，itemsIn 里第二天就没有了。还没掌握的过几天还要来，先不拿走 */
function wonIn(learn: Learn): (Item & { won: Won })[] {
  return Object.entries(learn.cards).flatMap(([key, c]) => (c.off || key[0] === 'c' ? [] : fateOf(learn, key).flatMap((x) => {
    if (!x.line || x.won === undefined || x.lane === 'word') return []; const { clip } = spotOf(`m:${x.line}`), unit = headOf(clip) ? homeUnit(clip) : unitIn(learn, key), missed = wonAs(x);
    return [{ id: `${x.lane} ${x.at}`, key, tab: 'line' as const, line: x.line, kept: false, missed, unit, scene: unit ? sceneNoOf(unit) : null, at: x.won * DAY, off: false, len: 12, won: { day: x.won, how: missed } }];
  })));
}
/** 没说出来的，在新复习里过了没有。答对了不一定记回卡上，看 mem。自己没说出来的，要自己说出来才算：选对了不等于说得出口 */
function saidIn(learn: Learn, x: Item, m: Mem | undefined): Won | undefined {
  const t = m?.tries.filter((y) => sideOf(y.k) === 'say').at(-1); if (!t || t.g === 1 || (x.missed === 'say' && t.k !== 'say')) return undefined;
  const miss = Math.max(-1, ...fateOf(learn, x.key).flatMap((y) => (y.lane === 'say' && y.won === undefined ? [y.day] : []))); return t.day > miss ? { day: t.day, how: t.k === 'say' ? 'say' : 'wrong' } : undefined;
}

/**
 * 句子有四种：没听懂的、没说出来的（换你说选错的也是，裁决 137）、收藏的、手动添加的，跟会考的是同一批（phrases/own.ts 的 mineIn）。
 * 没过的，答对一回还不拿走：过几天还要再来，等掌握了才拿走（记忆曲线的 stateOf）。一字不差的几处，又没听懂又没说出来的，都是一条。
 */
export function ownIn(learn: Learn, mem: MemBox, now: number, twins: Twins = NONE): Own[] {
  const today = dayNo(now), places = placesIn(learn, mem), out: Own[] = [], by = new Map<string, (Item & { won?: Won })[]>();
  for (const x of [...itemsIn(learn, now), ...wonIn(learn)]) {
    if (x.tab !== 'line') { out.push({ ...x, mem: null, side: 'ear' }); continue; }
    const side = missSide(learn, x); if (!x.kept && (!side || isEcho(x, side, mem))) continue;
    const k = jaOf(learn, x) || memId(learn, x)!; by.set(k, [...by.get(k) ?? [], x]);
  }
  for (const [ja, xs] of by) {
    const kept = xs.filter((x) => x.kept), had = kept.map((x): Side => (x.key.startsWith('n:s:') ? 'say' : 'ear')), sides = new Set([...had, ...xs.flatMap((x) => missSide(learn, x) ?? [])]), twin = twins.get(ja);
    // 200 句里那句已经在学了，这一样就不另外考，跟着它的日子
    const id = twin && sides.size === 1 && sides.has(twin.side) ? twin.id : places.get(ja) ?? memId(learn, xs[0])!, learning = !kept.length && stateOf(mem.items[id]) === 'learning';
    const [top] = xs.flatMap((x) => {
      const side = missSide(learn, x), won = x.won ?? (side === 'say' ? saidIn(learn, x, mem.items[id]) : undefined); if (!side) return [];
      // 今天过的，今天还摆着，小签换掉
      return !won ? [{ side, missed: x.missed, mended: x.mended, at: x.at, x }] : won.day === today || learning ? [{ side, missed: won.how, mended: true, at: won.day * DAY, x }] : [];
    }).sort((a, b) => Number(!!a.mended) - Number(!!b.mended) || b.at - a.at);
    // 收藏的一条都不少：取消收藏只在这儿
    for (const [i, x] of (kept.length ? kept : top ? [top.x] : []).entries()) { const { missed: _, mended: __, won: ___, ...base } = x; out.push({ ...base, ...(top ? { missed: top.missed, ...(top.mended ? { mended: true } : {}), at: Math.max(kept.length ? x.at : 0, top.at) } : {}), mem: id, side: top?.side ?? had[i] }); }
  }
  return out;
}

/** 哪天再来，离今天几天。today、soon：【句子】给的今天、明天要来的几句。还排不上日子的（攒了几十句，一天先来十句）是 null，不写 */
export function whenOf(id: string | null, mem: MemBox, day: number, today: Pick<ReadonlySet<string>, 'has'>, soon: ReadonlySet<string>): number | null {
  if (!id) return null; if (today.has(id)) return 0;
  const m = mem.items[id]; return m && !m.off && m.due > day ? m.due - day : soon.has(id) ? 1 : null;
}
