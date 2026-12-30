/** 复习页下面的单子：他自己收来的，哪天再来。摆什么问 review/list.ts，哪天来问 mem 和【句子】。纯函数，测试在 ReviewList.test.ts */
import { dayNo, dropNote, headOf, sceneNoOf } from '../engine';
import { FLAGS } from '../flags';
import { stateOf } from '../memory';
import { keyOf, sames } from '../phrases';
import { mute } from '../review';
import { answered, fateOf, idOf, noteOf, spotOf, topicOf, wonAs, zhOnly } from '../review/cards';
import { FROM } from '../review/from';
import { homeUnit, unitIn } from '../review/group';
import { itemsIn, type Item } from '../review/list';
import type { Mem, MemBox } from '../store';
import type { Learn, Note } from '../types';

/** 收来的一处，在 kiwari.mem 里记成什么：l:1.1-01/2 内容里的一句，n:… 手动添加的（phrases/own.ts 是这么记的）。词、说法、对话没有 */
function memId(learn: Learn, x: Pick<Item, 'key' | 'line'>): string | null {
  if (x.line) return `l:${x.line}`; const n = noteOf(learn, x.key); return x.key[0] !== 'n' || n?.kind !== 'line' ? null : n.id.startsWith('l:') ? n.id : x.key;
}
const DAY = 86400000;
/** 考听还是考说（phrases/own.ts 的 Lane）。答的时候，看着中文选、拼、说的，是说 */
export type Side = 'ear' | 'say';
export const sideOf = (k: string): Side => (k === 'pick' || k === 'build' || k === 'say' ? 'say' : 'ear');
/** 单子上的一条：一句话一行，在几处收的都在里面 */
export interface Own extends Item {
  /** kiwari.mem 里是哪一条，哪天再来看它。词、说法、对话，和不会再来考的，没有 */ mem: string | null; /** 考听还是考说。两样都考的，是最近没过的那样 */ side: Side;
  /** 几处的卡和收藏：取消收藏、不再复习，一起 */ keys: string[]; /** 在哪几处收的（1.1-01/3、1.1-Q1/2），新的在前 */ places: string[];
}

