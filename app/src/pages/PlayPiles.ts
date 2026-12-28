/** 播放页上的三堆：简单、稍难、长对话（裁决 123）。段尾那个键拨到哪、写什么；播放列表怎么分。规矩在 play/level.ts、play/list.ts，这里只照着摆。纯函数，测试在 PlayPiles.test.ts */
import { PILES, turnFor } from '../play/level';
import { levelIn, levelOf, pileOf, pilesFor, unitAt, type Source } from '../play/list';
import type { Pile } from '../types';

const nth = (p: Pile) => PILES.indexOf(p);

/** 段尾那个键。to 点了拨到哪一堆；name 键上写哪个字（copy 的 play.end）：往回拨的都写 easy，从长对话回稍难不能写成「难一点」 */
export interface Turn { to: Pile; name: Pile }
/** 一段放完，要不要给「简单点」「难一点」「长对话」。clip 是刚放完的这一段，unit 是它在的那件事，level 是开关拨在哪 */
export function turnAt({ unit, clip, level, ...o }: { unit: string; clip: string; level: Pile } & Pick<Parameters<typeof turnFor>[0], 'misses' | 'done' | 'streak' | 'wrong'>): Turn | null {
  const now = levelIn(unit, level); if (!now) return null;
  // 从单子上点了更难一堆里的一段，没听懂：下一段本来就回到容易些的，拨着的这一堆不用动
  if ((o.misses > 0 || o.wrong) && nth(levelOf(clip)) > nth(now)) return null;
  const to = turnFor({ level, piles: pilesFor(unit), ...o }); return to && { to, name: nth(to) < nth(now) ? 'easy' : to };
}
/** 这一段在不在这件事现在放的那一堆里：「连着答对几段」只数它们，在简单里答对的，不能拿来说稍难也听懂了 */
export const inPile = (unit: string, level: Pile) => { const now = levelIn(unit, level); return (clip: string) => levelOf(clip) === now; };

/** 播放列表里的一段：哪件事、哪一堆。只有一堆的，pile 是 null，不写 */
export interface Group { unit: string; pile: Pile | null; ids: string[] }
/** 播放列表怎么分。接下来放的那张单子照旧，按事情分开；正放着的这件事，有几堆摆几堆，由易到难。unit 不写，就都只摆单子上的 */
export function groupsOf(src: Source | null, ids: string[], unit: string | null): Group[] {
  const all: Group[] = [];
  ids.forEach((id, i) => { const u = unitAt(src, ids, i), last = all.at(-1); if (last?.unit === u) last.ids.push(id); else all.push({ unit: u, pile: null, ids: [id] }); });
  return all.flatMap((g) => {
    const piles = pilesFor(g.unit), own = levelOf(g.ids[0]); if (piles.length < 2) return [g];
    return g.unit === unit ? piles.map((p) => ({ unit: g.unit, pile: p, ids: p === own ? g.ids : pileOf(g.unit, p) })) : [{ ...g, pile: own }];
  });
}
