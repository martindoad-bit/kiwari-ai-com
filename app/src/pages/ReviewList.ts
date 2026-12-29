/** 复习页下面的单子：他自己收来的，哪天再来。摆什么问 review/list.ts，哪天来问 mem 和【句子】。纯函数，测试在 ReviewList.test.ts */
import { dayNo, headOf, sceneNoOf } from '../engine';
import { stateOf } from '../memory';
import { answered, bare, fateOf, idOf, noteOf, spotOf, topicOf, wonAs, zhOnly } from '../review/cards';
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

type How = 'ear' | 'say' | 'wrong';
/** 哪天没过、怎么没过的：没听懂、自己没说出来、选错了。后来又过了的，写哪天、叫什么 */
interface Miss { side: Side; how: How; day: number; won?: { day: number; how: How } }
/** 200 句里的哪一句，原来是哪一问的哪种说法 */
const BY = new Map([...FROM].map(([id, at]) => [at, id]));
/** 这一句在对话、口语里没过的几回。「はい还是いえ」、该怎么回没答对的不算：不来考。200 句里答错了的也不算：会记回原来那一问（review/reviewed.ts），看着像他收来的，可它自己会来 */
function missesOf(learn: Learn, x: Item, mem: MemBox): Miss[] {
  const n = x.line ? undefined : noteOf(learn, x.key), line = x.line ?? (n?.from.clip ? `${n.from.clip}/${n.from.line}` : null), topic = topicOf(learn, x.key);
  return fateOf(learn, x.key).flatMap((y): Miss[] => {
    if ((y.line !== line && y.at !== topic) || y.lane === 'word' || (y.lane === 'ear' && answered(y))) return [];
    const side = y.lane, day = y.ok ? y.was! : y.day, won = y.won ?? (y.mended ? day : undefined), id = line && BY.get(line), as = wonAs(y);
    if (id && mem.items[id]?.tries.some((t) => t.g === 1 && t.day === day && sideOf(t.k) === side)) return [];
    return [{ side, how: side === 'ear' ? 'ear' : y.pick ? 'wrong' : 'say', day, ...(won === undefined || as === 'word' ? {} : { won: { day: won, how: as } }) }];
  });
}
/** 是哪句话，去了标点。常用说法的一问里没记日文，不知道，是空的 */
function jaOf(learn: Learn, x: Pick<Item, 'key' | 'line'>): string { const n = x.line ? undefined : noteOf(learn, x.key); return n ? bare(n.from.ja || n.ja) : learn.cards[`m:${x.line}`]?.ja ?? ''; }

/** 一字不差的几处是同一句，只考一处，日子也记在那一处：考过的，再是收藏的，再是编号小的。跟【句子】一样挑（phrases/own.ts 的 merged） */
function placesIn(learn: Learn, mem: MemBox): Map<string, string> {
  const by = new Map<string, { id: string; note: boolean }[]>(), add = (ja: string, id: string, note: boolean) => { if (ja) by.set(ja, [...by.get(ja) ?? [], { id, note }]); }, last = (id: string) => mem.items[id]?.last ?? -1;
  for (const n of learn.book) if (n.kind === 'line' && !zhOnly(n.id) && !learn.cards[`n:${n.id}`]?.off) add(bare(n.from.ja || n.ja), memId(learn, { key: `n:${n.id}` })!, true);
  for (const [key, c] of Object.entries(learn.cards)) if (key[0] === 'm' && c.ja && !c.off && c.tried.some((t) => !t.ok)) add(c.ja, `l:${idOf(key)}`, false);
  return new Map([...by].map(([ja, xs]) => [ja, xs.sort((a, b) => last(b.id) - last(a.id) || Number(b.note) - Number(a.note) || (a.id < b.id ? -1 : 1))[0].id]));
}
/** 最近那天答的。一天里有几回的，听最差的：哪天再来是照它排的（memory/index.ts），两台设备合起来的先后也会乱 */
const lately = (m: Mem): Mem['tries'][number] | undefined => { const ts = m.tries.filter((t) => t.day === m.last); return ts.length ? ts.reduce((a, b) => (b.g <= a.g ? b : a)) : m.tries.at(-1); };
/** 换了一天又过了的几句，itemsIn 里第二天就没有了 */
function wonIn(learn: Learn): Item[] {
  return Object.entries(learn.cards).flatMap(([key, c]) => (c.off || key[0] === 'c' ? [] : fateOf(learn, key).flatMap((x): Item[] => {
    if (!x.line || x.won === undefined || x.lane === 'word') return []; const { clip } = spotOf(`m:${x.line}`), unit = headOf(clip) ? homeUnit(clip) : unitIn(learn, key);
    return [{ id: `${x.lane} ${x.at}`, key, tab: 'line', line: x.line, kept: false, unit, scene: unit ? sceneNoOf(unit) : null, at: x.won * DAY, off: false, len: 12 }];
  })));
}

