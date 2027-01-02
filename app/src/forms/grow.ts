// 【系统：变形】熟没熟（裁决 146）。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 两样分开看，都是最近五回都对、而且不在同一天，才算熟：
 *   规则（む → んで）：只看点词尾，同一条规则的词合在一起。放进句子不算：键上已经是变好的样子，选对了不说明会变，选错了也不是不会变。
 *   用对（什么时候用て形）：看这种形放进句子的，不分哪条规则。
 * 一种形熟了：规则都熟，用对也熟。
 * 先后照记的时刻（at）。老记录只有哪天，同一天的分不出先后：排在那天有时刻的前面，里头错的当成最后一回。
 * 「一口气说」对没对是他自己判的：说错了，算那条规则错一回；说对了不算数（熟没熟由机器判）。
 * 该用别的，错点成了它，也算它错一回（judge 的 blame，页面多记的那一笔）：会用，也得知道什么时候不用。
 * 掺进来的、错点成的，都可能是还没学到的形。所以一种形练过没有，看点没点过它的词尾、看没看过讲解，不看句子。
 * 变形库拿掉了的词，记录留着，这里不数。
 */
import type { FormBox, FormTry } from '../store/forms';
import type { FormsData, Line, Of, Rule } from './data';
import { canLine } from './ask';
import { bookOf, keyOf, rowsOf, split, type Row } from './book';
import { BASE, ORDER } from './tails';

export type State = 'new' | 'on' | 'done';
export interface Hit extends FormTry { word: string }
const ENOUGH = 5;

const triesOf = (box: FormBox, key: string): FormTry[] => (Object.hasOwn(box.tries, key) ? box.tries[key] : []);
/** 手机的时间调快过，记成了以后的日子：不数。差一天的是换了时区，当今天 */
const upTo = (xs: FormTry[], day: number) => xs.filter((t) => t.day <= day + 1).map((t) => (t.day > day ? { ...t, day } : t));
/** 哪一下答的，秒。老记录没有 */
const when = (t: FormTry): number | undefined => (t as { at?: number }).at;
const before = (a: FormTry, b: FormTry): number => { const x = when(a), y = when(b); return a.day - b.day || (x !== undefined && y !== undefined ? x - y : x === undefined && y === undefined ? Number(b.ok) - Number(a.ok) : x === undefined ? -1 : 1); };
export const inOrder = <T extends FormTry>(xs: T[]): T[] => [...xs].sort(before);
const hits = (box: FormBox, rows: Row[], day: number, mine: (t: FormTry) => boolean): Hit[] => inOrder(rows.flatMap((r) => r.words.flatMap((w) => upTo(triesOf(box, keyOf(w.id, r.form.id)), day).filter(mine).map((t) => ({ ...t, word: w.id })))));
/** 一条规则答过的，旧的在前：点词尾的，和一口气说说错的 */
export const hitsOf = (box: FormBox, row: Row, day: number): Hit[] => hits(box, [row], day, (t) => t.k === 'tail' || (t.k === 'say' && !t.ok));
/** 一种形放进句子答过的，不分规则 */
export const useHits = (box: FormBox, rows: Row[], day: number): Hit[] => hits(box, rows, day, (t) => t.k === 'line');
/** 一种形出得了的句子。没有句子的（分三类），就没有「用对」 */
export const linesOf = (rows: Row[]): { line: Line; row: Row }[] => rows.flatMap((row) => row.lines.filter((l) => row.words.some((w) => w.id === l.word && canLine(w, l))).map((line) => ({ line, row })));
/** 不在同一天，看的是一直对下来的这一串，不只是最后五回：今天一口气又对了六回，不能反倒不熟了 */
export function stateOf(hits: Hit[]): State {
  if (!hits.length) return 'new';
  const wrong = hits.map((h) => h.ok).lastIndexOf(false), run = hits.slice(wrong + 1);
  return run.length >= ENOUGH && run[0].day < run[run.length - 1].day ? 'done' : 'on';
}

/** 一条规则现在怎么样 */
export interface RuleRow { rule: Rule; state: State; /** 管着几个词 */ words: number }
/** 一种形现在怎么样。use：放进句子用得对不对，没有句子的是 null。done、all：几条里熟了几条，「用对」也算一条 */
export interface FormRow { id: string; state: State; done: number; all: number; rules: RuleRow[]; use: State | null }
/** 一种形的那张表。没有这种形给 null */
export function formRow(data: FormsData, box: FormBox, form: string, day: number): FormRow | null {
  const rows = rowsOf(data, form), rules = rows.map((r): RuleRow => ({ rule: r.rule, state: stateOf(hitsOf(box, r, day)), words: r.words.length })); if (!rules.length) return null;
  const use = linesOf(rows).length ? stateOf(useHits(box, rows, day)) : null, all = [...rules.map((r) => r.state), ...(use ? [use] : [])], done = all.filter((x) => x === 'done').length;
  return { id: form, state: done === all.length ? 'done' : rules.some((r) => r.state !== 'new') || (use && use !== 'new' && Object.hasOwn(box.seen, form)) ? 'on' : 'new', done, all: all.length, rules, use };
}
/** 变形首页：每种形一条，照学的先后 */
export const formRows = (data: FormsData, box: FormBox, of: Of, day: number): FormRow[] => bookOf(data).forms.filter((f) => f.form.of === of).map((f) => formRow(data, box, f.form.id, day)!);

/** 练过哪种形、哪天：点过词尾的；看过讲解以后，放进句子的也算。自己说的不算 */
const played = (box: FormBox) => Object.entries(box.tries).flatMap(([key, ts]) => { const form = split(key)?.form; return form ? ts.filter((t) => t.k === 'tail' || (t.k === 'line' && Object.hasOwn(box.seen, form))).map((t) => ({ form, day: t.day })) : []; });
/**
 * 寺子屋、首页的那一行：现在学到哪种形，给编号（te）。不用等 forms.json。没练过是 null。of 不写，动词、形容词里挑最近练的。
 * 照学的先后，从头一种起接着练过来的最后一种。跳着挑了一种练的（只练过て形），没有「接着」，就是最近练的那种。
 */
export function formsLine(box: FormBox, of?: Of): string | null {
  const all = played(box), at = (o: Of) => { const xs = all.filter((t) => ORDER[o].includes(t.form)); return { o, xs, day: Math.max(-1, ...xs.map((t) => t.day)) }; };
  const { o, xs, day } = of ? at(of) : [at('verb'), at('adj')].reduce((a, b) => (b.day > a.day ? b : a)); if (!xs.length) return null;
  const order = ORDER[o], had = new Set(xs.map((t) => t.form)), gap = order.findIndex((f) => !had.has(f)), now = new Set(xs.filter((t) => t.day === day).map((t) => t.form));
  return gap === 0 ? order.filter((f) => now.has(f)).slice(-1)[0] : order[(gap < 0 ? order.length : gap) - 1];
}
/** 「一口气说」出不出：基本的几种形都练过 */
export const canSay = (box: FormBox, of: Of = 'verb'): boolean => { const had = new Set(played(box).map((t) => t.form)); return BASE[of].every((f) => had.has(f)); };
