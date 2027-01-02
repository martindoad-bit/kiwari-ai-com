// 【系统：变形】这一组出什么。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 「接着练」，一组二十题：
 *   十二题是正在学的那种形，一组最多放五条没见过的规则，每条两三回；八题是以前的，错的、没熟的、好久没来的在前。
 *   头一回来：没有以前的，就先分三类，再开一种形。
 *   一种形每条规则都答过三回（只有一个词的两回），练过两天（一天里连着练的，二十题；基本的几种一回都没错，当天就行），老错的不多，就往下走。再往上的六种长得像，慢一点，别一天一种。老错的那条不拦路，跟着掺在后头的组里，先点词尾，答错了再加。
 *   只有一个词的规则（行く、ある），头一回两题，以后一组一题。分三类只是认，往后一组最多两题。
 *   怎么都不顺的，练过四天也往下走：一直停在一种形上，比带着不熟的往下走更没意思。
 *   一天最多开三种新的形（分三类不算）。开够了，这一组就全是练过的。
 *   隔了两个星期以上才回来：这一组不开新的，先把以前的过一遍。
 * 词：从最常用的几个开始，练过几个，就往后放几个；一条规则熟了，专挑没练过的、少见的。今天出过的、这一组有了的，往后让；同一条规则，词尾也换着来。
 * 句子：占三分之一左右。出过的一句歇四天再出；歇够了的不到五句，昨天以前的也拿来，当天出过的不再出。
 * 排法：同一个词不连着，同一条规则最多连着两题；没见过的规则，先点词尾，后放进句子。
 */
import type { FormBox } from '../store/forms';
import type { FormsData, Line, Of, Word } from './data';
import { canLine, line, tail, type Ask, type SayQ } from './ask';
import { bookOf, keyOf, type Row } from './book';
import { canSay, hitsOf, stateOf, type Hit, type State } from './grow';
import { best, rand } from './mix';
import { BASE } from './tails';

const SIZE = 20, OLD = 8, NEWS = 5, A_DAY = 3, AWAY = 14, STUCK = 4, LINES = 0.35, FEW = 5, REST = 4;
/** 答错了，隔几题再来一回（再错，就等明天）；一条规则一组里最多加几回，一组一共加几回 */
const GAP = 3, RETRY = 2, RETRIES = 6;
const SAY = 10;

/** 一条规则，和他答成什么样 */
interface Stat { row: Row; hits: Hit[]; state: State; /** 最近两回里有错 */ shaky: boolean; /** 老错：最近六回错了一半 */ weak: boolean; /** 几天没来了 */ since: number; today: number }
interface Stage { id: string; rows: Stat[]; /** 练过 */ open: boolean; /** 今天才开的 */ fresh: boolean }
const statOf = (box: FormBox, row: Row, day: number): Stat => { const hits = hitsOf(box, row, day); return { row, hits, state: stateOf(hits), shaky: hits.slice(-2).some((h) => !h.ok), weak: hits.slice(-6).filter((h) => !h.ok).length * 2 >= Math.min(6, hits.length) && hits.length > 0, since: hits.length ? day - hits[hits.length - 1].day : Infinity, today: hits.filter((h) => h.day === day).length }; };
const stages = (data: FormsData, box: FormBox, of: Of, day: number): Stage[] => bookOf(data).forms.filter((f) => f.form.of === of).map(({ form, rows }) => { const xs = rows.map((r) => statOf(box, r, day)), hits = xs.flatMap((x) => x.hits); return { id: form.id, rows: xs, open: hits.length > 0, fresh: hits.length > 0 && hits.every((h) => h.day === day) }; });
const untried = (s: Stage) => s.rows.filter((r) => r.state === 'new');
/** 可以往下走了 */
function ready(s: Stage): boolean {
  const hits = s.rows.flatMap((r) => r.hits), days = new Set(hits.map((h) => h.day)).size, bad = s.rows.filter((r) => r.weak).length;
  if (untried(s).length) return false; if (days >= STUCK) return true;
  return s.rows.every((r) => r.hits.length >= (r.row.words.length > 1 ? 3 : 2)) && (days > 1 || hits.length >= SIZE || (s.rows[0].row.form.tier === 'base' && hits.every((h) => h.ok))) && bad <= Math.max(1, Math.floor(s.rows.length / 4));
}
/** 正在学的是哪种形。没有（都走过了、今天开够了、隔了好久才回来）就全是练过的 */
function current(ss: Stage[]): Stage | null {
  const since = Math.min(...ss.flatMap((s) => s.rows.map((r) => r.since))); if (since >= AWAY && since < Infinity) return null;
  const s = ss.find((x, i) => untried(x).length || (!ready(x) && !ss.slice(i + 1).some((y) => y.open)));
  return !s || (!s.open && ss.filter((x) => x.fresh && x.id !== 'type').length >= A_DAY) ? null : s;
}
/** 「接着练」接的是哪种形，按钮上写它。first：头一回碰到。null：都是练过的，混着来 */
export function next(data: FormsData, box: FormBox, of: Of, day: number): { form: string; first: boolean } | null { const s = current(stages(data, box, of, day)); return s && { form: s.id, first: !s.open }; }

