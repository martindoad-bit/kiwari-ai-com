/** 下一段给什么、记什么。纯函数，不碰浏览器，时间由参数传入。规则见 docs/产品设计.md 第 3 节。难度由用户定，这里绝不改 */
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import type { BankItem, Clip, ClipHead, ClipState, Day, Learn, Level, LongHead, Note, QuickItem, Range, Step, StepResult, Unit, UnitHead, Want } from '../types';

export const DAY = 86400000;
/** 第几天。早上 4 点换天：熬夜到一点还算今天 */
export const dayNo = (t: number) => { const d = new Date(t - 4 * 3600000); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };

/* ---------- 范围 ---------- */
export const unitsIn = (r: Pick<Range, 'scene' | 'unit'>): string[] => (r.unit ? [r.unit] : SCENES.find((s) => s.no === r.scene)?.units ?? []);
/** 范围里、这个难度的全部对话 */
export function poolOf(r: Range): ClipHead[] {
  const units = unitsIn(r);
  if (r.want === 'long') return LONGS.filter((l) => l.scene === r.scene && (!r.unit || l.units.includes(r.unit)));
  return units.flatMap((u) => UNITS[u]?.clips ?? []).filter((c) => c.lv === r.want);
}
export const headOf = (id: string): ClipHead | LongHead | undefined => (id.includes('.L') ? LONGS.find((l) => l.id === id) : UNITS[unitOf(id)]?.clips.find((c) => c.id === id));
export const isLong = (id: string) => /\.L\d+$/.test(id);
/** 一共几段、听过几段 */
export function countOf(learn: Learn, r: Range): { all: number; heard: number } {
  const p = poolOf(r);
  return { all: p.length, heard: p.filter((c) => learn.clips[c.id]?.heard).length };
}
/** 想听的难度在这里没有时，先给最近的一档。只是临时给，选的那个不改：回到有的地方还是它 */
export function fitWant(r: Range): Range {
  if (poolOf(r).length) return r;
  const near: Want[] = r.want === 'long' ? [3, 2, 4, 1] : ([1, 2, 3, 4] as Level[]).sort((a, b) => Math.abs(a - (r.want as number)) - Math.abs(b - (r.want as number)) || a - b);
  return { ...r, want: near.find((want) => poolOf({ ...r, want }).length) ?? r.want };
}

/* ---------- 学习本 ---------- */
/** 一段对话里有哪些词和说法：段落 → 键（w:書く、g:teoku）。来自 content/index.json，没读到时是空的 */
export type Has = (clip: string) => ReadonlySet<string>;
const NONE: Has = () => new Set();
/** 这段里有哪几条是记过、还没记住的。记它的那一段不算 */
export const metIn = (learn: Learn, clip: string, has: Has): Note[] => { const h = has(clip); return h.size ? learn.book.filter((n) => !n.known && n.from.clip !== clip && h.has(n.id)) : []; };

/* ---------- 下一段 ---------- */
/** 同一天同一段，结果固定 */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ (h >>> 13)) >>> 0; };
const homeOf = (c: ClipHead) => ('units' in c ? (c as LongHead).units[0] ?? c.id : unitOf(c.id));
export interface Next { id: string; /** 这个范围里全放过一轮了（听过、跳过都算），这是再听一遍 */ again: boolean }
/**
 * 下一段。not：刚放过的这几段不给。
 * 没听过的在前：各小节轮着来（最久没碰的小节先），同一小节里含有学习本里东西的先；跳过的排最后。
 * 都听过了：标了「回头再听」、今天没听过的先，然后最久没听的。
 */
