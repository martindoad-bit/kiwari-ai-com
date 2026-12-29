// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 口语「听后回答」：对方一句，他先出声答，再给示范和别的答法。一轮八句，都是同一档的，跨三四个地方；他听过的事优先，没听过的也出，所以每一句都带着场合（裁决 131）。
 * 有哪些组可出、各几档，在 reply-table.ts（规矩在 reply-steps.ts）。这里只管：这一轮去哪几件事里拿、先出哪几句、还能怎么答。
 * 记：answer(learn, key, { how: 'self', kind: 'say', ja: p.ja })，跟练说的是同一条，复习里不会来两遍。测试在 reply.test.ts。
 */
import { getUnit, LONGS, SCENES, SHELVES, UNITS, unitOf } from '../content';
import { heardClips } from '../engine';
import type { Step } from '../grade';
import type { Ask, Learn, Phrase, Unit } from '../types';
import { answersTo, isOpen, repliesOf, usualReplies } from './ask';
import { LOOSE } from './clash';
import { nearOf } from './kinds';
import { bare, shuffle } from './options';
import { lineAt, pairOf } from './pairs';
import { sayStep } from './reply-steps';
import { TABLE } from './reply-table';
import { dayOf, rankOf, sayKey, SIZE, spread, type Speak } from './walk';

export interface Reply extends Speak {
  /** 哪件事：1.1。名字用 UNITS[unit].name */
  unit: string;
  /** 对方那句，一定有录音 */
  them: Phrase;
  /** 对方那句是哪一句：问法「1.1-Q1/3」，对话里的「5.3-07/2」。按了「没听懂」记它 */
  from: string;
  /** 场合：对方开口之前就给他看。没听过的事，全靠它知道自己在哪儿、要干什么 */
  scene: string;
  /** 答不上来，先给他看的：要表达什么（示范那句的中文，不夹日文）。跟对方那句的中文分开摆 */
  hint: string;
  /** 示范以外，还可以这么答：零到三句，都不比这一档长。一句都没有的，是别的答法放在这儿接不上 */
  more: Phrase[];
}

/* ---------- 有哪几组 ---------- */
/** 他的一句答话，和几种引出它的问法。key 记在复习的哪一条；kin 同一问、同一段对话的算一样，不挨着出；clip 场合是哪段对话的 */
export interface Row { key: string; /** 答法的第几句，对话里的第几句 */ n: number; kin: string; clip: string; from: string[] }
const parsed = new Map<string, Row[]>();
/** 一件事里这一档的。不写哪一档，就是全部 */
export function rowsOf(unit: string, step?: Step): Row[] {
  const id = `${unit} ${step ?? ''}`, had = parsed.get(id); if (had) return had;
  const by = new Map<string, Row>(), add = (r: Row) => { const same = by.get(r.key); if (same) same.from.push(...r.from); else by.set(r.key, r); };
  for (const x of (TABLE[unit] ?? []).filter((_, i) => !step || i === step - 1).flatMap((xs) => xs.split(' ').filter(Boolean))) {
    const [what, list] = x.split(':'), ns = list.split(','), m = /^(Q\d+)r(\d+)@(.+)$/.exec(what), at = `${unit}-${m ? m[1] : what}`;
    if (m) add({ key: sayKey(`${at}/r`, Number(m[2])), n: Number(m[2]), kin: at, clip: `${unit}-${m[3]}`, from: ns.map((n) => `${at}/${n}`) });
    else for (const n of ns) add({ key: sayKey(at, Number(n) + 1), n: Number(n) + 1, kin: at, clip: at, from: [`${at}/${n}`] });
  }
  const out = [...by.values()]; parsed.set(id, out); return out;
}
/** 取出字和录音。turn：第几回来，几种问法轮着换。内容对不上（手机里是老的内容）的 null，不出 */
export function resolve(unit: Unit, row: Row, turn = 0, step?: Step, can = false): Reply | null {
  const from = row.from[turn % row.from.length], them = lineAt(unit, from), clip = unit.clips.find((c) => c.id === row.clip), ask = unit.asks.find((a) => a.id === row.kin);
  const p = ask ? repliesOf(ask).find((x) => x.i === row.n)?.p : clip?.lines[row.n]; if (!them || !p?.recording || !clip) return null;
  const fit = ask && FIT[`${ask.id}/${row.n}`], also = fit ? repliesOf(ask).flatMap((x) => (fit.includes(String(x.i)) ? [bare(x.p.ja)] : [])) : [];
  const more = also.length ? moreFor(unit, ask!, Number(from.split('/')[1]), p, (x) => also.includes(bare(x.ja)) && (!!x.recording || can) && (!step || sayStep(x) <= step)) : [];
  return { key: row.key, unit: unit.id, p, them, from, scene: clip.scene, at: clip.id, hint: p.zh, more };
}

