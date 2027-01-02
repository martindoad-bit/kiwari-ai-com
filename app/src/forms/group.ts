// 【系统：变形】这一组出什么。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 「接着练」，一组二十题，两样分开挑：十五题点词尾，照规则挑；五题放进句子，照形挑，不管是哪条规则。词尾占大头：他的短处是变不出来。
 *   正在学的那种形占一半多一点：点词尾八题，一组最多放四条没见过的规则；句子三题上下。剩下的是以前的，错的、没熟的、好久没来的在前。
 *   词尾老错的规则，多给点词尾；句子老选错的形，多给这种形的句子（一组的句子也从五题加到七题）。
 *   头一回来：没有以前的，就先分三类，再开一种形。只开了一种有句子的形，句子只出四题：答案全是它，考不出会不会用。
 *   往下走：每条规则点过两回词尾（只有一个词的一回），平均两回半，练过两天（一天里连着练的，二十题；基本的几种一回都没错，当天就行），老错的不多。
 *     「用对」只当一条看，不单独拦路：て和た分不清的，要等两样都开了才练得出来。老错的那一两条，跟着掺在后头的组里。
 *     怎么都不顺的，练过四天（一天里连着练的，八十题）也往下走：一直停在一种形上，比带着不熟的往下走更没意思。
 *   一种形最近十二回点词尾不到八成对的，算不牢：还在学的，先别往下走（最多还是四天；不到一半对的，那是乱按，多少天都不走）；已经走过去了的，每组至少给它四道点词尾，直到上了八成。
 *     好几种都不牢、不够分的，平着分，给正在学的留五道。分三类只是认，不牢给两道。
 *   只有一个词的规则（行く、ある），头一回两题，以后一组一题。分三类只是认，往后一组一题，没有别的可掺才两题。
 *   一天最多开三种新的形（分三类不算）。开够了，这一组就全是练过的。
 *   隔了两个星期以上才回来：这一组不开新的，先把以前的过一遍。
 * 词：从最常用的几个开始，练过几个，就往后放几个；一条规则熟了，专挑没练过的、少见的。今天出过的、这一组有了的，往后让；同一条规则，词尾也换着来。
 * 句子：没出过的先来，出过的一句歇四天再出。老选错的形，和一组凑不到四句的时候，昨天以前的也拿来；还不够，当天出过的再来一遍。
 * 他自己挑一样练的（一种形、一条规则、只练放进句子），挑的那样占三分之二，掺三分之一像的：全是它，不看题也按得对。它的最多连着两三题，最后一题是掺的。
 *   句子掺最容易混的两种形（て 掺 た，能 掺 被），没练过的也掺：键上本来就摆着；规则掺同一种形里词尾一样、变法不一样的，再是键长得像的（む 掺 う、く，食べる 掺 帰る）。掺的那几题，要按的键不能还是它那个：不然掺了等于没掺（する 里掺 話す，都是して）。
 * 不管什么时候、练了多少，要一组就有一组：只有没有这种形、没有这条规则、没有句子的，才给空的。
 * 排法：同一个词不连着，同一条规则最多连着两题；头一回碰到的形、他自己挑的形，头两题一定是它；没见过的规则，先点词尾，后放进句子。
 * 放进句子的几个键，一题一个次序，对的那个在每一格轮着来：老在一处，不看题也按得对。点词尾的键不动，要的就是手熟。
 */
import type { FormBox } from '../store/forms';
import type { FormsData, Line, Of, Word } from './data';
import { line, look, tail, type Ask, type LineQ, type SayQ } from './ask';
import { bookOf, keyOf, type Row } from './book';
import { canSay, hitsOf, inOrder, linesOf, stateOf, useHits, type Hit, type State } from './grow';
import { best, rand } from './mix';
import { ALIKE, BASE, LINE, tailOf } from './tails';

/** 句子：平常几题，只有一种形有句子的时候几题，有老选错的形再加几题，少到几题就不等它歇够 */
const LINES = 5, ALONE = 4, MORE = 2, FEW = 4, REST = 4;
const SIZE = 20, OLD = 0.45, NEWS = 4, A_DAY = 3, AWAY = 14, STUCK = 4, LONG = 80, EACH = 2.5;
/** 不牢：最近几回、不到几成；少于几回的不算。走过去了的，每组至少给几道；正在学的至少留几道 */
const LAST = 12, FIRM = 0.8, HALF = 0.5, LEAST = 6, OWED = 4, ROOM = 5;
/** 答错了，隔几题再来一回（再错，就等明天）；一条规则、一种形的句子，一组里最多加几回，一组一共加几回 */
const GAP = 3, RETRY = 2, RETRIES = 6;
const SAY = 10;

