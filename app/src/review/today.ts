/** 复习页上面那张卡说的：今天的事。「换你说」要不要盖住这一句。纯函数，测试在 today.test.ts */
import { DAY, dayNo } from '../engine/day';
import type { Learn } from '../types';
import { cameDue, isPlain, lineKey, saidBefore } from './cards';
import { groupOf, keysOf, PLAINS, SIZE } from './group';

export interface Today { state: 'due' | 'done' | 'later' | 'none'; /** due：今天这一组还剩几张（≤8） */ n: number; /** 没有 due 的时候，最早哪天再来：离今天几天（≥1）。没有就不写 */ next?: number }

/**
 * 今天在复习里答过哪几样。记录里没写是在哪儿答的，只认得出这几样：接话、词、自己点「听懂了」，和不是一问一答的那几张，只有复习里有；别的看今天练它的时候是不是正好到了日子。
 * 认不出的（还没到日子，在复习里只多练了几问）不算：说「今天的复习完成了」，得是真的
 */
const reviewed = (learn: Learn, today: number): string[] => keysOf(learn).filter((k) => {
  const xs = learn.cards[k].tried.filter((t) => t.day === today);
  return xs.length > 0 && (k[0] === 'c' || xs.some((t) => t.kind === 'word' || (t.kind === 'hear' && t.ok) || (k[0] !== 'q' && t.how === 'pick' && !!t.kind && t.kind !== 'say')) || cameDue(learn, k, today));
});
/** 从明天起，最早哪天有一组。照那天真的会排出什么来算：放够了先歇着的，也等它歇完 */
function nextIn(learn: Learn, now: number): number | undefined {
  const today = dayNo(now), gaps = keysOf(learn).map((k) => learn.cards[k].due - today), late = gaps.some((d) => d < 1) ? Array.from({ length: 30 }, (_, i) => i + 1) : [];
  return [...new Set([...gaps.filter((d) => d > 0), ...late])].sort((a, b) => a - b).find((d) => groupOf(learn, now + d * DAY).length > 0);
}
/**
 * 今天的复习就是一组：答过的加上还剩的，最多 8。还排得出来的里面，听的、换不出样子的超了一组两张的不算，接过一段话了也不再算一段；
 * 剩下的没有一张是自己到了日子的（只是凑数的、陪着的接话），就是没有了。不算的都还在，「再来一组」拿得到，不拿就明天
 */
function leftOf(learn: Learn, now: number, did: string[]): number {
  const today = dayNo(now), talked = did.some((k) => k[0] === 'c'); let room = PLAINS - did.filter((k) => isPlain(learn, k)).length;
  const left = groupOf(learn, now).filter((k) => (k[0] === 'c' ? !talked : !isPlain(learn, k) || room-- > 0)), due = (k: string) => { const c = learn.cards[k]; return !!c && c.due <= today && (k[0] !== 'c' || c.from !== 'drill'); };
  return left.some(due) ? Math.max(0, Math.min(SIZE - did.length, left.length)) : 0;
}
/** due 今天这一组还没答完 ／ done 今天在复习里答过、这一组答完了（到日子的可能还有，明天再说） ／ later 有东西，都没到日子，今天也没复习过 ／ none 一样都没有 */
export function todayOf(learn: Learn, now: number): Today {
  const did = reviewed(learn, dayNo(now)), n = leftOf(learn, now, did); if (n) return { state: 'due', n };
  if (!keysOf(learn).length) return { state: 'none', n: 0 };
  const next = nextIn(learn, now); return { state: did.length ? 'done' : 'later', n: 0, ...(next === undefined ? {} : { next }) };
}
/** 「换你说」里这一句，以前哪天选对过、说出来过：这次盖住。一字不差的句子算同一句：ja 是这一句的日文，写了才认得出别处的（记录里只有编号） */
export const knowsLine = (learn: Learn, clip: string, line: number, now: number, ja?: string): boolean => saidBefore(learn, lineKey(clip, line), dayNo(now), ja);
