/** 没听完的几段，最近的在前 */
import { halfClips, headOf } from '../engine';
import type { Learn } from '../types';

export interface Half { clip: string; line: number; at: number }
export function halfOf(learn: Learn): Half[] {
  const by = new Map<string, Half>(), put = (x: Half) => { if (x.at > (by.get(x.clip)?.at ?? -1)) by.set(x.clip, x); };
  // 每段停在哪（以前几版记的），和每件事停在哪。停下以后又从头听完了的不算
  for (const id of halfClips(learn)) put({ clip: id, line: learn.clips[id].stop!, at: learn.clips[id].stopAt ?? 0 });
  for (const { clip, line, at } of Object.values(learn.stays)) if (line > 0 && headOf(clip) && (learn.clips[clip]?.at ?? 0) <= at) put({ clip, line, at });
  return [...by.values()].sort((a, b) => b.at - a.at);
}
