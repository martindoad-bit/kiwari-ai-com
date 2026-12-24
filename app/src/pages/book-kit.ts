/** 学习本怎么分组、怎么找、怎么复制出去。纯函数，测试在 book-kit.test.ts */
import { SCENES, UNITS, sceneOf, unitOf } from '../content';
import { book, common, title } from '../copy';
import { addNote, dayNo, editNote, headOf, inBook } from '../engine';
import type { Learn, Note } from '../types';
import { readingOf } from '../ui/text';
import { plain } from './ca-search';

/** 「今天」「昨天」「前天」「5 天前」，再早写日期。day、today 都是第几天（早上 4 点换天） */
export function dayLabel(day: number, today: number): string {
  const n = today - day, d = new Date(day * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, x = d.getUTCDate();
  if (n <= 0) return common.day.today;
  if (n <= 7) return n === 1 ? common.day.yesterday : common.day.ago(n);
  return y === new Date(today * 86400000).getUTCFullYear() ? common.day.date(m, x) : common.day.dateYear(y, m, x);
}
/** 记的时候没留下日子的（很早以前收藏的），写「更早」 */
export const noteDay = (at: number, today: number) => (at > 0 ? dayLabel(dayNo(at), today) : book.noDay);

/* ---------- 从哪来的 ---------- */
export interface Source { /** 对话的标题；从常用句、题里记的，写「常用句：买手机」 */ name: string; /** 点了去哪 */ to: string | null; clip: boolean; /** 属于哪个小场景、大场景 */ unit: string; scene: string }
export function sourceOf({ clip, line }: Pick<Note['from'], 'clip' | 'line'>): Source {
  const head = headOf(clip), u = unitOf(clip), unit = UNITS[u]?.name ?? '', scene = (head && 'scene' in head ? SCENES.find((s) => s.no === head.scene) : sceneOf(u))?.name ?? '';
  if (head) return { name: head.title, to: `/play/${clip}/${line}`, clip: true, unit, scene };
  if (!unit) return { name: '', to: null, clip: false, unit, scene };
  if (/-(Q\d|say)/.test(clip)) return { name: title.phrases(unit), to: `/unit/${u}/phrases?at=${encodeURIComponent(`${clip}/${line}`)}`, clip: false, unit, scene };
  return { name: title.quiz(unit), to: /-T\d/.test(clip) ? `/unit/${u}/test` : `/unit/${u}/bank`, clip: false, unit, scene };
}

/* ---------- 分组 ---------- */
export interface Later { id: string; at: number }
/** 一段对话里记的几条，照对话里的先后 */
export interface Part { key: string; from: Note['from'] | null; notes: Note[]; /** 标了「回头再听」的那一段 */ later: string | null; at: number }
export interface Page { day: number; parts: Part[] }
/** 像本子一样翻：一天一页，新的在前；同一天从同一段对话里记的放在一起 */
export function pagesOf(notes: Note[], later: Later[] = []): Page[] {
  const days = new Map<number, Map<string, Part>>();
  const part = (at: number, key: string) => {
    const d = at > 0 ? dayNo(at) : 0;
    if (!days.has(d)) days.set(d, new Map());
    const m = days.get(d)!;
    if (!m.has(key)) m.set(key, { key, from: null, notes: [], later: null, at: 0 });
    const p = m.get(key)!; p.at = Math.max(p.at, at);
    return p;
  };
  for (const n of notes) { const p = part(n.at, headOf(n.from.clip) ? n.from.clip : sourceOf(n.from).name); p.notes.push(n); p.from ??= n.from; }
  for (const c of later) part(c.at, c.id).later = c.id;
  return [...days].sort((a, b) => b[0] - a[0]).map(([day, m]) => ({ day, parts: [...m.values()].sort((a, b) => b.at - a.at).map((p) => ({ ...p, notes: p.notes.sort((a, b) => a.from.line - b.from.line || a.at - b.at) })) }));
}

/* ---------- 找 ---------- */
const clean = (xs: (string | undefined)[]) => xs.map((x) => plain(x ?? '')).join('\n');
const hays = new WeakMap<Note, string>();
/** 找的时候看这些：日文、读音、中文、说明、备注、原句，和它在哪个场景里记的 */
const hayOf = (n: Note) => { let s = hays.get(n); if (s === undefined) { const f = sourceOf(n.from); hays.set(n, s = clean([n.ja, n.read ?? (n.ruby && readingOf(n.ruby)), n.zh, n.why, n.mine, n.from.ja, n.from.zh, f.name, f.unit, f.scene])); } return s; };
const words = (q: string) => q.split(/\s+/).map(plain).filter(Boolean);
export const findNotes = (notes: Note[], q: string) => { const ws = words(q); return ws.length ? notes.filter((n) => ws.every((w) => hayOf(n).includes(w))) : notes; };
export const findLater = (later: Later[], q: string) => { const ws = words(q); return ws.length ? later.filter((c) => { const f = sourceOf({ clip: c.id, line: 0 }), s = clean([f.name, f.unit, f.scene]); return ws.every((w) => s.includes(w)); }) : later; };
/** 在哪几个场景里记过，多的在前。找的时候点一下就只看它 */
export function scenesOf(notes: Note[]): { name: string; n: number }[] {
  const m = new Map<string, number>();
  for (const n of notes) { const s = sourceOf(n.from).scene; if (s) m.set(s, (m.get(s) ?? 0) + 1); }
  return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
}

/* ---------- 复制 ---------- */
const flat = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();
/** 读音。写法里已经有了的（全是假名、「5分（ごふん）」）不用再写一遍 */
export const readOf = (n: Pick<Note, 'ja' | 'read' | 'ruby'>): string | undefined => { const r = n.read ?? (n.ruby && readingOf(n.ruby)); return r && !plain(n.ja).includes(plain(r)) ? r : undefined; };
export const textOf = (notes: Note[]) => notes.map((n) => book.copyLine({ ja: n.ja, read: readOf(n), zh: flat(n.zh), from: n.kind === 'line' ? undefined : n.from.ja, mine: n.mine && flat(n.mine) })).join('\n');

/* ---------- 改 ---------- */
/** 删掉的放回来：原来的日子、备注、又听到几次都还在 */
export function undrop(learn: Learn, n: Note, now: number): Learn {
  if (inBook(learn, n.id)) return learn;
  // 今天记的，删的时候「今天记了几条」减过一，借 addNote 加回来
  if (dayNo(n.at) === dayNo(now)) return editNote(addNote(learn, n, now), n.id, n);
  return { ...learn, book: [...learn.book, n].sort((a, b) => b.at - a.at) };
}
