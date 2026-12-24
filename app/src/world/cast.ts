/** 一段对话里谁用哪张脸。纯函数，规则在 faces.ts */
import { unitOf } from '../content';
import type { Clip, Line } from '../types';
import { bare, FACES, ODD, PLAIN, type Voice } from './faces';
import voices from './voices.json';

const V = voices as Record<string, string>;
/** 一条「在哪儿」对不对得上：大场景、小节、段落都行 */
const spots = (id: string): string[] => { const u = unitOf(id); return [id, u, u.split('.')[0]]; };
/** 录音是男声还是女声；估不出来、没有的是 undefined */
export function voiceOf(clip: string, speaker: string): Voice | undefined {
  const u = unitOf(clip), n = Number(clip.slice(u.length + 1)), v = V[`${clip}/${speaker}`] ?? V[u]?.[n - 1];
  return v === 'f' || v === 'm' ? v : undefined;
}
/** 这一段不放人物 */
export const plain = (id: string): boolean => spots(id).some((x) => PLAIN.has(x));

/** 这一句本来在哪段：长对话是接起来的，手帐里的句子是从别处来的 */
export function homeOf(clip: Clip, line: Line): string {
  if (line.origin) return line.origin.clip;
  const i = clip.lines.indexOf(line);
  return clip.parts?.filter((p) => p.from <= i).at(-1)?.id ?? clip.id;
}
function match(id: string, speaker: string): string | undefined {
  if (ODD.has(id)) return undefined;
  const at = spots(id), voice = voiceOf(id, speaker), name = bare(speaker);
  return FACES.find((r) => r.who.split(' ').includes(name) && (!r.at || r.at.split(' ').some((x) => at.includes(x))) && (!r.voice || r.voice === voice))?.face || undefined;
}
/** 脸的名字；undefined 用素的。一段里两个人对上同一张脸，先说话的拿走 */
export function faceOf(clip: Clip, line: Line): string | undefined {
  const id = homeOf(clip, line);
  if (clip.parts ? clip.parts.some((p) => plain(p.id)) : plain(id)) return undefined;
  if (line.isMe) return 'huahua';
  const face = match(id, line.speaker); if (!face) return undefined;
  const first = line.origin ? undefined : clip.lines.find((l) => !l.isMe && l.speaker !== line.speaker && homeOf(clip, l) === id && match(id, l.speaker) === face);
  return first && clip.lines.indexOf(first) < clip.lines.findIndex((l) => l.speaker === line.speaker && !l.isMe) ? undefined : face;
}