/* ---------- 挑规则 ---------- */
interface Slot { stat: Stat; /** 这一组里，这条规则的第几回 */ nth: number; k: 'tail' | 'line'; word?: Word; q?: Ask }
const linesOf = (r: Row) => r.lines.filter((l) => r.words.some((w) => w.id === l.word && canLine(w, l)));
/** 这一句隔了几天没出。一条规则只有两三句，天天出，背下来的就是那一句 */
const idle = (s: Stat, l: Line, day: number) => Math.min(99, ...s.hits.filter((h) => h.k === 'line' && h.word === l.word).map((h) => day - h.day));
const rested = (s: Stat, day: number, rest: number) => linesOf(s.row).filter((l) => idle(s, l, day) >= rest);
/** 一条规则一组里最多几回：只有一个词的（行く），头一回两题，以后一题；老错的两题，别一组都是它 */
const most = (s: Stat, cap: number) => Math.min(cap, s.row.words.length > 1 ? s.row.words.length * 2 : s.state === 'new' ? 2 : 1);
const mild = (cap: number) => (s: Stat) => (s.weak ? 2 : cap);
/** 挑到 n 回：分最高的先来，来一回减一截。had：已经挑了的，接着往下挑 */
function fill(pool: Stat[], n: number, cap: (s: Stat) => number, step: number, score: (s: Stat, i: number) => number, r: () => number, had: Slot[] = []): Slot[] {
  const out = [...had], at = new Map(pool.map((s, i) => [s, score(s, i) + r() * 3])), times = (s: Stat) => out.filter((x) => x.stat === s).length;
  while (out.length < n) { const s = best(pool.filter((x) => times(x) < most(x, cap(x))), (x) => at.get(x)! - step * times(x)); if (!s) break; out.push({ stat: s, nth: times(s), k: 'tail' }); }
  return out;
}
/** 正在学的形：没见过的先来，照讲解那张表的先后；老错的、没熟的、熟了的 */
const forNow = (s: Stat, i: number) => (s.state === 'new' ? 50 - i : s.shaky ? 45 : s.state === 'on' ? 30 : 12) - 3 * s.today;
/** 以前的：老错的、没熟的、好久没来的 */
const forOld = (s: Stat) => (s.shaky ? 40 : 0) + (s.state === 'done' ? 0 : 10) + Math.min(30, s.since) - 6 * s.today - (isType(s) ? 20 : 0);
const isType = (s: Stat) => s.row.form.id === 'type';
/** 一组最多放几条没见过的 */
const few = (rows: Stat[], n: number) => { let k = 0; return rows.filter((s) => s.state !== 'new' || k++ < n); };

/* ---------- 挑词 ---------- */
/** 一条规则里挑一个词。放开的只有最常用的几个，练过一个多放一个；熟了全放开。used：这一组里用过的词、这条规则用过的词尾，几回 */
function wordScore(stat: Stat, day: number, used: Map<string, number>, r: () => number) {
  const { words } = stat.row, all = stat.state === 'done', room = 4 + new Set(stat.hits.map((h) => h.word)).size, rank = new Map(words.map((w, i) => [w.id, i]));
  return (id: string) => {
    const i = rank.get(id) ?? 99, end = endOf(stat.row, id), mine = stat.hits.filter((h) => h.word === id), last = mine[mine.length - 1];
    return (!last ? (all ? 20 : 5) : Math.min(10, day - last.day) + (last.ok ? 0 : 2)) - (all ? 0.02 : 0.3) * i - (all || i < room ? 0 : 15) - 12 * mine.filter((h) => h.day === day).length - 40 * (used.get(id) ?? 0) - 6 * (used.get(end) ?? 0) + r() * 0.5;
  };
}
const endOf = (row: Row, id: string) => `${row.form.id}:${row.rule.id}:${row.words.find((w) => w.id === id)?.kana.slice(-1)}`, bump = (used: Map<string, number>, k: string, n = 1) => used.set(k, (used.get(k) ?? 0) + n);
/** 每个空填上词。lined：这一组里已经有的句子 */
function dress(slots: Slot[], day: number, used: Map<string, number>, r: () => number, lined = new Set<string>()): void {
  for (const s of slots) {
    const { row } = s.stat, score = wordScore(s.stat, day, used, r), by = (id: string) => row.words.find((w) => w.id === id)!;
    const l = s.k === 'line' ? best(rested(s.stat, day, 1).filter((x) => !lined.has(x.id)), (x) => score(x.word) - (idle(s.stat, x, day) < REST ? 20 : 0)) : undefined, w = l ? by(l.word) : best(row.words, (x) => score(x.id))!;
    if (l) lined.add(l.id); s.k = l ? 'line' : 'tail'; s.word = w; s.q = l ? line(row, l, w) : tail(row, w); bump(used, w.id); bump(used, endOf(row, w.id));
  }
}
/** 哪几回放进句子：这一组里第二回往后的先来，再是以前见过的。没见过的规则、老错的，头一回总是点词尾；词尾点得对、错在句子上的，才先放进句子 */
function toLines(slots: Slot[], day: number, r: () => number): void {
  const left = new Map<Row, number>(), use = (s: Stat) => s.shaky && s.hits.filter((h) => h.k === 'tail').slice(-1)[0]?.ok === true;
  const order = slots.filter((s) => s.nth || (s.stat.state !== 'new' && (!s.stat.shaky || use(s.stat)))).map((s) => ({ s, at: (!s.nth && use(s.stat) ? 0 : s.nth % 2 ? 1 : 2) + r() })).sort((a, b) => a.at - b.at);
  // 先用歇够了的；太少，昨天以前的也行，凑到五句
  for (const [n, rest] of [[Math.round(slots.length * LINES), REST], [FEW, 1]]) for (const { s } of order) {
    const ls = rested(s.stat, day, rest), took = left.get(s.stat.row) ?? 0; if (s.k === 'line' || took >= ls.length || slots.filter((x) => x.k === 'line').length >= n) continue;
    s.k = 'line'; left.set(s.stat.row, took + 1);
  }
}

