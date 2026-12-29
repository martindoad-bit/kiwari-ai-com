/** 复习页最上面那张卡写什么：今天几个 ／ 做完了 ／ 今天没有 ／ 头一天。纯函数，测试在 ReviewToday.test.ts */
import { due as words, review } from '../copy';
import { ownCount } from '../phrases';
import { GROUP } from '../quiz';
import { todays } from './ReviewCap';
import type { MemBox } from '../store';
import type { Learn } from '../types';
import type { Count } from './ReviewStock';

/** 他自己收来的，往后看几天：以前排得最远的是六十天 */
const FAR = 60;
/**
 * 往后最早哪天又有，离今天几天；没有是 null。
 * 他自己收来的要问 ownCount，光看记录不够：今天刚收的，明天才头一回来，记录里还没有它；取消收藏了的，记录里还有它，可是不来了
 * 今天到日子的排不下的，明天接着来
 */
export function nextIn(learn: Pick<Learn, 'cards' | 'book'>, mem: MemBox, day: number): number | null {
  if (todays(learn, mem, day).later) return 1;
  const soon = Object.entries(mem.items).reduce((n, [id, m]) => (!m.off && /^[ws]:/.test(id) && m.due > day ? Math.min(n, m.due - day) : n), Infinity);
  for (let d = 1; d < soon && d <= FAR; d++) if (ownCount(learn, mem, day + d)) return d;
  return soon < Infinity ? soon : null;
}

export interface Top { state: 'due' | 'done' | 'none' | 'empty'; title: string; /** 大字下面，一行一句 */ small: string[] }
/** 「还有几个排在后面几天」，字是文案的：due.later 一有就出 */
const wait: typeof words & { later?(n: number): string } = words;
/** mins 大约几分钟；did 今天复习过；next 往后最早哪天；any 学过东西；over 也到了日子，排到后面几天的几个 */
export function topOf({ words: w, lines, mins, did, next, any, over = 0 }: Count & { mins: number; did: boolean; next: number | null; any: boolean; over?: number }): Top {
  const n = w + lines, later = next === null ? [] : [words.next(next)], rest = over ? [wait.later?.(over) ?? []].flat() : [];
  // 多的，说清一组几个：几百个也是一组一组来，做几组他定
  if (n) return { state: 'due', title: words.title(w, lines), small: [words.about(mins), ...(n > GROUP ? [review.vocab.due(GROUP)] : []), ...rest] };
  if (did) return { state: 'done', title: review.today.done, small: [...later, ...rest] };
  return any || later.length ? { state: 'none', title: words.none, small: later } : { state: 'empty', title: words.empty, small: [] };
}