/** 答成什么样 */
interface Mark { hits: Hit[]; state: State; /** 最近两回里有错 */ shaky: boolean; /** 老错：最近六回错了一半 */ weak: boolean; /** 不稳：最近十二回错了四回。碰巧连对五回也算熟了，可还得常来 */ loose: boolean; /** 几天没来了 */ since: number; today: number }
/** 一条规则，只看点词尾 */
interface Stat extends Mark { row: Row }
/** 一句，和它的词归哪条规则 */
interface Said { line: Line; row: Row }
/** 一种形。use：放进句子的，没有句子的是 null */
interface Stage { id: string; rows: Stat[]; use: Mark | null; lines: Said[]; /** 练过：点过它的词尾。句子不算，可能是掺进来的、错点成的 */ open: boolean; /** 今天才开的 */ fresh: boolean; /** 练过几天 */ days: number; count: number; /** 一回都没错 */ clean: boolean; /** 最近十二回点词尾，几成对。点得太少还看不出的，当全对 */ rate: number }
const markOf = (hits: Hit[], day: number): Mark => ({ hits, state: stateOf(hits), shaky: hits.slice(-2).some((h) => !h.ok), weak: hits.length > 0 && hits.slice(-6).filter((h) => !h.ok).length * 2 >= Math.min(6, hits.length), loose: hits.slice(-12).filter((h) => !h.ok).length > 3, since: hits.length ? day - hits[hits.length - 1].day : Infinity, today: hits.filter((h) => h.day === day).length });
const rateOf = (hits: Hit[]) => { const xs = inOrder(hits).slice(-LAST); return xs.length < LEAST ? 1 : xs.filter((h) => h.ok).length / xs.length; }, soft = (s: Stage) => s.rate < FIRM;
const statOf = (box: FormBox, row: Row, day: number): Stat => ({ row, ...markOf(hitsOf(box, row, day), day) });
function stageOf(box: FormBox, id: string, rows: Row[], day: number): Stage {
  const stats = rows.map((r) => statOf(box, r, day)), lines = linesOf(rows), use = lines.length ? markOf(useHits(box, rows, day), day) : null, tails = stats.flatMap((x) => x.hits), hits = [...tails, ...(use?.hits ?? [])];
  return { id, rows: stats, use, lines, open: tails.length > 0, fresh: tails.length > 0 && tails.every((h) => h.day === day), days: new Set(tails.map((h) => h.day)).size, count: hits.length, clean: hits.every((h) => h.ok), rate: rateOf(rows.flatMap((x) => hitsOf(box, x, day))) };
}
const stages = (data: FormsData, box: FormBox, of: Of, day: number): Stage[] => bookOf(data).forms.filter((f) => f.form.of === of).map(({ form, rows }) => stageOf(box, form.id, rows, day));
const untried = (s: Stage) => s.rows.filter((r) => r.state === 'new');
/** 可以往下走了 */
function ready(s: Stage): boolean {
  const all = [...s.rows, ...(s.use ? [s.use] : [])], bad = all.filter((x) => x.weak).length;
  if (untried(s).length || s.rate < HALF) return false; if (s.days >= STUCK || s.count >= LONG) return true;
  return !soft(s) && s.rows.every((r) => r.hits.length >= (r.row.words.length > 1 ? 2 : 1)) && s.rows.reduce((n, r) => n + r.hits.length, 0) >= s.rows.length * EACH && (s.days > 1 || s.count >= SIZE || (s.rows[0].row.form.tier === 'base' && s.clean)) && bad <= Math.max(1, Math.floor(all.length / 4));
}
/** 正在学的是哪种形。没有（都走过了、今天开够了、隔了好久才回来）就全是练过的 */
function current(ss: Stage[]): Stage | null {
  // 只练过放进句子的，一条规则都没点过：没有旧的可混，从头来
  if (!ss.some((s) => s.rows.some((r) => r.state !== 'new'))) return ss[0] ?? null;
  const since = Math.min(...ss.flatMap((s) => [...s.rows, ...(s.use ? [s.use] : [])].map((x) => x.since))); if (since >= AWAY && since < Infinity) return null;
  const s = ss.find((x, i) => untried(x).length || (!ready(x) && !ss.slice(i + 1).some((y) => y.open)));
  return !s || (!s.open && ss.filter((x) => x.fresh && x.id !== 'type').length >= A_DAY) ? null : s;
}
/** 「接着练」接的是哪种形，按钮上写它。first：头一回碰到。null：都是练过的，混着来 */
export function next(data: FormsData, box: FormBox, of: Of, day: number): { form: string; first: boolean } | null { const s = current(stages(data, box, of, day)); return s && { form: s.id, first: !s.open }; }

