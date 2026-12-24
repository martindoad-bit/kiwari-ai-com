/** 挑出哪些、按什么顺序排、记什么。纯函数，不碰浏览器，时间由参数传入。挑哪些由用户定，这里绝不改 */
import { LONGS, SCENES, UNITS, UNIT_ORDER, unitOf } from '../content';
import type { Clip, ClipHead, ClipState, Day, Filter, Learn, LongHead, Note, Order, Place, Spot, StepResult, UnitHead, Want } from '../types';

export const DAY = 86400000;
/** 第几天。早上 4 点换天：熬夜到一点还算今天 */
export const dayNo = (t: number) => { const d = new Date(t - 4 * 3600000); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };

/* ---------- 挑哪些 ---------- */
/** 挑中的小地方，按目录的先后。places 里混着大场景（'5'）和小地方（'5.3'）；空 = 全部 */
export function unitsOf(places: string[]): string[] {
  if (!places.length) return UNIT_ORDER;
  const on = new Set(places);
  return UNIT_ORDER.filter((u) => on.has(u) || on.has(String(UNITS[u].scene)));
}
const LV = (c: ClipHead): Want => (isLong(c.id) ? 'long' : c.lv);
/** 挑中的全部对话，按目录的先后，容易的在前，长对话最后。没有挑难度 = 都要 */
export function poolOf(learn: Learn, f: Pick<Filter, 'places' | 'levels' | 'fresh'>): ClipHead[] {
  const units = unitsOf(f.places), has = new Set(units), want = (w: Want) => !f.levels.length || f.levels.includes(w);
  const short = units.flatMap((u) => [...UNITS[u].clips].sort((a, b) => a.lv - b.lv)).filter((c) => want(c.lv));
  const long = want('long') ? LONGS.filter((l) => l.units.some((u) => has.has(u))) : [];
  // 点过「会了」的，怎么挑都没有它
  return [...short, ...long].filter((c) => !learn.clips[c.id]?.sure && (!f.fresh || !learn.clips[c.id]?.heard));
}
export const headOf = (id: string): ClipHead | LongHead | undefined => (id.includes('.L') ? LONGS.find((l) => l.id === id) : UNITS[unitOf(id)]?.clips.find((c) => c.id === id));
export const isLong = (id: string) => /\.L\d+$/.test(id);
/** 段落属于哪个大场景 */
export const sceneNoOf = (id: string): number => { const h = headOf(id); return h && 'scene' in h ? h.scene : UNITS[unitOf(id)]?.scene ?? SCENES[0].no; };
/** 一共几段、听过几段、大约几秒 */
export function countOf(learn: Learn, f: Pick<Filter, 'places' | 'levels' | 'fresh'>): { all: number; heard: number; secs: number } {
  const p = poolOf(learn, f);
  return { all: p.length, heard: p.filter((c) => learn.clips[c.id]?.heard).length, secs: p.reduce((n, c) => n + (c.sec ?? 0), 0) };
}
/** 每个难度各有几段（别的条件不变）。写在开关旁边，0 的那个点不了 */
export const levelCounts = (learn: Learn, f: Filter): Map<Want, number> => { const m = new Map<Want, number>(); for (const c of poolOf(learn, { ...f, levels: [] })) m.set(LV(c), (m.get(LV(c)) ?? 0) + 1); return m; };
/** 都在同一个地方里的，那个地方也记下来 */
export function setFilter(learn: Learn, f: Partial<Filter>): Learn {
  const n = { ...learn.filter, ...f }, at = new Set(n.places.map((p) => p.split('.')[0]));
  return { ...learn, filter: n, ...(at.size === 1 ? { spots: { ...learn.spots, [[...at][0]]: { levels: n.levels, fresh: n.fresh, order: n.order } } } : {}) };
}
/** 这个地方上次怎么挑的。头一回来：难度跟着最近一次用的（长对话说的是长短，不跟），别的从头 */
export function spotOf(learn: Learn, scene: number): Spot {
  const own = learn.spots[scene]; if (own) return own;
  const { levels } = learn.filter, lv = levels.filter((w) => w !== 'long');
  return { levels: levels.length && !lv.length ? [1, 2] : lv, fresh: false, order: 'mix' };
}
/** 去过这个地方 */
export const visit = (learn: Learn, p: Place): Learn => { const same = (a: Place) => a.scene === p.scene && a.unit === p.unit; return learn.recent[0] && same(learn.recent[0]) ? learn : { ...learn, recent: [p, ...learn.recent.filter((x) => !same(x))].slice(0, 6) }; };

