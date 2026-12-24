/** 一张卡上面放哪张画。原来那段对话的，用播放页的同一张；换了说法的，在这一问出现过的几个地方里挑。跟上一张一样的不放 */
import { UNITS } from '../content';
import { clipArt } from '../world';
import { PEOPLE } from '../world/art';
import type { Shown } from './show';
import { askedIn } from './turns';

const nameOf = (url: string) => /([\w-]+)\.webp$/.exec(url)?.[1] ?? '';
/** null：没有对得上的，或者刚放过，放这件事的小图 */
export function picFor(x: Shown, last: string | null): string | null {
  if (x.same && x.clip) { const a = clipArt(x.clip); return a === last ? null : a; }
  // 有人物的画，画里的人、手里的东西是照那一段画的，别的句子配不上
  const ids = [...x.clip ? [x.clip.id] : [], ...(x.ask ? askedIn(x.ask) : (x.unit && UNITS[x.unit]?.clips.map((c) => c.id)) || [])];
  return [...new Set(ids.flatMap((id) => clipArt({ id }) ?? []))].find((a) => a !== last && !PEOPLE[nameOf(a)]) ?? null;
}
