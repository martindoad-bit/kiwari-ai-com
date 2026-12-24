/** 泛听放哪些、什么顺序。纯函数 */
import { headOf, laterClips, lastNotes, nextClip, poolOf, type Has } from '../engine';
import type { Learn, Note, Range } from '../types';

export type From = 'here' | 'heard' | 'later' | 'notes';
export const FROMS: From[] = ['here', 'heard', 'later', 'notes'];

/** 只放学习本里的一部分：一栏（单词、说法、句子），或者最近一天记的（首页「昨天记的 6 条，听一遍」） */
export type Part = Note['kind'] | 'last';
export const PARTS: Part[] = ['word', 'say', 'line', 'last'];
/** 学习本里没记住的句子，新记的在前。同一句里记了几样，只放一次 */
export function noteLines(learn: Learn, part: Part | null = null, now = Date.now()): Map<string, Note[]> {
  const m = new Map<string, Note[]>(), xs = part === 'last' ? lastNotes(learn, now) : part ? learn.book.filter((n) => n.kind === part) : learn.book;
  for (const n of [...xs].sort((a, b) => b.at - a.at)) if (!n.known && n.from.recording) { const xs = m.get(n.from.recording); if (xs) xs.push(n); else m.set(n.from.recording, [n]); }
  return m;
}
const heardClips = (learn: Learn) => Object.keys(learn.clips).filter((k) => learn.clips[k].heard && headOf(k));
/** 每种来源有几段（几句） */
export const countsOf = (learn: Learn, range: Range | null): Record<From, number> => ({ here: range ? poolOf(range).length : 0, heard: heardClips(learn).length, later: laterClips(learn).length, notes: noteLines(learn).size });

/**
 * 放的顺序。对话都是没听过的、最久没听的先：放过的排到后面，所以关掉再来，是接着往下，不用记放到哪。
 * 「这个范围」跟首页「下一段」是同一套规则，一段一段推下去。句子是新记的先。
 */
export function idsOf(from: From, learn: Learn, range: Range | null, now: number, has?: Has, part: Part | null = null): string[] {
  if (from === 'notes') return [...noteLines(learn, part, now).keys()];
  if (from !== 'here') { const at = (k: string) => learn.clips[k].at; return (from === 'later' ? laterClips(learn) : heardClips(learn)).sort((a, b) => at(a) - at(b)); }
  if (!range) return [];
  const n = poolOf(range).length, out: string[] = [];
  for (let l = learn, i = 0; i < n; i++) {
    const x = nextClip(l, range, now + i, out, has); if (!x) break;
    out.push(x.id); l = { ...l, clips: { ...l.clips, [x.id]: { ...l.clips[x.id], heard: 1, at: now + i } } };
  }
  return out;
}

/** 上次放到哪 */
export interface Left { ids: string[]; at: number; t: number }
/** 走开一会儿（去看原文、查一个词）回来，还在原来那一条 */
const AWAY = 3600_000;
export function pickUp(from: From, ids: string[], left: Left | null, now: number): { ids: string[]; at: number } {
  if (!left || !left.ids[left.at]) return { ids, at: 0 };
  const has = new Set(ids), old = new Set(left.ids);
  if (now - left.t < AWAY && has.size === old.size && ids.every((x) => old.has(x))) return { ids: left.ids, at: left.at };
  if (from !== 'notes') return { ids, at: 0 };
  // 句子没有「听过」的记录：后来新记的先放，再从上次停的地方接着，不然每次都是最新的那几句
  return { ids: [...ids.filter((x) => !old.has(x)), ...[...left.ids.slice(left.at), ...left.ids.slice(0, left.at)].filter((x) => has.has(x))], at: 0 };
}