/* ---------- 手帐 ---------- */
/** 一段对话里有哪些词和说法：段落 → 键（w:書く、g:teoku）。来自 content/index.json，没读到时是空的 */
export type Has = (clip: string) => ReadonlySet<string>;
const NONE: Has = () => new Set();
/** 这段里有哪几条是记过、还没记住的。记它的那一段不算 */
export const metIn = (learn: Learn, clip: string, has: Has): Note[] => { const h = has(clip); return h.size ? learn.book.filter((n) => !n.known && n.from.clip !== clip && h.has(n.id)) : []; };

/* ---------- 排成播放列表 ---------- */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ (h >>> 13)) >>> 0; };
const homeOf = (c: ClipHead) => ('units' in c ? (c as LongHead).units[0] ?? c.id : unitOf(c.id));
/** 各个小地方轮着来，同一个地方不挨着（只剩一个地方时没办法） */
function weave(xs: ClipHead[]): ClipHead[] {
  const by = new Map<string, ClipHead[]>(); for (const c of xs) by.set(homeOf(c), [...by.get(homeOf(c)) ?? [], c]);
  const out: ClipHead[] = [], lanes = [...by.values()];
  while (out.length < xs.length) for (const l of lanes) { const c = l.shift(); if (c) out.push(c); }
  return out;
}
/**
 * 把挑中的排成一张列表。mix、seq 排出来一直不变：今天在哪儿，明天还在哪儿，找得回来。从哪一段开始放看 startOf。
 * met：手帐里没记住的词、说法，哪几段里有就排在前面，有得多的先；其余照 mix。rand：seed 变了才重新打乱。
 */
