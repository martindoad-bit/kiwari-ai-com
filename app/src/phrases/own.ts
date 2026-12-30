// 【系统：句子】他自己收来的句子：没听懂的（机器问、答错了的也算）、收藏的、手动添加的。哪几句、哪天该来、题的材料怎么备。先读 docs/系统.md、docs/练到哪了.md。
/**
 * 记录在 learn.cards、learn.book，只看不改（那边怎么写，看 src/review/cards.ts、src/pages/ReviewOwn.ts）。编号：
 *   l:1.1-01/2 内容里的一句。对话是它，常用说法也是这个写法：l:1.1-Q1/3 一种问法、l:1.1-Q1/r/0 一种答法、l:1.4-say/0；「试 5 句」里的是 l:1.1-T1/0
 *   n:… 他手动添加的，内容在 learn.book 里
 * 编号只说是哪一句，不说考听还是考说：没听懂、没说出来的是同一句，就是同一个编号、一份 kiwari.mem。考哪样，看卡上是怎么没过的（Mine 的 ear、say），答过哪样看 Try.k。
 * 练一练、播放页段尾里机器问的，答错了都收成「没听懂」，不分问的是哪样（裁决 143）：收的是对方那一句（q: 卡上的 v 是对方问法的序号，不是答法的），第二天来，先问意思。
 * 同一句话在几处各收了一回，是一条（裁决 137）：keyOf 说它是哪句话，标点、长音不算；对得上一问的，记录里只有在哪儿，照 known.ts 的 SAME 认。用哪个编号、照谁的日子：最近考过的那处。
 *   以前两处各考各的：都不删不改，别处的那份留在 kiwari.mem 里，不再来，也不看。没过、后来过了，几处合着看：在这一处听懂了，那一处的「没听懂」也算过了；点了「不再复习」，别处以前没过的也不冒出来。
 *   200 句里那句已经在学了的，照旧跟着它的日子。单子要摆成一行，问 sames（页·复习）。
 * 所以没说出来的也写 l:（裁决 137），学习记录一个新键都没加；【进度】照着 l:、n: 数的，不用改。【记忆】的 reviewed 现在不收 pick、say 两种，不收也照样排日子，只是「没说出来的」那边不知道他又说出来了。
 * 错的选项没有人写过，照 wrong.ts 的规矩拼。拼不出像样的就不考，进 cant，页面照实说；没网取不到的进 away，不算考不了。
 */
import { getClip, getUnit, getWords, LONGS, UNITS, unitOf } from '../content';
import { askSaid } from '../copy';
import { dayNo } from '../engine/day';
import { due } from '../memory';
import type { MemBox } from '../store';
import type { Clip, Learn, Note, Phrase, Tried, Unit, Word } from '../types';
import { getVocab, type Vocab } from '../vocab/data';
import type { Phrases, Saying } from './data';
import { CANT, LINE, SAID, SAME, TWIN, type Twin } from './known';
import { bare, markOf } from './text';
import { cutBy, hole, meanings, sayings, spills, type Hole, type Told } from './wrong';

/** 考听、考说 */
export type Lane = 'ear' | 'say';
/** 收来的一句，还没备题 */
export interface Mine {
  id: string; /** 是哪句话（keyOf） */ key: string; /** 内容里在哪；只有他自己写的，是 null */ at: string | null; /** 一字不差的，都在哪几处收的，新的在前 */ places: string[]; /** 没考过的，从哪天起该来 */ from: number;
  /** 考哪样。没听懂的、收藏的考听；没说出来的考说；两样都没过的都考 */ ear?: true; say?: true;
  /** 按过「没听懂」、没说出来，后来还没过：最近是哪天，是哪样 */ miss?: number; of?: Lane;
  /** 什么时候收的，排先后用 */ got: number; note?: Note;
}
/** 备好了题的一句 */
export interface Heard extends Saying {
  id: string; /** 考意思的时候给看的：场合；场合说破了的，是哪件事 */ where?: string; /** 是哪件事，补空的时候给看：场合里常写着他要买几个、坐几点的，看了就不用听。说破了那个词的没有 */ about?: string;
  /** 场合原样。问的时候没给的，揭晓以后给 */ scene?: string;
  /** 错的意思，三个或两个；没有的不考意思 */ not: string[]; gap?: Hole;
  /** 考说的才有。where 对方问了什么、在什么场合；not 错的日文，三句或两句，没有就直接让他说 */ said?: { where?: string; not: Saying[] };
  /** 两样都考的，这回先考哪样：刚没过的那样 */ first?: Lane;
}
export interface Own { /** 备好了的 */ lines: Record<string, Heard>; /** 今天该来的，照先后 */ due: string[]; /** 该来，可是拼不出像样的选项，考不了的 */ cant: string[]; /** 没网，内容没取到 */ away: string[] }

