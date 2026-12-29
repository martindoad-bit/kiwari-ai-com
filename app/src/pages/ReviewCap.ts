/**
 * 今天复习哪些（裁决 136）：一天最多一百个，最该复习的在前，其余往后几天排。纯函数，测试在 ReviewCap.test.ts。
 * 先垫在这儿：这是【进度】该开的门，单词页、句子页、首页都照它，几页的数才对得上。那边开了以后，这个文件只留一行：export { todays, type Todays } from '../progress'
 *
 * 只看记录，不用取内容。名额怎么分：
 *   今天复习过的先扣掉，做一个少一个；今天新学的不占。所以在哪一页做的都一样，做完一百个就是今天的完成了。
 *   他自己收来的先拿，最多一半；剩下的给单词和 200 句，两样一起比，最可能忘了的在前（记忆曲线的 due）。哪边用不完，另一边接着用。
 */
import { FLAGS } from '../flags';
import { due } from '../memory';
import { ownCount } from '../phrases';
import type { MemBox } from '../store';
import type { Learn } from '../types';

export const MOST = 100;
const HALF = MOST / 2, isOwn = (id: string) => /^[ln]:/.test(id);

export interface Todays {
  /** 单词（带着 w:）、200 句（s:）今天轮到哪几个，最可能忘了的在前 */ words: string[]; lines: string[];
  /** 他自己收来的，今天来几句。哪几句照【句子】的 dues，从头拿 */ own: number;
  /** 也到了日子，排到后面几天的，一共几个 */ later: number;
  /** 今天已经复习了几个 */ did: number;
}
/** more：今天的做完了还想做，再多拿几个 */
export function todays(learn: Pick<Learn, 'cards' | 'book'>, mem: MemBox, day: number, more = 0): Todays {
  const done = Object.entries(mem.items).filter(([id, m]) => m.tries.at(-1)?.day === day && (m.from !== day || isOwn(id))), did = done.length, room = Math.max(0, MOST - did) + more;
  const all = due(mem, '', day).filter((id) => (id.startsWith('w:') ? FLAGS.words : id.startsWith('s:') && FLAGS.lines)), mine = ownCount(learn, mem, day), first = Math.min(mine, Math.max(0, HALF - done.filter(([id]) => isOwn(id)).length), room);
  const some = all.slice(0, room - first), own = Math.min(mine, room - some.length); return { words: some.filter((id) => id.startsWith('w:')), lines: some.filter((id) => id.startsWith('s:')), own, later: all.length + mine - some.length - own, did };
}
