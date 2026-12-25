// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/** 听过哪段、收藏了什么、停在哪，怎么记。纯函数，不碰浏览器，时间由参数传入。复习怎么排在 src/review/，放哪几段在 src/play/list.ts */
import { LONGS, SCENES, UNITS, UNIT_ORDER, unitOf } from '../content';
import { clipKey, noteKey, put as putCard, take } from '../review/cards';
import type { Clip, ClipHead, ClipState, Day, Learn, LongHead, Note, Place } from '../types';
import { dayNo } from './day';

export { DAY, dayNo } from './day';

/* ---------- 有哪些对话 ---------- */
export const headOf = (id: string): ClipHead | LongHead | undefined => (id.includes('.L') ? LONGS.find((l) => l.id === id) : UNITS[unitOf(id)]?.clips.find((c) => c.id === id));
export const isLong = (id: string) => /\.L\d+$/.test(id);
/** 段落属于哪个大场景 */
export const sceneNoOf = (id: string): number => { const h = headOf(id); return h && 'scene' in h ? h.scene : UNITS[unitOf(id)]?.scene ?? SCENES[0].no; };
/** 这几处全部的对话，长的在最后。places 里混着大场景（'5'）和小地方（'5.3'），空 = 全部 */
export function clipsAt(places: string[]): ClipHead[] {
  const on = new Set(places), units = UNIT_ORDER.filter((u) => !on.size || on.has(u) || on.has(String(UNITS[u].scene))), has = new Set(units);
  return [...units.flatMap((u) => UNITS[u].clips), ...LONGS.filter((l) => l.units.some((u) => has.has(u)))];
}

/* ---------- 听 ---------- */
const clipOf = (l: Learn, id: string): ClipState => l.clips[id] ?? { heard: 0, at: 0 };
const put = (l: Learn, id: string, c: Partial<ClipState>): Learn => ({ ...l, clips: { ...l.clips, [id]: { ...clipOf(l, id), ...c } } });
const count = (l: Learn, now: number, d: Partial<Day>): Learn => {
  const k = String(dayNo(now)), o = l.days[k] ?? { clips: 0, secs: 0, study: 0, notes: 0 };
  return { ...l, days: { ...l.days, [k]: { clips: Math.max(0, o.clips + (d.clips ?? 0)), secs: o.secs + (d.secs ?? 0), study: o.study + (d.study ?? 0), notes: Math.max(0, o.notes + (d.notes ?? 0)) } } };
};
/** 一段对话里有哪些词和说法：段落 → 键（w:書く、g:teoku）。来自 content/index.json，没读到时是空的 */
export type Has = (clip: string) => ReadonlySet<string>;
/** 听了一段。secs 实际放了几秒。收藏过的词又碰到，加一次 */
export function hear(learn: Learn, id: string, secs: number, now: number, has?: Has): Learn {
  const old = clipOf(learn, id), keys = has?.(id), met = new Set(keys?.size && dayNo(old.at) !== dayNo(now) ? learn.book.filter((n) => n.from.clip !== id && keys.has(n.id)).map((n) => n.id) : []);
  const l = put(learn, id, { heard: old.heard + 1, at: now, passed: undefined });
  return count(met.size ? { ...l, book: l.book.map((n) => (met.has(n.id) ? { ...n, again: n.again + 1 } : n)) } : l, now, { clips: 1, secs: Math.round(secs) });
}
/** 已经算听过以后又放的（一句一句磨、放到一半停下），只加时间 */
export const listenMore = (learn: Learn, secs: number, now: number): Learn => count(learn, now, { secs: Math.round(secs) });
/** 没听完就去下一段了 */
export const pass = (learn: Learn, id: string, now: number): Learn => (learn.clips[id]?.heard ? learn : put(learn, id, { passed: now }));
/** 复述过 */
export const said = (learn: Learn, id: string, now: number): Learn => { const c = clipOf(learn, id); return put(learn, id, { said: now, saidN: (c.saidN ?? 0) + (c.said && dayNo(c.said) === dayNo(now) ? 0 : 1) }); };
/** 没听完就走了：记住停在第几句。第一句就走的不算 */
export const stopAt = (learn: Learn, id: string, line: number, now: number): Learn => (line > 0 ? (learn.clips[id]?.stop === line ? learn : put(learn, id, { stop: line, stopAt: now })) : learn);
export const unstop = (learn: Learn, id: string): Learn => (learn.clips[id]?.stop ? put(learn, id, { stop: undefined, stopAt: undefined }) : learn);
/** 去过这个地方 */
export const visit = (learn: Learn, p: Place): Learn => { const same = (a: Place) => a.scene === p.scene && a.unit === p.unit; return learn.recent[0] && same(learn.recent[0]) ? learn : { ...learn, recent: [p, ...learn.recent.filter((x) => !same(x))].slice(0, 6) }; };
/** 哪天听的。V16 里标过「会了」、没听过的，算标的那天 */
export const heardAt = (c: ClipState | undefined): number => c?.at || c?.sure || 0;
/** 没听完的、听过的，最近的在前。V16 里标过「会了」的也算听过的 */
export const halfClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => learn.clips[k].stop && headOf(k)).sort((a, b) => (learn.clips[b].stopAt ?? 0) - (learn.clips[a].stopAt ?? 0));
export const heardClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => (learn.clips[k].heard || learn.clips[k].sure) && headOf(k)).sort((a, b) => heardAt(learn.clips[b]) - heardAt(learn.clips[a]));

