/** 复习页最上面那张卡写什么：今天几个 ／ 做完了 ／ 今天没有 ／ 头一天。数和哪一种都是【进度】算的（progress 的 dueOf），这里只挑字。纯函数，测试在 ReviewToday.test.ts */
import { due as words, review } from '../copy';
import type { Due } from '../progress';
import { GROUP } from '../quiz';

/** 【文案】的 due.own.today。它还没合进来的时候，这一行先不出 */
const mine = (words.own as typeof words.own & { today?(n: number, all: number): string }).today;

export interface Top { state: Due['state']; title: string; /** 大字下面，一行一句 */ small: string[] }
/** own：今天的里头，几个是他自己收来的。下面「句子 学习中 5」数的是 200 句，不说这一声，跟上面的「10 个句子」对不上 */
export function topOf({ state, words: w, lines, mins, later, next }: Due, own = 0): Top {
  const when = next === null ? [] : [words.next(next)], rest = later ? [words.later(later)] : [];
  // 多的，说清一组几个：一百个也是一组一组来，做几组他定
  if (state === 'due') return { state, title: words.title(w, lines), small: [...(own && mine ? [mine(own, w + lines)] : []), words.about(mins), ...(w + lines > GROUP ? [review.vocab.due(GROUP)] : []), ...rest] };
  if (state === 'done') return { state, title: review.today.done, small: [...when, ...rest] };
  return state === 'none' ? { state, title: words.none, small: when } : { state, title: words.empty, small: [] };
}
