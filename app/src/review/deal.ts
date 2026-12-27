/** 发牌：轮到这一张，做出来；跟这一组里出过的一模一样、又换不出别的说法的，换别的一张来。界面（pages/ReviewGo.tsx）和测试走的是同一个 */
import { dayNo } from '../engine/day';
import type { Learn } from '../types';
import { missedBefore, openOf, placeOf } from './cards';
import { spareOf } from './group';
import { asksWord, laneOf, swap, type Run } from './run';
import type { Result } from './cards';
import { lineOf, show, sigsOf, type Shown } from './show';

/** prev：上一张出来的是什么样的。keys 换过的，照新的走 */
export async function deal(run: Run, learn: Learn, now: number, prev: Shown['how'] | null, lax = false): Promise<{ run: Run; x: Shown | null }> {
  // 换下去的，不再当成「别的一张」换回来
  const out: string[] = [];
  for (let r = run; ;) {
    const key = r.keys[r.at];
    // 一张都没出就没了：放够了的也拿出来，点了「开始复习」总得有
    if (!key) return !lax && !r.done.length && run.keys[run.at] ? deal(run, learn, now, prev, true) : { run: r, x: null };
    const back = r.done.some((d) => d.key === key), heard = r.heard.flatMap((h) => (back || h.key !== key ? [h.sig] : []));
    // 上次是在一句话里没听懂的，还听那句话，不问「认识／不认识」
    const line = !asksWord(r, prev) || openOf(learn, key)[0]?.lane === 'ear', x = await show(key, { back, heard, line, now, lax }, learn);
    if (x) return { run: { ...r, heard: [...r.heard, ...sigsOf(x).map((sig) => ({ key, sig }))] }, x };
    // 头一张说好是没过的那句：换掉了，后面别的没过的提上来
    out.push(key); r = swap(r, back || key[0] === 'c' ? null : spareOf(learn, now, [...r.keys, ...out]), r.at ? undefined : r.keys.slice(1).find((k) => k[0] !== 'c' && openOf(learn, k).length));
  }
}
/** 这一张考的是哪一句（记录里的写法） */
const placeIn = (learn: Learn, x: Shown): string | null => (x.how === 'word' ? x.key : placeOf(learn, x.key, { at: lineOf(x), ...('v' in x ? { v: x.v } : {}), kind: x.how === 'say' ? 'say' : 'hear' }));
/** 答的那一下，记成什么：放的是哪一句；考的就是这张卡自己那一句的（说的、听的、选的），带上日文 */
export function resultOf(x: Shown, a: Pick<Result, 'ok' | 'how' | 'kind' | 'v' | 'pace'>): Result {
  const at = lineOf(x), own = x.key[0] === 'm' && (x.how === 'say' || ((x.how === 'ear' || x.how === 'pick') && at === x.key.slice(2))); return { ...a, at, ...(own ? { ja: x.said.ja } : {}) };
}
/** 就是这一句，以前哪天没过。答之前问 */
export const wasMissed = (learn: Learn, x: Shown, now: number): boolean => x.how !== 'talk' && missedBefore(learn, x.key, placeIn(learn, x), laneOf(x), dayNo(now));
