// 【系统：选段｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 接下来放哪几段。纯函数，测试在 list.test.ts。规矩见 docs/产品设计.md。
 * 一件事的对话分三堆：容易的 ／ 难一点的 ／ 进阶的（长对话）。放哪一堆是全 App 一个开关（prefs.level），拨在哪就只放哪一堆；这一堆一段不剩了，这件事就算放完。
 * 有的事没有长对话：拨在进阶上点进来，放它难一点的；往后接，只接有长对话的事。
 */
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { FIRST } from '../data/first';
import { headOf, isLong } from '../engine';
import type { Learn, Pile, Place, Stay } from '../types';
import { nearest, PILES } from './level';

/** 在放什么。unit 一件事，放完接同一个地方的下一件；mix 一个地方随便听听；made 临时拼起来的一批（复习的只听）。level 放的是哪一堆 */
export type Source = { by: 'unit'; unit: string; level: Pile } | { by: 'mix'; scene: number; level: Pile } | { by: 'made' };
/** 临时拼起来的，不是真的一段对话 */
export const isMade = (id: string) => /^hands\//.test(id);

const byLv = (unit: string, ok: (lv: number) => boolean) => [...(UNITS[unit]?.clips ?? [])].filter((c) => ok(c.lv) && !FIRST[unit]?.includes(c.id)).sort((a, b) => a.lv - b.lv).map((c) => c.id);
/** 一件事里有哪几段：平常的；难一点的（三、四档）；长的（同一个地方的，长对话会串起几件事） */
export const clipsOf = (unit: string): { easy: string[]; twist: string[]; long: string[] } => ({ easy: [...FIRST[unit] ?? [], ...byLv(unit, (n) => n < 3)], twist: byLv(unit, (n) => n > 2), long: LONGS.filter((l) => l.scene === UNITS[unit]?.scene && l.units.includes(unit)).map((l) => l.id) });
/** 一件事的每一段 */
export const allOf = (unit: string): string[] => { const x = clipsOf(unit); return [...x.easy, ...x.twist, ...x.long]; };
const pilesOf = (unit: string): Record<Pile, string[]> => { const x = clipsOf(unit); return { easy: x.easy, hard: x.twist, long: x.long }; };
/** 这件事有哪几堆，由易到难。页面照它出几档；一档都没有的（只有题）是空的 */
export const pilesFor = (unit: string): Pile[] => { const x = pilesOf(unit); return PILES.filter((p) => x[p].length); };
/** 拨在 level 上，这件事放的其实是哪一堆：没有长对话的，拨在进阶上放的是稍难。一堆都没有是 null */
export const levelIn = (unit: string, level: Pile): Pile | null => nearest(level, pilesFor(unit));
/** 有没有容易的、又有难些的（稍难或者长的）：只有一边的，不用拨 */
export const hasBoth = (unit: string): boolean => { const x = pilesFor(unit); return x[0] === 'easy' && x.length > 1; };
/** 拨在 level 上，这件事放哪几段，照放的先后。没有这一堆的，放它有的（levelIn） */
export const pileOf = (unit: string, level: Pile): string[] => { const p = levelIn(unit, level); return p ? pilesOf(unit)[p] : []; };
/** 一段对话算哪件事。长对话串着几件，算同一个地方里的头一件 */
export const homeOf = (id: string): string => { const h = headOf(id); return h && 'units' in h ? h.units.find((u) => UNITS[u]?.scene === h.scene) ?? h.units[0] : unitOf(id); };
/** 这一段在哪一堆 */
export const levelOf = (id: string): Pile => (isLong(id) ? 'long' : clipsOf(homeOf(id)).easy.includes(id) ? 'easy' : 'hard');
const unitsIn = (scene: number) => SCENES.find((s) => s.no === scene)?.units ?? [];