/* ---------- 去哪几件事里拿 ---------- */
/** 说的在第几档。没定过的，照听的；都没定过的，从 2 档起 */
export const stepFor = (learn: Pick<Learn, 'prefs'>): Step => learn.prefs.sayGrade ?? learn.prefs.grade ?? 2;
/** 一轮去几件事里拿；其中听过的最多几件（留一件给没听过的）；同一个地方最多几件 */
const FROM = 4, HEARD = 3, SAME = 2;
/** 上次没说出来的那几件，最多先来几件：剩下的给没练过的 */
const MISSED = 2;
/** 听过的事，最近听的在前。长对话算它串着的那几件 */
const heardUnits = (learn: Learn): string[] => [...new Set(heardClips(learn).flatMap((id) => LONGS.find((l) => l.id === id)?.units ?? unitOf(id)))];
/** 每件事的答法，自己说过的，最近是哪天 */
function saidIn(learn: Learn): Map<string, number> {
  const by = new Map<string, number>();
  for (const [key, c] of Object.entries(learn.cards)) { const day = key.startsWith('m:') ? c.tried.filter((t) => t.how === 'self' && t.kind === 'say').at(-1)?.day : undefined, u = unitOf(key.slice(2)); if (day) by.set(u, Math.max(by.get(u) ?? 0, day)); }
  return by;
}
const shelfOf = (u: string) => SHELVES.findIndex((x) => x === SCENES.find((s) => s.no === UNITS[u].scene)?.shelf);
/**
 * 这一轮的先后：first 是这一档里上次有没说出来的（最多两件）和他听过的（最久没练的先，最近听的先）；
 * rest 是没听过的，和听过、可是这一档都说过一遍了的：剩得多的先，没练过的先，每天用得上的地方先，再打乱。都只算这一档有题的
 */
function lineOf(learn: Learn, step: Step, seed: string): { first: string[]; rest: string[] } {
  const all = Object.keys(TABLE).filter((u) => UNITS[u] && rowsOf(u, step).length), said = saidIn(learn), day = (u: string) => said.get(u) ?? 0;
  const some = (u: string, ok: (rank: number) => boolean) => rowsOf(u, step).some((x) => ok(rankOf(learn, x.key, 'self')));
  const owed = all.filter((u) => day(u) && some(u, (r) => !r)).sort((a, b) => day(b) - day(a)).slice(0, MISSED);
  const first = [...new Set([...owed, ...heardUnits(learn).filter((u) => all.includes(u) && some(u, (r) => r < 2)).sort((a, b) => day(a) - day(b))])];
  // 还有两句以上没说过的先，再是只剩一句的，再是都说过一遍了的
  const left = (u: string) => Math.min(2, new Set(rowsOf(u, step).flatMap((x) => (rankOf(learn, x.key, 'self') === 1 ? [x.kin] : []))).size);
  return { first, rest: shuffle(all.filter((u) => !first.includes(u)), seed).sort((a, b) => left(b) - left(a) || day(a) - day(b) || shelfOf(a) - shelfOf(b)) };
}
/** 听过的拿几件，没听过的补到四件：听过的里头同一个地方最多两件，补的每件换一个地方，这样一轮总有三四个地方 */
function choose(learn: Learn, step: Step, seed: string): { first: string[]; more: string[]; spare: string[] } {
  const { first, rest } = lineOf(learn, step, seed), place = (u: string) => UNITS[u].scene, got: string[] = [], more: string[] = [];
  for (const u of first) if (got.length < HEARD && got.filter((x) => place(x) === place(u)).length < SAME) got.push(u);
  for (const u of rest) if (got.length + more.length < FROM && ![...got, ...more].some((x) => place(x) === place(u))) more.push(u);
  return { first: got, more, spare: [...first, ...rest].filter((u) => !got.includes(u) && !more.includes(u)) };
}
/** 这一轮用哪几件。页面拿它先读内容 */
export const unitsFor = (learn: Learn, step: Step = stepFor(learn), seed = ''): string[] => { const { first, more } = choose(learn, step, seed); return [...first, ...more]; };

