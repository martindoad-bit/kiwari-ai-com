// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 开口第一级「接话」：对方一句，他先出声答，再给示范和别的答法。一轮八句，从他听过的几件事里拿。
 * 挑哪几句、对方先问哪句、记在哪一条，全用 walk.ts 的 speaksFor（练说的那一套），这里只管：从哪几件事里拿、一轮不重、还能怎么答。
 * 记：answer(learn, key, { how: 'self', kind: 'say', … })，跟练说的是同一条，复习里不会来两遍。测试在 reply.test.ts。
 */
import { getUnit, LONGS, UNITS, unitOf } from '../content';
import { heardClips } from '../engine';
import type { Ask, Learn, Phrase, Unit } from '../types';
import { answersTo, isOpen, usualReplies } from './ask';
import { LOOSE } from './clash';
import { nearOf } from './kinds';
import { bare } from './options';
import { pairOf } from './pairs';
import { SIZE, speaksFor, spread, type Speak } from './walk';

export interface Reply extends Speak {
  /** 哪件事：1.1。放之前要让他看见在哪儿，名字用 UNITS[unit].name */
  unit: string;
  /** 对方那句，一定有录音 */
  them: Phrase;
  /** 示范以外，还可以这么答：零到三句。一句都没有的，是别的答法放在这儿接不上 */
  more: Phrase[];
}

/* ---------- 从哪几件事里拿 ---------- */
/** 一轮最多从几件事里拿：件数多了，一句一个地方，来不及想自己在哪儿；取内容也慢 */
const FROM = 4;
/** 上次没说出来的那几件，最多先来几件：剩下的给没练过的 */
const MISSED = 2;
/** 一件都没听过的，从便利店拿：结账，买炸鸡和咖啡 */
const STORE = ['1.1', '1.2'];
const asksIn = (u: string) => UNITS[u]?.asks ?? 0;
/** 听过的事，最近听的在前。长对话算它串着的那几件 */
const heardUnits = (learn: Learn): string[] => [...new Set(heardClips(learn).flatMap((id) => LONGS.find((l) => l.id === id)?.units ?? unitOf(id)))].filter(asksIn);
/** 每件事的答法，自己说过的：最近哪天；有没有一句上次没说出来 */
function saidIn(learn: Learn): Map<string, { day: number; missed: boolean }> {
  const by = new Map<string, { day: number; missed: boolean }>();
  for (const [key, c] of Object.entries(learn.cards)) {
    const unit = /^m:(.+)-Q\d+\/r\/\d+$/.exec(key)?.[1], last = unit && c.tried.filter((t) => t.how === 'self').at(-1); if (!unit || !last) continue;
    const had = by.get(unit); by.set(unit, { day: Math.max(had?.day ?? 0, last.day), missed: !!had?.missed || !last.ok });
  }
  return by;
}
/** 这一轮用哪几件：上次有没说出来的先来两件，再是没练过的（最近听的先），再是最久没练的 */
export function unitsFor(learn: Learn, n = FROM): string[] {
  const all = heardUnits(learn), said = saidIn(learn), day = (u: string) => said.get(u)?.day ?? 0;
  const first = all.filter((u) => said.get(u)?.missed).sort((a, b) => day(b) - day(a)).slice(0, MISSED);
  return [...first, ...all.filter((u) => !first.includes(u)).sort((a, b) => day(a) - day(b))].slice(0, n);
}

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

/* ---------- 一轮八句 ---------- */
const askOf = (key: string) => key.slice(2).split('/')[0];
/** 几件事当成一件来挑：没练过的一问一句轮着来，不会一件事连着问完 */
const joined = (units: Unit[]): Unit => ({ ...units[0], asks: units.flatMap((u) => u.asks), clips: units.flatMap((u) => u.clips), say: [], tests: [], bank: [] });
/** 对方先开口的，才接得了话 */
const led = (x: Speak): x is Speak & { them: Phrase } => !!x.them && /-Q\d+\/r\/\d+$/.test(x.key);
/** 复习里记的那一句（Card.ja）连长音「ー」也去掉，照它的写法比 */
const plain = (s: string) => bare(s).replace(/ー/g, '');
/** 一字不差的一句，在别的事里说出来过了：「カードで」结账说过，吃饭那儿就往后放 */
function saidElsewhere(learn: Learn): (x: Speak) => boolean {
  const done = new Set(Object.values(learn.cards).flatMap((c) => (c.ja && c.tried.filter((t) => t.how === 'self').at(-1)?.ok ? [c.ja] : [])));
  return (x) => !learn.cards[x.key]?.tried.length && done.has(plain(x.p.ja));
}
/**
 * 从这几件事里挑一轮。上次没说出来的先来两句，再是没说过的，再是最久没说的（speaksFor 的老规矩）。
 * 一问先只来一句，凑不够八句才来第二句；对方那句不重。can：手机念得出日语；念不出来的，没有录音的示范不给。
 */
export function repliesFrom(learn: Learn, units: Unit[], seed: string, can = false, n = SIZE, had: Reply[] = []): Reply[] {
  if (!units.length) return had;
  const all = joined(units), ok = (p: Phrase) => !!p.recording || can, stale = saidElsewhere(learn), xs = speaksFor(learn, all, seed, can, Infinity).filter(led), order = [...xs.filter((x) => !stale(x)), ...xs.filter(stale)];
  const out: Reply[] = [...had], asks = new Set(out.map((x) => askOf(x.key))), lines = new Set(out.map((x) => bare(x.them.ja))), said = new Set(out.map((x) => bare(x.p.ja)));
  for (const twice of [false, true]) for (const x of order) {
    const ask = askOf(x.key), line = bare(x.them.ja), mine = bare(x.p.ja); if (out.length >= n || lines.has(line) || said.has(mine) || (!twice && asks.has(ask))) continue;
    // 对方那句是哪一问的第几种；是对话里的一句（pairs.ts 配的），就不给别的答法
    const a = all.asks.find((y) => (y.variants as Phrase[]).includes(x.them)), more = a ? moreFor(units.find((u) => u.asks.includes(a))!, a, (a.variants as Phrase[]).indexOf(x.them), x.p, ok) : [];
    asks.add(ask); lines.add(line); said.add(mine); out.push({ ...x, unit: unitOf(ask), more });
  }
  return spread(out, (x) => askOf(x.key));
}
/** 一轮：取内容，挑八句。听过的凑不够八句、一件都没听过的，从便利店补。取不到内容按失败算，可以重试 */
export async function replyRound(learn: Learn, seed: string, can = false): Promise<Reply[]> {
  const mine = unitsFor(learn), got = repliesFrom(learn, await Promise.all(mine.map(getUnit)), seed, can); if (got.length >= SIZE) return got;
  return repliesFrom(learn, await Promise.all(STORE.filter((u) => !mine.includes(u)).map(getUnit)), seed, can, SIZE, got);
}
