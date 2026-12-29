// 【系统：句子】今天学哪几句新的、复习哪几句、每组学到哪了。纯函数，「今天」由参数传进来。先读 docs/系统.md、docs/练到哪了.md。
import { due, stateOf } from '../memory';
import type { MemBox } from '../store';
import type { Group, Phrases } from './data';
import type { Own } from './own';

/** 200 句，加上他自己收来的。own 是 getOwn 给的，没有就只管 200 句 */
export interface All extends Phrases { own?: Own }

const orders = new WeakMap<Group, string[]>();
/** 一组里的先后：对方说的、他要说的匀着来，各自照稿子的先后。学几句停在哪，两样都有 */
export function orderOf(all: Phrases, g: Group): string[] {
  let xs = orders.get(g); if (xs) return xs;
  const at = (side: 'them' | 'me') => { const ids = g.lines.filter((id) => all.lines[id]?.side === side); return ids.map((id, i) => ({ id, at: (i + 0.5) / ids.length })); };
  orders.set(g, xs = [...at('them'), ...at('me')].sort((a, b) => a.at - b.at).map((x) => x.id)); return xs;
}
/** 今天学过几句新的（点了「认识」的不占份额） */
export const learned = (box: MemBox, day: number): number => Object.entries(box.items).filter(([id, m]) => id.startsWith('s:') && m.n > 0 && m.from === day && !m.easy).length;
/** 今天还没学的新的：每天的份额减去今天学过的，照组往下。more：今天的学完了，还想再学几句 */
export function news(box: MemBox, all: Phrases, day: number, more = 0): string[] {
  const room = Math.max(0, box.set.lines - learned(box, day)) + more;
  return room ? all.groups.flatMap((g) => orderOf(all, g)).filter((id) => !Object.hasOwn(box.items, id)).slice(0, room) : [];
}
/** 今天要复习、还没答的：200 句里到日子的，和他自己收来的。最可能忘了的在前；自己收来还没考过的排在后面。all.own 是早先备的也行，答过一句少一句 */
export function dues(box: MemBox, all: All, day: number): string[] {
  const left = (id: string) => { const m = Object.hasOwn(box.items, id) ? box.items[id] : undefined; return !m || (!m.off && !(m.n > 0 && m.last >= day)); }, own = new Set(all.own?.due.filter(left)), known = due(box, '', day).filter((id) => (id.startsWith('s:') ? Object.hasOwn(all.lines, id) : own.has(id))), first = new Set(known);
  return [...known, ...[...own].filter((id) => !first.has(id))];
}

export type State = 'new' | 'learning' | 'mastered';
/** 几句里，在学几句、掌握几句 */
export interface Tally { all: number; learning: number; mastered: number }
export interface Shelf extends Tally { id: string; name: string; lines: { id: string; side: 'them' | 'me'; state: State }[]; /** 正学到这一组：还有没学过的，头一组 */ now?: true }
const tally = (xs: State[]): Tally => ({ all: xs.length, learning: xs.filter((s) => s === 'learning').length, mastered: xs.filter((s) => s === 'mastered').length });
/** 列表用的：每组学到哪、每句的状态，两边各掌握几句。点了「不再复习」又没掌握的，照样写在学 */
export function shelves(box: MemBox, all: Phrases): { groups: Shelf[]; them: Tally; me: Tally } {
  const groups = all.groups.map((g): Shelf => { const lines = g.lines.flatMap((id) => (all.lines[id] ? [{ id, side: all.lines[id].side, state: stateOf(box.items[id]) }] : [])); return { id: g.id, name: g.name, lines, ...tally(lines.map((l) => l.state)) }; });
  const next = groups.find((g) => g.lines.some((l) => l.state === 'new')); if (next) next.now = true;
  const side = (s: 'them' | 'me') => tally(groups.flatMap((g) => g.lines.flatMap((l) => (l.side === s ? [l.state] : [])))); return { groups, them: side('them'), me: side('me') };
}