/* ---------- 点词尾：挑规则 ---------- */
interface Slot { stat: Stat; q?: Ask; /** 掺的：词尾跟这几个一样的词先来 */ near?: Set<string>; /** 掺的：要按这个键的词不要 */ not?: string; /** 掺进来的 */ mix?: boolean; /** 再来的：先找这个词尾的词。一条规则管好几个词尾、各变各的（書く 错了，再来个 ある，练不到 く → き） */ end?: string }
/** 一条规则一组里最多几回：只有一个词的（行く），头一回两题，以后一题；老错的三题，别一组都是它 */
const most = (s: Stat, cap: number) => Math.min(cap, s.row.words.length > 1 ? s.row.words.length * 2 : s.state === 'new' ? 2 : 1);
const mild = (cap: number) => (s: Stat) => (s.weak ? Math.min(3, cap) : cap);
/** 挑到 n 回：分最高的先来，来一回减一截。had：已经挑了的，接着往下挑 */
function fill(pool: Stat[], n: number, cap: (s: Stat) => number, step: number, score: (s: Stat, i: number) => number, r: () => number, had: Slot[] = []): Slot[] {
  const out = [...had], at = new Map(pool.map((s, i) => [s, score(s, i) + r() * 3])), times = (s: Stat) => out.filter((x) => x.stat === s).length;
  while (out.length < n) { const s = best(pool.filter((x) => times(x) < most(x, cap(x))), (x) => at.get(x)! - step * times(x)); if (!s) break; out.push({ stat: s }); }
  return out;
}
/** 正在学的形：没见过的先来，照讲解那张表的先后；老错的、没熟的、熟了的。点得少的往前站，几条规则一起走到头 */
const forNow = (s: Stat, i: number) => (s.state === 'new' ? 50 - i : s.shaky ? 45 : s.state === 'on' ? 36 : 12) - 3 * s.today - 2 * Math.min(5, s.hits.length);
/** 以前的：老错的、没熟的、不稳的、好久没来的 */
const late = (x: Mark) => (x.shaky ? 40 : x.loose ? 25 : 0) + (x.state === 'done' ? 0 : 10) + Math.min(30, x.since) - 6 * x.today;
const isType = (s: Stat) => s.row.form.id === 'type', forOld = (s: Stat) => late(s) - (isType(s) ? 8 : 0);
/** 几条规则都只有同一个词的（いい 的四条，行く 的两条），以前的里头一组只出一条 */
const lone = (xs: Stat[]) => { const had = new Set<string>(); return [...xs].sort((a, b) => forOld(b) - forOld(a)).filter(({ row: { words } }) => words.length > 1 || (!had.has(words[0].id) && had.add(words[0].id))); };
/** 一组最多放几条没见过的 */
const few = (rows: Stat[], n: number) => { let k = 0; return rows.filter((s) => s.state !== 'new' || k++ < n); };

