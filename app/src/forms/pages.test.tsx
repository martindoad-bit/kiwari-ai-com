/** 变形的页面：对了自己走、错了停住、只记头一下、随时退出都算、头一回先出讲解。这里没有浏览器，页面画成一串字来看；怎么走在 walk.tsx，用假的页面、假的钟来试 */
import { readFileSync } from 'node:fs';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forms as words, quiz } from '../copy';
import type { FormBox, FormTry } from '../store';
import type { Sound } from '../quiz';
import { formRow, type Ask, type LineQ, type TailQ } from '.';
import type { FormsData } from './data';
import { boxOf, data, empty, hit, mark } from './forms.fixture';
import { Card, Keys, Over, Practice } from './Go';
import { Now } from './Home';
import { Lesson, saysMore } from './parts';
import { FormGo, FormOne, Forms, FormsGo, FormsSay, FormsWords } from './pages';
import { keep } from './Say';
import { alongOf, answer, begin, goesOn, learnt, missedOf, MOST, NONE, nowOf, onward, REST, scoreOf, step, teachOf, type Walk } from './walk';

/** 现在的记录、显不显示假名，页面从这里拿：没有浏览器的时候 useLearn 画不出来，换一个 */
const now = vi.hoisted(() => ({ box: { tries: {}, seen: {} }, kana: true }));
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => ({ prefs: { kana: now.kana, pace: 'normal' } }), getForms: () => now.box, useForms: () => now.box }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => true }));
vi.mock('../router', async (real) => ({ ...(await real<typeof import('../router')>()), usePath: () => '/form/te/go' }));

const DAY = 20800, no = () => {}, sound: Sound = { can: () => true, phone: () => false, on: () => false, play: async () => 'done', run: async () => {}, stop: no };
const html = <P extends object>(C: FunctionComponent<P>, p: P) => renderToStaticMarkup(createElement(C, p)), text = (s: string) => s.replace(/<rt[^>]*>.*?<\/rt>/g, '').replace(/<[^>]*>/g, ''), many = (s: string, c: string) => s.split(c).length - 1;
/** 记下来的每一笔，照学习记录那样存 */
function book(box: FormBox = empty) { const got: [string, boolean, FormTry['k']][] = []; let b = box; return { got, get box() { return b; }, save: (id: string, ok: boolean, k: FormTry['k']) => { got.push([id, ok, k]); b = mark(b, { id, k, form: id.split('/')[1] } as Parameters<typeof mark>[1], ok, DAY); return b; } }; }
type Opening = Parameters<typeof begin>[3];
const open = (box: FormBox = empty, want: Opening = { of: 'verb' }): Walk => begin(data, box, DAY, want, 'a');
const wrongOf = (q: Ask): string => (q.k === 'line' ? q.keys.flat().filter((k) => !q.line.also?.includes(k.key)).map((k) => k.key) : q.keys.flat()).find((k) => k !== q.key)!;
/** 一直答到完，bad 说哪几题故意错（从 0 起） */
function play(w: Walk, b: ReturnType<typeof book>, bad: (i: number) => boolean = () => false): Walk { for (let i = 0; nowOf(w); i++) { w = learnt(w); const q = nowOf(w)!; w = step(answer(w, bad(i) ? wrongOf(q) : q.key, data, DAY, b.save)); } return w; }
beforeEach(() => { now.box = empty; now.kana = true; });

