// 【系统：句子】一道题的样子。跟「答题」约好的门（docs/练到哪了.md「答题」）：答题合进来以后，这里改成 export type { Q, Opt } from '../quiz/types'。先读 docs/系统.md。
import type { Saying } from './data';

/** 四选一里的一个。日文和中文都给的：问的时候只出日文，揭晓了才出中文 */
export interface Opt { ja?: string; ruby?: string; zh?: string; right?: true }
/** 六种问法，也是学习记录里 Try.k 写的字。前三种考对方说的，后三种考他要说的 */
export type How = 'mean' | 'gap' | 'back' | 'pick' | 'build' | 'say';
export interface Q {
  id: string; k: How; form: 'pick' | 'build' | 'say';
  ask: string;
  hear?: Saying; text?: Saying; zh?: string; where?: string;
  opts?: Opt[]; blocks?: string[];
  right: Saying; note?: string; ex?: Saying;
}
/** 挖掉的那一截，写在 text 的 ja、ruby 里。跟 src/quiz/types.ts 的 BLANK 是同一个 */
export const BLANK = '＿＿';
