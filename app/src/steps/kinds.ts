// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 一句问法怎么考。头一次见，考「他在说什么」；第二次起换：答はい还是いえ ／ 几点、几号、多少钱 ／ 该怎么回。
 * 练一练、复习、试 5 句都用它。纯函数，测试在 kinds.test.ts。靠人写的题面在 data/quiz.ts。
 */
import { phrases } from '../copy/phrases';
import { tiny } from '../engine';
import { dayNo } from '../engine/day';
import { askKey } from '../review';
import type { Ask, Card as LearnCard, Learn, Phrase, Unit, Variant } from '../types';
import { repliesOf, splits } from './ask';
import { ALONE, HARD, LOOSE, SAME, TWICE } from './clash';
import NEAR from '../data/near.json';
import { FITS, NUMBER, YES } from '../data/quiz';
import { alike, bare, shuffle } from './options';
import { also, apart, choicesFor, turnsFor, waysFor } from './walk';

/** intent 他在说什么 ／ yes 答はい还是いえ ／ number 几点、几号、多少钱 ／ reply 该怎么回 */
export type Kind = 'intent' | 'yes' | 'number' | 'reply';
export interface QuizOpt { text: string; right: boolean; /** 错的那个是哪一问的名字，只有「他在说什么」有 */ of?: string; /** 是日文，照设置标读音 */ ja?: boolean; ruby?: string; /** 日文的选项，答完才给的中文 */ zh?: string }
export interface Quiz {
  /** 真的考了哪种：出不了要的那种，会退回 intent */
  kind: Kind;
  /** 题面，中文，放在选项上面：「你不要袋子」「几点有位？」「怎么答」。intent 没有 */
  q?: string;
  /** 三个，yes 是两个。位置每次照 seed 打乱 */
  opts: QuizOpt[];
  /** 答完放哪一句答法：yes 的跟题面说的是一回事，没有对得上的就是 null，不放；别的就是这句自己的 */
  say: Phrase | null;
}

const at = (unit: Unit, ask: string, v: number) => { const a = unit.asks.find((x) => x.id === ask), p = a?.variants[v]; return a && p && !p.off && p.recording && !LOOSE.has(`${ask}/${v}`) ? { a, p } : null; };

/* ---------- 答はい还是いえ ---------- */
const YEAH = 'はい', NO = 'いえ';
/** 跟朋友说话，はい、いえ太客气 */
const CLOSE = new Set(['3.6']), SOFT: Record<string, string> = { [YEAH]: 'うん', [NO]: 'ううん' };
/** 开头就说了はい还是いえ。「大丈夫です」两边都不算 */
const says = (ja: string) => (/^(はい|ええ|うん|お願い)/.test(ja) ? YEAH : /^(いえ|いいえ|いや|けっこう|結構)/.test(ja) ? NO : null);
const casesOf = (ask: string, v: number, p: Variant) => { const xs = YES[`${ask}/${v}`] ?? YES[ask]; return p.yes && xs?.some((x) => x[1] === p.yes) ? xs : null; };
function yesOf(unit: Unit, ask: string, v: number, seed: string): Quiz | null {
  const { a, p } = at(unit, ask, v)!, cases = casesOf(ask, v, p); if (!cases) return null;
  const [q, side, ...say] = shuffle(cases, `${seed}?`)[0], right = side === p.yes ? YEAH : NO;
  const all = [...p.reply ? [p.reply] : [], ...repliesOf(a).map((x) => x.p)].filter((x) => { const s = says(x.ja); return !s || s === right; });
  return { kind: 'yes', q, opts: shuffle([YEAH, NO], seed).map((x) => ({ text: CLOSE.has(unit.id) ? SOFT[x] : x, right: x === right, ja: true })), say: say.flatMap((zh) => all.find((x) => bare(x.zh) === bare(zh)) ?? [])[0] ?? null };
}

/* ---------- 几点、几号、多少钱 ---------- */
function numberOf(unit: Unit, ask: string, v: number, seed: string): Quiz | null {
  const row = NUMBER[`${ask}/${v}`]?.split('|'); if (!row) return null;
  return { kind: 'number', q: row[0], opts: shuffle(row.slice(1).map((text, i) => ({ text, right: !i })), seed), say: at(unit, ask, v)!.p.reply ?? null };
}

