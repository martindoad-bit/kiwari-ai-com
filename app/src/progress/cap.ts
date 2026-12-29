// 【系统：进度】今天复习哪些：一天最多一百个（裁决 136），改了先出方案。先读 docs/系统.md。
/**
 * 最该复习的在前，其余排到后面几天。只看记录，不用取内容；单词页、句子页、首页、复习页都照它，几页的数才对得上。名额怎么分：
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
/** 单词、200 句，开关开着的 */
const isOn = (id: string): boolean => (id.startsWith('w:') ? FLAGS.words : id.startsWith('s:') && FLAGS.lines);
/** 他自己收来的有哪些，在这两样里 */
export type Mine = Pick<Learn, 'cards' | 'book'>;

export interface Todays {
  /** 单词（带着 w:）、200 句（s:）今天轮到哪几个，最可能忘了的在前 */ words: string[]; lines: string[];
  /** 他自己收来的，今天来几句。哪几句照【句子】的 dues，从头拿 */ own: number;
  /** 也到了日子，排到后面几天的，一共几个 */ later: number;
  /** 今天已经复习了几个 */ did: number;
}
/** more：今天的做完了还想做，再多拿几个 */
export function todays(learn: Mine, mem: MemBox, day: number, more = 0): Todays {
  const done = Object.entries(mem.items).filter(([id, m]) => m.tries.at(-1)?.day === day && (m.from !== day || isOwn(id))), did = done.length, room = Math.max(0, MOST - did) + more;
  const all = due(mem, '', day).filter(isOn), mine = ownCount(learn, mem, day), first = Math.min(mine, Math.max(0, HALF - done.filter(([id]) => isOwn(id)).length), room);
  const some = all.slice(0, room - first), own = Math.min(mine, room - some.length);
  return { words: some.filter((id) => id.startsWith('w:')), lines: some.filter((id) => id.startsWith('s:')), own, later: all.length + mine - some.length - own, did };
}

/** 他自己收来的，往后看几天：以前排得最远的是六十天 */
const FAR = 60;
/**
 * 往后最早哪天又有，离今天几天；没有是 null。later：今天排不下的有几个，有就是明天。
 * 他自己收来的问 ownCount，光看记录不够：今天刚收的，明天才头一回来，记录里还没有它；取消收藏了的，记录里还有，可是不来了
 */
export function nextOf(learn: Mine, mem: MemBox, day: number, later: number): number | null {
  if (later) return 1;
  const soon = Object.entries(mem.items).reduce((n, [id, m]) => (!m.off && isOn(id) && m.due > day ? Math.min(n, m.due - day) : n), Infinity);
  for (let d = 1; d < soon && d <= FAR; d++) if (ownCount(learn, mem, day + d)) return d;
  return soon < Infinity ? soon : null;
}
