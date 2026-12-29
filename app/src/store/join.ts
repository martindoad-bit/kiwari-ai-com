// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 两台设备各用了几天，两份学习记录合成一份。纯函数，给同步用。
 * 交换 a、b 结果一样；自己跟自己合不变；谁也不丢；合过的再跟其中一份合，也不变——三台设备轮着来，停得下来。
 * 记录里没有「哪台、什么时候改的」，所以有两样做不到：在一台上拿掉的（取消收藏），另一台还有就会回来；两台都听过的同一段，遍数取多的，不相加（分不出哪几遍是合之前就有的）。
 */
import { DAY } from '../engine/day';
import type { AskState, BankState, Card, ClipState, Learn, Note, Prefs, TestState } from '../types';
import { add, both, order, text, tries, weave } from './box';
import { emptyLearn, fixLearn } from './shape';

const max = (a?: number, b?: number): number | undefined => (a === undefined ? b : b === undefined ? a : Math.max(a, b));
/** 去掉没有值的字段 */
const trim = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** 最近一次用它是什么时候。设置、排先后听最近用过的那台。跳过的不看：另一边听过就拿掉了，拿掉以后先后不能反过来 */
function used(l: Learn): number {
  let n = 0; const see = (...xs: (number | undefined)[]) => { for (const x of xs) if (x && x > n) n = x; };
  for (const c of Object.values(l.clips)) see(c.at, c.stopAt, c.later, c.sure, c.studied, c.said);
  for (const x of [l.book, l.packs, Object.values(l.asks), Object.values(l.tests), Object.values(l.bank), Object.values(l.stays)]) for (const { at } of x) see(at);
  for (const c of Object.values(l.cards)) see(c.at, (c.tried.at(-1)?.day ?? 0) * DAY);
  return n;
}
/* 下面的 x 都是最近用过的那台，y 是另一台 */
function clip(x: ClipState, y: ClipState): ClipState {
  /** 停在哪，看后停的；另一边后来从头听完了，就没有停在哪了 */
  const [s, o] = order(x, y, (x.stopAt ?? 0) - (y.stopAt ?? 0) || (x.stop ?? 0) - (y.stop ?? 0)), over = !o.stop && o.heard > 0 && o.at > (s.stopAt ?? 0);
  /** 没听完就跳过的：另一边听过了，就不算 */
  const skipped = (x.passed ? !y.passed && y.heard : x.heard) ? undefined : max(x.passed, y.passed);
  return trim({ heard: Math.max(x.heard, y.heard), at: Math.max(x.at, y.at), passed: skipped, later: max(x.later, y.later), sure: max(x.sure, y.sure), stop: over ? undefined : s.stop, stopAt: over ? undefined : s.stopAt, studied: max(x.studied, y.studied), said: max(x.said, y.said), saidN: max(x.saidN, y.saidN) });
}
/** 他写的、问来的字，一段一段并：一边全有的就是那一边 */
const words = (a: string | undefined, b: string | undefined, by: string) => (a && b ? weave(a.split(by), b.split(by)).join(by) : a || b);
/** 同一条收藏。日子不一样是拿掉又重新收的，听后收的 */
function note(x: Note, y: Note): Note {
  const [p, q] = x.at < y.at ? [y, x] : [x, y];
  return trim({ ...q, ...p, mine: words(p.mine, q.mine, '\n'), why: words(p.why, q.why, '\n\n'), known: max(p.known, q.known), again: Math.max(p.again, q.again) });
}
/** 新的在前：x 的先后不动，y 多出来的照日子插进去 */
function book(x: Note[], y: Note[]): Note[] {
  const mine = new Map(x.map((n) => [n.id, n])), theirs = new Map(y.map((n) => [n.id, n])), later = (n: Note) => n.at > (mine.get(n.id)?.at ?? -Infinity);
  const out = x.flatMap((n) => { const o = theirs.get(n.id); return !o ? [n] : later(o) ? [] : [note(n, o)]; });
  // y 才有的，和 y 那边拿掉又重新收的
  for (const o of y.filter(later)) { const m = mine.get(o.id), n = m ? note(m, o) : o; const i = out.findIndex((m) => m.at < n.at); if (i < 0) out.push(n); else out.splice(i, 0, n); }
  return out;
}
/** 复习里的同一样：排到哪天，听后答的那边；同一天答的，听早来的那边。答过的几次并起来 */
function card(a: Card, b: Card): Card {
  const last = (c: Card) => c.tried.at(-1)?.day ?? -1, from = (c: Card) => text([c.src, c.ja]), [x, y] = order(a, b, last(a) - last(b) || b.due - a.due || b.step - a.step || (from(a) === from(b) ? 0 : from(a) < from(b) ? -1 : 1)), any = (f: Card['from']) => x.from === f || y.from === f;
  return trim({ ...y, ...x, from: any('keep') ? 'keep' as const : any('lost') ? 'lost' as const : 'drill' as const, at: Math.min(x.at, y.at), off: max(x.off, y.off), saw: max(x.saw, y.saw), tried: tries(x.tried, y.tried, 160) });
}
/** 后答的说了算，对几次、错几次取多的 */
const asked = <T extends AskState | BankState>(a: T, b: T): T => ({ ...order(a, b, a.at - b.at)[0], right: Math.max(a.right, b.right), wrong: Math.max(a.wrong, b.wrong) });
const test = (a: TestState, b: TestState): TestState => ({ ...order(a, b, a.at - b.at)[0], first: a.first && b.first });
/** 一样都没动过的设置，用另一台的：新手机刚登录，不拿默认的盖掉他调好的 */
const chosen = <T,>(x: T, y: T, plain: T): T => (text(x) === text(plain) ? y : x);
/** 听、说各在几档，哪台有用哪台的；level 跟着听的那一档走 */
function prefs(x: Prefs, y: Prefs): Prefs {
  const d = emptyLearn().prefs, plain = text({ ...x, grade: undefined, sayGrade: undefined, level: x.grade ? d.level : x.level }) === text(d), own = plain ? y : x, by = x.grade ? x : y.grade ? y : own;
  return trim({ ...own, level: by.level, grade: by.grade, sayGrade: x.sayGrade ?? y.sayGrade });
}

