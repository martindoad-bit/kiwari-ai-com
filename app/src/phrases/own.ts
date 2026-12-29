// 【系统：句子】他自己收来的句子：没听懂的、收藏的、手动添加的。哪几句、哪天该来、题的材料怎么备。先读 docs/系统.md、docs/练到哪了.md。
/**
 * 记录在 learn.cards、learn.book，只看不改（那边怎么写，看 src/review/cards.ts、src/pages/ReviewOwn.ts）。编号：
 *   l:1.1-01/2 内容里的一句。对话是它，常用说法也是这个写法：l:1.1-Q1/3 一种问法、l:1.1-Q1/r/0 一种答法、l:1.4-say/0
 *   n:… 他手动添加的，内容在 learn.book 里
 * 错的选项没有人写过，照 wrong.ts 的规矩拼。拼不出像样的就不考，进 cant，页面照实说；没网取不到的进 away，不算考不了。
 */
import { getClip, getUnit, getWords, LONGS, UNITS, unitOf } from '../content';
import { dayNo } from '../engine/day';
import { due } from '../memory';
import type { MemBox } from '../store';
import type { Learn, Note, Phrase, Unit, Word } from '../types';
import { getVocab, type Vocab } from '../vocab/data';
import type { Phrases, Saying } from './data';
import { CANT, TWIN } from './known';
import { bare } from './text';
import { cutBy, hole, meanings, spills, type Hole, type Told } from './wrong';

/** 收来的一句，还没备题 */
export interface Mine { id: string; /** 内容里在哪；只有他自己写的，是 null */ at: string | null; /** 没考过的，从哪天起该来 */ from: number; /** 按过「没听懂」、答错了，后来还没过：最近是哪天 */ miss?: number; /** 什么时候收的，排先后用 */ got: number; note?: Note; /** 是哪句话，去了标点。记录里写着的才有 */ ja?: string }
/** 备好了题的一句 */
export interface Heard extends Saying { id: string; /** 场合，考意思的时候给看 */ where?: string; /** 是哪件事，补空的时候给看：场合里常写着他要买几个、坐几点的，看了就不用听 */ about?: string; /** 错的意思，三个或两个；没有的不考意思 */ not: string[]; gap?: Hole }
export interface Own { /** 备好了的 */ lines: Record<string, Heard>; /** 今天该来的，照先后 */ due: string[]; /** 该来，可是拼不出像样的选项，考不了的 */ cant: string[]; /** 没网，内容没取到 */ away: string[] }

const DAY = 86400000;
/** 他要说的：不是没听懂的，收藏了才考 */
const SAID = /(-say|\/r)\/\d+$/;
/** 考听的几样。以前的记录没写考什么，按没听懂算 */
const heard = (kind: string | undefined) => !kind || kind === 'hear' || kind === 'intent' || kind === 'number';