/** 排好的一张单子：先后，和每一段排在哪件事下面。长对话串着几件事，排在先轮到的那件下面 */
interface Queue { ids: string[]; under: Map<string, string> }
const queues = new Map<string, Queue>();
function queue(src: Source): Queue {
  const none = { ids: [], under: new Map<string, string>() }; if (src.by === 'made') return none;
  const key = `${src.by === 'unit' ? src.unit : `s${src.scene}`}/${src.level}`, hit = queues.get(key); if (hit) return hit;
  const under = new Map<string, string>(), put = (u: string, xs: string[]) => { for (const x of xs) if (!under.has(x)) under.set(x, u); };
  if (src.by === 'unit') {
    // 从这件事起，把同一个地方的都接上，转一圈回到前面的
    const us = unitsIn(UNITS[src.unit]?.scene), i = Math.max(0, us.indexOf(src.unit)), far = (u: string) => pilesFor(u).includes('long'), only = src.level === 'long' && us.some(far);
    // 进阶：除了他点的这件，没有长对话的跳过去；整个地方都没有长对话的，照稍难的来
    for (const u of [...us.slice(i), ...us.slice(0, i)]) if (!only || u === src.unit || far(u)) put(u, pileOf(u, src.level));
  } else {
    // 随便听听：一件事一段轮着来；进阶放这个地方的长对话，一段都没有的，照稍难的来
    const longs = src.level === 'long' ? LONGS.filter((l) => l.scene === src.scene) : [], lanes = longs.length ? [] : unitsIn(src.scene).map((u) => [u, pileOf(u, src.level)] as const);
    for (const l of longs) put(homeOf(l.id), [l.id]);
    for (let k = 0; lanes.some(([, l]) => k < l.length); k++) for (const [u, l] of lanes) if (l[k]) put(u, [l[k]]);
  }
  const q = { ids: [...under.keys()], under }; queues.set(key, q); return q;
}
export const queueOf = (src: Source): string[] => queue(src).ids;
/** 放完最后一段，转回头上去。拼起来的，放完就停 */
export const turns = (src: Source | null) => !!src && src.by !== 'made';

/** 列表里第 i 段排在哪件事下面 */
export const unitAt = (src: Source | null, ids: string[], i: number): string => (ids[i] ? (src && src.by !== 'made' && queue(src).under.get(ids[i])) || homeOf(ids[i]) : '');
/** 第 at 段所在的这件事，从第几段到第几段 */
function spanOf(src: Source | null, ids: string[], at: number): [number, number] { const u = unitAt(src, ids, at); let a = at, b = at; while (a > 0 && unitAt(src, ids, a - 1) === u) a--; while (b + 1 < ids.length && unitAt(src, ids, b + 1) === u) b++; return [a, b]; }
/** 放到这一段，是不是在补前面漏下的：它还没过，这一堆里排在它后面的倒有过了的。gone 哪几段过了：听过的，这次打开以后放完过、跳过去的（deck 里记着） */
export function filling(src: Source | null, ids: string[], at: number, gone: (id: string) => boolean): boolean {
  if (src?.by !== 'unit' || !ids[at] || gone(ids[at])) return false; const [, end] = spanOf(src, ids, at); return ids.slice(at + 1, end + 1).some(gone);
}
/**
 * 第 at 段后面是第几段。平常就是挨着的那段；这一堆排到底了，回头接上还没过的（从中间听起的，会漏下前面几段）。
 * fill 正在补漏：只接还没过的，过了的不再来一遍。
 * done：这一堆真的一段不剩了，to 是同一个地方的下一件的头一段。随便听听的本来就一件一段，没有放完这回事。
 */