const DAY = 86400000;
/** 常用说法里他说的：一问的答法、「你可以说」 */
const HIS = /(-say|\/r)\/\d+$/;
/** 没过就算「没听懂」的几样：听完了机器问的（在问什么、几点几号多少钱、该怎么回、はい还是いえ），和他自己按的。以前的记录没写考什么，也算（裁决 143） */
const HEARD = new Set<string | undefined>([undefined, 'hear', 'intent', 'number', 'reply', 'yes']);
/** 答的时候考的是说。别的都算听 */
export const isSay = (k: string) => k === 'pick' || k === 'build' || k === 'say';

const has = (box: MemBox, id: string) => Object.hasOwn(box.items, id);
/** 新复习里考过它的这一样 */
const asked = (box: MemBox, id: string, lane: Lane) => has(box, id) && box.items[id].tries.some((t) => isSay(t.k) === (lane === 'say'));
/** 他自己写「想说没说出来」的一句（pages/ReviewOwn.ts 的 way）：收藏的里头，只有它一上来就考说 */
const wanted = (n: Note) => !!n.own && n.id.startsWith('s:');
/** 备过题的：考不考得了听、内容还在不在。他手动添加的、改过中文的，表里没有，备过一回就知道了 */
const met = new Map<string, { cant: boolean; gone: boolean }>(), nameOf = (x: Mine) => `${x.id}|${x.note?.zh ?? ''}|${x.note?.from.ja || x.note?.ja || ''}`;
/** 取过内容的，哪一处是哪句话；200 句是哪句话 */
const texts = new Map<string, string>(), LINES = new Map([...LINE].map(([k, t]) => [t.id, k]));
/** 是哪句话。at 在哪儿，ja 记录里写着的日文（收藏的只写 ja：他存的是那一句，内容改了也是它）。都说不上来的，就是那一处自己 */
export const keyOf = (at: string | null, ja?: string): string => (at && (texts.get(at) ?? SAME.get(at) ?? LINES.get(TWIN.get(at)?.id ?? ''))) || (ja && bare(ja) ? markOf(ja) : at ?? '');
const noteKey = (n: Note, id: string) => keyOf(null, n.from.ja || n.ja) || id;