describe('一题', () => {
  it('头一回碰到一种形，先出讲解：没按「开始练」，点键不算，也不记；按了才出题，后面同一种形不再出', () => {
    const b = book(); let w = open(); expect(teachOf(w)).toBe('type'); expect(answer(w, '1', data, DAY, b.save)).toBe(w); expect(b.got).toEqual([]);
    w = learnt(w); expect(teachOf(w)).toBeNull(); w = step(answer(w, nowOf(w)!.key, data, DAY, b.save)); expect(b.got).toHaveLength(1); expect([nowOf(w)!.form, teachOf(w)]).toEqual(['type', null]);
  });
  it('只记头一下：点错了再点对的、连着点两下，都不变，也不多记', () => {
    const b = book(), w = learnt(open()), q = nowOf(w)!, x = answer(w, wrongOf(q), data, DAY, b.save); expect(x.res).toMatchObject({ ok: false, key: wrongOf(q) });
    expect(answer(x, q.key, data, DAY, b.save)).toBe(x); expect(b.got).toEqual([[q.id, false, q.k]]); expect(x.log).toHaveLength(1);
  });
  it('「不知道」算没答对，照样说错在哪、隔几题再来', () => { const b = book(), w = learnt(open()), n = w.qs.length, x = answer(w, NONE, data, DAY, b.save); expect(x.res!.ok).toBe(false); expect(x.res!.why).toBeTruthy(); expect(x.qs.length).toBe(n + 1); expect(b.got[0][1]).toBe(false); });
  it('对了自己走；错了不走；对了可是他碰过，也不走', () => { const w = learnt(open()), q = nowOf(w)!, b = book(), ok = answer(w, q.key, data, DAY, b.save), bad = answer(w, wrongOf(q), data, DAY, b.save); expect([goesOn(w, false), goesOn(ok, false), goesOn(bad, false), goesOn(ok, true)]).toEqual([false, true, false, false]); });
});

describe('一组', () => {
  it('答到一半退出：答了几题就记了几笔，当场记的，不用等走完', () => { const b = book(); let w = open(); for (let i = 0; i < 7; i++) { w = learnt(w); w = answer(w, nowOf(w)!.key, data, DAY, b.save); expect(b.got).toHaveLength(i + 1); if (i < 6) w = step(w); } expect(Object.values(b.box.tries).flat()).toHaveLength(7); });
  it('错了的又来，也各记一笔，可是「一次答对几题」只数头一回', () => {
    const a = book(), x = play(open(), a); expect([scoreOf(x.log), a.got.length]).toEqual([{ ok: x.qs.length, all: x.qs.length }, x.qs.length]); expect(missedOf(x.log)).toEqual([]);
    const b = book(), y = play(open(), b, (i) => i < 3), all = y.qs.filter((q) => !q.re).length; expect(y.qs.length).toBe(all + 3); expect(b.got).toHaveLength(all + 3); expect(scoreOf(y.log)).toEqual({ ok: all - 3, all });
  });
  it('「还剩几个」只往下走：答错了停在那儿，不往回涨；最后一题是 1', () => {
    let w = open(); const b = book(), seen: number[] = [], line: number[] = [];
    for (let i = 0; nowOf(w); i++) { w = learnt(w); seen.push(w.left); const q = nowOf(w)!; w = answer(w, i % 4 ? q.key : wrongOf(q), data, DAY, b.save); seen.push(w.left); const { at, of } = alongOf(w); line.push(at / of); w = step(w); }
    expect(seen[0]).toBe(open().qs.length); expect(seen.at(-1)).toBe(1); for (const xs of [seen.map((n) => -n), line]) expect(xs).toEqual([...xs].sort((p, q) => p - q));
  });
  it('错过的规则一条一行，不重样：九对的只写他错的那一对，放进句子的一种形一行，分三类写是哪个词', () => {
    const box = boxOf(Object.fromEntries(['type', 'masu', 'te', 'ta', 'nai', 'dic'].flatMap((f) => ['読む', '行く', '食べる', 'する'].map((w) => [`${w}/${f}`, [hit(DAY - 3), hit(DAY - 2)]]))));
    const w = play(open(box, { of: 'verb', form: 'masu' }), book(box), () => true), xs = missedOf(w.log); expect(new Set(xs.map((x) => x.key)).size).toBe(xs.length); expect(xs.some((x) => x.line)).toBe(true);
    for (const x of xs.filter((m) => !m.line)) expect([x.ends.length, x.to.length]).toEqual([1, 1]);
    const t = play(open(box, { of: 'verb', form: 'type' }), book(box), () => true); const kinds = missedOf(t.log).filter((x) => x.form === 'type'); expect(kinds.length).toBeGreaterThan(3); for (const x of kinds) expect(x.word).toBeTruthy();
  });
});

