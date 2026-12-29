// 【系统：选段｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 接下来放哪几段。纯函数，测试在 list.test.ts。规矩见 docs/裁决.md 129。
 * 每段对话 1 到 5 档（src/grade/），全 App 一把尺。他拨在几档（prefs.grade）是全 App 一个开关，进哪个地方、哪件事都放那一档；这一档一段不剩了，这件事就算放完，接同一个地方下一件事的同一档。
 * 他点的这件事没有那一档：退到最近的一档，先往容易的退，再没有才往难里找（level.ts 的 around）。页面用 stepIn 看退到了几档，要说出来。往后接的，没有那一档的事跳过去。
 *
 * 下面的 k 是一处：一件事（'1.1'），或者一个地方随便听听（'s1'）。
 * 老的三堆（容易的、难一点的、长对话）还有页面拿着，函数名照旧能用，走的是同一套规矩，只是照老的分堆挑；标着【页面换完就删】。
 */
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { FIRST } from '../data/first';
import { headOf, isLong } from '../engine';
import { gradeOf, STEPS, type Step } from '../grade';
import type { Learn, Pile, Place, Stay } from '../types';
import { around, asStep, PILES, stepOf, type Dial } from './level';

/** 在放什么。unit 一件事，放完接同一个地方的下一件；mix 一个地方随便听听；made 临时拼起来的一批（复习的只听）。level 拨在几档 */
export type Source = { by: 'unit'; unit: string; level: Dial } | { by: 'mix'; scene: number; level: Dial } | { by: 'made' };
/** 临时拼起来的，不是真的一段对话 */
export const isMade = (id: string) => /^hands\//.test(id);

/* ---------- 一处有哪几档，一档有哪几段 ---------- */
/** 一件事的每一段，照放的先后：名字说的那几段（data/first.ts），平常的，有意外的；长的在最后（同一个地方的，长对话会串起几件事） */
export const allOf = (unit: string): string[] => {
  const h = UNITS[unit], first = FIRST[unit] ?? []; if (!h) return [];
  return [...first, ...h.clips.filter((c) => !first.includes(c.id)).sort((a, b) => a.lv - b.lv).map((c) => c.id), ...LONGS.filter((l) => l.scene === h.scene && l.units.includes(unit)).map((l) => l.id)];
};
/** 一段对话算哪件事。长对话串着几件，算同一个地方里的头一件 */
export const homeOf = (id: string): string => { const h = headOf(id); return h && 'units' in h ? h.units.find((u) => UNITS[u]?.scene === h.scene) ?? h.units[0] : unitOf(id); };
const unitsIn = (scene: number) => SCENES.find((s) => s.no === scene)?.units ?? [];
/** 这一段在哪一档。like 是档就照尺子，是老的三堆就照老的分 */
const sizeOf = <D extends Dial>(id: string, like: D) => (typeof like === 'number' ? gradeOf(id) : levelOf(id)) as Dial as D;
/** 一处的每一段，一件事一行。随便听听的，长对话只排在头一件里 */
const lanesOf = (k: string): string[][] => (k[0] === 's' ? unitsIn(Number(k.slice(1))).map((u) => allOf(u).filter((id) => homeOf(id) === u)) : [allOf(k)]);
/** 一处有哪几档，由易到难 */
function dialsIn<D extends Dial>(k: string, like: D): D[] { const has = new Set(lanesOf(k).flat().map((id) => sizeOf(id, like))); return ((typeof like === 'number' ? STEPS : PILES) as readonly Dial[] as readonly D[]).filter((d) => has.has(d)); }
/** 正好是这一档的，照放的先后。随便听听的，一件事一段轮着来 */
function exact(k: string, d: Dial | null): string[] {
  if (d === null) return []; const lanes = lanesOf(k).map((l) => l.filter((id) => sizeOf(id, d) === d)), out: string[] = [];
  for (let i = 0; lanes.some((l) => i < l.length); i++) for (const l of lanes) if (l[i]) out.push(l[i]); return out;
}
/** 拨在 d 上，这一处放的其实是哪一档 */
const fit = <D extends Dial>(k: string, d: D): D | null => around(d, dialsIn(k, d)).now;
const clipsOn = (k: string, d: Dial): string[] => exact(k, fit(k, d));

