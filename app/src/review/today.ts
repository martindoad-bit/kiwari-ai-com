/** 复习页上面那张卡说的：今天的事。「换你说」要不要盖住这一句。纯函数，测试在 today.test.ts */
import { DAY, dayNo } from '../engine/day';
import type { Learn } from '../types';
import { cameDue, lineKey, saidBefore } from './cards';
import { groupOf, keysOf } from './group';

export interface Today { state: 'due' | 'done' | 'later' | 'none'; /** due：今天这一组还剩几张（≤8）：lines 加上那段对话 */ n: number; /** 里头几句：一张算一句，收藏的词也算 */ lines: number; /** 还有没有一段对话要接。lines 是 0、talk 是 true，就是今天只有一段对话 */ talk: boolean; /** 没有 due 的时候，最早哪天再来：离今天几天（≥1）。没有就不写 */ next?: number }

/**
 * 今天在复习里答过哪几样。记录里没写是在哪儿答的，只认得出这几样：接话、词、自己点「听懂了」，和不是一问一答的那几张，只有复习里有；别的看今天练它的时候是不是正好到了日子。
 * 认不出的（还没到日子，在复习里只多练了几问）不算：说「今天的复习完成了」，得是真的
 */
const reviewed = (learn: Learn, today: number): string[] => keysOf(learn).filter((k) => {
  // 不方便出声、又凑不齐三句的，过了一眼也占一张
  if (learn.cards[k].saw === today) return true;
  const xs = learn.cards[k].tried.filter((t) => t.day === today);
  return xs.length > 0 && (k[0] === 'c' || xs.some((t) => t.kind === 'word' || (t.kind === 'hear' && t.ok) || (k[0] !== 'q' && t.how === 'pick' && !!t.kind && t.kind !== 'say')) || cameDue(learn, k, today));
});
/** 从明天起，最早哪天有一组。照那天真的会排出什么来算：放够了先歇着的，也等它歇完 */
function nextIn(learn: Learn, now: number): number | undefined {
  const today = dayNo(now), gaps = keysOf(learn).map((k) => learn.cards[k].due - today), late = gaps.some((d) => d < 1) ? Array.from({ length: 30 }, (_, i) => i + 1) : [];
  return [...new Set([...gaps.filter((d) => d > 0), ...late])].sort((a, b) => a - b).find((d) => groupOf(learn, now + d * DAY).length > 0);
}
/** 今天的复习就是一组：还剩哪几张，照先后。答过的也占份额，看 groupOf 的 did。没有了是空的；到日子的可能还有，「再来一组」拿得到，不拿就明天 */
export const todayKeys = (learn: Learn, now: number): string[] => groupOf(learn, now, false, reviewed(learn, dayNo(now)));
/** due 今天这一组还没答完 ／ done 今天在复习里答过、这一组答完了（到日子的可能还有，明天再说） ／ later 有东西，都没到日子，今天也没复习过 ／ none 一样都没有 */
export function todayOf(learn: Learn, now: number): Today {
  // 对话一组最多一段
  const ks = todayKeys(learn, now), lines = ks.filter((k) => k[0] !== 'c').length, none = { n: 0, lines: 0, talk: false }; if (ks.length) return { state: 'due', n: ks.length, lines, talk: lines < ks.length };
  if (!keysOf(learn).length) return { state: 'none', ...none };
  const next = nextIn(learn, now); return { state: reviewed(learn, dayNo(now)).length ? 'done' : 'later', ...none, ...(next === undefined ? {} : { next }) };
}
/** 「换你说」里这一句，以前哪天选对过、说出来过：这次盖住。一字不差的句子算同一句：ja 是这一句的日文，写了才认得出别处的（记录里只有编号） */
export const knowsLine = (learn: Learn, clip: string, line: number, now: number, ja?: string): boolean => saidBefore(learn, lineKey(clip, line), dayNo(now), ja);
