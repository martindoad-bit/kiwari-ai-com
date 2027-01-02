import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FormBox, FormTry } from '../store/forms';
import { canLine, judge, line, tail, type Ask } from './ask';
import type { FormsData, Of } from './data';
import { bookOf } from './book';
import { boxOf, data, empty, hit, many, mark } from './forms.fixture';
import { again, group, next, says, type Want } from './group';
import { formRow, formRows, linesOf } from './grow';
import { ALIKE, keysOf } from './tails';
import { rand } from './mix';

type Right = (q: Ask, r: () => number) => boolean;
/** 钟：一题走八秒 */
let clock = 0; const tick = () => (clock += 8);
interface Run { box: FormBox; days: { day: number; qs: Ask[]; ok: boolean[]; first: boolean; form?: string }[] }
/** 照页面那样走：一组一组练，答错了插一题 */
function play(d: FormsData, days: number[], right: Right, o: Partial<Want> = {}, from: FormBox = empty): Run {
  const of: Of = o.of ?? 'verb', r = rand('人'), out: Run = { box: from, days: [] };
  days.forEach((day, g) => {
    const n = next(d, out.box, of, day), ok: boolean[] = []; let qs = group(d, out.box, day, { seed: `组${g}`, ...o, of });
    for (let i = 0; i < qs.length; i++) { const y = right(qs[i], r); ok.push(y); out.box = press(out.box, qs[i], y ? qs[i].key : wrongKey(qs[i], r), day).box; if (!y) qs = again(d, out.box, day, qs, i, `${g}/${i}`); }
    out.days.push({ day, qs, ok, first: !!n?.first, form: n?.form });
  });
  return out;
}
/** 照页面那样记一笔：「也对」不记；有 blame 的多记一笔错 */
function press(box: FormBox, q: Ask, key: string, day: number): { box: FormBox; ok: boolean } {
  const a = judge(q, key); if (a.also) return { box, ok: true };
  const b = mark(box, q, a.ok, day, tick()); return { box: a.blame ? mark(b, { ...q, id: a.blame, teach: undefined }, false, day, clock) : b, ok: a.ok };
}
/** 点错的话，点哪个：随便一个错的键，「也对」的不算错 */
const wrongKey = (q: Ask, r: () => number): string => { const xs = (q.k === 'line' ? q.keys.flat().map((x) => x.key) : q.keys.flat()).filter((k) => { const a = judge(q, k); return !a.ok; }); return xs[Math.floor(r() * xs.length)]; };
const days = (n: number, from = 101) => Array.from({ length: n }, (_, i) => from + i), forms = (qs: Ask[]) => [...new Set(qs.map((q) => q.form))], count = (qs: Ask[], f: (q: Ask) => boolean) => qs.filter(f).length, rule = (q: Ask) => q.rule.id;
const most9: Right = (_q, r) => r() < 0.9, all: Right = () => true;
/** 每一组都要守的 */
function fine(d: { qs: Ask[] }) {
  const { qs } = d, at = qs.map(rule);
  for (let i = 1; i < qs.length; i++) if (!qs[i].re && !qs[i - 1].re) expect(qs[i].word.id, `第 ${i} 题跟前一题同一个词`).not.toBe(qs[i - 1].word.id);
  for (let i = 3; i < qs.length; i++) expect(at[i] === at[i - 1] && at[i] === at[i - 2] && at[i] === at[i - 3], at.join(' ')).toBe(false);
  expect(new Set(qs.filter((q) => q.k === 'line').map((q) => (q.k === 'line' ? q.line.id : ''))).size).toBeGreaterThanOrEqual(count(qs, (q) => q.k === 'line' && !q.re));
}