/* ---------- 点词尾：挑词 ---------- */
const bump = (used: Map<string, number>, k: string, n = 1) => used.set(k, (used.get(k) ?? 0) + n);
/** 每个空填上词。放开的只有最常用的几个，练过一个多放一个；熟了全放开。used：这一组里用过的词、这条规则用过的词尾，几回 */
function dress(slots: Slot[], day: number, used: Map<string, number>, r: () => number): void {
  for (const s of slots) {
    const { row, hits, state } = s.stat, all = state === 'done', room = 4 + new Set(hits.map((h) => h.word)).size, end = (w: Word) => `${row.form.id}:${row.rule.id}:${w.kana.slice(-1)}`;
    const w = best(s.not ? row.words.filter((x) => tailOf(x, row.form.id) !== s.not) : row.words, (x, i) => {
      const mine = hits.filter((h) => h.word === x.id), last = mine[mine.length - 1];
      return (!last ? (all ? 20 : 5) : Math.min(10, day - last.day) + (last.ok ? 0 : 2)) - (all ? 0.02 : 0.3) * i - (all || i < room ? 0 : 15) - 12 * mine.filter((h) => h.day === day).length - 40 * (used.get(x.id) ?? 0) - 6 * (used.get(end(x)) ?? 0) + (s.near?.has(x.kana.slice(-1)) ? 20 : 0) + (s.end === x.kana.slice(-1) ? 90 : 0) + r() * 0.5;
    })!;
    s.q = tail(row, w); bump(used, w.id); bump(used, end(w));
  }
}

/* ---------- 放进句子：挑形，再挑一句 ---------- */
/** 这一句隔了几天没出（学习记录只记到词和形） */
const idle = (s: Stage, l: Line, day: number) => Math.min(99, ...(s.use?.hits ?? []).filter((h) => h.word === l.word).map((h) => day - h.day));
/** 一种形里挑一句：没出过的、好久没出的、上回选错的先来；当天出过的，出得少的先来。ok：哪些规则的词能用（没见过的规则，先点过词尾才放进句子） */
function pickLine(s: Stage, day: number, rest: number, used: Map<string, number>, lined: Set<string>, r: () => number, ok: (x: Said) => boolean = () => true) {
  return best(s.lines.filter((x) => !lined.has(x.line.id) && ok(x) && idle(s, x.line, day) >= rest), ({ line: l, row }) => {
    const mine = s.use!.hits.filter((h) => h.word === l.word), i = row.words.findIndex((w) => w.id === l.word);
    return (mine.length ? Math.min(10, idle(s, l, day)) + (mine[mine.length - 1].ok ? 0 : 2) : 12) - 12 * mine.filter((h) => h.day === day).length - 0.2 * i - 40 * (used.get(l.word) ?? 0) + r() * 3;
  });
}
const lineSlot = (s: Stage, x: Said): Slot => ({ stat: s.rows.find((y) => y.row === x.row)!, q: line(x.row, x.line, x.row.words.find((w) => w.id === x.line.word)!) });
/** 挑 n 句。now：正在学的那种，占大头 */
function sentences(from: Stage[], now: Stage | undefined, n: number, met: Set<Row>, day: number, used: Map<string, number>, r: () => number): Slot[] {
  const out: Slot[] = [], lined = new Set<string>(), times = new Map<Stage, number>(), pool = from.filter((s) => s.use), at = new Map(pool.map((s) => [s, (s === now ? (s.use!.state === 'done' ? 30 : 60) : late(s.use!)) + r() * 3]));
  const ok = (x: Said) => met.has(x.row), get = (s: Stage, rest: number) => pickLine(s, day, rest, used, lined, r, ok);
  while (out.length < n) {
    const can = (s: Stage) => get(s, REST) ?? (s.use!.weak || out.length < FEW ? get(s, 1) : undefined) ?? (out.length < FEW ? get(s, 0) : undefined), s = best(pool.filter(can), (x) => at.get(x)! - (x === now || x.use!.shaky ? 12 : 30) * (times.get(x) ?? 0)); if (!s) break;
    const x = can(s)!; lined.add(x.line.id); bump(used, x.line.word); times.set(s, (times.get(s) ?? 0) + 1); out.push(lineSlot(s, x));
  }
  return out;
}
/** 掺得进来的一句：键上也有他挑的那种形，而且放进去是错的。一样的字（食べられる）、也说得通的，掺了看不出他会不会 */
const foil = (one: Stage) => ({ line: l, row }: Said): boolean => { const w = row.words.find((x) => x.id === l.word)!, s = w.shapes[one.id]; return !!s && s.ja !== w.shapes[l.form]?.ja && !l.also?.includes(one.id); };
/** 跟它最容易混的两种形，没练过的也算。最像的没有合适的句子，才找同一排键里别的 */
function kinOf(one: Stage, ss: Stage[]): Stage[] { const set = LINE[one.rows[0].row.form.of].map((x) => x.flat()).find((x) => x.includes(one.id)) ?? [], ids = [...(ALIKE[one.id] ?? []), ...set]; return ids.filter((id, i) => id !== one.id && ids.indexOf(id) === i).flatMap((id) => ss.find((s) => s.id === id) ?? []).filter((s) => s.lines.some(foil(one))).slice(0, 2); }
/** 他自己挑了这种形：挑 n 句，它占三分之二，掺容易混的。有多少句出多少句，当天都出过了就再来一遍。ok：这种形里哪些句子能用 */
function drill(one: Stage, kin: Stage[], n: number, day: number, used: Map<string, number>, r: () => number, ok: (x: Said) => boolean = () => true): Slot[] {
  const lined = new Set<string>(), take = (s: Stage, ok?: (x: Said) => boolean): Slot[] => { for (const rest of [REST, 1, 0]) { const x = pickLine(s, day, rest, used, lined, r, ok); if (x) { lined.add(x.line.id); bump(used, x.line.word); return [lineSlot(s, x)]; } } return []; };
  const own = Array.from({ length: kin.length ? Math.ceil((n * 2) / 3) : n }, () => take(one, ok)).flat();
  return [...own, ...Array.from({ length: kin.length ? Math.min(n - own.length, Math.floor(own.length / 2)) : 0 }, (_, i) => { const a = take(kin[i % kin.length], foil(one)); return (a.length ? a : take(kin[(i + 1) % kin.length], foil(one))).map((s) => ({ ...s, mix: true })); }).flat()];
}