export function nextClip(learn: Learn, want: Range, now: number, not: string[] = [], has: Has = NONE): Next | null {
  const r = fitWant(want), pool = poolOf(r);
  if (!pool.length) return null;
  const left = pool.filter((c) => !not.includes(c.id)), xs = left.length ? left : pool, day = dayNo(now), st = (c: ClipHead): ClipState | undefined => learn.clips[c.id];
  const fresh = xs.filter((c) => !st(c)?.heard);
  if (fresh.length) {
    const never = fresh.filter((c) => !st(c)?.passed), from = never.length ? never : fresh.sort((a, b) => st(a)!.passed! - st(b)!.passed!).slice(0, 1);
    // 每个小节最近一次碰是什么时候（听过、跳过都算）
    const last = new Map<string, number>();
    for (const c of pool) { const s = st(c); if (s) last.set(homeOf(c), Math.max(last.get(homeOf(c)) ?? 0, s.heard ? s.at : 0, s.passed ?? 0)); }
    const recent = [...pool].filter((c) => st(c)?.at).sort((a, b) => st(b)!.at - st(a)!.at).slice(0, 2).map(homeOf);
    // 有记过的东西的先给，但别让同一小节连着三段
    const met = from.map((c) => ({ c, n: recent.length === 2 && recent.every((u) => u === homeOf(c)) ? 0 : metIn(learn, c.id, has).length })).filter((x) => x.n).sort((a, b) => b.n - a.n || hash(day + a.c.id) - hash(day + b.c.id));
    // 隔一段给一次，不然一直绕着那几个词转
    const lastMet = recent.length > 0 && metIn(learn, [...pool].filter((c) => st(c)?.at).sort((a, b) => st(b)!.at - st(a)!.at)[0].id, has).length > 0;
    // 剩下的全是跳过的：等于放过一轮了，说一声，别不吭声从头循环
    const again = !never.length;
    if (met.length && !lastMet) return { id: met[0].c.id, again };
    const best = [...from].sort((a, b) => (last.get(homeOf(a)) ?? 0) - (last.get(homeOf(b)) ?? 0) || hash(day + homeOf(a)) - hash(day + homeOf(b)) || hash(day + a.id) - hash(day + b.id))[0];
    return { id: best.id, again };
  }
  const old = [...xs].sort((a, b) => (st(b)?.later && dayNo(st(b)!.at) < day ? 1 : 0) - (st(a)?.later && dayNo(st(a)!.at) < day ? 1 : 0) || (st(a)?.at ?? 0) - (st(b)?.at ?? 0));
  return { id: old[0].id, again: true };
}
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
/** 换范围、换难度。原样记下用户选的；这里没有那个难度时，用的时候再 fitWant */
export function setRange(learn: Learn, range: Range): Learn {
  const same = (a: { scene: number; unit: string | null }) => a.scene === range.scene && a.unit === range.unit;
  return { ...learn, range, recent: [{ scene: range.scene, unit: range.unit }, ...learn.recent.filter((x) => !same(x))].slice(0, 6) };
}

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
type Of<K extends Step['kind']> = Extract<Step, { kind: K }>;
/** 同一个问题的两种说法不挨着：每次拿剩得最多的那个问题，跟刚拿的不一样就行 */
const apart = (xs: QuickItem[]) => {
  const left = [...xs], out: QuickItem[] = [], many = (q: string) => left.filter((x) => x.ask === q).length;
  while (left.length) { const ok = left.filter((x) => x.ask !== out.at(-1)?.ask), x = (ok.length ? ok : left).reduce((a, b) => (many(b.ask) > many(a.ask) ? b : a)); left.splice(left.indexOf(x), 1); out.push(x); }
  return out;
};
/** 一问一答的 5 句：难度跟着用户选的走（没有就给最近的），上次没听出来的先 */
export function quickItems(learn: Learn, unit: Unit, want: Want, now: number, n = 5): Of<'quick'> | null {
  const lv = want === 'long' ? 3 : want;
  const xs = unit.asks.flatMap((a) => a.variants.flatMap((v, i) => (v.off ? [] : [{ ask: a.id, variant: i, lv: v.lv }])));
  if (new Set(xs.map((x) => x.ask)).size < 2 || xs.length < 3) return null;
  const s = (x: QuickItem) => learn.asks[`${x.ask}/${x.variant}`], key = (x: QuickItem) => (s(x) ? (s(x).streak < 0 ? 0 : 2) : 1);
  const best = [...xs].sort((a, b) => key(a) - key(b) || Math.abs(a.lv - lv) - Math.abs(b.lv - lv) || (s(a)?.at ?? 0) - (s(b)?.at ?? 0) || hash(dayNo(now) + a.ask + a.variant) - hash(dayNo(now) + b.ask + b.variant)).slice(0, n);
  return { kind: 'quick', unit: unit.id, items: apart(best), why: '' };
}
/** 题库一次 10 题：没做过的、做错的先，再练反应慢的 */
export function bankItems(learn: Learn, items: BankItem[], unit: string, now: number, n = 10): Of<'bank'> | null {
  const b = (x: BankItem) => learn.bank[x.id], todo = items.filter((x) => !b(x)?.last).sort((a, c) => a.lv - c.lv), today = (x: BankItem) => (dayNo(b(x).at) === dayNo(now) ? 1 : 0);
  const slow = items.filter((x) => b(x)?.last).sort((a, c) => today(a) - today(c) || b(c).ms - b(a).ms), xs = [...todo, ...slow].slice(0, n);
  return xs.length ? { kind: 'bank', unit, items: xs.map((x) => x.id), why: '' } : null;
}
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