/* ---------- 该怎么回 ---------- */
/** 到处能用的：好的、谢谢、没有、对……不管问什么都接得上，不拿来当错的，也不考 */
const ANY = /^(好|那麻烦了|那麻烦您了|那就麻烦了|那就拜托了|那拜托了|这样啊|啊这样啊|哦这样啊|原来如此|原来是这样|是这样啊|好的|好啊|好吧|行|嗯|对|是|是的|是啊|没有|有|没了|不|不用|不用了|不要|要|可以|没关系|没问题|没事|知道了|明白了|我知道了|我明白了|谢谢|谢谢你|谢谢您|多谢|麻烦了|麻烦你了|麻烦您了|拜托了|不好意思|对不起|打扰了|我再想想|我想想|我再看看|辛苦了|帮大忙了|那些没有|啊那个没有|没错|可以的|不知道|我不知道|请用中文|这个|那个|请|好可以)+$/;
export const vague = (p: Phrase) => tiny(p.ja) || ANY.test(bare(p.zh));
/** 日文里重着一半以上：只差一两个字的两句，听懂了也不知道选哪个 */
const near = (a: string, b: string) => { const s = (x: string) => { const c = [...bare(x)]; return new Set(c.slice(1).map((y, i) => c[i] + y)); }, x = s(a), y = s(b); return [...x].filter((q) => y.has(q)).length > 0.5 * Math.max(1, Math.min(x.size, y.size)); };
const same = (a: Phrase, b: Phrase) => alike(a.zh, b.zh) || near(a.ja, b.ja);
const kept = new WeakMap<Unit, Map<string, Phrase[]>>();
/** 这一句的错的答法：同一件事里别的问的答法，放在这儿接不上的。算过的留着 */
export function wrongsOf(unit: Unit, ask: string, v: number): Phrase[] {
  let m = kept.get(unit); if (!m) kept.set(unit, m = new Map());
  const k = `${ask}/${v}`; let xs = m.get(k); if (!xs) m.set(k, xs = findWrongs(unit, ask, v)); return xs;
}
function findWrongs(unit: Unit, ask: string, v: number): Phrase[] {
  const { a, p } = at(unit, ask, v)!, fits = (FITS[`${ask}/${v}`] ?? FITS[ask] ?? '').split(' '); if (fits[0] === '*') return [];
  const mine = [p.reply!, ...repliesOf(a).map((x) => x.p)], out: Phrase[] = [];
  for (const b of unit.asks) {
    if (b === a || fits.includes(b.id) || also(unit, { ask, v }, b)) continue;
    const no = fits.flatMap((x) => { const [id, zh] = x.split('|'); return zh && id === b.id ? [zh] : []; });
    for (const { p: r } of repliesOf(b)) if (!vague(r) && !no.some((x) => r.zh.includes(x)) && ![...mine, ...out].some((x) => same(x, r))) out.push(r);
  }
  return out;
}
/**
 * 同一问的别的答法里，放在这一句后面接不上的：问「週に何日」，摆着「夜は10時まで」。听出在问什么还不够，得听清是哪一句。
 * 是一句一句看过写下来的（data/near.json）：拿不准的没写，没写的就只有别的问的。
 */