const has = (box: MemBox, id: string) => Object.hasOwn(box.items, id);
/** 他收来的有哪几句。点了「不再复习」的、只有中文的、词和说法，不在里面 */
export function mineIn(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox): Mine[] {
  const out = new Map<string, Mine>(), quiet = new Set<string>(), noted = new Map<string, string>();
  for (const n of learn.book) {
    if (n.kind !== 'line' || n.id.startsWith('z:')) continue;
    const c = learn.cards[`n:${n.id}`], id = n.id.startsWith('l:') ? n.id : `n:${n.id}`, at = n.from.clip ? `${n.from.clip}/${n.from.line}` : null; if (at) noted.set(at, id); if (c?.off) { quiet.add(id); continue; }
    out.set(id, { id, at, from: Math.max(dayNo(n.at) + 1, c?.due ?? 0), got: n.at, note: n });
  }
  for (const [key, c] of Object.entries(learn.cards)) {
    if (c.off || (key[0] !== 'm' && key[0] !== 'q')) continue;
    const own = key.slice(2), ja = key[0] === 'm' && c.ja ? { ja: bare(c.ja) } : {}, last = new Map<string, { miss?: number; won?: number }>();
    for (const t of c.tried) {
      const at = t.at ?? (key[0] === 'm' ? own : t.v !== undefined ? `${own}/${t.v}` : c.src); if (!at || SAID.test(at)) continue;
      const x = last.get(at) ?? {}; last.set(at, x); if (!t.ok) { if (heard(t.kind)) { x.miss = t.day; delete x.won; } } else if (x.miss !== undefined && t.day > x.miss) x.won = t.day;
    }
    for (const [at, { miss, won }] of last) {
      // 他手动添加的就是这一句，记在那一条上，不另外多一句
      const id = noted.get(at) ?? `l:${at}`, had = out.get(id); if (miss === undefined || quiet.has(id)) continue;
      // 换了一天又听懂了。以前的复习里过的，算过了；新复习里考过的（答对了也会记回卡上），照记忆曲线接着来
      if (won !== undefined) { if (!had && has(box, id)) out.set(id, { id, at, from: miss + 1, got: miss * DAY, ...ja }); continue; }
      out.set(id, had ? { ...had, from: Math.min(had.from, miss + 1), miss: Math.max(had.miss ?? 0, miss) } : { id, at, from: miss + 1, miss, got: miss * DAY, ...ja });
    }
  }
  return [...out.values()];
}

/** 收来了还没考过的，一天最多先来几句：攒了一百句的，不会一下子全来 */
export const FIRST = 10;
/** 今天轮到哪几句。old 考过、到日子的，和考过以后又按了「没听懂」的，都来；fresh 没考过的，新收的在前，凑满 most 句为止 */
export function turn(mine: readonly Mine[], box: MemBox, day: number): { old: Mine[]; fresh: Mine[]; most: number } {
  const by = new Map(mine.map((x) => [x.id, x])), old: Mine[] = [];
  for (const x of mine) { const m = has(box, x.id) ? box.items[x.id] : undefined; if (m && !m.off && x.miss !== undefined && x.miss >= m.last && x.miss < day) old.push(x); }
  for (const id of [...due(box, 'l:', day), ...due(box, 'n:', day)]) { const x = by.get(id); if (x && !old.includes(x)) old.push(x); }
  const began = mine.filter((x) => has(box, x.id) && box.items[x.id].from === day).length;
  return { old, fresh: mine.filter((x) => !has(box, x.id) && x.from <= day).sort((a, b) => b.got - a.got || (a.id < b.id ? -1 : 1)), most: Math.max(0, FIRST - began) };
}