/* ---------- 排先后 ---------- */
/** first：头一题要是这种形（刚看完它的讲解）。then：第二种新的形，过了三分之一再上 */
function arrange(slots: Slot[], r: () => number, first?: string, then?: string): Ask[] {
  const rest = [...slots], out: Slot[] = [], rule = (s: Slot) => s.stat.row, met = new Set<Row>();
  while (rest.length) {
    const n = out.length, prev = out[n - 1], count = new Map<unknown, number>(); for (const s of rest) { count.set(rule(s), (count.get(rule(s)) ?? 0) + 1); count.set(s.word!.id, (count.get(s.word!.id) ?? 0) + 1); }
    const near = out.slice(-3).map((s) => s.word!.id), run = n > 1 && rule(prev) === rule(out[n - 2]);
    const s = best(rest, (x) => {
      let c = r() * 3 + 2 * count.get(rule(x))! + 3 * count.get(x.word!.id)!;
      if (prev?.word!.id === x.word!.id) c -= 1000; else if (near.includes(x.word!.id)) c -= 20;
      if (prev && rule(prev) === rule(x)) c -= run ? 500 : 12;
      if (x.k === 'line' && x.stat.state === 'new' && !met.has(rule(x))) c -= 200;
      if (x.k === 'line' && out.slice(-2).filter((y) => y.k === 'line').length > 1) c -= 15;
      if (first && !n && x.stat.row.form.id !== first) c -= 2000;
      if (then && n * 3 < slots.length && x.stat.row.form.id === then) c -= 300;
      return c;
    })!;
    rest.splice(rest.indexOf(s), 1); out.push(s); met.add(rule(s));
  }
  return out.map((s) => s.q!);
}
/** 每种形头一回碰到的那一题，记上「先看讲解」 */
function teach(qs: Ask[], box: FormBox, open: (form: string) => boolean): Ask[] { const had = new Set<string>(); return qs.map((q) => { if (had.has(q.form)) return q; had.add(q.form); return Object.hasOwn(box.seen, q.form) || open(q.form) ? q : { ...q, teach: true }; }); }