/* ---------- 还可以怎么答 ---------- */
/**
 * 一问通用的几句答法，放在这一句后面接不上的：「エコバッグはお持ちですか」后面不能摆「一枚お願いします」。
 * 2026-12 一句一句念过（问法 × 答法），拿不准的也写进来了。写法：哪一问 第几种问法:第几句答法，* 是全都接不上。加了问法、答法要回来念。
 */
const OFF: Record<string, Record<string, string[]>> = Object.fromEntries(`
  0.1-Q1 1:1 ｜ 1.1-Q1 6:* ｜ 1.1-Q2 4:1 7:0 9:* ｜ 1.1-Q3 8:* ｜ 1.1-Q4 4:* 5:* ｜ 1.1-Q6 0:0 ｜ 1.2-Q1 0:2 3:2 6:2 9:2 ｜ 1.2-Q2 3:0 9:* 10:* 11:0 ｜ 1.2-Q3 1:1 5:1 6:1 8:1 ｜ 1.2-Q4 3:1 4:0 6:2
  1.5-Q1 0:2 1:0,3 2:0 3:2 4:* 5:2 6:2,3 9:* ｜ 1.5-Q3 0:1 1:2 2:1,2 3:1 4:* 7:* ｜ 1.5-Q4 5:1 7:0 ｜ 1.7-Q2 1:2
  2.1-Q1 8:2 9:* ｜ 2.4-Q2 4:2 5:0 6:2 ｜ 2.4-Q3 0:2 1:2 2:2 4:2 5:2 6:2 7:0 ｜ 2.4-Q4 5:* 6:* ｜ 2.5-Q3 4:2 ｜ 2.5-Q5 0:2 1:2 2:2 3:0 4:0 5:* 6:0 ｜ 2.6-Q2 1:0 ｜ 2.8-Q1 2:2 3:2 6:2 ｜ 2.8-Q3 8:*
  3.1-Q2 1:0 2:1 ｜ 3.1-Q4 0:* 1:2 2:0 3:2 ｜ 3.1-Q5 1:0 ｜ 3.4-Q1 5:* ｜ 3.5-Q2 2:1 ｜ 3.6-Q2 2:0 3:1 ｜ 3.6-Q3 3:0 ｜ 3.7-Q2 1:1 ｜ 3.8-Q1 0:1 1:0 2:* 3:1 ｜ 3.8-Q3 2:* 4:2
  4.3-Q3 3:0 5:0,3 7:* ｜ 4.7-Q1 1:1 4:1 ｜ 5.2-Q2 5:0 8:0 ｜ 5.5-Q2 5:2 ｜ 5.5-Q5 0:* 1:* 2:* 3:* 4:* 6:* 7:* 8:* ｜ 5.6-Q1 5:0 ｜ 5.6-Q2 4:2 7:2 ｜ 5.6-Q3 1:2 4:2 5:2 7:2 ｜ 5.6-Q4 1:2 3:* 5:2 6:2 7:2
  6.1-Q1 0:1 1:* 2:* 3:1 4:1 5:* 6:* 7:1 8:1 ｜ 6.1-Q2 0:* 1:* 2:* 3:1 4:1 5:* 6:* 7:2 8:2 ｜ 6.1-Q3 7:1 ｜ 6.1-Q4 1:1 2:0 3:1 5:1 7:1 ｜ 6.2-Q2 3:0 ｜ 6.3-Q1 2:0 ｜ 6.3-Q3 3:1 ｜ 6.3-Q6 0:1 ｜ 6.4-Q1 3:0 ｜ 6.4-Q3 8:0 ｜ 6.5-Q4 6:1 ｜ 6.9-Q2 2:0 ｜ 6.9-Q3 0:* 1:*
  7.1-Q4 0:0 1:0 2:2 3:* 4:2 ｜ 7.2-Q1 0:2 1:2 2:2 3:2 4:2 5:2 6:2 7:2 8:2 ｜ 7.2-Q3 3:1 5:1,3 6:1 ｜ 7.3-Q2 4:1 ｜ 7.3-Q3 2:1 ｜ 7.4-Q2 4:* ｜ 7.5-Q1 0:1 3:1 ｜ 7.5-Q3 1:0
  7.7-Q1 6:0 ｜ 7.7-Q3 0:1,2 1:1,2 3:2 4:2 6:2 7:1 9:1,2 ｜ 7.7-Q4 4:0 ｜ 7.7-Q5 0:0 2:* 3:2 5:0 7:* 8:0 9:0 ｜ 7.8-Q1 1:2 3:* ｜ 7.8-Q2 2:0 ｜ 7.8-Q3 0:1 ｜ 7.9-Q2 2:* ｜ 7.9-Q3 2:0
  8.1-Q3 0:1,2,3 ｜ 8.2-Q2 4:2 7:* ｜ 8.2-Q3 1:2 3:* 6:0 7:* ｜ 9.1-Q3 1:2
  10.1-Q1 0:0 10:0 ｜ 10.1-Q4 0:* 1:* 2:* 3:* 4:* 5:* 6:* 7:* 8:2 9:* 10:* ｜ 10.2-Q5 1:0 3:0 ｜ 10.3-Q1 7:0 ｜ 10.3-Q2 2:2 3:2 6:* 7:2 ｜ 10.3-Q3 0:2 1:2 2:2 3:2 4:2 5:1,2 6:2 7:2 ｜ 10.3-Q4 0:2 2:0 5:* ｜ 10.3-Q5 0:1 2:1 4:1 ｜ 10.5-Q4 3:0 4:0
  11.1-Q2 6:0 ｜ 11.7-Q3 1:1 3:1 ｜ 12.1-Q2 0:* 1:* 2:* 3:* ｜ 12.1-Q3 1:1 ｜ 12.2-Q4 2:0 ｜ 12.3-Q5 0:1 2:1
  13.1-Q2 8:1 ｜ 13.5-Q1 2:1 ｜ 13.5-Q3 1:0 2:0 ｜ 14.1-Q1 0:1 3:1 ｜ 14.1-Q2 2:0 ｜ 14.3-Q3 3:1 ｜ 14.4-Q2 0:0 ｜ 15.3-Q1 2:0
`.trim().split(/\s*[｜\n]\s*/).map((row) => { const [ask, ...xs] = row.split(' '); return [ask, Object.fromEntries(xs.map((x) => { const [v, rs] = x.split(':'); return [v, rs.split(',')]; }))]; }));
/** 上面写着的几句，给测试对账用：每一句都得真有 */
export const offRows = (): [ask: string, v: number, r: string][] => Object.entries(OFF).flatMap(([ask, by]) => Object.entries(by).flatMap(([v, rs]) => rs.map((r): [string, number, string] => [ask, Number(v), r])));
/** 开头就说了是还是不是 */
const SIDE = /^(あ、)?(はい|ええ|うん|いえ|いいえ|いや)/;
/**
 * 这一句问法，除了 not 还能怎么答。
 * 只在这一句自己的示范就是通用那几句之一的时候才给：示范是单独写的，说明通用的几句接不上它。
 */