describe('对了自己往下走', () => {
  /** 假的页面：听着哪些事、现在藏起来没有、有没有弹层 */
  const page = () => { const on = new Map<string, Set<() => void>>(), d = { hidden: false, sheet: false }; return Object.assign(d, { doc: { get hidden() { return d.hidden; }, querySelector: () => (d.sheet ? {} : null), addEventListener: (k: string, f: () => void) => void on.set(k, (on.get(k) ?? new Set()).add(f)), removeEventListener: (k: string, f: () => void) => void on.get(k)?.delete(f) } as unknown as Document, fire: (k: string) => [...(on.get(k) ?? [])].forEach((f) => f()), left: () => [...on.values()].reduce((n, x) => n + x.size, 0) }); };
  const go = (heard: Promise<number>, p = page()) => { const said: string[] = [], off = onward(p.doc, heard, { onRun: (ms) => void said.push(`run ${ms}`), onNext: () => void said.push('next'), onHalt: () => void said.push('halt') }); return { p, said, off }; };
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }); }); afterEach(() => { vi.useRealTimers(); });
  const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it('念完歇一下就走；没念完不走；走了就收摊', async () => {
    let done = (_: number) => {}; const { p, said } = go(new Promise((ok) => { done = ok; })); await later(3000); expect(said).toEqual([]);
    done(REST.said); await later(REST.said - 10); expect(said).toEqual([`run ${REST.said}`]); await later(20); expect(said.at(-1)).toBe('next'); expect(p.left()).toBe(0);
  });
  it('不出声的，停一下就走；有话要看的多停一会儿；声音一直放不完，也不会卡在这儿', async () => {
    expect(REST.said < REST.mute && REST.mute < REST.read).toBe(true);
    const a = go(Promise.resolve(REST.mute)); await later(REST.mute + 10); expect(a.said.at(-1)).toBe('next'); const b = go(new Promise(() => {})); await later(MOST + REST.said + 10); expect(b.said.at(-1)).toBe('next');
  });
  it('切出去了、弹层开着、他正按着：不走，停下来等他', async () => {
    const a = go(Promise.resolve(REST.mute)); await later(500); a.p.hidden = true; a.p.fire('visibilitychange'); a.p.hidden = false; await later(9000); expect(a.said).toEqual([`run ${REST.mute}`, 'halt']); expect(a.p.left()).toBe(0);
    const b = go(Promise.resolve(REST.mute)); await later(500); b.p.sheet = true; await later(9000); expect(b.said.at(-1)).toBe('halt');
    const c = go(Promise.resolve(REST.mute)); await later(500); c.p.fire('pointerdown'); await later(9000); expect(c.said.at(-1)).toBe('halt');
  });
  it('刚答完那 0.4 秒里碰了一下就松开的，不算；按着没松的，到点了也不走', async () => {
    const a = go(Promise.resolve(REST.mute)); await later(100); a.p.fire('pointerdown'); a.p.fire('pointerup'); await later(REST.mute); expect(a.said.at(-1)).toBe('next');
    const b = go(Promise.resolve(REST.mute)); await later(100); b.p.fire('pointerdown'); await later(9000); expect(b.said.at(-1)).toBe('halt');
  });
  it('走开了就收摊，不会过一会儿又往下走', async () => { const { p, said, off } = go(Promise.resolve(REST.said)); off(); await later(9000); expect([said, p.left()]).toEqual([[], 0]); });
});