export function orderOf(learn: Learn, f: Filter, has: Has = NONE, seed = 0): string[] {
  const pool = poolOf(learn, f);
  if (f.order === 'seq') return pool.map((c) => c.id);
  if (f.order === 'rand') return [...pool].sort((a, b) => hash(`${seed}/${a.id}`) - hash(`${seed}/${b.id}`)).map((c) => c.id);
  const ids = weave(pool).map((c) => c.id); if (f.order === 'mix') return ids;
  const n = new Map(ids.map((id) => [id, metIn(learn, id, has).length]));
  return [...ids.filter((id) => n.get(id)).sort((a, b) => n.get(b)! - n.get(a)!), ...ids.filter((id) => !n.get(id))];
}
/** 从列表的第几段开始放：第一段没听过、也没跳过的；没有就第一段跳过的；都听过了就最久没听的 */
export function startOf(learn: Learn, ids: string[]): number {
  const st = ids.map((id) => learn.clips[id]), a = st.findIndex((c) => !c?.heard && !c?.passed); if (a >= 0) return a;
  const b = st.findIndex((c) => !c?.heard); if (b >= 0) return b;
  return st.reduce((m, c, i) => ((c?.at ?? 0) < (st[m]?.at ?? 0) ? i : m), 0);
}
/** 换顺序：不动正在放的那一段，它排到最前 */
export const reorder = (ids: string[], at: number, order: Order, seed: number): { ids: string[]; at: number } => {
  const now = ids[at], pos = new Map(UNIT_ORDER.map((u, i) => [u, i])), k = (id: string) => (pos.get(isLong(id) ? headOfUnits(id) : unitOf(id)) ?? 999) * 1000 + Number(id.replace(/^.*[-L]/, ''));
  const rest = ids.filter((_, i) => i !== at);
  if (order === 'seq') { const all = [...ids].sort((a, b) => k(a) - k(b)); return { ids: all, at: all.indexOf(now) }; }
  if (order === 'rand') return { ids: [now, ...rest.sort((a, b) => hash(seed + a) - hash(seed + b))], at: 0 };
  return { ids: [now, ...weave(rest.map((id) => headOf(id) ?? ({ id, title: '', lv: 1, use: 'main' } as ClipHead))).map((c) => c.id)], at: 0 };
};
const headOfUnits = (id: string) => { const h = headOf(id); return h && 'units' in h ? h.units[0] ?? '' : ''; };
/** 点了「会了」／ 放回来 */
export const setSure = (learn: Learn, id: string, now: number, on = true): Learn => put(learn, id, { sure: on ? now : undefined });
export const sureClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => learn.clips[k].sure && headOf(k)).sort((a, b) => learn.clips[b].sure! - learn.clips[a].sure!);
/** 没听完就走了：记住停在第几句。第一句就走的不算 */
export const stopAt = (learn: Learn, id: string, line: number, now: number): Learn => (line > 0 ? (learn.clips[id]?.stop === line ? learn : put(learn, id, { stop: line, stopAt: now })) : learn);
export const unstop = (learn: Learn, id: string): Learn => (learn.clips[id]?.stop ? put(learn, id, { stop: undefined, stopAt: undefined }) : learn);
/** 没听完的，最近的在前 */
export const halfClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => learn.clips[k].stop && !learn.clips[k].sure && headOf(k)).sort((a, b) => (learn.clips[b].stopAt ?? 0) - (learn.clips[a].stopAt ?? 0));
/** 存下常听的一组。同名的换掉 */
export const saveGroup = (learn: Learn, name: string, filter: Filter): Learn => ({ ...learn, groups: [{ name, filter }, ...learn.groups.filter((g) => g.name !== name)].slice(0, 12) });
export const dropGroup = (learn: Learn, name: string): Learn => ({ ...learn, groups: learn.groups.filter((g) => g.name !== name) });
export const setMix = (learn: Learn, f: Partial<Filter>): Learn => ({ ...learn, mix: { ...learn.mix, ...f } });
/** 听过的，最近的在前 */
export const heardClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => learn.clips[k].heard && headOf(k)).sort((a, b) => learn.clips[b].at - learn.clips[a].at);
/** 标了「回头再听」的，新的在前 */
export const laterClips = (learn: Learn): string[] => Object.keys(learn.clips).filter((k) => learn.clips[k].later && headOf(k)).sort((a, b) => learn.clips[b].later! - learn.clips[a].later!);
/** 前几天练过说、今天还没说的，最近的在前 */
export const sayAgain = (learn: Learn, now: number): string[] => Object.keys(learn.clips).filter((k) => { const c = learn.clips[k], d = c.said ? dayNo(now) - dayNo(c.said) : 0; return d >= 1 && d <= 7 && (c.saidN ?? 0) < 4 && headOf(k); }).sort((a, b) => learn.clips[b].said! - learn.clips[a].said!).slice(0, 3);
/** 昨天（或者更早最近的一天）记的几条，还没记住 */
export function lastNotes(learn: Learn, now: number): Note[] {
  const old = learn.book.filter((n) => !n.known && dayNo(n.at) < dayNo(now)), d = Math.max(0, ...old.map((n) => dayNo(n.at)));
  return old.filter((n) => dayNo(n.at) === d);
}