/* ---------- 排先后 ---------- */
/** 排到没有同一个词挨着为止，试几回还不行，用最好的那回 */
function arrange(slots: Slot[], r: () => number, first?: string, then?: string): Ask[] {
  const close = (qs: Ask[]) => qs.filter((q, i) => i && q.word.id === qs[i - 1].word.id).length; let top = once(slots, r, first, then);
  for (let i = 0; i < 9 && close(top); i++) { const x = once(slots, r, first, then); if (close(x) < close(top)) top = x; }
  return top;
}
/**
 * 他自己挑了一样练的：哪几题轮到掺的（true）。它的最多连着两三题，头一段最长，最后一题是掺的：不然老按一个键，也能连着对五回。
 * 几题一掺不固定，不然数着数就行。不是自己挑的、只掺了一句的，空的，不管
 */
function turnsOf(slots: Slot[], r: () => number): boolean[] {
  const m = slots.filter((s) => s.mix).length; let left = slots.length - m; if (m * 4 < slots.length) return []; const most = left > m * 2 ? 3 : 2;
  const runs = Array.from({ length: m }, () => 0); for (let i = 0; i < m && left; i++, left--) runs[i]++; for (let t = 0; left && t < 999; t++) { const i = Math.floor(r() * m); if (runs[i] < most || t > 500) { runs[i]++; left--; } }
  const order = runs.map((n) => ({ n, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.n), i = order.indexOf(Math.max(...order)); [order[0], order[i]] = [order[i], order[0]];
  return order.flatMap((n) => [...Array<boolean>(n).fill(false), true]);
}
/** first：头两题要是这种形（刚看完它的讲解，或者他挑的就是它）。then：第二种新的形，过了三分之一再上 */
function once(slots: Slot[], r: () => number, first?: string, then?: string): Ask[] {
  const turns = turnsOf(slots, r), rest = [...slots], out: Slot[] = [], rule = (s: Slot) => s.stat.row, word = (s: Slot) => s.q!.word.id, met = new Set<Row>();
  while (rest.length) {
    const n = out.length, prev = out[n - 1], count = new Map<unknown, number>(); for (const s of rest) for (const k of [rule(s), word(s)]) count.set(k, (count.get(k) ?? 0) + 1);
    const near = out.slice(-3).map(word), run = n > 1 && rule(prev) === rule(out[n - 2]);
    const s = best(rest, (x) => {
      const said = x.q!.k === 'line'; let c = r() * 3 + 2 * count.get(rule(x))! + 3 * count.get(word(x))!;
      if (prev && word(prev) === word(x)) c -= 1000; else if (near.includes(word(x))) c -= 20;
      if (prev && rule(prev) === rule(x)) c -= run ? 500 : 12;
      if (said && x.stat.state === 'new' && !met.has(rule(x))) c -= 200;
      if (said && out.slice(-2).filter((y) => y.q!.k === 'line').length > 1) c -= 15;
      // 同一种形的句子连着出，第二句不用想
      if (said && out.slice(-4).some((y) => y.q!.k === 'line' && y.q!.form === x.q!.form)) c -= 4;
      if (first && n < 2 && x.q!.form !== first) c -= 2000;
      if (turns.length && !!x.mix !== turns[n]) c -= 700;
      if (then && n * 3 < slots.length && x.q!.form === then) c -= 300;
      return c;
    })!;
    rest.splice(rest.indexOf(s), 1); out.push(s); met.add(rule(s));
  }
  return out.map((s) => s.q!);
}
/** 每种形头一回碰到的那一题，记上「先看讲解」 */
function teach(qs: Ask[], box: FormBox, open: (form: string) => boolean): Ask[] { const had = new Set<string>(); return qs.map((q) => { if (had.has(q.form)) return q; had.add(q.form); return Object.hasOwn(box.seen, q.form) || open(q.form) ? q : { ...q, teach: true }; }); }

/** 一题的几个键换个次序，三个一行，对的那个放在 cost 最小的那一格 */
function deal(q: LineQ, r: () => number, cost: (at: number) => number): { q: LineQ; at: number } {
  const all = q.keys.flat(), rest = all.filter((k) => k.key !== q.key).map((k) => ({ k, n: r() })).sort((a, b) => a.n - b.n).map((x) => x.k), at = best(all.map((_, i) => i), (i) => r() - cost(i))!, keys = [...rest.slice(0, at), all.find((k) => k.key === q.key)!, ...rest.slice(at)];
  return { q: { ...q, keys: Array.from({ length: Math.ceil(keys.length / 3) }, (_, i) => keys.slice(i * 3, i * 3 + 3)) }, at };
}
/** 一组里的句子：对的那个用得少的格子先来，不跟上一句同一格 */
function shuffle(qs: Ask[], r: () => number): Ask[] { const n: number[] = []; let last = -1; return qs.map((q) => { if (q.k !== 'line') return q; const x = deal(q, r, (i) => 2 * (n[i] ?? 0) + (i === last ? 9 : 0)); n[x.at] = (n[x.at] ?? 0) + 1; last = x.at; return x.q; }); }

/* ---------- 一组 ---------- */
export interface Want { of: Of; seed: string; /** 只练这一种形 */ form?: string; /** 只练这一条规则（te.mu），只点词尾；写 'use' 是只练「用对」，只出句子。要带着 form */ rule?: string; size?: number }
/** 出一组。不一定正好二十题：只有一个词的规则（行く）凑不出二十题，掺几条同一种形的，短一点 */
export function group(data: FormsData, box: FormBox, day: number, o: Want): Ask[] {
  const r = rand(o.seed), ss = stages(data, box, o.of, day), size = o.size ?? SIZE, used = new Map<string, number>(), open = ss.filter((s) => s.open), one = o.form ? ss.find((s) => s.id === o.form) : undefined;
  const end = (slots: Slot[], first?: string, then?: string) => teach(shuffle(arrange(slots, r, first, then), r), box, (f) => open.some((s) => s.id === f));
  /** 他自己挑的一种形：掺的别的形不放讲解，键上本来就摆着 */
  const only = (slots: Slot[], id: string) => end(slots, id).map((q) => { if (q.form === id || !q.teach) return q; const { teach: _, ...x } = q; return x; });
  /** 先挑规则，再挑句子，句子不够的拿点词尾补上，最后才填词：句子的词没得换，让它先挑 */
  const both = (tails: Slot[], say: (met: Set<Row>) => Slot[], pad: (n: number, had: Slot[]) => Slot[], first?: string, then?: string) => {
    const lines = say(new Set([...ss.flatMap((s) => s.rows.filter((x) => x.state !== 'new').map((x) => x.row)), ...tails.map((t) => t.stat.row)])), all = pad(size - lines.length, tails);
    dress(all, day, used, r); return o.form ? only([...all, ...lines], o.form) : end([...all, ...lines], first, then);
  };
  /** 句子出几题 */
  const many = (from: Stage[]) => { const xs = from.filter((s) => s.use); return !xs.length ? 0 : xs.length < 2 ? ALONE : LINES + (xs.some((s) => s.use!.weak) ? MORE : 0); };

  if (o.form) {
    if (!one) return []; const kin = one.use ? kinOf(one, ss) : [];
    if (o.rule === 'use') return only(drill(one, kin, size, day, used, r), one.id);
    if (!o.rule) { const pool = few(one.rows, size / 3), n = many([one, ...kin]); return both(fill(pool, size - n, () => 5, 14, forNow, r), (met) => drill(one, kin, n, day, used, r, (x) => met.has(x.row)), (m, had) => fill(pool, m, () => 7, 14, forNow, r, had), one.id); }
    const stat = one.rows.find((x) => x.row.rule.id === o.rule); if (!stat) return [];
    const near = (k: number) => new Set(stat.row.words.map((w) => w.kana.slice(-k))), ends = near(1), twos = near(2), key = (x: Stat) => tailOf(x.row.words[0], one.id)!, like = (a: string, b: string) => a.length === b.length && a.normalize('NFD').replace(/\u3099/g, '').slice(-1) === b.normalize('NFD').replace(/\u3099/g, '').slice(-1);
    const alike = (x: Stat) => (x.row.words.some((w) => ends.has(w.kana.slice(-1))) ? 30 : 0) + (x.row.words.some((w) => twos.has(w.kana.slice(-2))) ? 10 : 0) + (like(key(x), key(stat)) ? 10 : 0) + Math.min(12, x.row.words.length) / 4;
    const n = Math.min(Math.round((size * 2) / 3), Math.max(3, stat.row.words.length * 2)), own = Array.from({ length: n }, (): Slot => ({ stat })); dress(own, day, used, r);
    // 它按得最多的那个键
    const often = new Map<string, number>(); for (const s of own) bump(often, s.q!.key); const not = [...often].sort((a, b) => b[1] - a[1])[0][0];
    const others = one.rows.filter((x) => x !== stat && x.row.words.some((w) => tailOf(w, one.id) !== not)), want = Math.min(size - n, Math.max(5, Math.round(n / 2))), mixed = fill(others, want, () => want, 10, alike, r, fill(others, want, () => 4, 10, alike, r));
    const more = mixed.map((x): Slot => ({ ...x, near: ends, not, mix: true })); dress(more, day, used, r); const qs = end([...own, ...more], one.id), keys = [not, ...[...often.keys()].filter((k) => k !== not)], mine = (q: Ask) => q.rule.id === o.rule;
    // 掺的题按了它的键，记在刚出过的那个词上
    return qs.map((q, i) => (mine(q) ? q : { ...q, trap: { keys, id: (qs.slice(0, i).reverse().find(mine) ?? qs.find(mine))!.id } }));
  }

  const now = current(ss), old = lone(ss.filter((s) => s !== now).flatMap((s) => s.rows).filter((x) => x.state !== 'new'));
  /** 走过去了、可是不牢的，先把该给的几道给上。好几种都不牢、不够分的，平着分 */
  const owe = (most: number) => { const xs = ss.filter((s) => s !== now && s.id !== 'type' && soft(s)).sort((a, b) => a.rate - b.rate), each = Math.min(OWED, Math.max(1, Math.floor(most / Math.max(1, xs.length)))); return xs.reduce<Slot[]>((had, s) => fill(old.filter((x) => s.rows.includes(x)), Math.min(most, had.length + each), () => 2, 60, forOld, r, had), []); };
  if (!now) { const n = many(open); return both(fill(old, size - n, mild(4), 40, forOld, r, owe(size - n)), (met) => sentences(open, undefined, n, met, day, used, r), (m, had) => fill(old, m, () => 6, 20, forOld, r, had)); }
  const after = ss[ss.indexOf(now) + 1], two = !old.length && !now.open && untried(now).length <= NEWS + 1 && after && !after.open ? after : undefined, from = [...open.filter((s) => s !== now), now, ...(two ? [two] : [])], n = many(from), room = size - n;
  // 一条一题，错着的才来第二题：以前的只有三条规则的时候，别拿它们凑数，都给正在学的。分三类的另挑
  const kinds = old.filter(isType), rest = old.filter((x) => !isType(x)), type = fill(kinds, rest.length && !ss.some((s) => s.id === 'type' && soft(s)) ? 1 : 2, () => 1, 0, forOld, r), owed = owe(room - type.length - ROOM), back = [...type, ...fill(rest, Math.max(owed.length, Math.round(room * OLD) - 1), (x) => (x.shaky ? 2 : 1), 60, forOld, r, owed)], mine = few(now.rows, old.length ? NEWS : NEWS + 1);
  const a = two ? fill(mine, Math.round(room / 2), () => 4, 14, forNow, r) : fill(mine, room - back.length, mild(5), 14, forNow, r), b = two ? fill(few(two.rows, NEWS), room - a.length, () => 5, 14, forNow, r) : [];
  // 规则少的、条条都老错的、句子不够的，凑不满：放宽了再挑
  const wide = two ? few(two.rows, NEWS) : mine;
  return both([...back, ...a, ...b], (met) => sentences(from, two ?? now, n, met, day, used, r), (m, had) => fill(wide, m, (x) => (x.weak ? 4 : 7), 14, forNow, r, had), now.open ? undefined : now.id, two?.id);
}
/** 第 at 题答错了，隔三题再来一回：点词尾的，同一条规则换个词；句子的，同一种形换一句，这一组里都有了（往上的形、形容词只有十来句），就还是这一句。给回新的一组（长一题）；这一题就是再来的、加够了，原样给回 */
export function again(data: FormsData, box: FormBox, day: number, qs: readonly Ask[], at: number, seed: string): Ask[] {
  const q = qs[at], row = bookOf(data).row.get(q?.id ?? ''), re = qs.filter((x) => x.re), same = (x: Ask) => x.k === q.k && x.form === q.form && (x.k === 'line' || x.rule.id === q.rule.id);
  if (!row || q.re || re.length >= RETRIES || re.filter(same).length >= RETRY) return [...qs];
  const r = rand(seed), to = Math.min(qs.length, at + 1 + GAP), used = new Map<string, number>(); for (const x of qs) bump(used, x.word.id);
  // 挨着的两题、刚错的这个，尽量别再是它
  for (const x of [qs[to - 1], qs[to], q]) if (x) bump(used, x.word.id, 5);
  const each = q.rule.ends.length > 1 && q.rule.ends.length === q.rule.to.length;
  let slot: Slot = { stat: statOf(box, row, day), ...(q.trap ? { not: q.trap.keys[0] } : {}), ...(each ? { end: q.word.kana.slice(-1) } : {}) };
  if (q.k === 'tail') dress([slot], day, used, r);
  else { const s = stageOf(box, q.form, bookOf(data).forms.find((f) => f.form.id === q.form)!.rows, day), had = new Set(qs.flatMap((y) => (y.k === 'line' ? [y.line.id] : []))), x = pickLine(s, day, 1, used, had, r) ?? pickLine(s, day, 0, used, had, r) ?? (to > at + 1 ? s.lines.find((y) => y.line.id === q.line.id) : undefined); if (!x) return [...qs]; slot = lineSlot(s, x); const was = q.keys.flat().findIndex((k) => k.key === q.key); slot.q = deal(slot.q as LineQ, r, (i) => (i === was ? 9 : 0)).q; }
  return [...qs.slice(0, to), { ...slot.q!, re: true, ...(q.trap ? { trap: q.trap } : {}) }, ...qs.slice(to)];
}

/** 看中文，一口气说：十个词，每个词基本的几种形。几种形还没都练过的，给空的。练得多的词先来，说过的往后让 */
export function says(data: FormsData, box: FormBox, day: number, o: { of?: Of; seed: string; size?: number }): SayQ[] {
  const of = o.of ?? 'verb', r = rand(o.seed), forms = BASE[of]; if (!canSay(box, of)) return [];
  const at = (w: Word, f: string) => (f === 'dic' ? w.shapes.dic ?? w : w.shapes[f]), xs = data.words.filter((w) => w.of === of && forms.every((f) => at(w, f))).map((w, i) => {
    const ts = forms.flatMap((f) => (Object.hasOwn(box.tries, keyOf(w.id, f)) ? box.tries[keyOf(w.id, f)] : [])), spoke = ts.filter((t) => t.k === 'say'), last = Math.max(...spoke.map((t) => t.day));
    return { w, at: (spoke.length ? Math.min(30, day - last) - 20 : 15) + Math.min(5, ts.length - spoke.length) * 2 - 0.1 * i + r() };
  });
  return xs.sort((a, b) => b.at - a.at).slice(0, o.size ?? SAY).map(({ w }) => ({ k: 'say', word: w, shapes: forms.map((f) => ({ id: keyOf(w.id, f), form: f, ...look(at(w, f)!) })) }));
}