describe('画出来', () => {
  const greens = (s: string) => many(s, 'btn primary'), run = (box: FormBox, want: Opening = { of: 'verb' }) => { now.box = box as typeof now.box; return html(Practice, { data, want, title: 'x', onClose: no }); };
  it('头一回：出来的是讲解和「开始练」，没有键；讲解看过了的，直接出题', () => {
    const a = run(empty); expect(a).toContain('fm-lesson'); expect(text(a)).toContain(words.teach); expect(a).not.toContain('fm-key'); expect(greens(a)).toBe(1);
    const b = run(boxOf({}, { te: DAY }), { of: 'verb', form: 'te' }); expect(b).not.toContain('fm-lesson'); expect(b).toContain('fm-key'); expect(text(b)).toContain(quiz.unknown); expect(greens(b)).toBe(0);
  });
  it('编号不对的规则、网址里乱写的：写找不到，不空着，也不坏', () => {
    expect(text(run(empty, { of: 'verb', form: 'te', rule: '没有' }))).toMatch(/找不到/); for (const C of [Forms, FormsGo, FormsSay, FormsWords]) expect(text(html(C, { of: 'x' }))).toMatch(/找不到/);
    for (const C of [FormOne, FormGo]) expect(text(html(C, { id: 'x' })).length).toBeGreaterThan(0);
  });
  /** 找一题：这种形的这个词，点词尾或者放进句子 */
  const find = (k: Ask['k'], form: string, word?: string): Ask => { const row = formRow(data, empty, form, DAY)!, rules = k === 'line' ? ['use'] : row.rules.map((r) => r.rule.id); for (const seed of 'abcdefghijklmnopqrst') for (const rule of rules) { const q = begin(data, boxOf({}, { [form]: 1 }), DAY, { of: 'verb', form, rule }, seed).qs.find((x) => x.k === k && x.form === form && (!word || x.word.id === word)); if (q) return { ...q, teach: undefined }; } throw new Error(`${k} ${word}/${form}`); };
  const res = (q: Ask, key: string) => answer({ ...open(), qs: [q], at: 0 }, key, data, DAY, book().save).res;
  const draw = (q: Ask, key?: string) => html(Card, { q, res: key === undefined ? null : res(q, key), zh: '用途', kana: true, sound, onHear: no, onHelp: no });
  it('键照给的先后摆，一行几个照最长的那一行，答了不换位置、不少一个；对的、错的标出来', () => {
    const q = find('tail', 'te', '読む') as TailQ, a = html(Keys, { q, res: null, kana: true, onPick: no }), b = html(Keys, { q, res: res(q, 'して'), kana: true, onPick: no }), at = (s: string) => [...s.matchAll(/grid-row:(\d);grid-column:(\d)/g)].map((m) => m[0]), mark = (s: string, m: string) => text(s.split('<button').find((x) => x.includes(`data-mark="${m}"`))!.replace(/^[^>]*>/, ''));
    expect(at(a)).toHaveLength(q.keys.flat().length); expect(new Set(at(a)).size).toBe(at(a).length); expect(at(b)).toEqual(at(a)); expect(a).toContain(`--cols:${Math.max(...q.keys.map((r) => r.length))}`);
    expect([mark(b, 'right'), mark(b, 'wrong')]).toEqual(['んで', 'して']); expect(a).not.toContain('data-mark');
  });
  it('没答：看不见答案。错了：他拼的划掉，对的写在旁边，一句话说错在哪，能再听；对了：没有划掉的，也不说错在哪', () => {
    const q = find('tail', 'te', '読む') as TailQ, a = draw(q), b = draw(q, 'して'), c = draw(q, 'んで'), d = draw(q, NONE);
    expect(text(a)).not.toContain('んで'); expect(a).toContain('fm-gap'); expect(b).toMatch(/<del[^>]*>読して<\/del>/); expect(text(b)).toContain('読んで'); expect(text(b)).toContain(words.why({ code: 'suru', word: '読む' }, q.word)); expect(b).toContain('fm-play');
    expect(c).not.toContain('<del'); expect(text(c)).toContain(quiz.right); expect(c).not.toContain('fm-why'); expect(d).not.toContain('<del'); expect(text(d)).toContain(quiz.unsaid); expect(text(d)).toContain('読んで');
  });
  it('放进句子点了「不知道」：写这里是哪种形，不写「不是（）」', () => { const q = find('line', 'te') as LineQ, s = text(draw(q, NONE)); expect(s).toContain(words.over.missed('te', '用途')); expect(s).not.toMatch(/不是|（）/); });
  it('讲解：每条规则一行。「练」和小签只有一种形那一页有', () => {
    const form = data.forms.find((f) => f.id === 'te')!, a = html(Lesson, { data, form, sound }), b = html(Lesson, { data, form, sound, row: formRow(data, boxOf({ '読む/te': [hit(DAY)] }), 'te', DAY)!, onOnly: no });
    expect([a, b].map((s) => many(s, 'class="fm-rule"'))).toEqual([form.rules.length, form.rules.length]); expect(a).not.toContain('fm-only'); expect(many(b, 'fm-only')).toBe(form.rules.length + 1); expect([a, b].map((s) => many(s, 'qz-tag'))).toEqual([0, 1]);
  });
  it('变形首页那张卡：一个绿的。没练过写「开始」；没有要往下走的写混着练；「看中文说」不是绿的', () => {
    const form = data.forms.find((f) => f.id === 'te')!, card = (p: Partial<Parameters<typeof Now>[0]>) => html(Now, { form, first: false, fresh: false, say: false, onGo: no, onSay: no, ...p });
    expect(text(card({ fresh: true }))).toContain(words.start); expect(text(card({}))).toContain(words.now.on); expect(text(card({ first: true }))).toContain(words.now.next); expect(text(card({ form: null, say: true }))).toMatch(new RegExp(`${words.mix.name}.*${words.say.title}`));
    for (const p of [{}, { fresh: true }, { form: null, say: true }]) expect(greens(card(p))).toBe(1);
  });
  it('一组完了：都对了没有「需要再练」；错过的才列', () => { const a = play(open(), book()), b = play(open(), book(), (i) => i === 0); expect(text(html(Over, { log: a.log, data, sound }))).not.toContain(quiz.over.wrong); expect(text(html(Over, { log: b.log, data, sound }))).toContain(quiz.over.wrong); });
});