export function moreFor(unit: Unit, ask: Ask, v: number, not: Phrase, ok: (p: Phrase) => boolean = (p) => !!p.recording): Phrase[] {
  const here = ask.variants[v], { own } = answersTo(ask, v), usual = usualReplies(ask), off = OFF[ask.id]?.[v] ?? [], id = `${ask.id}/${v}`; if (!own) return [];
  const near = new Set(nearOf(unit, ask.id, v).map((x) => bare(x.ja)));
  // 说「はい」的那句，得是在答一样的问题：答「はい」等于要的，和等于不要的，不能换着用；问哪一个的，不能答「はい」
  const sided = (x: { id: string; p: Phrase }) => !SIDE.test(x.p.ja) || ask.variants.some((w, i) => !w.off && w.yes === here.yes && isOpen(w) === isOpen(here) && ((w.reply && bare(w.reply.ja) === bare(x.p.ja)) || pairOf(x.id) === `${ask.id}/${i}`));
  const rest = LOOSE.has(id) || off.includes('*') || !usual.some((x) => x.id === own.id) ? [] : usual.filter((x) => x.id !== own.id && !off.includes(String(x.i)) && !near.has(bare(x.p.ja)) && sided(x));
  return [own, ...rest].map((x) => x.p).filter((p) => bare(p.ja) !== bare(not.ja) && ok(p)).slice(0, 3);
}