export function nextAt(src: Source | null, ids: string[], at: number, gone: (id: string) => boolean, fill = false): { to: number; done: boolean } {
  const n = Math.max(1, ids.length); if (src?.by !== 'unit') return { to: (at + 1) % n, done: false };
  const [from, end] = spanOf(src, ids, at); if (!fill && at < end) return { to: at + 1, done: false };
  const left = (a: number, b: number) => { for (let i = a; i <= b; i++) if (i !== at && !gone(ids[i])) return i; return -1; }, late = left(at + 1, end), to = late < 0 ? left(from, at) : late;
  return to < 0 ? { to: (end + 1) % n, done: true } : { to, done: false };
}
/**
 * 开关拨过去了，正放着的还是另一堆的：接下来放哪张单子的第几段。还是这件事，从那一堆里头一段没过的起；都过了，从头。不用换的是 null。
 * 那一堆这件事没有，退到的就是正放着的这几段：接着往下，不从头找，不然正放着的会再来一遍；一段不剩了是 null，照原来那张单子算放完
 */
export function switched(src: Source | null, ids: string[], at: number, level: Pile, gone: (id: string) => boolean): { src: Source; ids: string[]; to: number } | null {
  if (!src || src.by === 'made' || src.level === level) return null;
  const next: Source = src.by === 'unit' ? { by: 'unit', unit: unitAt(src, ids, at) || src.unit, level } : { ...src, level }, all = queueOf(next), pile = next.by === 'unit' ? pileOf(next.unit, level) : all, id = pile.find((x) => !gone(x)) ?? pile[0];
  if (pile.includes(ids[at])) { const i = all.indexOf(ids[at]), x = nextAt(next, all, i, gone, filling(next, all, i, gone)); return x.done ? null : { src: next, ids: all, to: x.to }; }
  return id ? { src: next, ids: all, to: Math.max(0, all.indexOf(id)) } : null;
}

/* ---------- 停在哪 ---------- */
/** 稍难和进阶共用一个键：旧版只认得这一种后缀，再加别的它会报错。键上是谁的，看那一段是不是长的（stayOf） */
const HARD = '+';
/** 停在哪，记在谁名下：一件事（'1.1'），或者一个地方随便听听（'s1'）；稍难和进阶的另记一个（'1.1+'） */
export const stayKey = (src: Source | null, ids: string[], i: number): string | null => (!src || src.by === 'made' || !ids[i] ? null : (src.by === 'mix' ? `s${src.scene}` : unitAt(src, ids, i)) + ((src.by === 'mix' ? src.level : levelOf(ids[i])) === 'easy' ? '' : HARD));
/** 只看是哪件事、哪个地方，不管哪一堆 */
export const baseOf = (key: string): string => key.replace(HARD, '');
/** 从旧版搬过来的一段，记在谁名下 */
export const keyOf = (id: string): string => homeOf(id) + (levelOf(id) === 'easy' ? '' : HARD);
type Stays = Pick<Learn, 'stays'> & Partial<Pick<Learn, 'clips'>>;
/** 这一堆停在哪。分堆以前记的那一个，在哪一堆就算哪一堆的。k 是 '1.1' 或者 's1' */
export function stayOf(learn: Stays, k: string, level: Pile): Stay | undefined {
  const src: Source = k[0] === 's' ? { by: 'mix', scene: Number(k.slice(1)), level } : { by: 'unit', unit: k, level }, all = src.by === 'mix' ? queueOf(src) : pileOf(k, level), mine = (x: Stay | undefined) => (x && all.includes(x.clip) ? x : undefined);
  return mine(learn.stays[level === 'easy' ? k : k + HARD]) ?? mine(learn.stays[k]) ?? mine(learn.stays[k + HARD]) ?? covered(learn, k, src, all);
}
/**
 * 稍难、进阶共用的那个键上，现在是另一堆的：这一堆停在哪，照每一段自己记的找（learn.clips）。最后碰的那一段，没听完就走的，是它停的那句；听完了、跳过去的，是接下来没听过的那一段；都听完了，没有。
 * 键上空着，也可能是另一堆放完时清掉的：另一堆碰得更晚才算。随便听听的键不会清，空着就是没放过
 */