/** 一句话的一样，最近哪天没过；后来哪天过了。几处合着看。id、at 是哪一处：最近考过的，没考过的是最近没过的那处，同一天的取编号小的 */
interface Mark { id: string; key: string; at: string | null; places: string[]; lane: Lane; miss?: number; won?: number; /** 新复习里考过这一样，哪一处考的都算 */ done: boolean }
/** 卡上记着的，一句话一样地理出来 */
function toldIn(learn: Pick<Learn, 'cards' | 'book'>, noted: Map<string, { id: string; key: string; off?: true }>, box: MemBox): Mark[] {
  type Spot = { id: string; at: string | null; t: Tried };
  const out = new Map<string, { key: string; lane: Lane; xs: Spot[] }>(), notes = new Map(learn.book.filter((n) => n.kind === 'line').map((n) => [`n:${n.id}`, n]));
  for (const [key, c] of Object.entries(learn.cards)) {
    const n = notes.get(key); if (c.off || !(key[0] === 'm' || key[0] === 'q' || n)) continue;
    const own = n ? (n.from.clip ? `${n.from.clip}/${n.from.line}` : null) : key[0] === 'm' ? key.slice(2) : null;
    for (const t of c.tried) {
      const at = t.at ?? own ?? (key[0] !== 'q' ? null : t.v !== undefined ? `${key.slice(2)}/${t.v}` : c.src ?? null); if (!at && !n) continue;
      const lane: Lane = t.kind === 'say' || (!t.kind && !!at && HIS.test(at)) ? 'say' : 'ear', was = at ? noted.get(at) : undefined; if (was?.off) continue;
      const id = was?.id ?? (at ? `l:${at}` : key.slice(2).startsWith('l:') ? key.slice(2) : key);
      // 收藏的，听的那样照收藏那天排，不看卡上
      if (n && lane === 'ear') continue;
      const k = was?.key ?? (at ? keyOf(at, at === own ? c.ja : undefined) : noteKey(n!, id)), x = out.get(`${lane} ${k}`) ?? { key: k, lane, xs: [] }; out.set(`${lane} ${k}`, x); x.xs.push({ id, at, t });
    }
  }
  return [...out.values()].map(({ key, lane, xs }): Mark => {
    let miss: number | undefined, won: number | undefined, own = false, lost = xs[0];
    for (const x of [...xs].sort((a, b) => a.t.day - b.t.day)) {
      const { t } = x;
      if (!t.ok) { if (lane === 'say' || HEARD.has(t.kind)) { own = lane === 'say' && (t.how === 'self' || (won === undefined && own)); if (miss !== t.day || x.id < lost.id) lost = x; miss = t.day; won = undefined; } }
      // 自己没说出来的，要自己说出来才算：三句里选对了，不等于说得出口
      else if (miss !== undefined && t.day > miss && !(own && t.how === 'pick')) won = t.day;
    }
    const last = (x: Spot) => box.items[x.id].last, best = xs.filter((x) => has(box, x.id)).reduce<Spot | undefined>((a, b) => (a && last(a) >= last(b) ? a : b), undefined) ?? lost;
    return { id: best.id, key, at: best.at, places: [...new Set([lost, ...xs].flatMap((x) => (x.at ? [x.at] : [])))], lane, done: xs.some((x) => asked(box, x.id, lane)), ...(miss === undefined ? {} : { miss }), ...(won === undefined ? {} : { won }) };
  });
}
/** 同一句话合成一条：考过的那条为准，再是收藏的，再是新收的 */
function merged(xs: Mine[], box: MemBox): Mine[] {
  const by = new Map<string, Mine[]>(), last = (x: Mine) => (has(box, x.id) ? box.items[x.id].last : -1);
  for (const x of xs) { const had = by.get(x.key); if (had) had.push(x); else by.set(x.key, [x]); }
  return [...by.values()].map((g) => {
    const [x, ...rest] = g.length > 1 ? [...g].sort((a, b) => last(b) - last(a) || Number(!!b.note) - Number(!!a.note) || b.got - a.got || (a.id < b.id ? -1 : 1)) : g;
    return rest.reduce<Mine>((m, y) => { const z = (y.miss ?? 0) > (m.miss ?? 0) ? y : m; return { ...m, places: [...new Set([...m.places, ...y.places])], from: Math.min(m.from, y.from), got: Math.max(m.got, y.got), ...(m.ear || y.ear ? { ear: true as const } : {}), ...(m.say || y.say ? { say: true as const } : {}), ...(z.miss === undefined ? {} : { miss: z.miss, of: z.of }) }; }, x);
  });
}
/** 他收来的有哪几句。点了「不再复习」的、只有中文的、词和说法，不在里面 */
export function mineIn(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox): Mine[] {
  const out = new Map<string, Mine>(), quiet = new Map<string, number>(), noted = new Map<string, { id: string; key: string; off?: true }>(), hush = (key: string, off: number) => quiet.set(key, Math.max(off, quiet.get(key) ?? 0));
  for (const n of learn.book) {
    if (n.kind !== 'line' || n.id.startsWith('z:')) continue;
    const c = learn.cards[`n:${n.id}`], id = n.id.startsWith('l:') ? n.id : `n:${n.id}`, key = noteKey(n, id), at = n.from.clip ? `${n.from.clip}/${n.from.line}` : null; if (at) noted.set(at, { id, key, ...(c?.off ? { off: true as const } : {}) }); if (c?.off) { hush(key, c.off); continue; }
    out.set(id, { id, key, at, places: at ? [at] : [], from: Math.max(dayNo(n.at) + 1, c?.due ?? 0), ...(wanted(n) ? { say: true } : { ear: true }), got: n.at, note: n });
  }
  for (const [k, c] of Object.entries(learn.cards)) if (c.off && k[0] === 'm') hush(noted.get(k.slice(2))?.key ?? keyOf(k.slice(2), c.ja), c.off);
  // 点了「不再复习」以后又收的、又没过的，才来
  for (const [id, x] of out) if (x.got <= (quiet.get(x.key) ?? 0)) out.delete(id);
  for (const { id, key, at, places, lane, miss, won, done } of toldIn(learn, noted, box)) {
    const off = quiet.get(key); if (miss === undefined || (off !== undefined && miss <= dayNo(off))) continue;
    // 换了一天又过了。以前的复习里过的，算过了；新复习里考过的（答对了也会记回卡上），照记忆曲线接着来
    if (won !== undefined && !done) continue;
    const had = out.get(id), was = had ?? { id, key, at, places, from: miss + 1, got: miss * DAY }, now: Mine = { ...was, places: [...new Set([...was.places, ...places])], [lane]: true };
    // 手动添加的就是这一句，记在那一条上，不另外多一句
    if (won === undefined) { now.from = Math.min(was.from, miss + 1); if (miss > (was.miss ?? 0)) Object.assign(now, { miss, of: lane }); }
    out.set(id, now);
  }
  return merged([...out.values()], box);
}
/** 单子摆成一行用的：是哪句话（keyOf）→ 哪个编号在考、哪几处收的、200 句里是哪句 */
export interface Same { id: string; places: string[]; twin?: Twin }
export const sames = (learn: Pick<Learn, 'cards' | 'book'>, box: MemBox): ReadonlyMap<string, Same> => new Map(mineIn(learn, box).map((x) => { const twin = LINE.get(x.key); return [x.key, { id: x.id, places: x.places, ...(twin ? { twin } : {}) }]; }));