export const nearOf = (unit: Unit, ask: string, v: number): Phrase[] => { const xs = (NEAR as Record<string, string[]>)[`${ask}/${v}`] ?? [], a = unit.asks.find((x) => x.id === ask)!; return xs.flatMap((ja) => repliesOf(a).find((x) => x.p.ja === ja)?.p ?? []); };
/** 这件事里，每句答法当过几回对的。老是对的那句，不听也猜得中：它对的时候没办法，别的句子对的时候，得把一句一样常见的摆在旁边 */
const often = new WeakMap<Unit, Map<string, number>>();
function oftenIn(unit: Unit): (p: Phrase) => number {
  let m = often.get(unit);
  if (!m) { often.set(unit, m = new Map()); for (const a of unit.asks) for (const v of a.variants) if (!v.off && v.recording && v.reply) m.set(bare(v.reply.ja), (m.get(bare(v.reply.ja)) ?? 0) + 1); }
  return (p) => m.get(bare(p.ja)) ?? 0;
}
const canReply = (unit: Unit, ask: string, v: number, p: Variant) => !!p.reply && !vague(p.reply) && nearOf(unit, ask, v).length + wrongsOf(unit, ask, v).length > 1;
function replyOf(unit: Unit, ask: string, v: number, seed: string): Quiz | null {
  const { p } = at(unit, ask, v)!; if (!canReply(unit, ask, v, p)) return null;
  // 长短差不多的先挑：最长的总是对的，不听也选得出
  const n = [...p.reply!.ja].length, far = (x: Phrase) => Math.floor(Math.abs([...x.ja].length - n) / 6), pick = (xs: Phrase[]) => shuffle(xs, `${seed}?`).sort((x, y) => far(x) - far(y));
  // 同一问的一句，别的问的一句；哪边没有，另一边出两句。别的问的，跟对的那句一样常见的先
  const count = oftenIn(unit), usual = (x: Phrase) => count(x) >= count(p.reply!), heavy = (xs: Phrase[]) => pick(xs).sort((x, y) => Number(usual(y)) - Number(usual(x)));
  const mine = heavy(nearOf(unit, ask, v)), one = mine.slice(0, 1), rest = (one.some(usual) ? pick : heavy)(wrongsOf(unit, ask, v)), wrong = [...one, ...rest.filter((x) => !one.some((y) => same(x, y))), ...mine.slice(1), ...rest].slice(0, 2);
  return { kind: 'reply', q: phrases.replies, opts: shuffle([p.reply!, ...wrong].map((x, i): QuizOpt => ({ text: x.ja, right: !i, ja: true, ...(x.ruby ? { ruby: x.ruby } : {}), zh: x.zh })), seed), say: p.reply! };
}

/* ---------- 合起来 ---------- */
/** 这一句能考哪几种，intent 一定在最前。不该拿来考的（听不出在问这个，或者没有录音）是空的 */
export function kindsOf(unit: Unit, ask: string, v: number): Kind[] {
  const x = at(unit, ask, v); if (!x) return [];
  return ['intent', ...(casesOf(ask, v, x.p) ? ['yes' as const] : []), ...(NUMBER[`${ask}/${v}`] ? ['number' as const] : []), ...(canReply(unit, ask, v, x.p) ? ['reply' as const] : [])];
}
type Tried = LearnCard['tried'];
/** 数字答对过的那句，隔这么多天才再考数字 */
const AGAIN = 21;
/** 这一句的数字刚答对过：那三个数还记着，再考就是背答案。先考别的，隔 21 天再来；听数字是真本事，不能从此不考 */
const solved = (tried: Tried, v: number, today: number) => tried.some((t) => t.kind === 'number' && t.v === v && t.ok && today - t.day < AGAIN);
/** 这一句还能换着考哪几种，intent 不算 */
export const kindsLeft = (unit: Unit, ask: string, v: number, tried: Tried = [], today = dayNo(Date.now())): Kind[] => kindsOf(unit, ask, v).slice(1).filter((k) => k !== 'number' || !solved(tried, v, today));
/** 第几次见（seen 从 0 起，算的是这一问，不是这一种说法）→ 考哪种。tried：这一问练过的 */
export function kindFor(unit: Unit, ask: string, v: number, seen: number, tried: Tried = [], today = dayNo(Date.now())): Kind { const xs = kindsLeft(unit, ask, v, tried, today); return seen && xs.length ? xs[(seen - 1) % xs.length] : 'intent'; }
const MAKE = { yes: yesOf, number: numberOf, reply: replyOf };
/** 出题。null：这一句不该拿来考，或者凑不齐三个选项。more：同一个地方别的事里的问，补选项用（mates.ts） */
export function optionsFor(unit: Unit, ask: string, v: number, kind: Kind, seed: string, more: { id: string; intent: string }[] = []): Quiz | null {
  const x = at(unit, ask, v); if (!x) return null;
  const other = kind === 'intent' ? null : MAKE[kind](unit, ask, v, seed); if (other) return other;
  const opts = choicesFor(unit, { ask, v }, seed, more); return opts.length < 3 ? null : { kind: 'intent', opts, say: x.p.reply ?? null };
}