/**
 * 句子有四种：没听懂的、没说出来的（换你说选错的也是，裁决 137）、收藏的、手动添加的，跟会考的是同一批（phrases/own.ts 的 mineIn）。一字不差的几处，又没听懂又没说出来的，都是一条。
 * 小签只说一件事：现在怎么样了，跟右边哪天再来对得上。
 *   复习里考过的　照最近一回的打分（mem 的 tries）：答对了、没答对（蒙对的也是，裁决 139）；自己说的那种题，写他自己按的：说出来了、没说出来。别处练的不算：日子不跟着变。
 *   考过以后，听对话、说的时候又没过的　又成了没听懂、没说出来：明天就来（phrases/own.ts 的 slipped）。
 *   还没考过的　怎么收来的：没听懂、没说出来、收藏。换了一天在别处又过了的，不来考了：当天写听懂了、说出来了，第二天拿走。
 * 考过的，掌握了才拿走（记忆曲线的 stateOf）；收藏的一直在。
 */
export function ownIn(learn: Learn, mem: MemBox, now: number, twins: Twins = NONE): Own[] {
  const today = dayNo(now), places = placesIn(learn, mem), out: Own[] = [], by = new Map<string, { x: Item; misses: Miss[] }[]>();
  for (const x of [...itemsIn(learn, now), ...wonIn(learn)]) {
    if (x.tab !== 'line') { out.push({ ...x, mem: null, side: 'ear' }); continue; }
    const misses = missesOf(learn, x, mem); if (!x.kept && !misses.length) continue;
    const k = jaOf(learn, x) || memId(learn, x)!; by.set(k, [...by.get(k) ?? [], { x, misses }]);
  }
  for (const [ja, xs] of by) {
    const kept = xs.filter(({ x }) => x.kept), had = kept.map(({ x }): Side => (x.key.startsWith('n:s:') ? 'say' : 'ear')), misses = xs.flatMap((y) => y.misses).sort((a, b) => b.day - a.day), same = (y: Miss) => y.won?.day === y.day, live = misses.filter((y) => !y.won || same(y)), sides = new Set([...had, ...(live.length ? live : misses).map((y) => y.side)]), twin = twins.get(ja);
    // 200 句里那句已经在学了，这一样就不另外考，跟着它的日子
    const id = twin && sides.size === 1 && sides.has(twin.side) ? twin.id : places.get(ja) ?? memId(learn, xs[0].x)!, m = Object.hasOwn(mem.items, id) ? mem.items[id] : undefined, last = m && lately(m);
    // 没过的当天又对了，不算过：明天照样来。同一天里复习先答对、后来又没听懂的，听后来的
    const lost = misses.find((y) => (!y.won || same(y)) && (!last || y.day > last.day || (y.day === last.day && last.g > 1 && !y.won))), just = last ? undefined : misses.find((y) => y.won?.day === today && !same(y));
    const now: { side: Side; missed: How; mended?: true } | undefined = lost ? { side: lost.side, missed: lost.how } : last ? { side: sideOf(last.k), missed: last.k === 'say' ? 'say' : 'wrong', ...(last.g > 1 ? { mended: true } : {}) } : just && { side: just.side, missed: just.won!.how, mended: true };
    // 考它以前早就过了的，不是因为它才考的（200 句里正好也学到这一句）
    if (!kept.length && !lost && !just && !(m && last && stateOf(m) === 'learning' && misses.some((y) => !y.won || y.won.day >= m.from))) continue;
    // 收藏的一条都不少：取消收藏只在这儿
    for (const [i, { x }] of (kept.length ? kept : xs.slice(0, 1)).entries()) { const { missed: _, mended: __, ...base } = x; out.push({ ...base, ...now, mem: id, side: now?.side ?? had[i] }); }
  }
  return out;
}

/** 哪天再来，离今天几天。today、soon：【句子】给的今天、明天要来的几句：考过以后又没听懂的，记的日子还远，可明天就来。还排不上日子的（攒了几十句，一天先来十句）是 null，不写 */
export function whenOf(id: string | null, mem: MemBox, day: number, today: Pick<ReadonlySet<string>, 'has'>, soon: ReadonlySet<string>): number | null {
  if (!id) return null; if (today.has(id)) return 0; if (soon.has(id)) return 1;
  const m = mem.items[id]; return m && !m.off && m.due > day ? m.due - day : null;
}
