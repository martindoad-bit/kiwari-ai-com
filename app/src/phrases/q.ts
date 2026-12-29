// 【系统：句子】一道题的样子，就是「答题」的那一份（src/quiz）。只拿类型：规则在下面，不拿界面的东西。先读 docs/系统.md。
import type { BLANK as Blank, Opt, Q as Any } from '../quiz';

export type { Opt };
/** 六种问法，也是学习记录里 Try.k 写的字。前三种考对方说的，后三种考他要说的 */
export type How = 'mean' | 'gap' | 'back' | 'pick' | 'build' | 'say';
export interface Q extends Any { k: How }
/** 挖掉的那一截。跟「答题」的不一样，类型就过不了 */
export const BLANK: typeof Blank = '＿＿';
