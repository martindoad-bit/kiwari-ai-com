/**
 * 练一练：一组八句挑哪几句、三个选项怎么出、没过的什么时候再来；练说的一组怎么挑。
 * 纯函数，测试在 walk.test.ts。什么算会了、隔几天再来，在 review/index.ts。
 */
import { askName, askSaid } from '../copy/phrases';
import { tiny } from '../engine';
import { dayNo } from '../engine/day';
import { askKey, askKnown, lineKey } from '../review';
import type { Ask, Clip, Learn, Phrase, Unit } from '../types';
import { repliesOf, sayOf, usualReplies } from './ask';
import { ALSO, LOOSE } from './clash';
import { alike, bare, sameAs, shuffle } from './options';
import { lineAt, pairOf } from './pairs';

/** 一组几句 */
export const SIZE = 8;
/** 没过的，中间至少隔这么多句再来；一组里最多回来几次 */
export const GAP = 3, BACK = 2;
/** 没过的一多，一组会变长，最多到几句。再没过的不插了：练完那一页列着，下一组先来 */
export const MOST = 11;

/** 问一句：哪一问、哪种说法 */
export interface Turn { ask: string; v: number }
const keyOf = (t: Turn) => `${t.ask}/${t.v}`;

/* ---------- 先练哪样 ---------- */
/** 听的：选的、听的时候按了「没听懂」的。说的：自己点的 */
const triedOf = (learn: Learn, key: string, how: 'pick' | 'self') => (learn.cards[key]?.tried ?? []).filter((t) => t.how === how || (how === 'pick' && t.kind === 'hear'));
/** 0 上次没过的 ／ 1 没练过的 ／ 2 过了，还没会 ／ 3 会了。上次没过的不管会没会，都先来：上回那天错过的，当场补对了也算；今天才补对的不算，刚练过 */
export function rankOf(learn: Learn, key: string, how: 'pick' | 'self', known = false, today = dayNo(Date.now())): number {
  const xs = triedOf(learn, key, how), last = xs.at(-1); if (!last) return known ? 3 : 1;
  return !last.ok || (last.day < today && xs.some((t) => t.day === last.day && !t.ok)) ? 0 : known ? 3 : 2;
}
/** 上次是第几天练的，没练过 0 */
export const dayOf = (learn: Learn, key: string, how: 'pick' | 'self') => triedOf(learn, key, how).at(-1)?.day ?? 0;
/** 这一问能拿来考的说法，先后排好：没练过的在前（容易的先），练过的里上次没过的先，再是最久没见的 */
export function waysFor(learn: Learn, ask: Ask, seed: string): number[] {
  const last = new Map<number, { day: number; ok: boolean }>(); for (const t of triedOf(learn, askKey(ask.id), 'pick')) if (t.v !== undefined) last.set(t.v, t);
  const xs = ask.variants.flatMap((v, i) => (v.off || !v.recording || LOOSE.has(`${ask.id}/${i}`) ? [] : [i]));
  const by = (i: number): number[] => { const t = last.get(i); return t ? [1, Number(t.ok), t.day] : [0, ask.variants[i].lv, 0]; };
  return shuffle(xs, seed + ask.id).sort((a, b) => { const x = by(a), y = by(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
}
/** 同一样东西别挨着，能隔两句就隔两句。别的先后不动 */
export function spread<T>(list: T[], id: (x: T) => string): T[] {
  const left = [...list], out: T[] = [];
  while (left.length) {
    const near = out.slice(-2).map(id), i = left.findIndex((x) => !near.includes(id(x))), j = i >= 0 ? i : left.findIndex((x) => near.at(-1) !== id(x));
    if (j >= 0 || !out.length) { out.push(left.splice(Math.max(0, j), 1)[0]); continue; }
    // 剩下的都跟最后一句是同一样：往前找个两边都不是它的缝插进去，没有就只好挨着
    const x = left.shift()!, me = id(x); let k = out.length - 1; while (k > 0 && (id(out[k]) === me || id(out[k - 1]) === me)) k--;
    out.splice(k > 0 ? k : out.length, 0, x);
  }
  return out;
}
/** 一轮一轮地拿：每样先各来一句，不够再来第二句。first 是从哪一样进来的，开头是它，后面再来两回 */
function rounds<T>(order: string[], ways: Map<string, T[]>, n: number, first: string | null | undefined, seed: string): { id: string; x: T }[] {
  const at = new Map<string, number>(), take = (id: string) => { const k = at.get(id) ?? 0, x = ways.get(id)?.[k]; if (x === undefined) return null; at.set(id, k + 1); return { id, x }; };
  const lead = first && ways.has(first) ? [take(first), take(first), take(first)].flatMap((x) => x ?? []) : [], ids = lead.length ? order.filter((x) => x !== first) : order, out: { id: string; x: T }[] = [];
  for (let k = 0; out.length < n - lead.length; k++) {
    const row = (k ? shuffle(ids, seed + k) : ids).flatMap((id) => take(id) ?? []); if (!row.length) break;
    out.push(...row.slice(0, n - lead.length - out.length));
  }
  if (!lead.length) return spread(out, (x) => x.id);
  const all = [lead[0], ...out]; if (lead[1]) all.splice(4, 0, lead[1]); if (lead[2]) all.push(lead[2]);
  return [all[0], ...spread(all.slice(1), (x) => x.id)];
}
/** 听的一组：先问上次没过的（近的先）、没练过的，会了的放最后；同一问每次换个说法。考哪种在 kinds.ts */
export function turnsFor(learn: Learn, unit: Unit, seed: string, first?: string | null, n = SIZE): Turn[] {
  const ways = new Map(unit.asks.map((a) => [a.id, waysFor(learn, a, seed)] as const).filter(([, xs]) => xs.length)), rank = (id: string) => rankOf(learn, askKey(id), 'pick', askKnown(learn, id));
  const day = (id: string) => (rank(id) ? 0 : dayOf(learn, askKey(id), 'pick')), order = shuffle([...ways.keys()], seed).sort((a, b) => rank(a) - rank(b) || day(b) - day(a));
  return rounds(order, ways, n, first, seed).map(({ id, x }) => ({ ask: id, v: x }));
}
/** 没过，换个说法：这一组里还没放过的那种；都放过了，挑跟刚才不一样的 */
export function otherWay(learn: Learn, ask: Ask, now: number, used: number[], seed: string): number {
  const xs = waysFor(learn, ask, seed); return xs.find((v) => v !== now && !used.includes(v)) ?? xs.find((v) => v !== now) ?? now;
}

/* ---------- 没过的再来 ---------- */
/**
 * at 这一句没过：隔三句以上再来一次。后面本来就排着它的，太近就往后挪，够远就不动；没排着的插进来，后面有已经过了的，拿掉一句，一组还是那么长。
 * 没排着、剩下的又不够隔三句，就不来了：练完那一页会写着它，下一组也先问它。
 */
export function bringBack<T>(list: T[], at: number, make: () => T, id: (x: T) => string, fine: (id: string) => boolean): T[] {
  const me = id(list[at]), spot = at + GAP + 1, j = list.findIndex((x, i) => i > at && id(x) === me);
  if (j >= spot) return list;
  const rest = j > at ? [...list.slice(0, j), ...list.slice(j + 1)] : list;
  // 快到头了：本来就排着它的，挪到最后；中间连两句都隔不出来，就不来了
  if (rest.length < spot) return j > at && rest.length > at + 2 ? [...rest, list[j]] : rest;
  const out = [...rest.slice(0, spot), j > at ? list[j] : make(), ...rest.slice(spot)];
  if (j > at) return out;
  let k = out.length - 1; while (k > spot && !fine(id(out[k]))) k--;
  return k > spot ? [...out.slice(0, k), ...out.slice(k + 1)] : list.length < MOST ? out : list;
}

/* ---------- 三个选项 ---------- */
export interface Choice { text: string; right: boolean; /** 错的那个是哪一问的名字 */ of?: string }
/** 是在问，还是在说：混在一起，听语气就选得出。「让你填问诊表」「去厨房帮你问」不是在问他；「让你提问」那几句听着是问句 */
const asking = (intent: string) => /^问|问你|接着问|提问/.test(intent);
/** 选项开头长什么样：在问的、「告诉你」的、「让你」的、别的 */
const looks = (intent: string): string => (asking(intent) ? 'ask' : /^(?:告诉|让)你/.exec(intent)?.[0] ?? '');
/**
 * 对的那个开头跟别的都不一样，同一件事里又换不出一样的，从同一个地方别的事里借哪几问来当错的：左边的借右边的。
 * 2026-12 跟左边这一问的每种说法、对话里的每一句念过，两个都对的没写（「5番でお待ちください」不借「让你等叫号」）。没写的就不借。内容改了要回来看。
 */
export const PALS: Record<string, string[]> = Object.fromEntries(`
  1.1-Q5 1.4-Q5 ｜ 1.1-Q6 1.4-Q5 ｜ 1.4-Q2 1.1-Q1 1.1-Q3 1.1-Q4 1.6-Q4 ｜ 1.4-Q5 1.1-Q5 1.5-Q2 ｜ 1.5-Q1 1.4-Q3 ｜ 1.5-Q2 1.1-Q5 1.1-Q6 1.8-Q3 ｜ 1.5-Q3 1.1-Q3 1.1-Q4 1.2-Q1 ｜ 1.5-Q4 1.1-Q3 1.1-Q4 1.6-Q4
  1.6-Q5 1.4-Q1 1.7-Q3 1.7-Q4 ｜ 1.7-Q4 1.4-Q1 1.4-Q3 1.6-Q5 ｜ 1.8-Q1 1.4-Q1 1.6-Q5 1.7-Q3 ｜ 1.8-Q3 1.4-Q5
  2.1-Q5 2.3-Q3 2.6-Q5 2.7-Q3 ｜ 2.2-Q5 2.5-Q4 2.7-Q2 ｜ 2.3-Q2 2.1-Q1 2.4-Q1 2.8-Q1 ｜ 2.3-Q4 2.4-Q5 2.6-Q5 2.8-Q2 ｜ 2.4-Q5 2.3-Q4 2.3-Q5 2.6-Q5 ｜ 2.5-Q4 2.2-Q5 ｜ 2.6-Q5 2.3-Q4 2.4-Q5 2.8-Q2 ｜ 2.7-Q2 2.2-Q5 ｜ 2.7-Q3 2.3-Q4 2.6-Q5 2.8-Q2 ｜ 2.8-Q2 2.3-Q4 2.3-Q5 2.6-Q5
  3.1-Q2 3.4-Q3 3.5-Q3 3.8-Q1 ｜ 3.4-Q4 3.1-Q1 3.7-Q1 3.8-Q3 ｜ 3.8-Q1 3.4-Q3 3.5-Q1 3.6-Q3
  4.1-Q1 4.2-Q3 4.8-Q5 4.9-Q3 ｜ 4.1-Q3 4.2-Q3 4.9-Q2 4.9-Q3 ｜ 4.1-Q5 4.3-Q4 4.7-Q4 4.8-Q3 ｜ 4.7-Q5 4.2-Q3 4.8-Q5 4.9-Q3 ｜ 4.8-Q5 4.1-Q3 4.2-Q2 4.2-Q3 ｜ 4.9-Q1 4.7-Q2 4.7-Q4 4.8-Q3
  5.1-Q3 5.4-Q1 5.5-Q4 5.6-Q5 ｜ 5.1-Q4 5.4-Q1 5.5-Q1 ｜ 5.2-Q4 5.4-Q1 5.4-Q3 5.5-Q1 ｜ 5.6-Q5 5.1-Q3 5.5-Q1 5.5-Q3
  6.1-Q2 6.8-Q2 ｜ 6.3-Q4 6.8-Q2 ｜ 6.5-Q2 6.2-Q1 6.3-Q3 6.3-Q5 ｜ 6.6-Q3 6.7-Q1 6.7-Q3 6.7-Q5 ｜ 6.8-Q2 6.1-Q2 6.3-Q4 ｜ 6.8-Q3 6.2-Q1 6.3-Q1 6.3-Q5 ｜ 6.10-Q1 6.2-Q1 6.3-Q5 ｜ 6.10-Q3 6.7-Q3 6.7-Q5 ｜ 6.10-Q5 6.1-Q1 6.9-Q1
  7.1-Q4 7.6-Q1 7.7-Q1 7.7-Q2 ｜ 7.2-Q2 7.5-Q4 ｜ 7.2-Q3 7.7-Q1 7.7-Q2 7.8-Q3 ｜ 7.3-Q4 7.8-Q4 ｜ 7.4-Q4 7.5-Q4 ｜ 7.5-Q4 7.8-Q4 ｜ 7.8-Q4 7.2-Q4 7.5-Q4
  8.4-Q4 8.6-Q4 8.7-Q1 ｜ 8.6-Q1 8.4-Q3 8.8-Q1 ｜ 8.6-Q4 8.4-Q4 8.7-Q1 8.8-Q4 ｜ 8.7-Q1 8.4-Q4 8.6-Q4 8.8-Q4 ｜ 8.7-Q2 8.6-Q2 8.6-Q4 ｜ 8.8-Q4 8.6-Q4 8.7-Q1 ｜ 9.1-Q3 9.3-Q2 9.3-Q3 ｜ 9.2-Q3 9.3-Q2 9.3-Q3
  10.2-Q4 10.5-Q3 ｜ 10.5-Q1 10.1-Q1 10.1-Q2 10.3-Q3 ｜ 10.5-Q3 10.2-Q4 ｜ 10.5-Q4 10.2-Q4 10.4-Q2
  11.1-Q3 11.4-Q4 11.6-Q6 ｜ 11.1-Q4 11.3-Q3 11.4-Q1 11.5-Q2 11.5-Q5 ｜ 11.2-Q1 11.3-Q1 11.6-Q1 11.7-Q2 ｜ 11.2-Q4 11.3-Q3 11.4-Q1 11.5-Q5 ｜ 11.2-Q5 11.3-Q3 11.4-Q1 11.5-Q5 ｜ 11.3-Q2 11.1-Q2 11.6-Q4 11.7-Q2 ｜ 11.3-Q3 11.2-Q5 11.4-Q1 11.5-Q2 ｜ 11.3-Q4 11.2-Q5 11.4-Q1 11.5-Q2
  11.4-Q1 11.1-Q4 11.3-Q4 11.5-Q5 ｜ 11.4-Q2 11.1-Q4 11.3-Q4 ｜ 11.4-Q3 11.1-Q1 11.3-Q1 11.6-Q1 11.7-Q2 ｜ 11.4-Q4 11.1-Q3 11.5-Q3 ｜ 11.5-Q1 11.3-Q1 11.6-Q1 11.7-Q2 ｜ 11.5-Q3 11.4-Q4 11.6-Q6 ｜ 11.5-Q5 11.1-Q4 11.2-Q5
  11.6-Q3 11.1-Q4 11.7-Q4 ｜ 11.6-Q5 11.2-Q5 11.3-Q4 11.4-Q1 ｜ 11.6-Q6 11.1-Q3 11.5-Q3 ｜ 11.7-Q4 11.1-Q4 11.4-Q1 ｜ 11.8-Q1 11.3-Q1 11.6-Q1 11.7-Q2
  12.1-Q1 12.2-Q1 12.3-Q3 12.3-Q4 ｜ 12.2-Q2 12.3-Q1 12.3-Q3 ｜ 12.2-Q4 12.1-Q2 12.1-Q5 12.1-Q6 ｜ 12.3-Q5 12.1-Q2 12.1-Q5 ｜ 12.4-Q1 12.1-Q2 12.1-Q6 ｜ 12.4-Q3 12.1-Q1 12.2-Q1 12.2-Q3 ｜ 12.4-Q4 12.2-Q1 12.2-Q2
  13.1-Q4 13.6-Q4 ｜ 13.1-Q5 13.4-Q4 ｜ 13.4-Q3 13.1-Q2 13.3-Q1 13.3-Q2 ｜ 13.4-Q4 13.1-Q5 ｜ 13.6-Q4 13.1-Q4 ｜ 13.7-Q1 13.1-Q1 13.3-Q1 13.3-Q2
  14.1-Q4 14.2-Q2 14.5-Q2 ｜ 14.1-Q5 14.2-Q2 14.3-Q4 14.5-Q2 ｜ 14.2-Q1 14.1-Q5 14.4-Q1 ｜ 14.2-Q2 14.1-Q4 14.1-Q5 14.4-Q1 ｜ 14.3-Q3 14.1-Q1 14.2-Q4 14.4-Q2 ｜ 14.3-Q4 14.5-Q3 ｜ 14.5-Q3 14.3-Q4 ｜ 14.5-Q4 14.1-Q3 14.2-Q4 14.4-Q2 ｜ 15.2-Q2 15.3-Q4
`.trim().split(/\s*[｜\n]\s*/).map((x) => { const [id, ...xs] = x.split(' '); return [id, xs]; }));
/** 改题目名称的时候又念出来的几处两个都对，写法跟 ALSO 一样：「今日はもう帰りましたね」也是人现在不在，「それは粗大ゴミですね」也是在教你怎么分 */
const TOO: Record<string, string[]> = { '4.9-Q3/1': ['4.9-Q2'], '6.5-Q2/4': ['6.5-Q1'], '6.5-Q2/5': ['6.5-Q1'], '6.5-Q2/6': ['6.5-Q1'], '6.7-Q4/0': ['6.7-Q3'], '7.2-Q2/4': ['7.2-Q1'], '7.2-Q4/3': ['7.2-Q1'], '7.8-Q3/2': ['7.8-Q1'], '14.2-Q2': ['14.2-Q1'] };
/** 编辑写了「也说得通」的（clash.ts，还有上面几处） */
export const apart = (t: Turn, id: string) => [ALSO, TOO].some((m) => !!m[t.ask]?.includes(id) || !!m[keyOf(t)]?.includes(id));
/** 这一句，也说得上是在问那件事 */
export function also(unit: Unit, t: Turn, b: Ask): boolean {
  const ja = bare(unit.asks.find((a) => a.id === t.ask)!.variants[t.v].ja);
  return b.variants.some((v) => bare(v.ja) === ja) || sameAs(unit, keyOf(t), b.id) || apart(t, b.id);
}
/**
 * 正解是这一问，错的两个是同一件事里别的问：都是在问的先挑。不够两个的，拿同一个地方别的事里的补（more）。
 * 只有一问的（没听清怎么说），每句的正解都一样，等于没考：改成选这一句的意思，错的用编辑补的几句（unit.extra）。
 */
export function choicesFor(unit: Unit, t: Turn, seed: string, more: { id: string; intent: string }[] = [], /** 另外还不能拿来当错的（after.ts：这一句里也说到了那件事） */ skip: (b: { id: string; intent: string }) => boolean = () => false, /** 错的先从这几问里挑，至少有一个（after.ts：跟这一段沾边的） */ near: readonly string[] = []): Choice[] {
  const ask = unit.asks.find((a) => a.id === t.ask)!, me = ask.variants[t.v];
  if (unit.asks.length < 2) {
    const wrong: string[] = []; for (const zh of shuffle([...ask.variants.flatMap((v) => (v.off ? [] : [v.zh])), ...unit.extra ?? []], seed)) if (wrong.length < 2 && ![me.zh, ...wrong].some((x) => alike(x, zh))) wrong.push(zh);
    return shuffle([{ text: me.zh, right: true }, ...wrong.map((text) => ({ text, right: false }))], seed);
  }
  const like = (xs: { id: string; intent: string }[]) => shuffle(xs, seed).sort((a, b) => Number(asking(a.intent) !== asking(ask.intent)) - Number(asking(b.intent) !== asking(ask.intent)) || Number(near.includes(b.id)) - Number(near.includes(a.id)));
  const own = like(unit.asks.filter((a) => a !== ask && !also(unit, t, a) && !skip(a))), far = like(more.filter((a) => !unit.asks.some((x) => x.id === a.id) && !apart(t, a.id) && !skip(a))), wrong: { id: string; intent: string }[] = [];
  const close = own.find((a) => near.includes(a.id) && !alike(askName(a.intent), askName(ask.intent)));
  for (const { id, intent } of [...(close ? [close] : []), ...own, ...far]) if (wrong.length < 2 && ![ask, ...wrong].some((x) => alike(askName(x.intent), askName(intent)))) wrong.push({ id, intent });
  // 对的那个跟另外两个开头都不一样（只有它是「告诉你」），不听也选得出：后一个错的换成开头一样的。同一件事里有就拿它；没有，再看 PALS 里念过的
  const pal = (x: { id: string }) => !!PALS[ask.id]?.includes(x.id), same = (x: { intent: string }) => looks(x.intent) === looks(ask.intent);
  if (wrong.length > 1 && !wrong.some(same)) {
    const fits = (x: { intent: string }) => ![ask, ...wrong].some((y) => alike(askName(y.intent), askName(x.intent))), swap = own.find((x) => same(x) && fits(x)) ?? far.find((x) => pal(x) && fits(x));
    if (swap) wrong[1] = swap;
  }
  // 像不像，比的是去掉「问你」「告诉你」的（askName），不然都是「问你」开头的显得像；给人看的是整句（askSaid），接在「这句话是什么意思？」后面念
  return shuffle([{ text: askSaid(ask.intent), right: true }, ...wrong.map((x) => ({ text: askSaid(x.intent), right: false, of: x.id }))], seed);
}

/* ---------- 你要怎么说 ---------- */
/** 他要说的一句，记在复习的哪一条：哪儿、第几句 */
export const sayKey = lineKey;
/** 练着说的一句。them：对方先开口的那句；scene：在什么场合；at：是哪段对话的场合，画照它放 */
export interface Speak { /** 记在复习的哪一条：m:1.4-say/3、m:1.1-Q1/r/2。一句一条，不跟听的混 */ key: string; p: Phrase; them?: Phrase; scene?: string; at?: string }
/** 他要说的这句，对话里有没有：有就带上场合。对方先说的是哪句，只看 pairs.ts */
const sceneOf = (clips: Clip[], ja: string): Clip | undefined => { const b = bare(ja); return clips.find((c) => c.lines.some((l) => l.isMe && bare(l.ja) === b)); };
/** 开口之前先放的那句，一样几天换一种问法 */
type Pick2 = (key: string, n: number) => number;
/**
 * 一问里能练着答的：通用的几句；没有通用的，用每种问法自己的答法。「はい」这种一两个音的不练。
 * 对方先问哪句：带着这句答法的问法，几种轮着来；没有哪种带着它的，看 pairs.ts 的表。表里没有，就不放对方那句，光给中文——配错了，他会照着背
 */
function answers(unit: Unit, ask: Ask, ok: (p: Phrase) => boolean, turn: Pick2): Speak[] {
  const ways = ask.variants.filter((p) => !p.off && p.recording).sort((a, b) => a.lv - b.lv), usual = usualReplies(ask), pool = (usual.some((x) => ok(x.p)) ? usual : repliesOf(ask)).filter((x) => ok(x.p) && !tiny(x.p.ja));
  return pool.map((x) => { const key = lineKey(x.key, x.i), own = ways.filter((p) => p.reply && bare(p.reply.ja) === bare(x.p.ja)), them = own.length ? own[turn(key, own.length)] : lineAt(unit, pairOf(x.id)); return { key, p: x.p, ...(them ? { them } : {}) }; });
}
/** 一组里上次没说出来的，最多先来几句：剩下的位子给没说过的，不然每组都是那几句 */
const UNSAID = 2;
/**
 * 练说的一组：上次没说出来的先来两句，再是没说过的（他要说的那几句，然后是怎么答），再是说过的，最久没说的先。
 * can：手机念得出日语。没有录音的，手机又念不出来，就没有示范，不练。
 */
export function speaksFor(learn: Learn, unit: Unit, seed: string, can = false, n = SIZE): Speak[] {
  const ok = (p: Phrase) => !!p.recording || can, times = (key: string) => triedOf(learn, key, 'self').length, turn: Pick2 = (key, len) => times(key) % len;
  const mine = sayOf(unit).filter((x) => ok(x.p)).map((x): Speak => { const lead = lineAt(unit, pairOf(x.id)), scene = sceneOf(unit.clips, x.p.ja); return { key: lineKey(x.key, x.i), p: x.p, ...(lead ? { them: lead } : {}), ...(scene ? { scene: scene.scene, at: scene.id } : {}) }; }), said = new Set(mine.map((x) => bare(x.p.ja)));
  // 怎么答：两问答法一样的，只算一次，有对方先开口的那边先；一问一句地拿，别一问三句挨着
  const each = unit.asks.map((a) => answers(unit, a, ok, turn)), fresh = (led: boolean) => new Set(each.flat().filter((x) => !!x.them === led && !said.has(bare(x.p.ja)) && said.add(bare(x.p.ja)))), keep = new Set([...fresh(true), ...fresh(false)]);
  const lists = shuffle(each.map((xs) => xs.filter((x) => keep.has(x))), seed), rest = Array.from({ length: Math.max(0, ...lists.map((x) => x.length)) }, (_, i) => lists.flatMap((x) => x[i] ?? [])).flat();
  const all = [...mine, ...rest], rank = (x: Speak) => rankOf(learn, x.key, 'self'), day = (x: Speak) => dayOf(learn, x.key, 'self'), missed = all.filter((x) => !rank(x)).sort((a, b) => day(b) - day(a)), first = missed.slice(0, UNSAID);
  const next = all.filter((x) => !first.includes(x)).sort((a, b) => Number(rank(a) !== 1) - Number(rank(b) !== 1) || day(a) - day(b));
  return spread([...first, ...next].slice(0, n), (x) => x.key.replace(/\/\d+$/, (m) => (x.key.includes('-say/') ? m : '')));
}