/** 收来了还没考过的，一天最多先来几句：攒了一百句的，不会一下子全来 */
export const FIRST = 10;
/** 考过以后又没过的 */
const slipped = (x: Mine, box: MemBox) => x.miss !== undefined && has(box, x.id) && x.miss >= box.items[x.id].last;
/** 今天轮到哪几句。old 考过、到日子的，和考过以后又按了「没听懂」、又没说出来的，都来；fresh 没考过的，新收的在前，凑满 most 句为止 */
export function turn(mine: readonly Mine[], box: MemBox, day: number): { old: Mine[]; fresh: Mine[]; most: number } {
  const by = new Map(mine.map((x) => [x.id, x])), old = mine.filter((x) => slipped(x, box) && !box.items[x.id].off && x.miss! < day);
  for (const id of [...due(box, 'l:', day), ...due(box, 'n:', day)]) { const x = by.get(id); if (x && !old.includes(x)) old.push(x); }
  const began = mine.filter((x) => has(box, x.id) && box.items[x.id].from === day).length;
  return { old, fresh: mine.filter((x) => !has(box, x.id) && x.from <= day).sort((a, b) => b.got - a.got || (a.id < b.id ? -1 : 1)), most: Math.max(0, FIRST - began) };
}

/** 200 句里那句已经在学了，这一样就不另外考：对方说的挡听，他要说的挡说 */
const twinned = (x: Mine, box: MemBox): Lane | undefined => { const t = LINE.get(x.key); return t && has(box, t.id) ? t.lane : undefined; };
/** 不取内容，知道这一句今天不会来的：考不了；200 句里那句已经在学了（那边答错了记回卡上的，也在这儿挡掉）；前面已经有一字不差的一句 */
function idle(x: Mine, box: MemBox, seen: Set<string>): boolean {
  const was = met.get(nameOf(x)), n = x.note, own = x.id.startsWith('n:'), by = twinned(x, box), blank = own && !(n?.zh || n?.from.zh);
  const ear = x.ear && by !== 'ear' && !(was ? was.cant || was.gone : blank || (!own && CANT.has(x.at ?? ''))), say = x.say && by !== 'say' && !(was ? was.gone : blank); if (!ear && !say) return true;
  if (seen.has(x.key)) return true; seen.add(x.key); return false;
}
/** 今天几句，不用取内容，给首页那一行用。跟 getOwn 给的 due 一样多 */
export function ownCount(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox, day: number): number {
  const { old, fresh, most } = turn(mineIn(learn, box), box, day), seen = new Set<string>(), n = (xs: Mine[]) => xs.filter((x) => !idle(x, box, seen)).length, was = n(old); return was + Math.min(most, n(fresh));
}