describe('真的变形库', () => {
  const real = JSON.parse(readFileSync('../content/forms.json', 'utf8')) as FormsData, lesson = (id: string) => text(html(Lesson, { data: real, form: real.forms.find((f) => f.id === id)!, sound })), note = (id: string) => real.forms.flatMap((f) => f.rules).find((r) => r.id === id)!.note!;
  it('跟大字、例子一样的那句话不写；多说了一点的要写', () => {
    for (const [form, rules] of [['te', ['te.2', 'te.3']], ['nai', ['nai.2', 'nai.3']], ['a-nai', ['a-nai.na']]] as const) for (const r of rules) expect(lesson(form), r).not.toContain(note(r));
    for (const [form, rules] of [['te', ['te.u', 'te.ku']], ['nai', ['nai.1', 'nai.u', 'nai.aru']], ['dic', ['dic.2']], ['can', ['can.2', 'can.3']], ['ba', ['ba.ru']], ['pass', ['pass.ru']]] as const) for (const r of rules) expect(lesson(form), r).toContain(note(r));
  });
  it('关了「显示假名」，读音看不见了：来る 怎么念得写出来', () => { expect(lesson('te')).not.toContain(note('te.3')); now.kana = false; expect(lesson('te')).toContain(note('te.3')); });
  it('十七种形的讲解都画得出来，每条规则都有例子；一句话里没有词的照看得见的字比', () => { for (const f of real.forms) expect(many(html(Lesson, { data: real, form: f, sound }), 'fm-hear bare'), f.id).toBeGreaterThanOrEqual(f.rules.length); expect([saysMore('加て', ['て'], new Map()), saysMore('加て', ['で'], new Map())]).toEqual([false, true]); });
});

describe('看中文说', () => {
  const q = { k: 'say' as const, word: data.words[0], shapes: ['masu', 'te', 'ta', 'nai', 'dic'].map((f) => ({ id: `する/${f}`, form: f, ja: f, kana: f, recording: '' })) };
  it('切出去，只记他点了「没说对」的；点「下一个」再把别的记上，一种形一笔，不重', () => {
    const got: string[] = [], sent = new Set<string>(), save = (id: string, ok: boolean) => void got.push(`${id} ${ok}`); keep(q, ['する/te'], sent, false, save); expect(got).toEqual(['する/te false']);
    keep(q, ['する/te', 'する/nai'], sent, true, save); keep(q, ['する/te', 'する/nai'], sent, true, save); expect(got).toHaveLength(5); expect(got.filter((x) => x.endsWith('false'))).toEqual(['する/te false', 'する/nai false']);
  });
});