/* ---------- 没听懂：对方换个说法 ---------- */
/** 说的是一回事（clash.ts 的 SAME、ALONE 是一对一对念过的）：答「はい」等于的也得一样。i 是换过去的那句，词比原来还难的（HARD）不换过去 */
export function alikeWay(a: Ask, v: number, i: number): boolean {
  const p = a.variants[v], q = a.variants[i], x = String(v), y = String(i); if (p.yes !== q.yes || HARD.has(`${a.id}/${i}`) || (TWICE.test(q.ja) && !TWICE.test(p.ja))) return false;
  if (a.kind) return !!SAME[a.id]?.some((g) => g.includes(x) && g.includes(y));
  const off = ALONE[a.id]?.[0] ?? []; return !off.some((z) => z === '*' || z === x || z === y) && !!p.reply && !!q.reply && bare(p.reply.ja) === bare(q.reply.ja);
}
/**
 * 刚才那道题，换成这一句，题面和三个选项都不用动：正解还是正解，错的还是错的。
 * 正解跟着那一句走的，换了句子就得重新对一遍：几点几号看数字表，怎么答看这句自己的示范，基本功（只有一问的）的正解是那一句的中文，中文不一样就不换。
 */
function holds(unit: Unit, ask: string, v: number, i: number, { kind, opts }: Pick<Quiz, 'kind' | 'opts'>): boolean {
  const a = unit.asks.find((x) => x.id === ask)!, q = a.variants[i], right = opts.find((o) => o.right)!.text, no = opts.filter((o) => !o.right), wrong = no.map((o) => o.text);
  if (kind === 'yes') return casesOf(ask, i, q) === casesOf(ask, v, a.variants[v]);
  if (kind === 'number') return NUMBER[`${ask}/${i}`] === NUMBER[`${ask}/${v}`];
  if (kind === 'reply') { if (!q.reply) return false; const off = new Set([...nearOf(unit, ask, i), ...wrongsOf(unit, ask, i)].map((x) => x.ja)); return bare(q.reply.ja) === bare(right) && wrong.every((x) => off.has(x)); }
  if (unit.asks.length < 2) return bare(q.zh) === bare(right) && !wrong.some((x) => alike(x, q.zh));
  return no.every(({ of }) => { const b = unit.asks.find((x) => x.id === of); return !of || !(b ? also(unit, { ask, v: i }, b) : apart({ ask, v: i }, of)); });
}
/**
 * 头一次按「没听懂」：柜台前，对方会换句简单的再说一遍。给这一问里最容易的另一种说法，是第几种；比刚才那句还绕的不算换。
 * null：没有别的说法，慢放一遍。v 不写：对话里的原句，不在这一问的几种说法里；quiz 不写：没有选项，自己说懂没懂。
 */
export function softerOf(unit: Unit, ask: string, v?: number, quiz?: Pick<Quiz, 'kind' | 'opts'>): number | null {
  const a = unit.asks.find((x) => x.id === ask), p = v === undefined ? undefined : a?.variants[v]; if (!a || (!p && (a.kind || splits(a) || ALONE[a.id]))) return null;
  const xs = a.variants.map((q, i) => ({ q, i })).filter(({ q, i }) => i !== v && at(unit, ask, i) && (!p || (q.lv <= p.lv && bare(q.ja) !== bare(p.ja) && alikeWay(a, v!, i))) && (!quiz || v === undefined || holds(unit, ask, v, i, quiz)));
  return xs.sort((x, y) => x.q.lv - y.q.lv || x.q.ja.length - y.q.ja.length)[0]?.i ?? null;
}