/** 备过题的：考不考得了、是哪句话。他手动添加的、改过中文的，表里没有，备过一回就知道了 */
const met = new Map<string, { cant: boolean; ja: string }>(), nameOf = (x: Mine) => `${x.id}|${x.note?.zh ?? ''}|${x.note?.from.ja || x.note?.ja || ''}`;
/** 是哪句话。对得上一问的、在这台手机上还没备过的，不取内容说不上来，是空的 */
const jaOf = (x: Mine) => met.get(nameOf(x))?.ja || bare(x.note?.from.ja || x.note?.ja || x.ja || '');
/** 收了两处一字不差的，考过一处，就照那一处的日子来，另一处不再当新的 */
const held = (mine: readonly Mine[], old: readonly Mine[], box: MemBox) => new Set(mine.flatMap((x) => { const ja = has(box, x.id) && !old.includes(x) ? jaOf(x) : ''; return ja ? [ja] : []; }));
/** 不取内容，知道这一句今天不会来的：考不了；200 句里那句已经在学了（那边答错了记回卡上的，也在这儿挡掉）；前面已经有一字不差的一句 */
function idle(x: Mine, box: MemBox, seen: Set<string>): boolean {
  const was = met.get(nameOf(x)), n = x.note, own = x.id.startsWith('n:'), twin = x.at ? TWIN.get(x.at) : undefined; if (was ? was.cant : own ? !(n?.zh || n?.from.zh) : CANT.has(x.at ?? '')) return true;
  if (twin && has(box, twin)) return true; const ja = jaOf(x); if (!ja) return false; if (seen.has(ja)) return true; seen.add(ja); return false;
}
/** 今天几句，不用取内容，给首页那一行用。跟 getOwn 给的 due 一样多 */
export function ownCount(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox, day: number): number {
  const mine = mineIn(learn, box), { old, fresh, most } = turn(mine, box, day), seen = held(mine, old, box), n = (xs: Mine[]) => xs.filter((x) => !idle(x, box, seen)).length, was = n(old); return was + Math.min(most, n(fresh));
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
/** 从哪儿读内容。测试里换成自己的 */
export interface Read { unit: typeof getUnit; clip: typeof getClip; words: () => Promise<Record<string, Word>>; vocab: () => Promise<Vocab> }
const net: Read = { unit: getUnit, clip: getClip, words: getWords, vocab: getVocab };
interface Found { told: Told; units: Unit[]; scene?: string }
/** 内容里的那一句。没有这一句是 null */
export async function find(at: string, read: Read): Promise<Found | null> {
  const cut = at.lastIndexOf('/'), place = at.slice(0, cut), n = Number(at.slice(cut + 1)), long = LONGS.find((l) => l.id === place), units = await Promise.all((long ? long.units : [unitOf(place)]).filter((u) => Object.hasOwn(UNITS, u)).map((u) => read.unit(u)));
  const said = (p: Phrase | null | undefined, more: Partial<Told>): Found | null => (p ? { told: { ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), ...(p.recording ? { recording: p.recording } : {}), ...more }, units } : null);
  const ask = /^(.+-Q\d+)(\/r)?$/.exec(place);
  if (ask) { const a = units[0]?.asks.find((x) => x.id === ask[1]); return said(!ask[2] ? a?.variants[n] : n < 100 ? a?.replies[n] : a?.variants[n - 100]?.reply, { q: [ask[1]], me: !!ask[2] }); }
  if (place.endsWith('-say')) return said(units[0]?.say[n], { me: true });
  const clip = await read.clip(place), l = clip?.lines[n];
  return clip && l ? { told: (units[0] && poolOf(units[0]).told.find((t) => t.clip === place && t.ja === l.ja)) || { ja: l.ja, zh: l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording, clip: place, me: l.isMe, ...(l.w ? { w: l.w } : {}), q: [...list(l.q), ...list(l.r)] }, units, scene: clip.scene } : null;
}
const spare = new WeakMap<Phrases, Map<string, Told[]>>();
/** 同一件事里不够的，从 200 句里同一个大场景的补：'1.1' → '1'；没有哪件事的，全都行 */
function spareOf(all: Phrases, scene: string): Told[] {
  let by = spare.get(all); if (!by) spare.set(all, by = new Map());
  let xs = by.get(scene); if (!xs) by.set(scene, xs = Object.values(all.lines).filter((l) => !scene || l.place.split('.')[0] === scene).flatMap((l): Told[] => [{ ja: l.ja, zh: l.zh, kana: l.kana, me: l.side === 'me' }, ...l.not.map((zh) => ({ ja: '', zh, kana: '', me: l.side === 'me' }))]));
  return xs;
}
/** 一句的题。意思、补空都拼不出来，是 null。seed 每回换一个：老是那几个选项，记住的是选项，不是话 */
export function ready(id: string, f: Found, all: Phrases, words: Record<string, Word>, vocab: Vocab | null, seed = id): Heard | null {
  const t = f.told.w ? f.told : { ...f.told, w: cutBy(f.told, words, vocab) }, near = new Set(f.units.flatMap((u) => [...poolOf(u).near]));
  const not = meanings(t, f.units.flatMap((u) => poolOf(u).told), seed, spareOf(all, f.units[0]?.id.split('.')[0] ?? '')), gap = hole(t, words, vocab, near, seed); if (!not.length && !gap) return null;
  // 场合把意思说破了的，只写是哪件事；那也说破了，就不写
  const about = f.units[0]?.name, where = [f.scene, about].find((x) => x && !spills(x, t.zh, not));
  return { id, ja: t.ja, zh: t.zh, kana: t.kana, ...(t.ruby ? { ruby: t.ruby } : {}), ...(t.recording ? { recording: t.recording } : {}), ...(where ? { where } : {}), ...(about ? { about } : {}), not, ...(gap ? { gap } : {}) };
}
/** 他自己写的那几样盖上去：手动添加的，中文是他写的；内容改过、对不上了的，用收藏那天的 */
function worn(x: Mine, f: Found | null): Found | null {
  const n = x.note; if (!n) return f; const ja = n.from.ja || n.ja, zh = n.zh || n.from.zh, same = f && (!ja || bare(f.told.ja) === bare(ja));
  if (same) return { ...f, told: x.id.startsWith('n:') && zh !== f.told.zh ? { ...f.told, zh } : f.told };
  return ja && zh ? { told: { ja, zh, kana: n.read || ja, ...(n.from.ruby || n.ruby ? { ruby: n.from.ruby || n.ruby } : {}), ...(n.from.recording ? { recording: n.from.recording } : {}) }, units: f?.units ?? [], ...(n.where ? { scene: n.where } : {}) } : null;
}
/** 他自己收来的，今天该来的几句，题都备好。取内容要等一下；没网的进 away */
export async function getOwn(learn: Pick<Learn, 'cards' | 'book'>, box: MemBox, day: number, all: Phrases, read: Read = net): Promise<Own> {
  const mine = mineIn(learn, box), { old, fresh, most } = turn(mine, box, day), out: Own = { lines: {}, due: [], cant: [], away: [] }; if (!old.length && !(fresh.length && most)) return out;
  let words: Record<string, Word>, vocab: Vocab;
  try { [words, vocab] = await Promise.all([read.words(), read.vocab()]); } catch { return { ...out, away: [...old, ...fresh.slice(0, most)].map((x) => x.id) }; }
  // 一字不差的是同一句，只来一回；200 句里对方说的那句已经在学了，也不重来
  const seen = held(mine, old, box); for (const l of Object.values(all.lines)) if (l.side === 'them' && has(box, l.id)) seen.add(bare(l.ja));
  const one = async (x: Mine): Promise<Heard | 'cant' | 'away'> => {
    let f: Found | null = null; try { f = x.at ? await find(x.at, read) : null; } catch { return 'away'; }
    const g = worn(x, f); return (g && ready(x.id, g, all, words, vocab, `${x.id}/${box.items[x.id]?.n ?? 0}`)) || 'cant';
  };
  const take = async (xs: Mine[], room: number) => {
    const got = await Promise.all(xs.map(one)); let n = 0;
    got.forEach((h, i) => { if (h !== 'away') met.set(nameOf(xs[i]), { cant: h === 'cant', ja: h === 'cant' ? '' : bare(h.ja) }); if (h === 'cant' || h === 'away') { out[h].push(xs[i].id); return; } const key = bare(h.ja); if (n >= room || seen.has(key)) return; seen.add(key); out.lines[h.id] = h; out.due.push(h.id); n++; });
    return n;
  };
  await take(old, Infinity);
  // 考不了的不占位子：往后接着拿，凑满为止。一批全取不到，是没网，不往下试了
  for (let i = 0, room = most; room > 0 && i < fresh.length; i += most) { const lost = out.away.length, xs = fresh.slice(i, i + most); room -= await take(xs, room); if (out.away.length - lost === xs.length) break; }
  return out;
}