/**
 * 别的答法里，跟这一句的场合也对得上的几句。场合写着「你一个人走进店里」，就不能再给他看「二人です。」。
 * 2026-12 连着场合一句一句念过；没写的就不给。写法：哪一问/第几句示范:还能答第几句
 */
const FIT: Record<string, string[]> = Object.fromEntries(`
  1.1-Q1/0:1,2 1.1-Q2/0:1,2 1.1-Q3/0:1,2,3 1.1-Q3/1:0,2,3 1.1-Q6/0:1,2 1.2-Q1/0:1,2 1.2-Q2/0:1,2 1.2-Q4/0:2 1.5-Q1/0:1 1.5-Q1/1:0
  2.1-Q3/0:1,2 2.1-Q5/1:0 2.1-Q5/2:0 2.2-Q3/0:1,2 2.2-Q6/0:1 2.4-Q4/0:1,2 2.4-Q6/1:0 2.5-Q2/2:1 2.5-Q6/0:1 2.7-Q1/0:1 2.8-Q3/0:1
  3.4-Q1/0:1,2 3.4-Q2/0:1,2 3.4-Q4/0:1,2 3.5-Q1/0:1 3.5-Q1/1:0 3.8-Q1/0:2 3.8-Q1/1:2 4.3-Q3/0:1,2,3 4.3-Q3/1:2,3 4.7-Q4/1:0
  6.1-Q1/0:2 6.1-Q2/0:2 6.1-Q2/2:0 6.1-Q4/0:1 6.4-Q3/0:1 6.5-Q3/0:1 6.5-Q3/1:0 6.5-Q4/0:1,2 6.9-Q1/0:1
  7.5-Q3/0:1,2 7.5-Q3/1:2 7.7-Q3/0:1,2,3 7.7-Q6/0:1,2,3 7.8-Q1/0:1 7.8-Q2/0:1 8.1-Q1/0:2 8.1-Q1/1:2
  9.1-Q3/2:0,1 9.2-Q1/0:2 9.2-Q2/1:0,2 9.3-Q2/0:1,2 10.1-Q4/0:1 10.3-Q1/0:1 10.4-Q1/0:1 10.5-Q1/0:1 10.5-Q1/1:0 10.5-Q2/0:1,2 10.5-Q4/0:1
  12.1-Q3/0:1 13.5-Q1/1:0 13.6-Q2/0:1 14.1-Q1/1:0 14.1-Q5/0:1 14.2-Q3/0:1 14.2-Q3/1:0 15.3-Q2/2:0,1
`.trim().split(/\s+/).map((x) => { const [id, list] = x.split(':'); return [id, list.split(',')]; }));
/** 上面写着的，给测试对账用 */
export const fitRows = (): [ask: string, i: number, more: number[]][] => Object.entries(FIT).map(([id, xs]) => { const [ask, i] = id.split('/'); return [ask, Number(i), xs.map(Number)]; });

/* ---------- 一轮八句 ---------- */
/** 复习里记的那一句（Card.ja）连长音「ー」也去掉，照它的写法比 */
const plain = (s: string) => bare(s).replace(/ー/g, '');
/** 一字不差的一句，在别的事里说出来过了：「カードで」结账说过，吃饭那儿就往后放 */
function saidElsewhere(learn: Learn): (x: Speak) => boolean {
  const done = new Set(Object.values(learn.cards).flatMap((c) => (c.ja && c.tried.filter((t) => t.how === 'self').at(-1)?.ok ? [c.ja] : [])));
  return (x) => !learn.cards[x.key]?.tried.length && done.has(plain(x.p.ja));
}
const kinOf = (x: Speak) => x.key.slice(2).split('/')[0];
/** 出的先后：同一问别挨着；不止一件事的，先定好哪件排第几（同一件别挨着），再一句句放进去 */
function lineUp(xs: Reply[]): Reply[] {
  const left = spread(xs, kinOf), out: Reply[] = []; if (new Set(xs.map((x) => x.unit)).size < 2) return left;
  for (const u of spread(left, (x) => x.unit).map((x) => x.unit)) {
    // 剩下的一半以上是同一问，先放它：留到最后就挨着了
    const mine = left.filter((x) => x.unit === u), prev = out.at(-1), free = mine.filter((x) => !prev || kinOf(x) !== kinOf(prev)), many = (x: Reply) => mine.filter((y) => kinOf(y) === kinOf(x)).length * 2 > mine.length, x = (prev && free.find(many)) ?? free[0] ?? mine[0];
    left.splice(left.indexOf(x), 1); out.push(x);
  }
  return out;
}
/** 上次没说出来的，一轮最多先来几句：剩下的位子给没说过的，不然每轮都是那几句 */
const UNSAID = 2;
/**
 * 从这几件事里挑几句。上次没说出来的先来两句，再是没说过的，再是最久没说的。
 * 几件事轮着来：每件先只拿平分的那几句，哪件不够了，别的再补上；出的时候也隔开。
 * 一问先只来一句，凑不够才来第二句；一段对话只来一句，不然后半截会跑到前半截前面。对方那句、示范都不重。
 * can：手机念得出日语，没有录音的别的答法也给。had：已经有的几句，接着往后凑。step：只要这一档的
 */
