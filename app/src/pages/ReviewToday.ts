/** 复习页最上面那张卡写什么：今天几个 ／ 做完了 ／ 今天没有 ／ 头一天。数和哪一种都是【进度】算的（progress 的 dueOf），这里只挑字。纯函数，测试在 ReviewToday.test.ts */
import { due as words, review } from '../copy';
import type { Due } from '../progress';
import { GROUP } from '../quiz';

export interface Top { state: Due['state']; title: string; /** 大字下面，一行一句 */ small: string[] }
export function topOf({ state, words: w, lines, mins, later, next }: Due): Top {
  const when = next === null ? [] : [words.next(next)], rest = later ? [words.later(later)] : [];
  // 多的，说清一组几个：一百个也是一组一组来，做几组他定
  if (state === 'due') return { state, title: words.title(w, lines), small: [words.about(mins), ...(w + lines > GROUP ? [review.vocab.due(GROUP)] : []), ...rest] };
  if (state === 'done') return { state, title: review.today.done, small: [...when, ...rest] };
  return state === 'none' ? { state, title: words.none, small: when } : { state, title: words.empty, small: [] };
}