/** 这一处有哪几档，由易到难。只有题的是空的 */
export const stepsFor = (k: string): Step[] => dialsIn<Step>(k, 1);
/** 拨在 step 上，这一处放的其实是几档。跟 step 不一样，就是没有那一档：页面要说「没有 2，放的是 3」。一段都没有是 null */
export const stepIn = (k: string, step: Step): Step | null => fit(k, step);
/** 拨在 step 上，这一处放哪几段，照放的先后 */
export const stepClips = (k: string, step: Step): string[] => clipsOn(k, step);

/* ---------- 排成一张单子 ---------- */
/** 排好的一张单子：先后，和每一段排在哪件事下面。长对话串着几件事，排在先轮到的那件下面 */
interface Queue { ids: string[]; under: Map<string, string> }
const queues = new Map<string, Queue>();
function queue(src: Source): Queue {
  const none = { ids: [], under: new Map<string, string>() }; if (src.by === 'made') return none;
  const key = `${src.by === 'unit' ? src.unit : `s${src.scene}`}/${src.level}`, hit = queues.get(key); if (hit) return hit;
  const under = new Map<string, string>(), put = (u: string, xs: string[]) => { for (const x of xs) if (!under.has(x)) under.set(x, u); };
  if (src.by === 'unit') {
    // 从这件事起，把同一个地方的都接上，转一圈回到前面的。他点的这件没有那一档，放退到的；往后接的只要正好那一档的，没有的跳过去。整个地方都没有的，照这个地方最近的那一档
    const scene = UNITS[src.unit]?.scene, us = unitsIn(scene), i = Math.max(0, us.indexOf(src.unit)), far = fit(`s${scene}`, src.level);
    for (const u of [...us.slice(i), ...us.slice(0, i)]) put(u, u === src.unit ? clipsOn(u, src.level) : exact(u, far));
  } else for (const id of clipsOn(`s${src.scene}`, src.level)) put(homeOf(id), [id]);
  const q = { ids: [...under.keys()], under }; queues.set(key, q); return q;
}
export const queueOf = (src: Source): string[] => queue(src).ids;
/** 放完最后一段，转回头上去。拼起来的，放完就停 */
export const turns = (src: Source | null) => !!src && src.by !== 'made';

/** 列表里第 i 段排在哪件事下面 */
export const unitAt = (src: Source | null, ids: string[], i: number): string => (ids[i] ? (src && src.by !== 'made' && queue(src).under.get(ids[i])) || homeOf(ids[i]) : '');
/** 第 at 段所在的这件事，从第几段到第几段 */
function spanOf(src: Source | null, ids: string[], at: number): [number, number] { const u = unitAt(src, ids, at); let a = at, b = at; while (a > 0 && unitAt(src, ids, a - 1) === u) a--; while (b + 1 < ids.length && unitAt(src, ids, b + 1) === u) b++; return [a, b]; }
/** 放到这一段，是不是在补前面漏下的：它还没过，这一档里排在它后面的倒有过了的。gone 哪几段过了：听过的，这次打开以后放完过、跳过去的（deck 里记着） */
export function filling(src: Source | null, ids: string[], at: number, gone: (id: string) => boolean): boolean {
  if (src?.by !== 'unit' || !ids[at] || gone(ids[at])) return false; const [, end] = spanOf(src, ids, at); return ids.slice(at + 1, end + 1).some(gone);
}
/**
 * 第 at 段后面是第几段。平常就是挨着的那段；这一档排到底了，回头接上还没过的（从中间听起的，会漏下前面几段）。
 * fill 正在补漏：只接还没过的，过了的不再来一遍。
 * done：这一档真的一段不剩了，to 是同一个地方的下一件的头一段。随便听听的本来就一件一段，没有放完这回事。
 */
export function nextAt(src: Source | null, ids: string[], at: number, gone: (id: string) => boolean, fill = false): { to: number; done: boolean } {
  const n = Math.max(1, ids.length); if (src?.by !== 'unit') return { to: (at + 1) % n, done: false };
  const [from, end] = spanOf(src, ids, at); if (!fill && at < end) return { to: at + 1, done: false };
  const left = (a: number, b: number) => { for (let i = a; i <= b; i++) if (i !== at && !gone(ids[i])) return i; return -1; }, late = left(at + 1, end), to = late < 0 ? left(from, at) : late;
  return to < 0 ? { to: (end + 1) % n, done: true } : { to, done: false };
}
/**
 * 开关拨过去了，正放着的还是另一档的：接下来放哪张单子的第几段。还是这件事，从那一档里头一段没过的起；都过了，从头。不用换的是 null。
 * 那一档这件事没有，退到的就是正放着的这几段：接着往下，不从头找，不然正放着的会再来一遍；一段不剩了是 null，照原来那张单子算放完
 */
