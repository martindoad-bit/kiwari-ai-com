/** 按过「没听懂」、到现在还没听懂的：在哪段对话的第几句（有几句的，最前面那句）。最后一回听懂了的（复习、练一练里），不再提 */
import { headOf } from '../engine';
import { lackOf, spotOf } from '../review/cards';
import type { Learn } from '../types';

export function lostIn(learn: Learn): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, c] of Object.entries(learn.cards)) {
    // 点了不再复习的，不提
    if (c.off || key[0] === 'c') continue;
    for (const x of lackOf(learn, key)) {
      if (x.lane !== 'ear' || x.kind !== 'hear' || !x.line) continue;
      const { clip, line } = spotOf(`m:${x.line}`), talk = learn.cards[`c:${clip}`]?.tried.at(-1);
      // 后来整段接下来了，也算
      if (headOf(clip) && !(talk?.ok && talk.day > x.day) && line < (out.get(clip) ?? Infinity)) out.set(clip, line);
    }
  }
  return out;
}
