/** 复习页最上面那张卡写什么：今天几个 ／ 做完了 ／ 今天没有 ／ 头一天。纯函数，测试在 ReviewToday.test.ts */
import { due as words, review } from '../copy';
import { ownCount } from '../phrases';
import { GROUP } from '../quiz';
import type { MemBox } from '../store';
import type { Learn } from '../types';
import type { Count } from './ReviewStock';

/** 他自己收来的，往后看几天：以前排得最远的是六十天 */
const FAR = 60;
/**
 * 往后最早哪天又有，离今天几天；没有是 null。
 * 他自己收来的要问 ownCount，光看记录不够：今天刚收的，明天才头一回来，记录里还没有它；取消收藏了的，记录里还有它，可是不来了
 */
export function nextIn(learn: Pick<Learn, 'cards' | 'book'>, mem: MemBox, day: number): number | null {
  const soon = Object.entries(mem.items).reduce((n, [id, m]) => (!m.off && /^[ws]:/.test(id) && m.due > day ? Math.min(n, m.due - day) : n), Infinity);
  for (let d = 1; d < soon && d <= FAR; d++) if (ownCount(learn, mem, day + d)) return d;
  return soon < Infinity ? soon : null;
}

export interface Top { state: 'due' | 'done' | 'none' | 'empty'; title: string; /** 大字下面，一行一句 */ small: string[] }
/** mins 大约几分钟；did 今天复习过；next 往后最早哪天；any 学过东西 */
export function topOf({ words: w, lines, mins, did, next, any }: Count & { mins: number; did: boolean; next: number | null; any: boolean }): Top {
  const n = w + lines, later = next === null ? [] : [words.next(next)];
  // 多的，说清一组几个：几百个也是一组一组来，做几组他定
  if (n) return { state: 'due', title: words.title(w, lines), small: [words.about(mins), ...(n > GROUP ? [review.vocab.due(GROUP)] : [])] };
  if (did) return { state: 'done', title: review.today.done, small: later };
  return any || later.length ? { state: 'none', title: words.none, small: later } : { state: 'empty', title: words.empty, small: [] };
}