/* ---------- 一组 ---------- */
export interface Want { of: Of; seed: string; /** 只练这一种形 */ form?: string; /** 只练这一条规则（te.mu）。要带着 form */ rule?: string; size?: number }
/** 出一组。不一定正好二十题：只有一个词的规则（行く）凑不出二十题，掺几条同一种形的，短一点 */
export function group(data: FormsData, box: FormBox, day: number, o: Want): Ask[] {
  const r = rand(o.seed), ss = stages(data, box, o.of, day), size = o.size ?? SIZE, open = (f: string) => !!ss.find((s) => s.id === f)?.open;
  let slots: Slot[] = [], first: string | undefined, then: string | undefined;
  if (o.form) {
    const s = ss.find((x) => x.id === o.form), one = o.rule ? s?.rows.find((x) => x.row.rule.id === o.rule) : undefined; if (!s || (o.rule && !one)) return [];
    if (one) {
      const n = Math.min(size, one.row.words.length * 2 + linesOf(one.row).length), own = Array.from({ length: n }, (_, nth): Slot => ({ stat: one, nth, k: 'tail' })), ends = new Set(one.row.words.map((w) => w.kana.slice(-1))), same = (x: Stat) => x.row.words.some((w) => ends.has(w.kana.slice(-1)));
      // 掺的：词尾一样、变法不一样的先来（行く 里掺 書く）
      slots = [...own, ...fill(s.rows.filter((x) => x !== one), Math.min(size - n, Math.max(5, Math.round(n * 0.7))), () => 3, 10, (x) => (same(x) ? 30 : 0), r)];
    } else slots = fill(few(s.rows, size / 3), size, () => 6, 14, forNow, r);
    first = s.id;
  } else {
    const now = current(ss), old = ss.filter((s) => s !== now).flatMap((s) => s.rows).filter((x) => x.state !== 'new');
    if (now) {
      // 老错的有好几条，一条先来一题；只有「分三类」可掺的，两题就够，剩下的给正在学的
      let types = 0; const back = fill(old, OLD, () => 2, 60, forOld, r).filter((x) => !isType(x.stat) || types++ < 2), room = size - back.length;
      const after = ss[ss.indexOf(now) + 1], two = !old.length && !now.open && untried(now).length <= NEWS && after && !after.open ? after : undefined;
      const a = two ? fill(few(now.rows, NEWS), Math.round(room * 0.45), () => 4, 18, forNow, r) : fill(few(now.rows, old.length ? NEWS : NEWS + 1), room, mild(5), 18, forNow, r), b = two ? fill(few(two.rows, NEWS - 1), room - a.length, () => 5, 18, forNow, r) : [];
      // 规则少的、条条都老错的，凑不满：放宽了再挑
      slots = [...back, ...b, ...(two ? a : fill(few(now.rows, NEWS + 1), room, (x) => (x.weak ? 4 : 7), 18, forNow, r, a))]; if (!now.open) first = now.id; then = two?.id;
    } else slots = fill(old, size, () => 6, 20, forOld, r, fill(old, size, mild(3), 40, forOld, r));
  }
  toLines(slots, day, r); dress(slots, day, new Map(), r);
  return teach(arrange(slots, r, first, then), box, open);
}
/** 第 at 题答错了：隔三题，同一条规则换个词再来一回。给回新的一组（长一题）；这一题就是再来的、这条规则加够了，原样给回 */
export function again(data: FormsData, box: FormBox, day: number, qs: readonly Ask[], at: number, seed: string): Ask[] {
  const q = qs[at], row = bookOf(data).row.get(q?.id ?? ''), re = qs.filter((x) => x.re); if (!row || q.re || re.length >= RETRIES || re.filter((x) => x.rule.id === q.rule.id && x.form === q.form).length >= RETRY) return [...qs];
  const r = rand(seed), to = Math.min(qs.length, at + 1 + GAP), used = new Map<string, number>(); for (const x of qs) bump(used, x.word.id);
  // 挨着的两题、刚错的这个，尽量别再是它
  for (const x of [qs[to - 1], qs[to], q]) if (x) bump(used, x.word.id, 5);
  const slot: Slot = { stat: statOf(box, row, day), nth: 1, k: q.k }; dress([slot], day, used, r, new Set(qs.flatMap((x) => (x.k === 'line' ? [x.line.id] : []))));
  return [...qs.slice(0, to), { ...slot.q!, re: true }, ...qs.slice(to)];
}

/** 看中文，一口气说：十个词，每个词基本的几种形。几种形还没都练过的，给空的。练得多的词先来，说过的往后让 */
export function says(data: FormsData, box: FormBox, day: number, o: { of?: Of; seed: string; size?: number }): SayQ[] {
  const of = o.of ?? 'verb', r = rand(o.seed), forms = BASE[of]; if (!canSay(box, of)) return [];
  const at = (w: Word, f: string) => (f === 'dic' ? w.shapes.dic ?? w : w.shapes[f]), xs = data.words.filter((w) => w.of === of && forms.every((f) => at(w, f))).map((w, i) => {
    const ts = forms.flatMap((f) => (Object.hasOwn(box.tries, keyOf(w.id, f)) ? box.tries[keyOf(w.id, f)] : [])), spoke = ts.filter((t) => t.k === 'say'), last = Math.max(...spoke.map((t) => t.day));
    return { w, at: (spoke.length ? Math.min(30, day - last) - 20 : 15) + Math.min(5, ts.length - spoke.length) * 2 - 0.1 * i + r() };
  });
  return xs.sort((a, b) => b.at - a.at).slice(0, o.size ?? SAY).map(({ w }) => ({ k: 'say', word: w, shapes: forms.map((f) => { const { ja, kana, recording } = at(w, f)!; return { id: keyOf(w.id, f), form: f, ja, kana, recording }; }) }));
}
