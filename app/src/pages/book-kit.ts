/** 手帐怎么挑、怎么找、怎么导出。怎么排在 notes.ts。纯函数，测试在 book-kit.test.ts */
import { SCENES, UNITS, sceneOf, unitOf } from '../content';
import { book, title } from '../copy';
import { signs } from '../copy/place';
import { addNote, dayNo, editNote, headOf, inBook } from '../engine';
import { byAi, onceEach, whereOf, type Where } from '../notes';
import type { Learn, Note } from '../types';
import { readingOf } from '../ui/text';
import { plain } from './ca-search';
import { dayLabel } from './day';

export { dayLabel };

/** 记的时候没留下日子的（很早以前记的），写「更早」 */
export const noteDay = (at: number, today: number) => (at > 0 ? dayLabel(dayNo(at), today) : book.noDay);

/* ---------- 从哪来的 ---------- */
export interface Source { /** 对话的短名；从问法、题里记的，写「对方会怎么说：买手机」 */ name: string; /** 点了去哪 */ to: string | null; clip: boolean; /** 是哪件事、哪个大场景 */ unit: string; scene: string }
export function sourceOf({ clip, line }: Pick<Note['from'], 'clip' | 'line'>): Source {
  const head = headOf(clip), u = unitOf(clip), unit = UNITS[u]?.name ?? '', scene = (head && 'scene' in head ? SCENES.find((s) => s.no === head.scene) : sceneOf(u))?.name ?? '';
  if (head) return { name: head.s || head.title, to: `/play/${clip}/${line}`, clip: true, unit, scene };
  if (!unit) return { name: '', to: null, clip: false, unit, scene };
  if (/-(Q\d|say)/.test(clip)) return { name: title.phrases(unit), to: `/unit/${u}/phrases?at=${encodeURIComponent(`${clip}/${line}`)}`, clip: false, unit, scene };
  return { name: title.quiz(unit), to: `/unit/${u}/${/-T\d/.test(clip) ? 'test' : 'bank'}?at=${clip.split('-')[1] ?? ''}`, clip: false, unit, scene };
}

/* ---------- 挑、找 ---------- */
export type Kind = 'all' | Note['kind'];
/** 名牌：诊所、外面听来的 */
export const signFor = (w: Where): string => (w === 'out' ? book.places.out : w === 'how' ? book.places.how : w === null ? book.places.gone : signs[w] ?? book.places.gone);
/** 在哪几个地方记过，记得多的在前，外面听来的在最后。整本一起数，换「词、说法」时先后不跳 */
export function placesOf(notes: Note[]): { where: Where; n: number }[] {
  const m = new Map<Where, number>(); for (const n of notes) { const w = whereOf(n); m.set(w, (m.get(w) ?? 0) + 1); }
  const late = (w: Where) => (w === 'out' ? 1 : w === 'how' ? 2 : w === null ? 3 : 0);
  return [...m].map(([where, n]) => ({ where, n })).sort((a, b) => late(a.where) - late(b.where) || b.n - a.n);
}
/** at：只看一个地方的，undefined 是都要 */
export const pickNotes = (notes: Note[], kind: Kind, at: Where | undefined) => (kind === 'all' && at === undefined ? notes : notes.filter((n) => (kind === 'all' || n.kind === kind) && (at === undefined || whereOf(n) === at)));

const flat = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();
const clean = (xs: (string | undefined)[]) => xs.map((x) => plain(x ?? '')).join('\n');
const hays = new WeakMap<Note, string>();
/** 找的时候看这些：日文、读音、中文、说明、备注、原句，和它是在哪儿记的 */
const hayOf = (n: Note) => { let s = hays.get(n); if (s === undefined) { const f = sourceOf(n.from); hays.set(n, s = clean([n.ja, n.base, n.read ?? (n.ruby && readingOf(n.ruby)), n.zh, n.why, n.mine, n.where, n.from.ja, n.from.ruby && readingOf(n.from.ruby), n.from.zh, f.name, f.unit, f.scene, signFor(whereOf(n))])); } return s; };
const words = (q: string) => q.split(/\s+/).map(plain).filter(Boolean);
export const findNotes = (notes: Note[], q: string) => { const ws = words(q); return ws.length ? notes.filter((n) => ws.every((w) => hayOf(n).includes(w))) : notes; };

/**
 * 盖着日文的时候，中文下面再写一句说明：同一句中文记了两种说法，靠它分得清（「前台问症状，说短一点」）。
 * 说明里常常就写着那句日文，先盖掉；盖完还有假名的，说的多半就是答案，不写
 */
export function hintOf(n: Pick<Note, 'why' | 'ja' | 'base'>): string {
  let s = flat((n.why ?? '').split('\n\n')[0]); if (s.length > 80) return '';
  s = s.replace(/「[^」]*[ぁ-ゖァ-ヺ][^」]*」/g, book.hide.gap);
  for (const x of [n.ja, n.base ?? ''].map((x) => x.replace(/[〜~]/g, ''))) if (x) s = s.replaceAll(x, book.hide.gap);
  return /[ぁ-ゖァ-ヺ]/.test(s) ? '' : s;
}