export function switched(src: Source | null, ids: string[], at: number, level: Dial, gone: (id: string) => boolean): { src: Source; ids: string[]; to: number } | null {
  if (!src || src.by === 'made' || src.level === level) return null;
  const next: Source = src.by === 'unit' ? { by: 'unit', unit: unitAt(src, ids, at) || src.unit, level } : { ...src, level }, all = queueOf(next), mine = next.by === 'unit' ? clipsOn(next.unit, level) : all, id = mine.find((x) => !gone(x)) ?? mine[0];
  if (mine.includes(ids[at])) { const i = all.indexOf(ids[at]), x = nextAt(next, all, i, gone, filling(next, all, i, gone)); return x.done ? null : { src: next, ids: all, to: x.to }; }
  return id ? { src: next, ids: all, to: Math.max(0, all.indexOf(id)) } : null;
}

/* ---------- 停在哪 ---------- */
/**
 * 一处记两个：1、2 档一个（'1.1'），3、4、5 档一个（'1.1+'）。旧版只认得这一种后缀，再加别的它会报错，所以五档不各记一个；键上是别的档的，照每一段自己记的找（covered）。
 * 旧版的两个是照容易、难一点分的，跟档对不齐：一段 3 档的可能记在不带加号的那个上。所以读的时候两个都看，看那一段是几档
 */
const HARD = '+';
const tailOf = (id: string, like: Dial) => ((typeof like === 'number' ? gradeOf(id) < 3 : levelOf(id) === 'easy') ? '' : HARD);
/** 停在哪，记在谁名下：一件事（'1.1'），或者一个地方随便听听（'s1'） */
export const stayKey = (src: Source | null, ids: string[], i: number): string | null => (!src || src.by === 'made' || !ids[i] ? null : (src.by === 'mix' ? `s${src.scene}` : unitAt(src, ids, i)) + tailOf(ids[i], src.level));
/** 只看是哪件事、哪个地方，不管哪一档 */
export const baseOf = (key: string): string => key.replace(HARD, '');
/** 从旧版搬过来的一段，记在谁名下 */
export const keyOf = (id: string): string => homeOf(id) + tailOf(id, 'easy');
type Stays = Pick<Learn, 'stays'> & Partial<Pick<Learn, 'clips'>>;
/** 这一处、这一档停在哪。两个键上都有这一档的，照最近的 */
export function stayOf(learn: Stays, k: string, level: Dial): Stay | undefined {
  const all = clipsOn(k, level); if (!all.length) return;
  const own = k + tailOf(all[0], level), side = own === k ? k + HARD : k, late = (x: Stay) => { const c = learn.clips?.[x.clip]; return !c || Math.max(c.at, c.passed ?? 0) <= x.at; };
  // 另一个键上的是旧版留下的，这一版放完了也不会去清它：停下以后又听完了、跳过去了的，不算
  return [learn.stays[own], learn.stays[side]].filter((x, i): x is Stay => !!x && all.includes(x.clip) && (!i || late(x))).sort((a, b) => b.at - a.at)[0] ?? covered(learn, k, level, all, own);
}
/**
 * 键上现在是别的档的：这一档停在哪，照每一段自己记的找（learn.clips）。最后碰的那一段，没听完就走的，是它停的那句；听完了、跳过去的，是接下来没听过的那一段；都听完了，没有。
 * 键上空着，多半是这一档放完了清掉的。两种不是：共用这个键的另一档碰得更晚，是它放完清掉的；停在一段中间，后来又去放了别的档，那是旧版记在另一个键上、被盖掉的。随便听听的键不会清，空着就是没放过
 */
function covered({ stays, clips }: Stays, k: string, level: Dial, all: string[], own: string): Stay | undefined {
  if (!clips) return;
  const when = (id: string) => { const c = clips[id]; return c ? Math.max(c.at, c.stopAt ?? 0, c.passed ?? 0) : 0; }, id = all.reduce((a, b) => (when(b) > when(a) ? b : a)), at = when(id), c = clips[id]; if (!at) return;
  const half = !!c.stop && (c.passed ?? 0) < (c.stopAt ?? 1), later = (xs: string[]) => xs.some((x) => when(x) > at), rest = k[0] === 's' ? [] : allOf(k).filter((x) => !all.includes(x));
  if (!(stays[own] ? headOf(stays[own].clip) : later(rest.filter((x) => k + tailOf(x, level) === own)) || (half && later(rest)))) return;
  if (half) return { clip: id, line: c.stop!, at };
  const i = all.indexOf(id), next = [...all.slice(i + 1), ...all.slice(0, i)].find((x) => !clips[x]?.heard); return next ? { clip: next, line: 0, at } : undefined;
}
/** 不管哪一档，最近停下的那一处 */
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
/** 做过这件事的练一练没有。没有练一练可做的，当做过 */
const drilled = (learn: Pick<Learn, 'cards'>, k: string) => !UNITS[k].asks || Object.entries(learn.cards).some(([key, c]) => key.startsWith(`q:${k}-Q`) && c.tried.some((t) => t.how === 'pick'));

