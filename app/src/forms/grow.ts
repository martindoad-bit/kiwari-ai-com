// 【系统：变形】熟没熟（裁决 146）。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 一条规则熟了：最近五回都对，而且不在同一天。点词尾、放进句子都算一回，同一条规则的词合在一起看。
 * 学习记录只记哪天，不记几点，同一天谁先谁后分不出：那天错过的，当成那天最后一回。所以错了的当天补对，不算熟，往后五回都对才算。
 * 「一口气说」对没对是他自己判的：说错了算错，说对了不算数（熟没熟由机器判）。
 * 变形库拿掉了的词，记录留着，这里不数。
 */
import type { FormBox, FormTry } from '../store/forms';
import type { FormsData, Of, Rule } from './data';
import { bookOf, keyOf, rowsOf, split, type Row } from './book';
import { BASE, ORDER } from './tails';

export type State = 'new' | 'on' | 'done';
export interface Hit extends FormTry { word: string }
const ENOUGH = 5;

const triesOf = (box: FormBox, key: string): FormTry[] => (Object.hasOwn(box.tries, key) ? box.tries[key] : []);
/** 手机的时间调快过，记成了以后的日子：不数。差一天的是换了时区，当今天 */
const upTo = (xs: FormTry[], day: number) => xs.filter((t) => t.day <= day + 1).map((t) => (t.day > day ? { ...t, day } : t));
/** 一条规则答过的，旧的在前 */
export const hitsOf = (box: FormBox, row: Row, day: number): Hit[] => row.words.flatMap((w) => upTo(triesOf(box, keyOf(w.id, row.form.id)), day).filter((t) => t.k !== 'say' || !t.ok).map((t) => ({ ...t, word: w.id }))).sort((a, b) => a.day - b.day || Number(b.ok) - Number(a.ok));
/** 不在同一天，看的是一直对下来的这一串，不只是最后五回：今天一口气又对了六回，不能反倒不熟了 */
export function stateOf(hits: Hit[]): State {
  if (!hits.length) return 'new';
  const wrong = hits.map((h) => h.ok).lastIndexOf(false), run = hits.slice(wrong + 1);
  return run.length >= ENOUGH && run[0].day < run[run.length - 1].day ? 'done' : 'on';
}

/** 一条规则现在怎么样 */
export interface RuleRow { rule: Rule; state: State; /** 管着几个词 */ words: number }
/** 一种形现在怎么样。done、all：几条规则里熟了几条 */
export interface FormRow { id: string; state: State; done: number; all: number; rules: RuleRow[] }
/** 一种形的那张表。没有这种形给 null */
export function formRow(data: FormsData, box: FormBox, form: string, day: number): FormRow | null {
  const rules = rowsOf(data, form).map((r): RuleRow => ({ rule: r.rule, state: stateOf(hitsOf(box, r, day)), words: r.words.length })); if (!rules.length) return null;
  const done = rules.filter((r) => r.state === 'done').length;
  return { id: form, state: done === rules.length ? 'done' : rules.some((r) => r.state !== 'new') ? 'on' : 'new', done, all: rules.length, rules };
}
/** 变形首页：每种形一条，照学的先后 */
export const formRows = (data: FormsData, box: FormBox, of: Of, day: number): FormRow[] => bookOf(data).forms.filter((f) => f.form.of === of).map((f) => formRow(data, box, f.form.id, day)!);

/** 机器判过的（不算自己说的），哪种形、哪天 */
const played = (box: FormBox) => Object.entries(box.tries).flatMap(([key, ts]) => { const form = split(key)?.form; return form ? ts.filter((t) => t.k !== 'say').map((t) => ({ form, day: t.day })) : []; });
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