/* ---------- 送去播放页 ---------- */
/** 只放这几条，照给的先后 */
export const idsId = (notes: Note[]) => `book/ids/${notes.map((n) => encodeURIComponent(n.id)).join(',')}`;
/** 这几条送去放，写成哪张列表（play/virtual.ts）。没有再挑过的，写短的那种：以后记了新的也在里面 */
export function madeId(notes: Note[], o: { kind: Kind; at: Where | undefined; pack?: string; all: boolean }): string {
  if (!o.all) return idsId(notes);
  if (o.pack) return o.kind === 'all' ? `book/pack/${encodeURIComponent(o.pack)}` : idsId(notes);
  if (o.at === undefined) return o.kind === 'all' ? 'book' : `book/${o.kind}`;
  return o.kind === 'all' && typeof o.at === 'number' ? `book/scene/${o.at}` : idsId(notes);
}
/** 能放几句（同一句里记了几样，只放一遍），其中几句没有录音。speaks：手机有日语声音，没有录音的它来念 */
export function soundsOf(notes: Note[], speaks: boolean): { lines: number; mute: number } {
  const xs = onceEach(notes), mute = xs.filter((n) => !n.from.recording).length;
  return { lines: speaks ? xs.length : xs.length - mute, mute };
}

/* ---------- 导出 ---------- */
/** 读音。写法里已经有了的（全是假名、「5分（ごふん）」）不用再写一遍 */
export const readOf = (n: Pick<Note, 'ja' | 'read' | 'ruby'>): string | undefined => { const r = n.read ?? (n.ruby && readingOf(n.ruby)); return r && !plain(n.ja).includes(plain(r)) ? r : undefined; };
/** 一条一行 */
export const textOf = (notes: Note[]) => notes.map((n) => book.copyLine({ ja: n.ja, read: readOf(n), zh: flat(n.zh), from: n.kind === 'line' ? undefined : n.from.ja, where: n.where && flat(n.where), mine: n.mine && flat(n.mine), ai: byAi(n) })).join('\n');

/** 一格。里面有逗号、引号、换行，或者是「#」开头（Anki 当成注释，整行不要），就用引号包起来，里面的引号写两个 */
const cell = (s: string) => (/[",\n\r]|^#|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
/** 写成网页的写法，换行才留得住 */
const html = (s: string) => s.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/\r?\n/g, '<br>');
/** Anki 的标签中间不能有空格 */
const tag = (s: string) => html(s).replace(/\s+/g, '_');
/**
 * Anki 能读的 CSV。开头「#键:值」几行是 Anki 2.1.54 起的写法（docs.ankiweb.net/manual/importing/text-files）：「#」后面没有冒号的那行它不看，是写给人看的列名。
 * 第二列把反面要的都合在一起：Anki 自带的卡片只有正面、反面两格，照先后把前两列放进去，直接就能用；想分开放的，后面几列也有。
 * 不写「#columns:」：写了它就改按名字对，自带卡片的反面会是空的（用 anki 26.11 导过，确实这样）。
 * 开头的 BOM 是给 Excel 看的，没有的话日文是乱码。Anki 会跳过它
 */
export function csvOf(notes: Note[]): string {
  const c = book.export.columns, cols = [c.ja, c.back, c.read, c.zh, c.why, c.from, c.where, c.tags];
  const rows = notes.map((n) => {
    const sign = signFor(whereOf(n)), read = readOf(n) ?? '', from = n.kind === 'line' ? '' : n.from.ja && `${n.from.ja}${n.from.zh ? `\n${n.from.zh}` : ''}`;
    const why = [n.why, n.mine, n.ai && book.byAi].filter(Boolean).join('\n'), where = n.where ?? sign;
    const back = [read, n.zh, why, from && book.export.from(from)].filter(Boolean).join('\n');
    return [n.ja, back, read, n.zh, why, from, where].map(html).concat([sign, book.tabs[n.kind]].map(tag).join(' '));
  });
  const head = ['#separator:Comma', '#html:true', `#tags column:${cols.length}`, `#deck:${book.export.deck}`, `#${cols.map(cell).join(',')}`];
  return `\ufeff${[...head, ...rows.map((r) => r.map(cell).join(','))].join('\n')}\n`;
}

/* ---------- 改 ---------- */
/** 删掉的放回来：原来的日子、备注、又听到几次都还在 */
export function undrop(learn: Learn, n: Note, now: number): Learn {
  if (inBook(learn, n.id)) return learn;
  // 今天记的，删的时候「今天记了几条」减过一，借 addNote 加回来
  if (dayNo(n.at) === dayNo(now)) return editNote(addNote(learn, n, now), n.id, n);
  return { ...learn, book: [...learn.book, n].sort((a, b) => b.at - a.at) };
}