/* ---------- 收藏。复习里跟着有、跟着没有 ---------- */
/** 收藏这段 ／ 拿掉 */
export const toggleLater = (learn: Learn, id: string, now: number): Learn => (learn.clips[id]?.later ? take(put(learn, id, { later: undefined }), clipKey(id)) : putCard(put(learn, id, { later: now }), clipKey(id), 'keep', now));
export const inBook = (learn: Learn, id: string) => learn.book.find((n) => n.id === id);
export function addNote(learn: Learn, n: Omit<Note, 'at' | 'again'>, now: number): Learn {
  if (inBook(learn, n.id)) return learn;
  return count(putCard({ ...learn, book: [{ ...n, at: now, again: 0 }, ...learn.book] }, noteKey(n.id), 'keep', now), now, { notes: 1 });
}
export function dropNote(learn: Learn, id: string, now: number): Learn {
  const n = inBook(learn, id); if (!n) return learn;
  const l = { ...take(learn, noteKey(id)), book: learn.book.filter((x) => x.id !== id) };
  return dayNo(n.at) === dayNo(now) ? count(l, now, { notes: -1 }) : l;
}
export const editNote = (learn: Learn, id: string, part: Partial<Note>): Learn => ({ ...learn, book: learn.book.map((n) => (n.id === id ? { ...n, ...part } : n)) });

/* ---------- 你说、对方说 ---------- */
const SMALL = /^(はい|ええ|うん|いえ|いいえ|あ|え|どうも|そうです|そうですね)+$/;
/** 光应一声的话。不停下来让人说 */
export const tiny = (ja: string) => SMALL.test(ja.replace(/[\s、。……！？!?ー〜]/g, ''));
/** 一轮：对方说几句，然后你说一句。只应一声「はい」的跟对方的话一起放过去。最后一轮可能只有对方的话 */
export interface Turn { them: number[]; me: number | null }
export function turnsOf(lines: Pick<Clip['lines'][number], 'isMe' | 'ja'>[]): Turn[] {
  const big = lines.some((l) => l.isMe && !tiny(l.ja)), out: Turn[] = []; let them: number[] = [];
  lines.forEach((l, i) => { if (l.isMe && (!big || !tiny(l.ja))) { out.push({ them, me: i }); them = []; } else them.push(i); });
  if (them.length) out.push({ them, me: null });
  return out;
}
