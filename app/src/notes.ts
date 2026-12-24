/** 往手帐里记东西。从对话里记的，永远带着原句、录音和场合；自己加的写着在哪儿听到的 */
import { SCENES, UNITS, unitOf } from './content';
import { addNote, dayNo, dropNote, headOf, inBook, sceneNoOf } from './engine';
import { getLearn, keep, update, useLearn } from './store';
import type { Clip, Learn, Line, Note, Pack, Pick1, Say, Word } from './types';

export type NewNote = Omit<Note, 'at' | 'again'>;
const fromOf = (clip: string, i: number, l: Pick<Line, 'ja' | 'zh' | 'ruby' | 'recording'>): Note['from'] => ({ clip, line: i, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording });
export const lineId = (clip: string, i: number) => `l:${clip}/${i}`;

/** 这一条本身就是 AI 写的。从对话里记的、只是后来存过文桑回答的，不算：日文和中文都是原来的 */
export const byAi = (n: Pick<Note, 'ai' | 'own' | 'from'>) => !!n.ai && (!!n.own || !n.from.recording);
/** 从手帐送去放的那一句是哪一条。删掉以后再点一下，还能原样放回来 */
const was = new WeakMap<Line, Note>();
/** 记整句。从手帐送去放的，没有原来的对话：就是手帐里那一条，不另外记一条 */
export function lineNote(clip: string, i: number, l: Line): NewNote {
  const n = l.note && !l.origin ? inBook(getLearn(), l.note) ?? was.get(l) : undefined; if (n) was.set(l, n);
  if (n && (n.kind === 'line' || !n.from.recording)) return n;
  const from = n ? n.from : fromOf(clip, i, l);
  return { id: lineId(from.clip, from.line), kind: 'line', ja: l.ja, ...(l.ruby ? { ruby: l.ruby } : {}), read: l.kana, zh: l.zh, from };
}
/** 记一个词 */
export const wordNote = (clip: string, i: number, l: Line, word: string, w: Word): NewNote => ({ id: `w:${word}`, kind: 'word', ja: word, read: w.read, zh: w.zh, ...(w.note ? { why: w.note } : {}), from: fromOf(clip, i, l) });
/** 记一个说法 */
export const sayNote = (clip: string, i: number, l: Line, id: string, g: Say): NewNote => ({ id: `g:${id}`, kind: 'say', ja: g.ja, zh: g.zh, ...(g.note ? { why: g.note } : {}), from: fromOf(clip, i, l) });
/** 编辑挑好的一条，记的时候叫什么 */
export const pickId = (p: Pick1) => (p.g ? `g:${p.g}` : p.w ? `w:${p.w}` : `s:${p.base}`);
export const pickNote = (clip: string, l: Line, p: Pick1, face: { ruby?: string; read?: string | null } = {}): NewNote => ({ id: pickId(p), kind: p.w && !p.g ? 'word' : 'say', ja: p.ja, ...(p.base !== p.ja ? { base: p.base } : {}), ...(face.ruby ? { ruby: face.ruby } : {}), ...(face.read ? { read: face.read } : {}), zh: p.zh, why: p.why, from: fromOf(clip, p.line, l) });
/** 自己加的一条：外面听来的。没有原来的对话，也没有录音 */
export const ownNote = (id: string, n: Pick<NewNote, 'kind' | 'ja' | 'zh'> & Partial<Pick<NewNote, 'read' | 'ruby' | 'why' | 'where' | 'place' | 'ai'>>): NewNote => ({ id, ...n, own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' } });
/** AI 给的说法。没有人念过它，不带录音：放原来那句会对不上 */
export const ideaNote = (clip: Clip, i: number, ja: string, zh: string, why: string): NewNote => ({ id: `s:${ja}`, kind: 'say', ja, zh, why, ai: true, from: { ...fromOf(clip.id, i, clip.lines[i]), recording: '' } });

/** 记下来 / 不记了。返回现在记着没有 */
export function toggleNote(n: NewNote): boolean {
  const had = !!inBook(getLearn(), n.id);
  update((l) => (had ? dropNote(l, n.id, Date.now()) : addNote(l, n, Date.now())));
  if (!had) keep();
  return !had;
}
export const useKept = () => { const book = useLearn().book, ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); };

/* ---------- 从上到下怎么排 ---------- */
/** 在哪个大场景里记的（它的号），自己加的看归到了哪儿；没归的：out 外面听来的，how 「日语怎么说」给的；null 那个地方已经没有了 */
export type Where = number | 'out' | 'how' | null;
export const whereOf = (n: Pick<Note, 'id' | 'own' | 'place' | 'from'>): Where => (n.own ? n.place ?? (n.id.startsWith('o:') ? 'out' : 'how') : headOf(n.from.clip) ? sceneNoOf(n.from.clip) : UNITS[unitOf(n.from.clip)]?.scene ?? null);
/** 同一段对话里记的几条，照对话里的先后。key 相同的是一块：段落编号；不是从对话里记的，是「1.1-Q」「1.1-T」这种 */
export interface Part { key: string; from: Note['from']; where: Where; notes: Note[]; at: number }
/** 一页：一天，或者一个地方 */
export interface Page { key: string; /** 第几天；没留下日子的是 0 */ day: number; where: Where; parts: Part[] }
const partKey = (n: Note) => (n.own ? String(whereOf(n)) : headOf(n.from.clip) ? n.from.clip : `${unitOf(n.from.clip)}-${/-([A-Za-z]?)/.exec(n.from.clip)?.[1] ?? ''}`);
/** 像本子一样翻：一天一页，新的在前；或者一个地方一页，照目录的先后。「听这些」也照这个顺序放，跟眼前看到的一样 */
export function pagesOf(notes: Note[], by: 'new' | 'place' = 'new'): Page[] {
  const pages = new Map<string, Page & { all: Map<string, Part> }>();
  for (const n of notes) {
    const where = whereOf(n), day = n.at > 0 ? dayNo(n.at) : 0, key = by === 'new' ? `d${day}` : `p${where}`, k = partKey(n);
    let p = pages.get(key); if (!p) pages.set(key, p = { key, day, where, parts: [], all: new Map() });
    let x = p.all.get(k); if (!x) p.all.set(k, x = { key: k, from: n.from, where, notes: [], at: 0 });
    x.notes.push(n); x.at = Math.max(x.at, n.at);
  }
  const place = (w: Where) => (w === null ? 99 : w === 'how' ? 98 : w === 'out' ? 97 : SCENES.findIndex((s) => s.no === w));
  return [...pages.values()].sort((a, b) => (by === 'new' ? b.day - a.day : place(a.where) - place(b.where))).map(({ all, ...p }) => ({
    ...p, parts: [...all.values()].sort((a, b) => b.at - a.at).map((x) => ({ ...x, notes: x.notes.sort((a, b) => (a.own ? b.at - a.at : a.from.line - b.from.line || a.at - b.at)) })),
  }));
}
export const inOrder = (notes: Note[], by?: 'new' | 'place'): Note[] => pagesOf(notes, by).flatMap((p) => p.parts.flatMap((x) => x.notes));

/* ---------- 怎么放 ---------- */
/** 这一句是他要说的：「你要说的」、可以这样答、「日语怎么说」问来的 */
const isMine = (n: Note) => (n.own ? !n.id.startsWith('o:') : /(-say|\/r)$/.test(n.from.clip));
/** 送去播放页时是哪一句。有录音的放原句；没有录音的（自己加的、AI 写的）放这一条本身，手机来念 */
export const lineOfNote = (n: Note): Line => (n.from.recording
  ? { speaker: '', isMe: isMine(n), ja: n.from.ja, zh: n.from.zh, kana: n.kind === 'line' && n.read ? n.read : n.from.ja, ...(n.from.ruby ? { ruby: n.from.ruby } : {}), recording: n.from.recording, rate: 1, note: n.id }
  : { speaker: '', isMe: isMine(n), ja: n.ja, zh: n.zh, kana: n.read ?? n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), recording: '', rate: 1, note: n.id });
/** 同一句里记了几样，只放一遍 */
export const onceEach = (notes: Note[]): Note[] => { const seen = new Set<string>(); return notes.filter((n) => { const k = n.from.recording || `ja:${n.ja}`; return !seen.has(k) && seen.add(k); }); };

/* ---------- 自己凑的一组 ---------- */
export const packOf = (learn: Learn, id: string): Pack | undefined => learn.packs.find((p) => p.id === id);
/** 组里还在手帐里的几条 */
export const notesIn = (learn: Learn, p: Pack): Note[] => { const on = new Set(p.notes); return learn.book.filter((n) => on.has(n.id)); };
/** 存一组：编号一样就是改。新的在前 */
export const savePack = (learn: Learn, p: Pack): Learn => ({ ...learn, packs: packOf(learn, p.id) ? learn.packs.map((x) => (x.id === p.id ? p : x)) : [p, ...learn.packs].sort((a, b) => b.at - a.at) });
/** 拆掉一组，里面的几条不动 */
export const dropPack = (learn: Learn, id: string): Learn => ({ ...learn, packs: learn.packs.filter((p) => p.id !== id) });