/* ---------- 首页那张卡片 ---------- */
/** 键上写什么：接着听 ／ 练一练 ／ 再听一遍 */
export type Way = 'resume' | 'drill' | 'again';
/** 拨在 step 上：停在半路的、这一档还有没听过的「接着听」；一段不剩都听完了的，没练过就「练一练」，练过了「再听一遍」。没有这一档的，看退到的那一档。k 是 lastStay 给的 */
export function wayAt(learn: Pick<Learn, 'stays' | 'cards' | 'clips'>, k: string, step: Step): Way {
  const xs = UNITS[k] ? stepClips(k, step) : [], c = (id: string) => learn.clips[id];
  if (stayOf(learn, k, step) || !xs.some((x) => c(x)?.heard) || xs.some((x) => !c(x)?.heard && !c(x)?.passed)) return 'resume';
  return drilled(learn, k) ? 'again' : 'drill';
}
/**
 * 正放着的、停下的这一段，不是拨着的那一档的，他又没再拨过开关：从单子上点的，或者旧版停下的。当它是客人：听到一半走了，回来接着它；放完，回到拨着的那一档。开关不替他拨（裁决 79）。
 * was 是放起那一段的时候拨在哪（deck 的 dial）：后来他自己拨过的，就不算了，照他拨的来；不知道的，当没拨过
 */
export const isStray = (k: string, clip: string | undefined, step: Step, was: Dial | null): boolean => !!clip && (was === null || asStep(was) === step) && gradeOf(clip) !== stepIn(k, step);
/** 首页的「接着听」整个是什么：k 哪一处；way 键上写什么；step 放哪一档（停在客人那一段中间的，是那一段的档）；clip 接的是哪一段，没停在哪的不写。一处都没有是 null */
export interface Last { k: string; way: Way; step: Step; clip?: string }
export function resumeAt(learn: Pick<Learn, 'stays' | 'recent' | 'clips' | 'cards' | 'prefs'>, was: Dial | null): Last | null {
  const k = lastStay(learn); if (!k) return null;
  // 停在开头的不算中间：那是上一段放完，自己记到下一段来的
  const mine = stepOf(learn.prefs), last = lastIn(learn, k), own = last && gradeOf(last.clip), stray = last?.line && isStray(k, last.clip, mine, was) && stayOf(learn, k, own!)?.clip === last.clip;
  const step = stray ? own! : mine, way = wayAt(learn, k, step), clip = way === 'resume' ? stayOf(learn, k, step)?.clip : undefined; return { k, way, step, ...(clip ? { clip } : {}) };
}

/* ---------- 老的三堆【页面换完就删】。括号里是换成哪个 ---------- */
/** （gradeOf，在 src/grade/）这一段在哪一堆 */
export const levelOf = (id: string): Pile => { if (isLong(id)) return 'long'; const h = headOf(id); return h && (h.lv < 3 || FIRST[homeOf(id)]?.includes(id)) ? 'easy' : 'hard'; };
/** （stepsFor）这件事有哪几堆，由易到难 */
export const pilesFor = (unit: string): Pile[] => dialsIn<Pile>(unit, 'easy');
/** （stepIn）拨在 level 上，这件事放的其实是哪一堆 */
export const levelIn = (unit: string, level: Pile): Pile | null => fit(unit, level);
/** （stepClips）拨在 level 上，这件事放哪几段 */
export const pileOf = (unit: string, level: Pile): string[] => clipsOn(unit, level);
/** （wayAt）键上写什么。这一堆听过一段、又没停在哪，就当放完了 */
export const lastWay = (learn: Pick<Learn, 'stays' | 'cards' | 'clips' | 'prefs'>, k: string): Way => (!UNITS[k] || stayOf(learn, k, learn.prefs.level) || !pileOf(k, learn.prefs.level).some((c) => learn.clips[c]?.heard) ? 'resume' : drilled(learn, k) ? 'again' : 'drill');
