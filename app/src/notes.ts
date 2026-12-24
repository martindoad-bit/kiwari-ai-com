/** 往学习本里记东西。一条永远带着原句、录音和场合 */
import { addNote, dropNote, inBook } from './engine';
import { getLearn, keep, update, useLearn } from './store';
import type { Clip, Line, Note, Pick1, Say, Word } from './types';

export type NewNote = Omit<Note, 'at' | 'again'>;
const fromOf = (clip: string, i: number, l: Pick<Line, 'ja' | 'zh' | 'ruby' | 'recording'>): Note['from'] => ({ clip, line: i, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording });
export const lineId = (clip: string, i: number) => `l:${clip}/${i}`;

/** 记整句 */
export const lineNote = (clip: string, i: number, l: Line): NewNote => ({ id: lineId(clip, i), kind: 'line', ja: l.ja, ...(l.ruby ? { ruby: l.ruby } : {}), read: l.kana, zh: l.zh, from: fromOf(clip, i, l) });
/** 记一个词 */
export const wordNote = (clip: string, i: number, l: Line, word: string, w: Word): NewNote => ({ id: `w:${word}`, kind: 'word', ja: word, read: w.read, zh: w.zh, ...(w.note ? { why: w.note } : {}), from: fromOf(clip, i, l) });
/** 记一个说法 */
export const sayNote = (clip: string, i: number, l: Line, id: string, g: Say): NewNote => ({ id: `g:${id}`, kind: 'say', ja: g.ja, zh: g.zh, ...(g.note ? { why: g.note } : {}), from: fromOf(clip, i, l) });
/** 编辑挑好的一条，记的时候叫什么 */
export const pickId = (p: Pick1) => (p.g ? `g:${p.g}` : p.w ? `w:${p.w}` : `s:${p.base}`);
export const pickNote = (clip: string, l: Line, p: Pick1, face: { ruby?: string; read?: string | null } = {}): NewNote => ({ id: pickId(p), kind: p.w && !p.g ? 'word' : 'say', ja: p.ja, ...(p.base !== p.ja ? { base: p.base } : {}), ...(face.ruby ? { ruby: face.ruby } : {}), ...(face.read ? { read: face.read } : {}), zh: p.zh, why: p.why, from: fromOf(clip, p.line, l) });
/** AI 给的说法。没有人念过它，不带录音：放原来那句会对不上 */
export const ideaNote = (clip: Clip, i: number, ja: string, zh: string, why: string): NewNote => ({ id: `s:${ja}`, kind: 'say', ja, zh, why, from: { ...fromOf(clip.id, i, clip.lines[i]), recording: '' } });

/** 记下来 / 不记了。返回现在记着没有 */
export function toggleNote(n: NewNote): boolean {
  const had = !!inBook(getLearn(), n.id);
  update((l) => (had ? dropNote(l, n.id, Date.now()) : addNote(l, n, Date.now())));
  if (!had) keep();
  return !had;
}
export const useKept = () => { const book = useLearn().book, ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); };
