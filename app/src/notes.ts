/** 收藏一个词、一个说法、一句话。从对话里收藏的，永远带着原句和录音 */
import { addNote, dropNote, inBook } from './engine';
import { wordName } from './engine/word';
import { getLearn, keep, update, useLearn } from './store';
import type { Clip, Line, Note, Pick1, Say, Word } from './types';

export type NewNote = Omit<Note, 'at' | 'again'>;
const fromOf = (clip: string, i: number, l: Pick<Line, 'ja' | 'zh' | 'ruby' | 'recording'>): Note['from'] => ({ clip, line: i, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording });
export const lineId = (clip: string, i: number) => `l:${clip}/${i}`;

/** 复习里连着放的那一句是哪一条。拿掉以后再点一下，还能原样放回来 */
const was = new WeakMap<Line, Note>();
/** 收藏整句。复习里连着放的，没有原来的对话：就是收藏过的那一条，不另外多一条 */
export function lineNote(clip: string, i: number, l: Line): NewNote {
  const n = l.note && !l.origin ? inBook(getLearn(), l.note) ?? was.get(l) : undefined; if (n) was.set(l, n);
  if (n && (n.kind === 'line' || !n.from.recording)) return n;
  const from = n ? n.from : fromOf(clip, i, l);
  return { id: lineId(from.clip, from.line), kind: 'line', ja: l.ja, ...(l.ruby ? { ruby: l.ruby } : {}), read: l.kana, zh: l.zh, from };
}
/** 收藏一个词 */
export const wordNote = (clip: string, i: number, l: Line, word: string, w: Word): NewNote => ({ id: `w:${word}`, kind: 'word', ja: wordName(word), read: w.read, zh: w.zh, ...(w.note ? { why: w.note } : {}), from: fromOf(clip, i, l) });
/** 收藏一个说法 */
export const sayNote = (clip: string, i: number, l: Line, id: string, g: Say): NewNote => ({ id: `g:${id}`, kind: 'say', ja: g.ja, zh: g.zh, ...(g.note ? { why: g.note } : {}), from: fromOf(clip, i, l) });
/** 编辑挑好的一条，收藏的时候叫什么 */
export const pickId = (p: Pick1) => (p.g ? `g:${p.g}` : p.w ? `w:${p.w}` : `s:${p.base}`);
export const pickNote = (clip: string, l: Line, p: Pick1, face: { ruby?: string; read?: string | null } = {}): NewNote => ({ id: pickId(p), kind: p.w && !p.g ? 'word' : 'say', ja: p.ja, ...(p.base !== p.ja ? { base: p.base } : {}), ...(face.ruby ? { ruby: face.ruby } : {}), ...(face.read ? { read: face.read } : {}), zh: p.zh, why: p.why, from: fromOf(clip, p.line, l) });
/** 自己加的一条：外面听来的。没有原来的对话，也没有录音 */
export const ownNote = (id: string, n: Pick<NewNote, 'kind' | 'ja' | 'zh'> & Partial<Pick<NewNote, 'read' | 'ruby' | 'why' | 'where' | 'place' | 'ai'>>): NewNote => ({ id, ...n, own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' } });
/** AI 给的说法。没有人念过它，不带录音：放原来那句会对不上 */
export const ideaNote = (clip: Clip, i: number, ja: string, zh: string, why: string): NewNote => ({ id: `s:${ja}`, kind: 'say', ja, zh, why, ai: true, from: { ...fromOf(clip.id, i, clip.lines[i]), recording: '' } });

/** 收藏 ／ 拿掉。复习里跟着有、跟着没有。返回现在收藏着没有 */
export function toggleNote(n: NewNote): boolean {
  const had = !!inBook(getLearn(), n.id);
  update((l) => (had ? dropNote(l, n.id, Date.now()) : addNote(l, n, Date.now())));
  if (!had) keep();
  return !had;
}
export const useKept = () => { const book = useLearn().book, ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); };