/* ---------- 记录 ---------- */
const clipOf = (l: Learn, id: string): ClipState => l.clips[id] ?? { heard: 0, at: 0 };
const put = (l: Learn, id: string, c: Partial<ClipState>): Learn => ({ ...l, clips: { ...l.clips, [id]: { ...clipOf(l, id), ...c } } });
const count = (l: Learn, now: number, d: Partial<Day>): Learn => {
  const k = String(dayNo(now)), o = l.days[k] ?? { clips: 0, secs: 0, study: 0, notes: 0 };
  return { ...l, days: { ...l.days, [k]: { clips: Math.max(0, o.clips + (d.clips ?? 0)), secs: o.secs + (d.secs ?? 0), study: o.study + (d.study ?? 0), notes: Math.max(0, o.notes + (d.notes ?? 0)) } } };
};
/** 听了一段。secs 实际放了几秒。学习本里记过的东西又碰到，加一次 */
export function hear(learn: Learn, id: string, secs: number, now: number, has: Has = NONE): Learn {
  const met = new Set(metIn(learn, id, has).map((n) => n.id)), old = clipOf(learn, id);
  let l = put(learn, id, { heard: old.heard + 1, at: now, passed: undefined });
  if (met.size && dayNo(old.at) !== dayNo(now)) l = { ...l, book: l.book.map((n) => (met.has(n.id) ? { ...n, again: n.again + 1 } : n)) };
  return count(l, now, { clips: 1, secs: Math.round(secs) });
}
/** 已经算听过以后又放的（一句一句磨、放到一半停下），只加时间 */
export const listenMore = (learn: Learn, secs: number, now: number): Learn => count(learn, now, { secs: Math.round(secs) });
/** 没听完就去下一段了 */
export const pass = (learn: Learn, id: string, now: number): Learn => (learn.clips[id]?.heard ? learn : put(learn, id, { passed: now }));
export const study = (learn: Learn, id: string, now: number): Learn => (learn.clips[id]?.studied && dayNo(learn.clips[id].studied!) === dayNo(now) ? learn : count(put(learn, id, { studied: now }), now, { study: 1 }));
export const said = (learn: Learn, id: string, now: number): Learn => { const c = clipOf(learn, id); return put(learn, id, { said: now, saidN: (c.saidN ?? 0) + (c.said && dayNo(c.said) === dayNo(now) ? 0 : 1) }); };
export const toggleLater = (learn: Learn, id: string, now: number): Learn => put(learn, id, { later: learn.clips[id]?.later ? undefined : now });
export const inBook = (learn: Learn, id: string) => learn.book.find((n) => n.id === id);
export function addNote(learn: Learn, n: Omit<Note, 'at' | 'again'>, now: number): Learn {
  if (inBook(learn, n.id)) return learn;
  return count({ ...learn, book: [{ ...n, at: now, again: 0 }, ...learn.book] }, now, { notes: 1 });
}
export function dropNote(learn: Learn, id: string, now: number): Learn {
  const n = inBook(learn, id); if (!n) return learn;
  const l = { ...learn, book: learn.book.filter((x) => x.id !== id) };
  return dayNo(n.at) === dayNo(now) ? count(l, now, { notes: -1 }) : l;
}
export const editNote = (learn: Learn, id: string, part: Partial<Note>): Learn => ({ ...learn, book: learn.book.map((n) => (n.id === id ? { ...n, ...part } : n)) });

/* ---------- 想做才做的：一问一答、自测、题库 ---------- */
export function answered(learn: Learn, r: StepResult, now: number): Learn {
  if (r.kind === 'quick') {
    const asks = { ...learn.asks };
    for (const a of r.answers) { const k = `${a.ask}/${a.variant}`, o = asks[k] ?? { lv: a.lv, right: 0, wrong: 0, streak: 0, at: now }; asks[k] = { lv: a.lv, right: o.right + (a.ok ? 1 : 0), wrong: o.wrong + (a.ok ? 0 : 1), streak: a.ok ? Math.max(1, o.streak + 1) : -1, at: now }; }
    return { ...learn, asks };
  }
  if (r.kind === 'check') { const tests = { ...learn.tests }; for (const a of r.answers) tests[a.test] = { first: tests[a.test]?.first ?? a.ok, last: a.ok, at: now }; return { ...learn, tests }; }
  const bank = { ...learn.bank };
  for (const a of r.answers) { const o = bank[a.item]; bank[a.item] = { right: (o?.right ?? 0) + (a.ok ? 1 : 0), wrong: (o?.wrong ?? 0) + (a.ok ? 0 : 1), last: a.ok, ms: o ? Math.round((o.ms + a.ms) / 2) : a.ms, at: now }; }
  return { ...learn, bank };
}

/* ---------- 数一数 ---------- */
export interface Progress { heard: number; total: number; later: number; asked: number; tests: { done: number; right: number; all: number }; bank: { done: number; right: number; all: number } }
export function progress(learn: Learn, head: UnitHead): Progress {
  const mine = (o: Record<string, { last: boolean }>, re: RegExp) => { const xs = Object.keys(o).filter((k) => unitOf(k) === head.id && re.test(k)).map((k) => o[k]); return { done: xs.length, right: xs.filter((x) => x.last).length }; };
  return {
    heard: head.clips.filter((c) => learn.clips[c.id]?.heard).length, total: head.clips.length, later: head.clips.filter((c) => learn.clips[c.id]?.later).length,
    asked: Object.keys(learn.asks).filter((k) => unitOf(k) === head.id && k.includes('/')).length,
    tests: { ...mine(learn.tests, /-T\d+$/), all: head.tests }, bank: { ...mine(learn.bank, /-\d{3}$/), all: head.bank },
  };
}

/* ---------- 只说你那几句 ---------- */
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

/** 一个小地方里全部对话，容易的在前 */
export const listOf = (unit: string): string[] => [...(UNITS[unit]?.clips ?? [])].sort((a, b) => a.lv - b.lv).map((c) => c.id);