function covered({ stays, clips }: Stays, k: string, src: Exclude<Source, { by: 'made' }>, all: string[]): Stay | undefined {
  const own = all.length ? levelOf(all[0]) : 'easy', s = stays[k + HARD]; if (own === 'easy' || !clips) return;
  const other: Pile = own === 'long' ? 'hard' : 'long', theirs = src.by === 'mix' ? queueOf({ ...src, level: other }) : pilesOf(k)[other];
  const when = (id: string) => { const c = clips[id]; return c ? Math.max(c.at, c.stopAt ?? 0, c.passed ?? 0) : 0; }, last = (xs: string[]) => xs.reduce((a, b) => (when(b) > when(a) ? b : a), xs[0]), id = last(all), at = when(id);
  if (!at || !(s ? theirs.includes(s.clip) : src.by === 'unit' && theirs.length && when(last(theirs)) > at)) return;
  const c = clips[id]; if (c.stop && (c.passed ?? 0) < (c.stopAt ?? 1)) return { clip: id, line: c.stop, at };
  const i = all.indexOf(id), next = [...all.slice(i + 1), ...all.slice(0, i)].find((x) => !clips[x]?.heard); return next ? { clip: next, line: 0, at } : undefined;
}
/** 不管哪一堆，最近停下的那一处 */
export const lastIn = (learn: Pick<Learn, 'stays'>, k: string): Stay | undefined => [learn.stays[k], learn.stays[k + HARD]].filter((x) => x && headOf(x.clip)).sort((a, b) => b!.at - a!.at)[0];

/** 没停在哪的，从哪一段开始：头一段没听过的；都听过了，从头 */
export function firstOf(learn: Pick<Learn, 'clips'>, ids: string[]): string | undefined {
  return ids.find((x) => !learn.clips[x]?.heard && !learn.clips[x]?.passed) ?? ids.find((x) => !learn.clips[x]?.heard) ?? ids[0];
}
/** 名下 → 哪个地方、哪件事（learn.recent 里的写法） */
export const placeOf = (key: string): Place => { const k = baseOf(key); return k[0] === 's' ? { scene: Number(k.slice(1)), unit: null } : { scene: UNITS[k].scene, unit: k }; };
/**
 * 首页的「接着听」是哪一处：他自己点进去的里面，最近的一个（learn.recent，从头放完了的也算）。返回哪件事（'1.1'）或者哪个地方随便听听（'s1'）。
 * 自己接过去的别的事不算。旧版的记录里没写是不是自己点的，拿最近停下的顶上。
 */
export function lastStay(learn: Pick<Learn, 'stays' | 'recent' | 'clips'>): string | null {
  const late = (ks: string[]) => ks.filter((k) => lastIn(learn, k)).sort((a, b) => lastIn(learn, b)!.at - lastIn(learn, a)!.at)[0] as string | undefined;
  for (const { scene, unit } of learn.recent) {
    const k = unit ?? `s${scene}`; if (lastIn(learn, k) || (unit && allOf(unit).some((c) => learn.clips[c]?.heard))) return k;
    // 旧版只记了去过哪个地方
    const old = unit ? undefined : late(unitsIn(scene)); if (old) return old;
  }
  return late([...new Set(Object.keys(learn.stays).map(baseOf))]) ?? null;
}
/** 首页那张卡片上的键，看的是拨着的那一堆（没有的，看它退到的那一堆）：停在半路的、这一堆还没听过的「接着听」；一段不剩都听完了的，没练过就「练一练」，练过了「再听一遍」。k 是 lastStay 给的 */
export function lastWay(learn: Pick<Learn, 'stays' | 'cards' | 'clips' | 'prefs'>, k: string): 'resume' | 'drill' | 'again' {
  if (!UNITS[k] || stayOf(learn, k, learn.prefs.level) || !pileOf(k, learn.prefs.level).some((c) => learn.clips[c]?.heard)) return 'resume';
  return !UNITS[k].asks || Object.entries(learn.cards).some(([key, c]) => key.startsWith(`q:${k}-Q`) && c.tried.some((t) => t.how === 'pick')) ? 'again' : 'drill';
}
