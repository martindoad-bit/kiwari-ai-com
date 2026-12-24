/** AI 写的一句，收藏的样子。没有录音：放原来那句会对不上；「AI 写的」跟着走 */
import { ideaNote, ownNote, type NewNote } from '../notes';
import { nearLine } from '../study/SayKeys';
import type { Clip } from '../types';
import type { Ja } from './ja';

interface Text { j: Ja; zh: string; why?: string }
const face = (j: Ja) => ({ ...(j.ruby.includes('{') ? { ruby: j.ruby } : {}), ...(j.read ? { read: j.read } : {}) });
/** 从一段对话里来的：带着那段里最像的一句 */
export const clipIdea = (clip: Clip, { j, zh, why = '' }: Text): NewNote => ({ ...ideaNote(clip, nearLine(clip, j.ja), j.ja, zh, why), ...face(j) });
/** 不在哪段对话里的。place：在哪个地方问的（大场景的号），收藏里就归在那儿 */
export const freeIdea = ({ j, zh, why, place }: Text & { place?: number }): NewNote => ({ ...ownNote(`s:${j.ja}`, { kind: 'line', ja: j.ja, zh, ai: true, ...(why ? { why } : {}), ...(place === undefined ? {} : { place }) }), ...face(j) });