type How = 'ear' | 'say' | 'wrong';
/** 哪天没过、怎么没过的：没听懂、自己没说出来、没答对（选错了、该怎么回、はい还是いえ）。后来又过了的，写哪天、叫什么 */
interface Miss { side: Side; how: How; day: number; won?: { day: number; how: How } }
/** 200 句里的哪一句，原来是哪一问的哪种说法 */
const BY = new Map([...FROM].map(([id, at]) => [at, id]));
/** 收在哪一处。自己写的没有 */
function placeOf(learn: Learn, x: Pick<Item, 'key' | 'line'>): string | null { const n = x.line ? undefined : noteOf(learn, x.key); return x.line ?? (n?.from.clip ? `${n.from.clip}/${n.from.line}` : null); }
/** 这一句在对话、口语里没过的几回。「はい还是いえ」、该怎么回没答对的也算（裁决 143），小签写没答对。200 句里答错了的也不算：会记回原来那一问（review/reviewed.ts），看着像他收来的，可它自己会来 */
function missesOf(learn: Learn, x: Item, mem: MemBox): Miss[] {
  const line = placeOf(learn, x), topic = topicOf(learn, x.key);
  return fateOf(learn, x.key).flatMap((y): Miss[] => {
    if ((y.line !== line && y.at !== topic) || y.lane === 'word') return [];
    const side = y.lane, day = y.ok ? y.was! : y.day, won = y.won ?? (y.mended ? day : undefined), id = line && BY.get(line), as = wonAs(y);
    if (id && mem.items[id]?.tries.some((t) => t.g === 1 && t.day === day && sideOf(t.k) === side)) return [];
    return [{ side, how: answered(y) ? 'wrong' : side, day, ...(won === undefined || as === 'word' ? {} : { won: { day: won, how: as } }) }];
  });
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
 * 句子有四种：没听懂的（机器问的答错了也算，问哪样都算，裁决 143）、没说出来的（换你说选错的也是，裁决 137）、收藏的、手动添加的，跟会考的是同一批（phrases/own.ts 的 mineIn）。同一句话在几处收的、又没听懂又没说出来的，都是一条（phrases/own.ts 的 sames）。
 * 小签只说一件事：现在怎么样了，跟右边哪天再来对得上。
 *   复习里考过的　照最近一回的打分（mem 的 tries）：答对了、没答对（蒙对的也是，裁决 139）；自己说的那种题，写他自己按的：说出来了、没说出来。别处练的不算：日子不跟着变。
 *   考过以后，听对话、说的时候又没过的　又成了没听懂、没说出来：明天就来（phrases/own.ts 的 slipped）。
 *   还没考过的　怎么收来的：没听懂、没答对、没说出来、收藏。换了一天在别处又过了的，不来考了：当天写听懂了、答对了、说出来了，第二天拿走。
 * 考过的，掌握了才拿走（记忆曲线的 stateOf）；收藏的一直在。
 */
export function ownIn(learn: Learn, mem: MemBox, now: number): Own[] {
  const today = dayNo(now), all = sames(learn, mem), out: Own[] = [], by = new Map<string, { x: Item; misses: Miss[] }[]>(), at = new Map<string, string>();
  // 是哪句话，照【句子】的：收藏的认他存的那句，别处的认在哪儿
  const markOf = (n: Note) => keyOf(null, n.from.ja || n.ja) || `n:${n.id}`; for (const n of learn.book) if (n.kind === 'line' && n.from.clip) at.set(`${n.from.clip}/${n.from.line}`, markOf(n)); for (const [k, s] of all) for (const p of s.places) at.set(p, k);
  const whose = (x: Item): string => { const n = x.line ? undefined : noteOf(learn, x.key); return n ? (zhOnly(n.id) ? x.key : markOf(n)) : at.get(x.line!) ?? keyOf(x.line!, learn.cards[`m:${x.line}`]?.ja); };
  for (const x of [...itemsIn(learn, now), ...wonIn(learn)]) {
    if (x.tab !== 'line') { const p = placeOf(learn, x); out.push({ ...x, mem: null, side: 'ear', keys: [x.key], places: p ? [p] : [] }); continue; }
    const misses = missesOf(learn, x, mem); if (!x.kept && !misses.length) continue;
    const k = whose(x); by.set(k, [...by.get(k) ?? [], { x, misses }]);
  }
  for (const [k, xs] of by) {
    const it = all.get(k), kept = xs.filter(({ x }) => x.kept).sort((a, b) => b.x.at - a.x.at), misses = xs.flatMap((y) => y.misses).sort((a, b) => b.day - a.day), same = (y: Miss) => y.won?.day === y.day;
    // 几处合着看：这一处没过，后来在那一处过了，也算过了
    const live = misses.filter((y) => !misses.some((z) => z.side === y.side && !!z.won && z.won.day > y.day)), had = kept.map(({ x }): Side => (x.key.startsWith('n:s:') ? 'say' : 'ear')), sides = new Set([...had, ...(live.length ? live : misses).map((y) => y.side)]);
    // 200 句里那句已经在学了，这一样就不另外考，跟着它的日子
    const twin = it?.twin && Object.hasOwn(mem.items, it.twin.id) && sides.size === 1 && sides.has(it.twin.lane) ? it.twin.id : undefined, id = twin ?? it?.id ?? memId(learn, (kept[0] ?? xs[0]).x)!, m = Object.hasOwn(mem.items, id) ? mem.items[id] : undefined, last = m && lately(m);
    // 没过的当天又对了，不算过：明天照样来。同一天里复习先答对、后来又没听懂的，听后来的。还没考过、【句子】说要考的，就是还没过
    const lost = live.find((y) => !last || y.day > last.day || (y.day === last.day && last.g > 1 && !same(y))) ?? (it && !last && !kept.length ? misses[0] : undefined), just = last ? undefined : misses.find((y) => y.won?.day === today && !same(y));
    // 要考的才摆（问【句子】的 sames），掌握了拿走；今天在别处刚过的，今天还摆着
    if (!kept.length && !(it ? lost || (m && stateOf(m) === 'learning') : just)) continue;
    const now: { side: Side; missed: How; mended?: true } | undefined = it && lost ? { side: lost.side, missed: lost.how } : last ? { side: sideOf(last.k), missed: last.k === 'say' ? 'say' : 'wrong', ...(last.g > 1 ? { mended: true } : {}) } : just && { side: just.side, missed: just.won!.how, mended: true };
    const { x } = kept[0] ?? xs.find((y) => `l:${y.x.line}` === it?.id) ?? xs[0], { missed: _, mended: __, ...base } = x;
    out.push({ ...base, ...now, at: Math.max(...xs.map((y) => y.x.at)), off: kept.length > 0 && !it, mem: it && !(twin && !FLAGS.lines) ? id : null, side: now?.side ?? had[0], keys: [...new Set(xs.map((y) => y.x.key))], places: [...new Set([...it?.places ?? [], ...xs.flatMap((y) => placeOf(learn, y.x) ?? [])])] });
  }
  return out;
}

/** 哪天再来，离今天几天。today、soon：【句子】给的今天、明天要来的几句：考过以后又没听懂的，记的日子还远，可明天就来。还排不上日子的（攒了几十句，一天先来十句）是 null，不写 */
export function whenOf(id: string | null, mem: MemBox, day: number, today: Pick<ReadonlySet<string>, 'has'>, soon: ReadonlySet<string>): number | null {
  if (!id) return null; if (today.has(id)) return 0; if (soon.has(id)) return 1;
  const m = mem.items[id]; return m && !m.off && m.due > day ? m.due - day : null;
}

/** 取消收藏：几处收的一起。只动收藏，别的键跳过去 */
export const dropAll = (learn: Learn, keys: readonly string[], now: number): Learn => keys.reduce((l, k) => (k[0] === 'n' ? dropNote(l, idOf(k), now) : l), learn);
/** 点「不再复习」动哪几张卡。常用说法那一问的卡管着好几种问法，有别的卡就不动它：【句子】认是哪句话，别处的也不来了 */
export const cardsOf = (keys: readonly string[]): string[] => { const own = keys.filter((k) => k[0] !== 'q'); return own.length ? own : [...keys]; };
/** 不再复习 ／ 放回复习：几处一起 */
export const muteAll = (learn: Learn, keys: readonly string[], now: number, on: boolean): Learn => (on ? cardsOf(keys) : keys).reduce((l, k) => mute(l, k, now, on), learn);