/* ---------- 练一练：一组八句，各考什么 ---------- */
export interface Plan { ask: string; v: number; kind: Kind }
/** 一问里考得了哪几种，intent 不算；一种只有一句考得了的也算。这一组里已经排过的那句数字不算 */
const waysOut = (learn: Learn, unit: Unit, ask: string, not: number[]): Kind[] => { const n = unit.asks.find((a) => a.id === ask)!.variants.length, tried = heardOf(learn, ask), all = new Set(Array.from({ length: n }, (_, v) => kindsLeft(unit, ask, v, tried).filter((k) => k !== 'number' || !not.includes(v))).flat()); return (['yes', 'number', 'reply'] as const).filter((k) => all.has(k)); };
const heardOf = (learn: Learn, ask: string) => (learn.cards[askKey(ask)]?.tried ?? []).filter((t) => t.how === 'pick' || t.kind === 'hear');
/** 只考得了「他在说什么」的说法。别的考法轮起来，永远轮不到它们 */
const flat = (unit: Unit, ask: string, v: number) => kindsOf(unit, ask, v).length === 1;
/** 这样的里头，他还没碰到过的 */
const unmet = (learn: Learn, unit: Unit, ask: string, not: number[]): number[] => { const had = new Set([...not, ...heardOf(learn, ask).map((t) => t.v)]); return unit.asks.find((a) => a.id === ask)!.variants.flatMap((_, v) => (!had.has(v) && flat(unit, ask, v) ? [v] : [])); };
/** 这一问这回考什么。上回没过的，还考那种；没过过，先考听不听得出；过了几回，就往下轮到第几种，只考得了听不听得出的还有没碰到过的，也排一轮。not：这一组前面已经排着它的哪几种说法 */
function wantOf(learn: Learn, unit: Unit, ask: string, not: number[]): Kind {
  const tried = heardOf(learn, ask), last = tried.at(-1), more = not.length, out = waysOut(learn, unit, ask, not), kinds: Kind[] = out.length && unmet(learn, unit, ask, not).length ? [...out, 'intent'] : out;
  // 上回没过的还考那种；同一种连错两回了，换一种
  if (last && !last.ok && !more) { const twice = tried.at(-2); return (twice && !twice.ok && twice.kind === last.kind && kinds.find((k) => k !== last.kind)) || (kinds.find((k) => k === last.kind) ?? 'intent'); }
  const n = tried.filter((t) => t.ok).length + more; return n && kinds.length ? kinds[(n - 1) % kinds.length] : 'intent';
}
/** 挑一种说法来考它：这一组没放过的、没练过的先。没有一句考得了这种的，照这句考得了的来 */
export function wayTo(learn: Learn, unit: Unit, ask: string, kind: Kind, not: number[], seed: string): Plan {
  const a = unit.asks.find((x) => x.id === ask)!, xs = waysFor(learn, a, seed), left = xs.filter((v) => !not.includes(v)), had = heardOf(learn, ask), can = (v: number) => (kind === 'intent' ? kindsOf(unit, ask, v) : kindsLeft(unit, ask, v, had)).includes(kind);
  // 答はい是要、是不要的，轮着来：老是一边的，不听也答得对
  const means = (v: number) => a.variants[v].yes, last = not.filter(can).at(-1) ?? (learn.cards[askKey(ask)]?.tried ?? []).filter((t) => t.kind === 'yes').at(-1)?.v, side = kind === 'yes' ? shuffle([...new Set(left.filter(can).map(means))], seed).find((x) => last === undefined || x !== means(last)) : undefined;
  // 轮到「他在说什么」了：先放只考得了这个的。头一回见的不挑，容易的先
  const rare = kind === 'intent' && (not.length || heardOf(learn, ask).some((t) => t.ok)) ? new Set(unmet(learn, unit, ask, not)) : null;
  // 都放过了的，至少跟刚才那句不一样
  const v = left.find((x) => rare?.has(x)) ?? left.find((x) => can(x) && side !== undefined && means(x) === side) ?? left.find(can) ?? xs.find((x) => can(x) && x !== not.at(-1)) ?? left[0] ?? xs[0]; return { ask, v, kind: can(v) ? kind : 'intent' };
}
/** 听的一组：问哪几问看 walk.ts 的 turnsFor；一问来两回的，第二回换一种考法 */
export function groupFor(learn: Learn, unit: Unit, seed: string, first?: string | null): Plan[] {
  const used = new Map<string, number[]>();
  return turnsFor(learn, unit, seed, first).map(({ ask }) => { const not = used.get(ask) ?? [], t = wayTo(learn, unit, ask, wantOf(learn, unit, ask, not), not, seed); used.set(ask, [...not, t.v]); return t; });
}
