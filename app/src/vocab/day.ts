// 【系统：单词】今天学哪几个、复习哪几个，每本学到哪。先读 docs/系统.md。
/** 都是纯函数：日子（dayNo）、记录、词库全由外面传进来。哪天再来、算不算掌握是【记忆曲线】的事，把它的 due、stateOf 传进来用 */
import type { Mem, MemBox } from '../store';
import { idOf, keyOf } from './ask';
import type { Book, Vocab, Word } from './data';

export type State = 'new' | 'learning' | 'mastered';
/** 【记忆曲线】的两个：src/memory/ 的 due、stateOf */
export type Due = (box: MemBox, prefix: string, day: number) => string[];
export type StateOf = (m: Mem | undefined) => State;

const memOf = (box: MemBox, id: string): Mem | undefined => (Object.hasOwn(box.items, keyOf(id)) ? box.items[keyOf(id)] : undefined);
/** 从他选的那本往下，到头了回到第一本。没选过、选的那本没有了，从第一本起 */
const inOrder = (all: Vocab, box: MemBox): Book[] => { const i = Math.max(0, all.books.findIndex((b) => b.id === box.set.book)); return [...all.books.slice(i), ...all.books.slice(0, i)]; };
const idsOf = (b: Book) => b.sets.flatMap((s) => s.words);

/** 今天学了几个新的。点「认识」的不占份额 */
export const learned = (box: MemBox, day: number) => Object.entries(box.items).filter(([k, m]) => k.startsWith('w:') && m.from === day && m.n > 0 && !m.easy).length;
/** 今天还该学哪几个新的，照先后。more：学够了又点「再学」加的 */
export const news = (box: MemBox, all: Vocab, day: number, more = 0): string[] => inOrder(all, box).flatMap(idsOf).filter((id) => all.words[id] && !memOf(box, id)).slice(0, Math.max(0, box.set.words + more - learned(box, day)));
/** 到日子的，最该复习的在前。词库里没有了的不算 */
export const dues = (box: MemBox, all: Vocab, day: number, due: Due): string[] => due(box, 'w:', day).map(idOf).filter((id) => Object.hasOwn(all.words, id));

/** 列表里的一本。on：新词正从这本里出；done：一个没学的都不剩 */
export interface BookRow { id: string; name: string; core?: true; all: number; /** 学过几个，在学的和掌握的都算 */ seen: number; mastered: number; on: boolean; done: boolean }
export function books(box: MemBox, all: Vocab, stateOf: StateOf): BookRow[] {
  const on = inOrder(all, box).find((b) => idsOf(b).some((id) => !memOf(box, id)))?.id;
  return all.books.map((b) => { const s = idsOf(b).map((id) => stateOf(memOf(box, id))), seen = s.filter((x) => x !== 'new').length; return { id: b.id, name: b.name, ...(b.core ? { core: b.core } : {}), all: s.length, seen, mastered: s.filter((x) => x === 'mastered').length, on: b.id === on, done: seen === s.length }; });
}
/** 点开一本：一张一张的，每个词什么状态。卡片上要的（读音、中文、说明、例句）都在 word 里 */
export interface SetRow { name: string; words: { word: Word; state: State }[] }
export const setsOf = (box: MemBox, all: Vocab, book: string, stateOf: StateOf): SetRow[] => (all.books.find((b) => b.id === book)?.sets ?? []).map((s) => ({ name: s.name, words: s.words.flatMap((id) => (all.words[id] ? [{ word: all.words[id], state: stateOf(memOf(box, id)) }] : [])) }));
