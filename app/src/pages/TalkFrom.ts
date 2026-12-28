/** 和文桑聊那一页要算的：回哪儿、照哪一段聊、配什么图。短的长的（1.L51）都认得。纯函数，测试在 TalkFrom.test.ts */
import { LONGS, UNITS } from '../content';
import { headOf, isLong } from '../engine';
import { homeOf, lastIn } from '../play/list';
import type { Learn } from '../types';
import { clipArt } from '../world';
import { spotOf } from '../world/things';

/** 从别的页点进来的，返回就是那一页（router 的 back）；直接打开的没有上一页，回这里：它那件事 */
export function outOf(id: string): string { const u = homeOf(id); return UNITS[id] ? `/say/${id}` : UNITS[u] ? `/unit/${u}` : '/'; }

/** 一件事里照哪段聊：今天聊过的那段，停着的那段，最近听过的，都没有就是最容易的一段。算在这件事里的长对话，聊过、听过的也认。chats 新的在前 */
export function clipFor(unit: string, l: Pick<Learn, 'clips' | 'stays'>, chats: { id: string; day: number }[], today: number): string | undefined {
  const { clips } = UNITS[unit], all = [...clips, ...LONGS.filter((x) => homeOf(x.id) === unit)], mine = (id: string | undefined) => (all.some((c) => c.id === id) ? id : undefined);
  const heard = all.filter((c) => l.clips[c.id]?.heard).sort((a, b) => l.clips[b.id].at - l.clips[a.id].at)[0];
  return mine(chats.find((x) => x.day === today && mine(x.id))?.id) ?? mine(lastIn(l, unit)?.clip) ?? heard?.id ?? [...clips].sort((a, b) => a.lv - b.lv)[0]?.id;
}

/** 长对话配的图，跟播放页一样：从头到尾都在一处的放那儿的画（照 clip 这段取），不然放它自己的小图。短的是 null，放这件事的画 */
export function lookOf(id: string): { clip: string } | { pix: string } | null {
  if (!isLong(id)) return null;
  const h = headOf(id); return clipArt({ id }) ? { clip: (h && 'parts' in h && h.parts?.[0]) || id } : { pix: spotOf(id, homeOf(id)) };
}