/* ---------- 备题 ---------- */
const list = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const pools = new WeakMap<Unit, { told: Told[]; near: Set<string> }>();
/** 一件事里所有对话的句子，和里头有哪些词 */
function poolOf(u: Unit): { told: Told[]; near: Set<string> } {
  let p = pools.get(u); if (p) return p;
  const told = u.clips.flatMap((c) => c.lines.map((l): Told => ({ ja: l.ja, zh: l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording, clip: c.id, me: l.isMe, ...(l.w ? { w: l.w } : {}), q: [...list(l.q), ...list(l.r)] })));
  pools.set(u, p = { told, near: new Set(told.flatMap((t) => (t.w ?? []).map((x) => x[2]))) }); return p;
}
const mouths = new WeakMap<Unit, Told[]>();
/** 一件事里他说的话：对话里他那几句、「你可以说」、每一问的答法 */
function mouthOf(u: Unit): Told[] {
  let xs = mouths.get(u); if (xs) return xs;
  const of = (p: Phrase, q: string[] = []): Told => ({ ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), me: true, q });
  mouths.set(u, xs = [...poolOf(u).told.filter((t) => t.me), ...u.say.map((p) => of(p)), ...u.asks.flatMap((a) => [...a.replies.filter((p) => !p.off), ...a.variants.flatMap((v) => v.reply ?? [])].map((p) => of(p, [a.id])))]); return xs;
}
/** 从哪儿读内容。测试里换成自己的 */
export interface Read { unit: typeof getUnit; clip: typeof getClip; words: () => Promise<Record<string, Word>>; vocab: () => Promise<Vocab> }
const net: Read = { unit: getUnit, clip: getClip, words: getWords, vocab: getVocab };
interface Found { told: Told; units: Unit[]; /** 场合 */ scene?: string; /** 这一句在问、在答的那件事，场合里写着 */ open?: true; /** 他说的是一问的答法：对方问了什么 */ asked?: string }
/** 场合里写没写着这一句说的那件事（known.ts 的 SAID）。长对话是几段接成的，看它是哪一段里的 */
const openIn = (c: Clip, n: number): boolean => { const at = c.parts?.filter((p) => p.from <= n).at(-1)?.id ?? c.id, l = c.lines[n]; return [...list(l.q), ...list(l.r)].some((q) => SAID.has(`${at} ${q}`)); };
/** 内容里的那一句。没有这一句是 null */
export async function find(at: string, read: Read): Promise<Found | null> {
  const cut = at.lastIndexOf('/'), place = at.slice(0, cut), n = Number(at.slice(cut + 1)), long = LONGS.find((l) => l.id === place), units = await Promise.all((long ? long.units : [unitOf(place)]).filter((u) => Object.hasOwn(UNITS, u)).map((u) => read.unit(u)));
  const said = (p: Phrase | null | undefined, more: Partial<Told>): Found | null => (p ? { told: { ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), ...(p.recording ? { recording: p.recording } : {}), ...more }, units } : null);
  const ask = /^(.+-Q\d+)(\/r)?$/.exec(place);
  if (ask) { const a = units[0]?.asks.find((x) => x.id === ask[1]), f = said(!ask[2] ? a?.variants[n] : n < 100 ? a?.replies[n] : a?.variants[n - 100]?.reply, { q: [ask[1]], me: !!ask[2] }); return f && ask[2] ? { ...f, asked: askSaid(a!.intent) } : f; }
  if (place.endsWith('-say')) return said(units[0]?.say[n], { me: true });
  // 「试 5 句」里没过的：题里放的那句
  const test = units[0]?.tests.find((x) => x.id === place), quiz = units[0]?.bank.find((x) => x.id === place && x.mode === '听'); if (test) return { ...said(test.listen, {})!, ...(test.context ? { scene: test.context } : {}) };
  if (quiz) return said({ ja: quiz.audio, zh: quiz.zh, kana: quiz.kana ?? quiz.read, ...(quiz.ruby ? { ruby: quiz.ruby } : {}), ...(quiz.recording ? { recording: quiz.recording } : {}) }, {});
  const clip = await read.clip(place), l = clip?.lines[n];
  return clip && l ? { told: (units[0] && poolOf(units[0]).told.find((t) => t.clip === place && t.ja === l.ja)) || { ja: l.ja, zh: l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording, clip: place, me: l.isMe, ...(l.w ? { w: l.w } : {}), q: [...list(l.q), ...list(l.r)] }, units, scene: clip.scene, ...(openIn(clip, n) ? { open: true as const } : {}) } : null;
}
const spare = new WeakMap<Phrases, Map<string, Told[]>>();
/** 同一件事里不够的，从 200 句里同一个大场景的补：'1.1' → '1'；没有哪件事的，全都行 */
function spareOf(all: Phrases, scene: string): Told[] {
  let by = spare.get(all); if (!by) spare.set(all, by = new Map());
  let xs = by.get(scene); if (!xs) by.set(scene, xs = Object.values(all.lines).filter((l) => !scene || l.place.split('.')[0] === scene).flatMap((l): Told[] => [{ ja: l.ja, zh: l.zh, kana: l.kana, me: l.side === 'me' }, ...l.not.map((zh) => ({ ja: '', zh, kana: '', me: l.side === 'me' }))]));
  return xs;
}
/** 考哪几样 */
export type Want = { ear?: true; say?: true };
/** 一句的题。要考的一样都出不了，是 null。seed 每回换一个：老是那几个选项，记住的是选项，不是话 */
export function ready(id: string, f: Found, all: Phrases, words: Record<string, Word>, vocab: Vocab | null, seed = id, want: Want = { ear: true }): Heard | null {
  const t = f.told.w ? f.told : { ...f.told, w: cutBy(f.told, words, vocab) }, spare = spareOf(all, f.units[0]?.id.split('.')[0] ?? ''), about = f.units[0]?.name, said = want.say && t.zh.trim() ? saidOf({ ...t, me: true }, f, spare, spareOf(all, ''), seed) : undefined;
  const not = want.ear ? meanings(t, f.units.flatMap((u) => poolOf(u).told), seed, spare) : [], gap = want.ear ? hole(t, words, vocab, new Set(f.units.flatMap((u) => [...poolOf(u).near])), seed) : null; if (!not.length && !gap && !said) return null;
  // 场合把意思说破了的，只写是哪件事；那也说破了，就不写。补空的，看有没有说破挖掉的那个词
  const where = [f.open ? undefined : f.scene, about].find((x) => x && !spills(x, t.zh, not)), mean = (ja: string) => (Object.hasOwn(words, ja) ? words[ja].zh : ja), blank = gap?.opts.map(mean), hint = about && !(blank && spills(about, blank[0], blank.slice(1)));
  return { id, ja: t.ja, zh: t.zh, kana: t.kana, ...(t.ruby ? { ruby: t.ruby } : {}), ...(t.recording ? { recording: t.recording } : {}), ...(where ? { where } : {}), ...(hint ? { about } : {}), ...(f.scene ? { scene: f.scene } : {}), not, ...(gap ? { gap } : {}), ...(said ? { said } : {}) };
}
/** 考说的那一份：错的日文从同一件事里他说的话里挑，不够的从 200 句里同一个大场景、他要说的补；还凑不出两个，才不管是哪个场景。选项不放声音，录音就不带了 */
function saidOf(t: Told, f: Found, spare: readonly Told[], any: readonly Told[], seed: string): NonNullable<Heard['said']> {
  const where = f.asked ?? f.scene ?? f.units[0]?.name, his = (xs: readonly Told[]) => xs.filter((x) => x.me && x.ja), not = sayings(t, f.units.flatMap(mouthOf), seed, his(spare), his(any));
  return { ...(where ? { where } : {}), not: not.map(({ ja, ruby, kana, zh }) => ({ ja, ...(ruby ? { ruby } : {}), kana, zh })) };
}
/** 他自己写的那几样盖上去：手动添加的，中文是他写的；内容改过、对不上了的，用收藏那天的 */
function worn(x: Mine, f: Found | null): Found | null {
  const n = x.note; if (!n) return f; const ja = n.from.ja || n.ja, zh = n.zh || n.from.zh, same = f && (!ja || bare(f.told.ja) === bare(ja));
  if (same) return { ...f, told: x.id.startsWith('n:') && zh !== f.told.zh ? { ...f.told, zh } : f.told };
  return ja && zh ? { told: { ja, zh, kana: n.read || ja, ...(n.from.ruby || n.ruby ? { ruby: n.from.ruby || n.ruby } : {}), ...(n.from.recording ? { recording: n.from.recording } : {}) }, units: f?.units ?? [], ...(n.where ? { scene: n.where } : {}) } : null;
}
/** 他自己收来的，今天该来的几句，题都备好。取内容要等一下；没网的进 away */
export async function getOwn(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox, day: number, all: Phrases, read: Read = net): Promise<Own> {
  const { old, fresh, most } = turn(mineIn(learn, box), box, day), out: Own = { lines: {}, due: [], cant: [], away: [] }; if (!old.length && !(fresh.length && most)) return out;
  let words: Record<string, Word>, vocab: Vocab;
  try { [words, vocab] = await Promise.all([read.words(), read.vocab()]); } catch { return { ...out, away: [...old, ...fresh.slice(0, most)].map((x) => x.id) }; }
  // 一字不差的是同一句，只来一回；200 句里那句已经在学了，那一样也不重来
  const seen = new Set<string>();
  const one = async (x: Mine): Promise<Heard | 'cant' | 'away' | 'idle'> => {
    let f: Found | null = null; try { f = x.at ? await find(x.at, read) : null; } catch { return 'away'; }
    if (f && x.at) texts.set(x.at, markOf(f.told.ja)); const g = worn(x, f), name = nameOf(x); met.set(name, { cant: false, gone: !g }); if (!g) return 'cant';
    const by = twinned({ ...x, key: markOf(g.told.ja) }, box), want: Want = { ...(x.ear && by !== 'ear' ? { ear: true } : {}), ...(x.say && by !== 'say' ? { say: true } : {}) }; if (!want.ear && !want.say) return 'idle';
    const h = ready(x.id, g, all, words, vocab, `${x.id}/${box.items[x.id]?.n ?? 0}`, want); if (want.ear && !h?.not.length && !h?.gap) met.set(name, { ...met.get(name)!, cant: true });
    return h ? { ...h, ...(slipped(x, box) || !has(box, x.id) ? (x.of ? { first: x.of } : {}) : {}) } : 'cant';
  };
  const take = async (xs: Mine[], room: number) => {
    const got = await Promise.all(xs.map(one)); let n = 0;
    got.forEach((h, i) => { if (h === 'idle') return; if (h === 'cant' || h === 'away') { out[h].push(xs[i].id); return; } const key = bare(h.ja); if (n >= room || seen.has(key)) return; seen.add(key); out.lines[h.id] = h; out.due.push(h.id); n++; });
    return n;
  };
  await take(old, Infinity);
  // 考不了的不占位子：往后接着拿，凑满为止。一批全取不到，是没网，不往下试了
  for (let i = 0, room = most; room > 0 && i < fresh.length; i += most) { const lost = out.away.length, xs = fresh.slice(i, i + most); room -= await take(xs, room); if (out.away.length - lost === xs.length) break; }
  return out;
}