describe('第一次来的', () => {
  const qs = group(many, empty, 101, { of: 'verb', seed: 'a' });
  it('先分三类，再是ます形，两种都先看讲解；别的一样都不出', () => { expect(next(many, empty, 'verb', 101)).toEqual({ form: 'type', first: true }); expect(qs).toHaveLength(20); expect(forms(qs)).toEqual(['type', 'masu']); expect(qs[0].teach).toBe(true); expect(qs.filter((q) => q.teach).map((q) => q.form)).toEqual(['type', 'masu']); fine({ qs }); });
  it('没见过的规则，先点词尾，后放进句子', () => { const met = new Set<string>(); for (const q of qs) { if (q.k === 'line') expect(met.has(rule(q)), q.id).toBe(true); met.add(rule(q)); } expect(count(qs, (q) => q.k === 'line')).toBe(4); });
  it('从每条规则最常用的几个词开始', () => { for (const q of qs.filter((x) => x.k === 'tail')) expect(bookOf(many).row.get(q.id)!.words.indexOf(q.word), q.id).toBeLessThan(8); });
  it('同一个 seed 同一组，换一个就不一样；记录、词库都不动', () => { const ids = (seed: string) => group(many, empty, 101, { of: 'verb', seed }).map((q) => q.id + q.k).join(' '); expect(ids('a')).toBe(ids('a')); expect(ids('a')).not.toBe(ids('b')); expect(empty).toEqual({ tries: {}, seen: {} }); });
  it('形容词也一样：先否定，再过去', () => { const x = group(many, empty, 101, { of: 'adj', seed: 'a' }); expect(forms(x)).toEqual(['a-nai', 'a-ta']); expect(x.every((q) => q.word.of === 'adj')).toBe(true); });
  it('先在别处看过讲解的，不再拦一回', () => { expect(group(many, boxOf({}, { type: 100 }), 101, { of: 'verb', seed: 'a' }).filter((q) => q.teach).map((q) => q.form)).toEqual(['masu']); });
});
describe('只练过て形的', () => {
  const te = play(many, [101, 102], most9, { form: 'te' });
  it('指定一种形：点词尾的全是它，句子里掺一两句最像的（没练过的也掺，不放讲解）；头一题先看讲解，讲过就不再讲', () => { for (const d of te.days) { const own = d.qs.filter((q) => !q.re); expect(own).toHaveLength(20); expect(own.every((q) => q.form === 'te' || (q.k === 'line' && ALIKE.te.includes(q.form)))).toBe(true); expect(count(own, (q) => q.form !== 'te')).toBeGreaterThan(0); expect(count(own, (q) => q.form !== 'te')).toBeLessThan(4); expect(d.qs.slice(0, 2).every((q) => q.form === 'te')).toBe(true); } expect(te.days.map((d) => d.qs.filter((q) => q.teach).map((q) => q.form))).toEqual([['te'], []]); te.days.forEach(fine); });
  it('接着练：从头一种没练过的起，て形掺着', () => { expect(next(many, te.box, 'verb', 103)).toEqual({ form: 'type', first: true }); const qs = group(many, te.box, 103, { of: 'verb', seed: 'x' }); expect(forms(qs).sort()).toEqual(['te', 'type']); expect(count(qs, (q) => q.form === 'te')).toBeLessThanOrEqual(10); });
});
describe('隔两个月回来的', () => {
  const was = play(many, days(8), most9), qs = group(many, was.box, 170, { of: 'verb', seed: 'x' });
  it('头一组不开新的，先把以前的过一遍', () => { expect(next(many, was.box, 'verb', 170)).toBeNull(); expect(qs).toHaveLength(20); expect(qs.every((q) => Object.keys(was.box.tries).some((k) => k.endsWith(`/${q.form}`)) && !q.teach)).toBe(true); expect(new Set(qs.map(rule)).size).toBeGreaterThan(9); fine({ qs }); });
  it('过完这一遍，接着往下', () => { const back = play(many, [170, 171], all, {}, was.box); expect(back.days[1].form).toBeTruthy(); });
});
describe('每天都错む那一条的', () => {
  const run = play(many, days(14), (q, r) => (/\.mu$/.test(rule(q)) ? r() < 0.1 : r() < 0.9)), mu = (q: Ask) => /\.mu$/.test(rule(q));
  it('不会卡住：十四天，基本五种都开了', () => { expect(formRows(many, run.box, 'verb', 114).filter((f) => f.state === 'new').map((f) => f.id)).not.toContain('dic'); run.days.forEach(fine); });
  it('む每天都在，可是平均不到一组的四分之一，最多三分之一；换着词练', () => {
    const after = run.days.slice(2); for (const d of after) { expect(count(d.qs, mu), `第 ${d.day} 天`).toBeGreaterThan(0); expect(count(d.qs, mu) / d.qs.length, `第 ${d.day} 天`).toBeLessThanOrEqual(1 / 3); }
    expect(after.reduce((n, d) => n + count(d.qs, mu) / d.qs.length, 0) / after.length).toBeLessThan(0.25);
    expect(new Set(after.flatMap((d) => d.qs.filter(mu).map((q) => q.word.id))).size).toBeGreaterThan(6); expect(formRow(many, run.box, 'te', 114)!.rules.find((r) => r.rule.id === 'te.mu')!.state).toBe('on');
  });
  it('有新形的那天，它是最多的：就算て、た 都还不牢，也有八道往上', () => { for (const d of run.days.slice(1)) if (d.first) expect(count(d.qs, (q) => q.form === d.form && !q.re), `第 ${d.day} 天`).toBeGreaterThanOrEqual(8); });
  it('一天最多讲一种新的（头一天两种）', () => { expect(run.days.map((d) => count(d.qs, (q) => !!q.teach)).every((n, i) => n <= (i ? 1 : 2))).toBe(true); });
});
describe('て形头两天六成对、慢慢到九成的', () => {
  /** 每组开始前，这种形最近十二回点词尾几成对 */
  const walk = (right: Right, n = 14) => { const r = rand('慢'); let box = empty; const last = new Map<string, boolean[]>(), out: { day: number; form?: string; rate: number; te: number }[] = []; for (const day of days(n)) { const now = next(many, box, 'verb', day)?.form, xs = (last.get('te') ?? []).slice(-12); let qs = group(many, box, day, { of: 'verb', seed: `${day}` }); out.push({ day, form: now, rate: xs.length ? xs.filter(Boolean).length / xs.length : 1, te: count(qs, (q) => q.form === 'te' && q.k === 'tail') }); for (let i = 0; i < qs.length; i++) { const q = qs[i], y = right(q, r); if (q.k === 'tail') last.set(q.form, [...(last.get(q.form) ?? []), y]); box = mark(box, q, y, day, tick()); if (!y) qs = again(many, box, day, qs, i, `${day}/${i}`); } } return out; };
  const slow = (): Right => { let n = 0; return (q, r) => r() < (q.form === 'te' && q.k === 'tail' ? (n++ < 30 ? 0.6 : n < 50 ? 0.75 : 0.9) : 0.9); };
  it('不到八成，不往下走，最多四天；走过去了又不到八成的，每组至少四道て形', () => { const xs = walk(slow()), stay = xs.filter((x) => x.form === 'te'), went = xs.slice(xs.findIndex((x) => x.form === 'ta')); expect(stay.length).toBeGreaterThan(2); expect(stay.length).toBeLessThanOrEqual(4); if (stay.length < 4) expect(went[0].rate).toBeGreaterThanOrEqual(0.8); for (const x of went) if (x.rate < 0.8) expect(x.te, `第 ${x.day} 天`).toBeGreaterThanOrEqual(4); });
  it('一直只有七成的：四天也往下走，往后每组都有四道', () => { const xs = walk((q, r) => r() < (q.form === 'te' ? 0.65 : 0.95)), went = xs.slice(xs.findIndex((x) => x.form === 'ta')); expect(xs.filter((x) => x.form === 'te')).toHaveLength(4); const low = went.filter((x) => x.rate < 0.8); expect(low.length).toBeGreaterThan(3); expect(low.every((x) => x.te >= 4)).toBe(true); });
  it('学得好的照旧快：て形不超过三天，十四天到可能形往后', () => { const xs = walk((_q, r) => r() < 0.96); expect(xs.filter((x) => x.form === 'te').length).toBeLessThanOrEqual(3); expect(xs.some((x) => x.form === 'can')).toBe(true); });
});
describe('词尾九成对，句子里て和た老分不清的', () => {
  const said = (q: Ask) => q.k === 'line' && /^(te|ta)$/.test(q.form), run = play(many, days(14), (q, r) => r() < (said(q) ? 0.5 : 0.9)), plain = play(many, days(14), most9), lines = (x: Run) => x.days.flatMap((d) => d.qs).filter((q) => said(q) && !q.re).length;
  it('て、た的句子多给；句子一组不过半，词尾照样练', () => { expect(lines(run)).toBeGreaterThan(lines(plain)); for (const d of run.days.slice(2)) { expect(count(d.qs, (q) => q.k === 'line' && !q.re), `第 ${d.day} 天`).toBeLessThanOrEqual(10); expect(count(d.qs, (q) => q.k === 'tail'), `第 ${d.day} 天`).toBeGreaterThan(9); } run.days.forEach(fine); });
  it('不拦路：十四天，基本五种都开了；规则照样往熟里走', () => { const rows = formRows(many, run.box, 'verb', 114); expect(rows.find((f) => f.id === 'dic')!.state).not.toBe('new'); expect(rows.filter((f) => /^(te|ta)$/.test(f.id)).some((f) => f.use === 'on')).toBe(true); expect(rows.find((f) => f.id === 'te')!.rules.some((x) => x.state === 'done')).toBe(true); });
});
it('一半到八成对的：每种形最多停四天，也往下走', () => { const run = play(many, days(12), (_q, r) => r() < 0.68), stay = run.days.map((d) => d.form); for (const f of new Set(stay)) expect(stay.filter((x) => x === f).length, f).toBeLessThanOrEqual(4); expect(new Set(stay).size).toBeGreaterThan(2); run.days.forEach((d) => expect(d.qs.length).toBeLessThanOrEqual(26)); });
it('乱按的：不到一半对的，多少天都不往下走', () => { for (const when of [days(20), Array(12).fill(101), [101, 101, 102, 102, 103, 103]]) { const run = play(many, when, (_q, r) => r() < 0.15); expect(new Set(run.days.slice(1).map((d) => d.form)), `${when}`).toEqual(new Set(['masu'])); } });
describe('全熟了的', () => {
  const five = [hit(1), hit(1), hit(1), hit(2), hit(2)], said = [hit(1, true, 'line'), hit(2, true, 'line')], verbs = many.forms.filter((f) => f.of === 'verb'), box = boxOf(Object.fromEntries(verbs.flatMap((f) => { const ws = [...f.rules.flatMap((r) => r.eg.slice(0, 1)), '見る', '行く', '話す']; return many.lines.filter((l) => l.form === f.id).map((l): [string, FormTry[]] => [`${l.word}/${f.id}`, said]).concat(ws.map((w) => [`${w}/${f.id}`, [...said, ...five]])); })));
  it('还能练，没有「接着」的那种形；给没练过的词', () => {
    expect(formRows(many, box, 'verb', 5).map((f) => `${f.id}${f.state}`).every((x) => x.endsWith('done'))).toBe(true); expect(next(many, box, 'verb', 5)).toBeNull();
    const qs = group(many, box, 5, { of: 'verb', seed: 'x' }); expect(qs).toHaveLength(20); fine({ qs }); const tails = qs.filter((q) => q.k === 'tail'); expect(tails.filter((q) => !box.tries[q.id]?.some((t) => t.k === 'tail')).length).toBeGreaterThan(tails.length * 0.7);
  });
});
describe('一天连着练五组的', () => {
  const run = play(many, [101, 101, 101, 101, 101], most9), qs = run.days.flatMap((d) => d.qs);
  it('新的形不一天全倒给他：不算分三类，最多三种', () => { expect(forms(qs).filter((f) => f !== 'type').length).toBeLessThanOrEqual(3); expect(forms(qs).length).toBeGreaterThan(2); });
  it('也不老是那几题：同一个词同一种形，一天不超过四回，六成只出一回', () => { const n = new Map<string, number>(); for (const q of qs) n.set(q.id, (n.get(q.id) ?? 0) + 1); expect(Math.max(...[...n].filter(([k]) => !/^(来る|行く)/.test(k)).map(([, x]) => x))).toBeLessThanOrEqual(4); expect([...n.values()].filter((x) => x === 1).length / n.size).toBeGreaterThan(0.5); run.days.forEach(fine); });
  it('一直全对，一天也开不过三种；开够了就是练过的混着来', () => { const x = play(many, Array(9).fill(101), all); expect(forms(x.days.flatMap((d) => d.qs)).filter((f) => f !== 'type').length).toBe(3); expect(x.days.at(-1)!.form).toBeUndefined(); expect(x.days.at(-1)!.qs).toHaveLength(20); });
});
it('词库已经拿掉的词、没有的形：记录里有也不碍事', () => { const box = boxOf({ '沈む/te': [hit(100, false)], '読む/古い形': [hit(100)], 坏的: [hit(100)], '読む/type': [hit(100)] }); const qs = group(many, box, 101, { of: 'verb', seed: 'x' }); expect(qs).toHaveLength(20); expect(qs.every((q) => q.word.id !== '沈む')).toBe(true); expect(says(many, box, 101, { seed: 'x' })).toEqual([]); });
describe('只练一条规则', () => {
  it('词多的：三分之二是它，换着词；掺的键不一样，不看题按不对', () => { const qs = group(many, empty, 101, { of: 'verb', form: 'te', rule: 'te.mu', seed: 'x' }); expect(new Set(qs.slice(0, 6).map((q) => q.word.id)).size).toBeGreaterThan(3); expect(count(qs, (q) => rule(q) === 'te.mu')).toBeGreaterThan(12); });
  it('只有一个词的（行く）：短一点，掺词尾一样、变法不一样的（書く → 書いて）', () => { const qs = group(many, empty, 101, { of: 'verb', form: 'te', rule: 'te.iku', seed: 'x' }); expect(count(qs, (q) => q.word.id === '行く')).toBeGreaterThan(1); expect(count(qs, (q) => rule(q) === 'te.ku')).toBeGreaterThan(1); expect(qs.length).toBeLessThan(12); fine({ qs }); });
  it('只点词尾：句子里键上已经是变好的，练不到这条', () => { expect(group(many, empty, 101, { of: 'verb', form: 'te', rule: 'te.mu', seed: 'x' }).every((q) => q.k === 'tail')).toBe(true); });
  it('掺的挑像的：む 掺 う、く；食べる 掺 帰る、ある 这样る结尾的；で 掺 くて', () => {
    const with_ = (form: string, rule_: string, of: Of = 'verb') => group(many, empty, 101, { of, form, rule: rule_, seed: 'x' }).filter((q) => q.rule.id !== rule_), ids = (qs: Ask[]) => new Set(qs.map(rule));
    expect([...ids(with_('te', 'te.mu'))]).toEqual(expect.arrayContaining(['te.u', 'te.ku'])); const ru = with_('te', 'te.2'); expect(count(ru, (q) => q.word.kana.endsWith('る')) / ru.length).toBeGreaterThan(0.7); expect([...ids(with_('a-te', 'a-te.na', 'adj'))]).toContain('a-te.i');
  });
  it('只练「用对」：全是句子；它占三分之二，头两题是它，掺的最多两种、都是容易混的；分三类没有句子，给空的', () => {
    const box = play(many, days(40), all).box; for (const form of ['te', 'do', 'can', 'pass', 'dic']) { const qs = group(many, box, 150, { of: 'verb', form, rule: 'use', seed: 'x' }), rest = forms(qs).filter((f) => f !== form); expect(qs.length, form).toBeGreaterThan(8); expect(qs.every((q) => q.k === 'line')).toBe(true); expect(count(qs, (q) => q.form === form) / qs.length, form).toBeGreaterThanOrEqual(2 / 3); expect(qs.slice(0, 2).map((q) => q.form)).toEqual([form, form]); expect(rest.length, form).toBeGreaterThan(0); expect(ALIKE[form], form).toEqual(expect.arrayContaining(rest)); }
    expect(group(many, empty, 101, { of: 'verb', form: 'type', rule: 'use', seed: 'x' })).toEqual([]);
  });
  it('练整种形：掺的句子也只挑容易混的', () => { const box = play(many, days(40), all).box, qs = group(many, box, 150, { of: 'verb', form: 'pass', seed: 'x' }); expect(forms(qs).filter((f) => f !== 'pass').every((f) => ALIKE.pass.includes(f))).toBe(true); expect(count(qs, (q) => q.form === 'pass')).toBeGreaterThan(16); expect(qs.slice(0, 2).every((q) => q.form === 'pass')).toBe(true); });
  it('编号不对：空的', () => { expect(group(many, empty, 1, { of: 'verb', form: '没有', seed: 'x' })).toEqual([]); expect(group(many, empty, 1, { of: 'verb', form: 'te', rule: '没有', seed: 'x' })).toEqual([]); });
});
/** 同一天连着要 n 组，一组做完再要下一组 */
function drain(d: FormsData, from: FormBox, day: number, o: Omit<Want, 'seed'>, n = 20, right: Right = most9): Ask[][] { const r = rand('连着'), out: Ask[][] = []; let box = from; for (let g = 0; g < n; g++) { let qs = group(d, box, day, { ...o, seed: `${g}` }); for (let i = 0; i < qs.length; i++) { const y = right(qs[i], r); box = press(box, qs[i], y ? qs[i].key : wrongKey(qs[i], r), day).box; if (!y) qs = again(d, box, day, qs, i, `${g}/${i}`); } out.push(qs); } return out; }
describe('不管什么时候，要一组就有一组：同一天连着要二十组', () => {
  const lines = (d: FormsData, form: string) => linesOf(bookOf(d).forms.find((f) => f.form.id === form)!.rows).length > 0, L = (w: string, f: string) => [`${w}/${f}`, [hit(101, true, 'line')]] as [string, FormTry[]];
  const people: [string, FormBox][] = [['第一次来的', empty], ['练了十天的', play(many, days(10), most9).box], ['全熟了的', play(many, days(45), all).box], ['只练过放进句子的', boxOf(Object.fromEntries([L('待つ', 'te'), L('食べる', 'ta'), L('見る', 'nai'), L('行く', 'masu'), L('読む', 'dic')]))]];
  for (const [who, box] of people) {
    it(`${who}：接着练，动词、形容词`, () => { for (const of of ['verb', 'adj'] as Of[]) for (const day of [101, 200]) for (const qs of drain(many, box, day, { of })) { expect(qs.length, `${of} ${day}`).toBeGreaterThan(7); fine({ qs }); } });
    const each = (d: FormsData, of: Of, pick: (rows: { rule: { id: string } }[]) => (string | undefined)[]) => { for (const { form, rows } of bookOf(d).forms.filter((f) => f.form.of === of)) for (const x of pick(rows)) { if (x === 'use' && !lines(d, form.id)) continue; for (const qs of drain(d, box, 101, { of, form: form.id, rule: x }, 20, all)) { expect(qs.length, `${form.id} ${x}`).toBeGreaterThan(2); expect(qs.slice(0, 2).every((q) => q.form === form.id), `${form.id} ${x}`).toBe(true); } } };
    // 词少的小库，最容易没题
    it(`${who}：整种形、只练放进句子`, () => { each(data, 'verb', () => [undefined, 'use']); each(data, 'adj', () => [undefined, 'use']); }, 20_000);
    if (who === '第一次来的' || who === '全熟了的') for (const of of ['verb', 'adj'] as Of[]) it(`${who}：每条规则，${of}`, () => each(data, of, (rows) => rows.map((y) => y.rule.id)), 20_000);
  }
  it('一口气说：也说不完', () => { let box = play(many, days(13), most9).box; for (let g = 0; g < 20; g++) { const xs = says(many, box, 120, { seed: `${g}` }); expect(xs).toHaveLength(10); for (const x of xs) for (const s of x.shapes) box = mark(box, { id: s.id, form: s.form, k: 'say' as never }, true, 120); } });
  it('只练放进句子，当天都出过了，再来的是错过的在前', () => { const first = drain(many, empty, 101, { of: 'verb', form: 'te', rule: 'use' }, 1, () => true)[0]; expect(first.length).toBeGreaterThan(8); let box = empty; for (const l of many.lines.filter((x) => x.form === 'te')) box = mark(box, { id: `${l.word}/te`, form: 'te', k: 'line' }, l.word !== '食べる' && l.word !== '待つ', 101); expect(group(many, box, 101, { of: 'verb', form: 'te', rule: 'use', seed: 'x' }).map((q) => q.word.id)).toEqual(expect.arrayContaining(['待つ'])); });
});
/** 两天，一天两组，每题都按 pick 说的键。给回每答一题以后，那一行是什么状态 */
function two(d: FormsData, o: Omit<Want, 'seed'>, pick: (q: Ask) => string, rowOf: (box: FormBox, day: number) => string | null | undefined, from: FormBox = empty): { seen: string[]; end?: string | null } {
  let box = from; const seen: string[] = []; for (const [g, day] of [101, 101, 102, 102].entries()) { let qs = group(d, box, day, { ...o, seed: `${g}` }); for (let i = 0; i < qs.length; i++) { const x = press(box, qs[i], pick(qs[i]), day); box = x.box; seen.push(rowOf(box, day) ?? ''); if (!x.ok) qs = again(d, box, day, qs, i, `${g}/${i}`); } } return { seen, end: rowOf(box, 102) };
}
/** 老按一个键的，那一行哪一刻都不能是「已掌握」；老老实实全对的，第二天就是 */
function honest(d: FormsData) {
  for (const { form, rows } of bookOf(d).forms) {
    const f = { of: form.of, form: form.id };
    if (linesOf(rows).length) {
      const use = (box: FormBox, day: number) => formRow(d, box, form.id, day)!.use, o = { ...f, rule: 'use' };
      expect(two(d, o, (q) => (q.k === 'line' && q.keys.flat().some((k) => k.key === form.id) ? form.id : q.k === 'line' ? q.keys[0][0].key : ''), use).seen, `${form.id} 只按它`).not.toContain('done'); expect(two(d, o, (q) => q.key, use).end, `${form.id} 全对`).toBe('done');
      for (const at of [0, 1, 2]) expect(two(d, o, (q) => (q.k === 'line' ? q.keys.flat()[at].key : ''), use).seen, `${form.id} 只按第 ${at + 1} 格`).not.toContain('done');
    }
    for (const x of rows) { const row = (box: FormBox, day: number) => formRow(d, box, form.id, day)!.rules.find((y) => y.rule.id === x.rule.id)!.state, o = { ...f, rule: x.rule.id }; for (const key of new Set(x.words.map((w) => tail(x, w).key))) expect(two(d, o, () => key, row).seen, `${x.rule.id} 只按 ${key}`).not.toContain('done'); expect(two(d, o, (q) => q.key, row).end, `${x.rule.id} 全对`).toBe('done'); }
  }
}
/** 出得最多的那个占几成 */
const share = (xs: (string | number)[]) => { const n = new Map<string | number, number>(); for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1); return Math.max(...n.values()) / xs.length; };
/** 句子里，对的在第几格 */
const cellsOf = (qs: Ask[]) => qs.flatMap((q) => (q.k === 'line' ? [q.keys.flat().findIndex((k) => k.key === q.key)] : []));
describe('闭着眼睛按，过不了关', () => {
  for (const [who, d, box] of [['第一次来的', many, empty], ['都练过的', many, play(many, days(40), all).box]] as [string, FormsData, FormBox][]) {
    it(`${who}：只练一条规则，老按同一个键，最多对三分之二`, () => { for (const { form, rows } of bookOf(d).forms) for (const x of rows) for (const seed of ['a', 'b']) { const qs = group(d, box, 150, { of: form.of, form: form.id, rule: x.rule.id, seed }); expect(share(qs.map((q) => q.key)), `${x.rule.id} ${qs.map((q) => q.key)}`).toBeLessThanOrEqual(0.68); } }, 20_000);
    it(`${who}：放进句子，对的那格轮着来，不连着两句同一格`, () => { for (const { form, rows } of bookOf(d).forms) { if (!linesOf(rows).length) continue; for (const seed of ['a', 'b']) { const at = cellsOf(group(d, box, 150, { of: form.of, form: form.id, rule: 'use', seed })); expect(share(at), `${form.id} ${at}`).toBeLessThanOrEqual(0.34); expect(at.some((x, i) => i > 0 && x === at[i - 1]), `${form.id} ${at}`).toBe(false); } } });
  }
  it('自己挑一样练，两天老按一个键：没有一行「已掌握」；全对的，第二天就是', () => honest(many), 60_000);
  it('没练过别的形，只练放进句子：也掺三分之一，匀开；掺的不放讲解，不算练过那几种', () => {
    const qs = group(many, empty, 101, { of: 'verb', form: 'te', rule: 'use', seed: 'x' }), mixed = (q: Ask) => q.form !== 'te'; expect(count(qs, mixed) / qs.length).toBeGreaterThan(0.29); expect(mixed(qs[qs.length - 1])).toBe(true); expect(qs.filter((q) => q.teach).map((q) => q.form)).toEqual(['te']);
    let run = 0; for (const q of qs) { run = mixed(q) ? 0 : run + 1; expect(run).toBeLessThan(4); } let box: FormBox = { ...empty, seen: { te: 101 } }; for (const q of qs) box = press(box, q, q.key, 101).box; expect(formRows(many, box, 'verb', 101).filter((f) => f.state !== 'new').map((f) => f.id)).toEqual(['te']);
  });
  it('接着练十天：句子对的在哪一格，没有哪格过三成', () => { const at = play(many, days(10), most9).days.flatMap((d) => cellsOf(d.qs)); expect(at.length).toBeGreaterThan(40); expect(share(at)).toBeLessThan(0.3); });
  it('打乱的只有次序：键还是那几个，一行三个；同一个 seed 同一个次序；点词尾的键不动', () => {
    const ask = () => group(many, empty, 101, { of: 'verb', form: 'te', seed: 'x' }), qs = ask(); expect(qs).toEqual(ask()); const orders = new Set<string>();
    for (const q of qs) { if (q.k === 'tail') { expect(q.keys).toEqual(keysOf('te')); continue; } const own = line(bookOf(many).row.get(q.id)!, q.line, q.word).keys.flat(); expect([...q.keys.flat()].sort((a, b) => (a.key < b.key ? -1 : 1))).toEqual([...own].sort((a, b) => (a.key < b.key ? -1 : 1))); expect(q.keys.slice(0, -1).every((x) => x.length === 3)).toBe(true); orders.add(q.keys.flat().map((x) => x.key).join()); expect(judge(q, q.key).ok).toBe(true); }
    expect(orders.size).toBeGreaterThan(1);
  });
  it('「也对」的没记：这一组里不再来，往后还会出', () => { const only: FormsData = { ...many, lines: many.lines.filter((l) => l.form !== 'te' || ['待つ', '読む', '行く', '食べる'].includes(l.word)) }, want = { of: 'verb' as Of, form: 'te', rule: 'use' }, qs = group(only, empty, 101, { ...want, seed: 'x' }), ids = qs.map((q) => q.id); expect(new Set(ids).size).toBe(ids.length); expect(ids).toContain('待つ/te'); let box = empty; for (const q of qs) if (q.id !== '待つ/te') box = mark(box, q, true, 101, tick()); expect(group(only, box, 102, { ...want, seed: 'y' }).map((q) => q.id)).toContain('待つ/te'); });
});
describe('只练一条规则：掺的题按了它的键，它也错一回', () => {
  const qs = group(many, empty, 101, { of: 'verb', form: 'te', rule: 'te.mu', seed: 'x' });
  it('记在刚出过的、归它管的词上；按别的键不记；它自己的题没有', () => { let last = ''; for (const q of qs) { if (rule(q) === 'te.mu') { last = q.id; expect(q.trap).toBeUndefined(); continue; } const a = judge(q, 'んで'); expect([a.ok, a.blame]).toEqual([false, last]); expect(judge(q, 'んた').blame).toBeUndefined(); expect(judge(q, q.key).blame).toBeUndefined(); } });
  it('掺的答错了又来一回，还带着', () => { const at = qs.findIndex((q) => q.trap), x = again(many, empty, 101, qs, at, 's'), q = x.find((y) => y.re)!; expect(q.trap).toEqual(qs[at].trap); expect(judge(q, 'んで').blame).toBe(qs[at].trap!.id); });
  it('混着练、整种形没有', () => { expect([...group(many, empty, 101, { of: 'verb', form: 'te', seed: 'x' }), ...group(many, empty, 101, { of: 'verb', seed: 'x' })].some((q) => q.trap)).toBe(false); });
});
describe('答错了再来一回', () => {
  const qs = group(many, empty, 101, { of: 'verb', form: 'te', seed: 'x' });
  it('隔三题，同一条规则，换个词', () => { const at = qs.findIndex((q) => rule(q) === 'te.u'), x = again(many, empty, 101, qs, at, 's'); expect(x).toHaveLength(21); const q = x[at + 4]; expect([q.re, rule(q), q.k]).toEqual([true, 'te.u', qs[at].k]); expect(q.word.id).not.toBe(qs[at].word.id); expect(x.filter((y) => !y.re)).toEqual(qs); });
  it('一条规则管好几个词尾、各变各的：再来的还是这个词尾（書く 错了，来 聞く，不来 ある）', () => { let n = 0; for (const form of ['masu', 'nai', 'can', 'yo', 'ba', 'do', 'pass', 'make', 'dic']) for (const seed of ['a', 'b', 'c']) { const xs = group(many, empty, 101, { of: 'verb', form, seed }); xs.forEach((q, at) => { if (q.k !== 'tail' || q.rule.ends.length < 2 || q.rule.ends.length !== q.rule.to.length) return; const end = q.word.kana.slice(-1), mates = bookOf(many).row.get(q.id)!.words.filter((w) => w.kana.slice(-1) === end && w.id !== q.word.id && ![xs[at + 3], xs[at + 4]].some((y) => y?.word.id === w.id)); if (!mates.length) return; const y = again(many, empty, 101, xs, at, 's').find((z) => z.re)!; expect(y.word.kana.slice(-1), `${q.id} → ${y.id}`).toBe(end); expect(y.word.id).not.toBe(q.word.id); n++; }); } expect(n).toBeGreaterThan(60); });
  it('句子错了，这种形的句子都在这一组里了：还是这一句，隔三题再来；最后一题的不马上再来', () => { const few: FormsData = { ...many, lines: [...many.lines.filter((l) => l.form !== 'pass'), ...many.lines.filter((l) => l.form === 'pass').slice(0, 5)] }, xs = group(few, empty, 101, { of: 'verb', form: 'pass', rule: 'use', seed: 'x' }), x = again(few, empty, 101, xs, 0, 's'); expect(x).toHaveLength(xs.length + 1); const y = x.find((q) => q.re)!; expect([y.k, y.form]).toEqual(['line', 'pass']); });
  it('句子错了：换一句，还是这种形，不管哪条规则', () => { const at = qs.findIndex((q) => q.k === 'line'), x = again(many, empty, 101, qs, at, 's'), q = x[Math.min(qs.length, at + 4)]; expect([q.k, q.form, q.re]).toEqual(['line', 'te', true]); expect(qs.some((y) => y.k === 'line' && q.k === 'line' && y.line.id === q.line.id)).toBe(false); });
  it('剩的不到三题，放最后', () => { const x = again(many, empty, 101, qs, 19, 's'); expect(x).toHaveLength(21); expect(x[20].re).toBe(true); });
  it('再来的又错了，等明天；一条规则最多加两回，一组最多加六回', () => { const x = again(many, empty, 101, qs, 0, 's'); expect(again(many, empty, 101, x, 4, 's')).toHaveLength(21); const run = play(many, [101], () => false, { form: 'te' }); expect(run.days[0].qs).toHaveLength(26); });
  it('只有一个词的规则，还是它，不连着', () => { const at = qs.findIndex((q) => q.word.id === '行く'), x = again(many, empty, 101, qs, at, 's'); expect(x[Math.min(qs.length, at + 4)]).toMatchObject({ re: true, word: { id: '行く' } }); });
});
it('句子天天有；同一句不一天出两回，多半歇四天再出', () => {
  const run = play(many, days(20), most9), last = new Map<string, number>(); let soon = 0, n = 0;
  for (const d of run.days) { const ids = d.qs.flatMap((q) => (q.k === 'line' ? [q.line.id] : [])); expect(new Set(ids).size).toBe(ids.length); expect(ids.length, `第 ${d.day} 天`).toBeGreaterThanOrEqual(4); for (const id of ids) { n++; if (d.day - (last.get(id) ?? 0) < 4) soon++; last.set(id, d.day); } }
  expect(soon / n).toBeLessThan(0.2);
});
describe('看中文，一口气说', () => {
  const box = play(many, days(13), most9).box;
  it('十个词，不重复，每个词五个样子', () => { const xs = says(many, box, 120, { seed: 'x' }); expect(xs).toHaveLength(10); expect(new Set(xs.map((x) => x.word.id)).size).toBe(10); const y = xs.find((x) => x.word.id === '読む') ?? xs[0]; expect(y.shapes.map((s) => s.form)).toEqual(['masu', 'te', 'ta', 'nai', 'dic']); expect(y.shapes.every((s) => s.id === `${y.word.id}/${s.form}` && s.ja)).toBe(true); });
  it('刚说过的往后让', () => { const xs = says(many, box, 120, { seed: 'x' }); let b = box; for (const x of xs) for (const s of x.shapes) b = mark(b, { id: s.id, form: s.form, k: 'say' as never }, true, 120); const ys = says(many, b, 120, { seed: 'x' }); expect(ys.filter((y) => xs.some((x) => x.word.id === y.word.id))).toEqual([]); });
});
it('形容词：いい 一个词占四条规则，也不挨着、不扎堆（头一天两种形一起开，各两回）', () => { const run = play(many, days(12), most9, { of: 'adj' }); for (const d of run.days) { fine(d); expect(count(d.qs, (q) => q.word.id === 'いい' && q.k === 'tail' && !q.re), `第 ${d.day} 天`).toBeLessThanOrEqual(d.day === 101 ? 4 : 3); } });
it('刚开て形的那几天，以前的只有ます三条规则，也不拿它凑数', () => { const run = play(many, days(6), most9); for (const d of run.days.filter((x) => x.form === 'te')) expect(count(d.qs, (q) => q.form === 'te' && !q.re), `第 ${d.day} 天`).toBeGreaterThan(11); });
it('词少的小库，也出得满、不连着', () => { const run = play(data, days(6), most9); run.days.forEach(fine); expect(run.days.every((d) => d.qs.length >= 16)).toBe(true); });