export function repliesFrom(learn: Learn, units: Unit[], seed: string, can = false, n = SIZE, had: Reply[] = [], step?: Step): Reply[] {
  if (!units.length) return had;
  const times = (key: string) => (learn.cards[key]?.tried ?? []).filter((t) => t.how === 'self').length, stale = saidElsewhere(learn);
  const all = shuffle(units.flatMap((u) => rowsOf(u.id, step).flatMap((r) => resolve(u, r, times(r.key), step, can) ?? [])), seed), rank = (x: Reply) => rankOf(learn, x.key, 'self'), day = (x: Reply) => dayOf(learn, x.key, 'self');
  // 0 没说过的 ／ 1 没说过，可是一字不差的在别处说出来过了 ／ 2 说过的
  const turn = (x: Reply) => (rank(x) !== 1 ? 2 : Number(stale(x))), first = all.filter((x) => !rank(x)).sort((a, b) => day(b) - day(a)).slice(0, UNSAID);
  const order = [...first, ...all.filter((x) => !first.includes(x)).sort((a, b) => turn(a) - turn(b) || day(a) - day(b))], out: Reply[] = [...had], kin = new Set(out.map(kinOf)), lines = new Set(out.map((x) => bare(x.them.ja))), said = new Set(out.map((x) => bare(x.p.ja)));
  const share = Math.ceil((n - had.length) / units.length), from = (u: string) => out.filter((x) => x.unit === u).length;
  for (const [cap, twice] of [[share, false], [n, false], [n, true]] as const) for (const x of order) {
    const k = kinOf(x), line = bare(x.them.ja), mine = bare(x.p.ja); if (out.length >= n || lines.has(line) || said.has(mine) || (kin.has(k) && !(twice && k.includes('-Q'))) || from(x.unit) >= cap) continue;
    kin.add(k); lines.add(line); said.add(mine); out.push(x);
  }
  return lineUp(out);
}
/** 一件听过的，一轮最多几句；听过的一共最多几句：剩下的给没听过的地方 */
const EACH = 3, MOST = 6;
/** 凑不够八句的，再去别的事里拿，最多再拿几回 */
const TRIES = 3;
/**
 * 一轮：取内容，挑八句，都是 step 这一档的（不写，照他现在的档）。听过的事先挑，没听过的补上。
 * 有几件取不到（没网，没下载过），用取得到的，不够再往后找；一件都取不到，才算失败，可以重试
 */
export async function replyRound(learn: Learn, seed: string, can = false, step: Step = stepFor(learn)): Promise<Reply[]> {
  const { first, more, spare } = choose(learn, step, seed), get = async (us: string[]) => (await Promise.allSettled(us.map(getUnit))).flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
  const [mine, others] = await Promise.all([get(first), get(more)]), add = (us: Unit[], n: number, had: Reply[]) => repliesFrom(learn, us, seed, can, n, had, step);
  let got = add(others, SIZE, add(mine, Math.min(MOST, EACH * mine.length), [])), units = [...mine, ...others];
  if (got.length < SIZE) got = add(units, SIZE, got);
  for (let i = 0; got.length < SIZE && i < TRIES; i++) { units = await get(spare.slice(i * FROM, (i + 1) * FROM)); got = add(units, SIZE, got); }
  if (!got.length) throw new Error('reply'); return got;
}