export function joinLearn(a: Learn, b: Learn): Learn {
  const p = fixLearn(a), q = fixLearn(b), [x, y] = order(p, q, used(p) - used(q)), d = emptyLearn();
  return {
    v: 15, filter: chosen(x.filter, y.filter, d.filter), mix: chosen(x.mix, y.mix, d.mix), spots: both(x.spots, y.spots, (s) => s), groups: add(x.groups, y.groups).slice(0, 12), recent: add(x.recent, y.recent).slice(0, 6),
    clips: both(x.clips, y.clips, clip), book: book(x.book, y.book), packs: Object.values(both(Object.fromEntries(x.packs.map((k) => [k.id, k])), Object.fromEntries(y.packs.map((k) => [k.id, k])), (m, n) => ({ ...m, notes: add(m.notes, n.notes), at: Math.max(m.at, n.at) }))),
    asks: both(x.asks, y.asks, asked), tests: both(x.tests, y.tests, test), bank: both(x.bank, y.bank, asked),
    days: both(x.days, y.days, (m, n) => ({ clips: Math.max(m.clips, n.clips), secs: Math.max(m.secs, n.secs), study: Math.max(m.study, n.study), notes: Math.max(m.notes, n.notes) })),
    stays: both(x.stays, y.stays, (m, n) => order(m, n, m.at - n.at)[0]), cards: both(x.cards, y.cards, card),
    // 花哪天开的、哪件事哪天过的，算早的；上回「试 5 句」算晚的
    blooms: both(x.blooms, y.blooms, Math.min), done: both(x.done, y.done, Math.min), tries: both(x.tries, y.tries, Math.max),
    prefs: prefs(x.prefs, y.prefs),
  };
}