const REAL = new URL('../../../content/forms.json', import.meta.url), real = existsSync(REAL) ? (JSON.parse(readFileSync(REAL, 'utf8')) as FormsData) : null;
describe.skipIf(!real)('真的变形库（生成出来了才查）', () => {
  const d = real!;
  it('每个词每种形，键上都按得到，都归着一条规则；对的键点了算对，别的键都说得出为什么', () => {
    const book = bookOf(d), miss = d.forms.flatMap((f) => f.rules.flatMap((x) => x.eg.map((w) => `${w}/${f.id}`))).filter((k) => !book.row.has(k)); expect(miss).toEqual([]);
    for (const row of new Set(book.row.values())) for (const w of row.words) { const q = tail(row, w); for (const k of q.keys.flat()) { const a = judge(q, k); expect(a.ok, `${q.id} ${k}`).toBe(k === q.key); expect(!!a.why, `${q.id} ${k}`).toBe(!a.ok); } }
  });
  it('每句都放得进题里：键不少于三个，原句的那个算对', () => { const book = bookOf(d); for (const l of d.lines) { const row = book.row.get(`${l.word}/${l.form}`)!, w = row?.words.find((x) => x.id === l.word); expect(w && canLine(w, l), l.id).toBe(true); const q = line(row, l, w!); expect(judge(q, q.key), l.id).toMatchObject({ ok: true, made: q.right.ja }); } });
  it('每条规则单练：不看题，老按它那个键，对不过三分之二多一点；每种形、每条规则、只练放进句子，同一天连着要五组都有', () => {
    for (const { form, rows } of bookOf(d).forms) for (const x of [undefined, 'use', ...rows.map((y) => y.rule.id)]) { if (x === 'use' && !linesOf(rows).length) continue; for (const qs of drain(d, empty, 101, { of: form.of, form: form.id, rule: x }, 5)) { const own = qs.filter((q) => !q.re); expect(own.length, `${form.id} ${x}`).toBeGreaterThan(2); if (x && x !== 'use') expect(count(own, (q) => q.rule.id === x) / own.length, `${form.id} ${x}`).toBeLessThan(0.7); } }
  });
  it('闭着眼睛按：每条规则老按同一个键，最多对三分之二；放进句子，没有哪格过三分之一', () => { for (const { form, rows } of bookOf(d).forms) { for (const x of rows) { const qs = group(d, empty, 101, { of: form.of, form: form.id, rule: x.rule.id, seed: 'x' }); expect(share(qs.map((q) => q.key)), x.rule.id).toBeLessThanOrEqual(0.68); } if (linesOf(rows).length) expect(share(cellsOf(group(d, empty, 101, { of: form.of, form: form.id, rule: 'use', seed: 'x' }))), form.id).toBeLessThanOrEqual(0.34); } });
  it('自己挑一样练，两天老按一个键：没有一行「已掌握」；全对的，第二天就是', () => honest(d), 120_000);
  it('练二十天：每组都守规矩，出得满', () => { for (const of of ['verb', 'adj'] as Of[]) { const run = play(d, days(20), most9, { of }); run.days.forEach((x) => { fine(x); expect(x.qs.length, `${of} ${x.day}`).toBeGreaterThan(16); }); } });
});
