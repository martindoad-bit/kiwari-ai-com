/** 句子的页面：看几句考几句、学到一半接得上、今天那张卡写的都是真的、去哪段对话不乱指。这里没有浏览器，页面画成一串字来看 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { common, due as dueCopy, quiz, review, sentences as words } from '../copy';
import { next } from '../memory';
import type { Grade, Mem, MemBox } from '../store';
import type { Unit } from '../types';
import { learned, news, shelves, type Own, type Phrases } from '.';
import { answered, extraFor, extraOf, FEW, finish, leave, open, questions, restOf, resume, scopeOf, unseen, type Group } from './group';
import { Far, Today } from './Home';
import { MOST } from '../progress';
import { setQuiet } from '../quiz';
import { countOf, queue } from './parts';
import { clipOf } from './Set';

const all = JSON.parse(readFileSync('../content/phrases.json', 'utf8')) as Phrases, DAY = 20820, IDS = all.groups.flatMap((g) => g.lines);
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: DAY + 3, last: DAY - 3, from: DAY - 9, n: 2, tries: [{ day: DAY - 3, g: 3, k: 'mean' }], ...x });
const box = (items: Record<string, Mem> = {}, lines = 5): MemBox => ({ items, set: { words: 10, lines } });
/** 记一回，跟 memory 的 mark 一样 */
const mark = (b: MemBox, id: string, g: Grade, day = DAY): MemBox => ({ ...b, items: { ...b.items, [id]: next(b.items[id], g, day, 'mean') } });
const start = (b: MemBox, goal = b.set.lines, from?: string): Group => open(b, all, DAY, goal, from)!;
const kept = new Map<string, string>();
beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); });

describe('一组', () => {
  it('五句看完就考，每句两样，十道；今天的份额正好用完', () => {
    let b = box(); const g = start(b); expect(g.ids).toEqual(unseen(b, all, DAY).slice(0, FEW)); const qs = questions(g, all); expect(qs).toHaveLength(10); for (const id of g.ids) expect(new Set(qs.filter((q) => q.id === id).map((q) => q.k)).size).toBe(2);
    for (const id of g.ids) b = mark(b, id, 3); expect(learned(b, DAY)).toBe(5); expect(restOf(g.goal, b, all, DAY).n).toBe(0);
  });
  it('一天学得多的，五句一组；不留一句的尾巴：一句话不连着问两回', () => { expect([1, 2, 5, 6, 7, 11, 20].map((n) => start(box({}, n)).ids.length)).toEqual([1, 2, 5, 3, 5, 5, 5]); });
  it('今天的学够了还要学：再给一组，算加学的，不算今天的', () => {
    let b = box(); for (const id of start(b).ids) b = mark(b, id, 3);
    const g = start(b); expect([g.ids.length, g.goal, restOf(g.goal, b, all, DAY)]).toEqual([5, 10, { n: 5, more: true }]); expect([box(), box({}, 20), box({}, 0)].map(extraOf)).toEqual([5, 10, 5]);
  });
  it('加学 10 句做一半退出：今天的新句子照旧是 0 个，跟首页一样；加学的还剩 5 个，隔着一组也接得上。都学完了，再给新的一份', () => {
    let b = box({}, 10); for (const id of unseen(b, all, DAY).slice(0, 10)) b = mark(b, id, 3);
    let g: Group = { ...start(b, extraFor(b, all, DAY).goal), at: 2 }; leave(g); expect([news(b, all, DAY).length, extraFor(b, all, DAY)]).toEqual([0, { goal: 20, n: 10 }]);
    for (const id of g.ids) b = mark(b, id, 3); finish(g); expect(resume(b, all, DAY)).toBeNull(); expect([news(b, all, DAY).length, extraFor(b, all, DAY)]).toEqual([0, { goal: 20, n: 5 }]);
    g = start(b, 20); leave(g); expect([resume(b, all, DAY), extraFor(b, all, DAY).n]).toEqual([null, 5]); leave({ ...g, at: 1 }); expect([resume(b, all, DAY)!.ids.length, extraFor(b, all, DAY).n]).toEqual([5, 5]);
    for (const id of g.ids) b = mark(b, id, 3); finish(g); expect(extraFor(b, all, DAY)).toEqual({ goal: 30, n: 10 }); expect(extraFor(b, all, DAY + 1).goal).toBe(10);
  });
  it('平常那 5 句学一半退出：看过、没考的还算没学，三处都是 5；考过几句，三处一起减', () => {
    let b = box(); const g = { ...start(b), at: 3 }; leave(g); expect([news(b, all, DAY).length, restOf(g.goal, b, all, DAY)]).toEqual([5, { n: 5, more: false }]);
    b = mark(b, g.ids[0], 3); expect([news(b, all, DAY).length, restOf(g.goal, b, all, DAY).n]).toEqual([4, 4]);
  });
  it('从一组里加学，键上写几个就是几个：那一组只剩两句，是两句；全学过了，是 0', () => {
    const g17 = all.groups.find((g) => g.id === '17')!, b = box({ ...Object.fromEntries(g17.lines.slice(2).map((id) => [id, mem()])), ...Object.fromEntries(unseen(box(), all, DAY).slice(0, 5).map((id) => [id, next(undefined, 3, DAY, 'mean')])) });
    expect(extraFor(b, all, DAY, '17')).toEqual({ goal: 7, n: 2 }); expect(start(b, 7, '17').ids).toHaveLength(2); expect(extraFor(box(Object.fromEntries(IDS.map((id) => [id, mem()]))), all, DAY).n).toBe(0);
  });
  it('从一组里点进来的，只出那一组的；那一组学完了，照先后往下；没有这一组的，当没写', () => {
    const g17 = all.groups.find((g) => g.id === '17')!, g = start(box(), 5, '17'); expect(g.ids.every((id) => g17.lines.includes(id))).toBe(true); expect(g.from).toBe('17');
    const b = box(Object.fromEntries(g17.lines.map((id) => [id, mem()]))), h = start(b, 5, '17'); expect(all.groups[0].lines).toEqual(expect.arrayContaining(h.ids.slice(0, 1))); expect(h.from).toBeUndefined(); expect(scopeOf(all, '99')).toBe(all);
  });
  it('200 句都学过了，没有下一组', () => { expect(open(box(Object.fromEntries(IDS.map((id) => [id, mem()]))), all, DAY, 5)).toBeNull(); });
});

describe('学到一半', () => {
  it('看到第三句关掉，回来还是第三句；考到一半的，考过的不再考', () => {
    let b = box(), g: Group = { ...start(b), at: 2 }; leave(g); expect(resume(b, all, DAY)).toEqual(g); expect(restOf(g.goal, b, all, DAY).n).toBe(5);
    g = { ...g, at: 5 }; const q = questions(g, all)[0]; b = mark(b, q.id, 3); g = answered(answered(g, q), q); leave(g); expect(questions(resume(b, all, DAY)!, all)).toHaveLength(9);
  });
  it('点了别的一组，听这回点的；主页的「继续学」接着上次那一组', () => { const b = box(), g = { ...start(b, 5, '17'), at: 1 }; leave(g); expect(resume(b, all, DAY, '17')).toEqual(g); expect(resume(b, all, DAY, '3')).toBeNull(); expect(resume(b, all, DAY)).toEqual(g); });
  it('过了夜、清空过记录、别的设备上学过了、存坏了，都当没有；考完了只留下学到第几句', () => {
    const b = box(), g = { ...start(b), at: 5 }, q = questions(g, all)[0], h = answered(g, q); leave(h);
    expect(resume(mark(b, q.id, 3), all, DAY)).toBeTruthy(); expect(resume(mark(b, q.id, 3), all, DAY + 1)).toBeNull(); expect(resume(b, all, DAY)).toBeNull(); leave(g); expect(resume(mark(b, q.id, 3), all, DAY)).toBeNull();
    for (const bad of ['', '{', 'null', '[]', '{"day":20820}', JSON.stringify({ ...g, ids: ['s:99-01'] }), JSON.stringify({ ...g, from: 3 })]) { kept.set('kiwari.lines.on', bad); expect(resume(b, all, DAY), bad).toBeNull(); }
    leave(g); expect(resume(b, all, DAY)).toBeTruthy(); finish(g); expect(resume(b, all, DAY)).toBeNull(); expect(JSON.parse(kept.get('kiwari.lines.on')!)).toMatchObject({ day: DAY, goal: 5, ids: [], asked: [], at: 0 });
  });
});

describe('今天复习几句', () => {
  const NONE = { cards: {}, book: [] }, own = (due: string[], away: string[] = []): Own => ({ lines: {}, due, cant: [], away }), note = (id: string) => ({ id, kind: 'line' as const, ja: `${id}です。`, zh: id, own: true as const, again: 0, at: (DAY - 5) * 86400000, from: { clip: '', line: 0, ja: '', zh: '', recording: '' } });
  const old = (n: number, x: Partial<Mem> = {}) => Object.fromEntries(IDS.slice(0, n).map((id) => [id, mem({ due: DAY, ...x })])), words = (n: number, x: Partial<Mem> = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`w:${i}`, mem({ due: DAY, ...x })]));
  it('答着答着，还剩几个跟着少：他自己收来的今天答过了，也不再算', () => {
    const book = ['u1', 'u2'].map(note), learn = { cards: {}, book }, full = { ...all, own: own(['n:u1', 'n:u2']) }, b = box(old(1));
    expect(queue(learn, b, full, DAY)).toEqual([IDS[0], 'n:u1', 'n:u2']); expect(queue(learn, mark(mark(b, 'n:u1', 1), IDS[0], 3), full, DAY)).toEqual(['n:u2']); expect(countOf(learn, b, all, null, DAY).due).toBe(3); expect(countOf(learn, b, all, own(['n:u1', 'n:u2']), DAY).due).toBe(3);
  });
  it('一天最多一百个，跟单词合着算；排到后面几天的只数句子，不把单词也说成句子', () => {
    const b = box({ ...words(200, { s: 3 }), ...old(40, { s: 9 }) }), x = countOf(NONE, b, all, null, DAY); expect(queue(NONE, b, all, DAY)).toHaveLength(x.due); expect(x.due + x.over).toBe(40); expect(x.over).toBeGreaterThan(0); expect(x.next).toBe(1);
    const y = countOf(NONE, box({ ...words(5), ...old(40) }), all, null, DAY); expect([y.due, y.over]).toEqual([40, 0]);
  });
  it('一百个做完了，今天的就完成了，剩下的照实写在后面', () => {
    const b = box({ ...words(MOST, { due: DAY + 9, last: DAY, tries: [{ day: DAY, g: 3, k: 'ear' }] }), ...old(14) }); expect(queue(NONE, b, all, DAY)).toEqual([]); expect(countOf(NONE, b, all, null, DAY)).toEqual({ due: 0, over: 14, next: 1 });
  });
  it('哪天又有，只看句子：单词明天来的不算；没学过句子的，说不出哪天', () => { expect(countOf(NONE, box({ ...words(3, { due: DAY + 1 }), ...old(2, { due: DAY + 4 }) }), all, null, DAY)).toEqual({ due: 0, over: 0, next: 4 }); expect(countOf(NONE, box(words(3, { due: DAY + 1 })), all, null, DAY).next).toBeNull(); });
  it('没网取不到的照样算进今天的：没考，不是没有', () => { const learn = { cards: {}, book: [note('u1')] }; expect(countOf(learn, box(), all, own([], ['n:u1']), DAY)).toMatchObject({ due: 1, over: 0 }); });
});

describe('今天那张卡', () => {
  const no = () => {}, show = (b: MemBox, p: Partial<Parameters<typeof Today>[0]>) => { const { groups } = shelves(b, all), html = renderToStaticMarkup(createElement(Today, { groups, at: groups.find((g) => g.now), fresh: 0, old: 0, over: 0, half: false, extra: 5, later: null, onLearn: no, onReview: no, ...p })); return { text: html.replace(/<[^>]*>/g, ''), green: (html.match(/btn primary/g) ?? []).length, main: html.match(/btn primary[^>]*>([^<]*)/)?.[1] }; };
  const some = box(Object.fromEntries(IDS.slice(0, 20).map((id) => [id, mem()]))), full = box(Object.fromEntries(IDS.map((id) => [id, mem()])));
  it('第一天：从哪一组学起、学几句，不提复习', () => { const { text, green } = show(box(), { fresh: 5 }); expect(text).toContain(all.groups[0].name); expect(text).toContain(words.learn(5)); expect(text).not.toContain('复习'); expect(green).toBe(1); });
  it('绿的只有一个：有到日子的是复习，学新的在它下面；没有到日子的才是学新的（裁决 140）；都做完了没有绿的，写着哪天再来，还想学也有得点', () => {
    const a = show(some, { fresh: 5, old: 7 }); expect([a.green, a.main, a.text.indexOf(words.review(7)) < a.text.indexOf(words.learn(5))]).toEqual([1, words.review(7), true]);
    const d = show(some, { fresh: 5 }); expect([d.green, d.main]).toEqual([1, words.learn(5)]); const e = show(some, { fresh: 5, half: true, old: 7 }); expect([e.green, e.main, e.text.includes(common.study.more)]).toEqual([1, words.review(7), true]);
    const b = show(some, { old: 7 }); expect(b.green).toBe(1); for (const x of [words.enough, words.review(7), words.extra(5)]) expect(b.text).toContain(x);
    const c = show(some, { later: 3 }); expect(c.green).toBe(0); for (const x of [words.entry(0, 0), words.extra(5), dueCopy.next(3)]) expect(c.text).toContain(x);
    expect(show(some, { fresh: 5 }).text).toContain(words.none);
  });
  it('今天的学到一半：绿的是「继续学」，写的是正学着的那一组，还有几个跟首页一样；上面有要复习的，写明是新句子，不跟复习的数混', () => {
    const at = shelves(some, all).groups.find((g) => g.id === '17')!, x = show(some, { fresh: 5, half: true, at }); expect(x.main).toBe(common.study.more); for (const w of [at.name, quiz.over.left(5)]) expect(x.text).toContain(w);
    const y = show(some, { fresh: 5, half: true, at, old: 7 }).text; expect(y).toContain(words.entry(5, 0)); expect(y).not.toContain(quiz.over.left(5));
  });
  it('份额学完了、加学到一半：写学完了，剩几个在键上，不是绿的，不说「今天还剩」；只剩几道没考的是「继续学」', () => {
    const a = show(some, { half: true, extra: 3 }); expect(a.green).toBe(0); for (const x of [words.entry(0, 0), words.extra(3)]) expect(a.text).toContain(x); expect(a.text).not.toContain('今天还剩');
    const b = show(some, { half: true, extra: 0, old: 3 }); expect([b.green, b.main]).toEqual([1, words.review(3)]); for (const x of [words.enough, common.study.more]) expect(b.text).toContain(x); expect(b.text).not.toMatch(/还剩 0|再学/);
  });
  it('排到后面几天的，几句照实写；今天的做完了，还想做也有得点，不是绿的', () => {
    const a = show(some, { fresh: 5, old: 7, over: 14 }); expect(a.main).toBe(words.review(7)); expect(a.green).toBe(1); const at = [words.review(7), dueCopy.later(14), words.learn(5)].map((x) => a.text.indexOf(x)); expect(at[0]).toBeGreaterThan(0); expect(at).toEqual([...at].sort((x, y) => x - y));
    const b = show(some, { over: 34, later: 1 }); expect(b.green).toBe(0); for (const x of [dueCopy.next(1), dueCopy.laterOnly(34), words.review(20)]) expect(b.text).toContain(x);
    const c = show(some, { fresh: 5, over: 14 }).text; expect(c).toContain(dueCopy.laterOnly(14)); expect(c).not.toContain(words.none);
  });
  it('开了「不方便出声」，紧挨着那个键说一句：开口说对才算已掌握；没开的、没有那个键的不说', () => {
    expect(show(some, { fresh: 5, old: 7 }).text).not.toContain(words.quiet); setQuiet(true);
    try { expect(show(some, { fresh: 5, old: 7 }).text).toContain(review.loud + words.quiet); expect(show(some, { later: 3 }).text).not.toContain(words.quiet); } finally { setQuiet(false); }
  });
  it('200 句都学过了，不再给「再学」', () => { const { text } = show(full, { extra: 0, old: 5 }); expect(text).toContain(words.all(200)); expect(text).toContain(words.review(5)); expect(text).not.toContain('再学'); });
  it('学到哪了：两个数都写，一开始就是 0', () => { const { them, me } = shelves(box(), all), text = renderToStaticMarkup(createElement(Far, { them, me })).replace(/<[^>]*>/g, ''); expect(text).toContain(words.known(0, 200)); expect(text).toContain(common.study.seen(0, 200)); });
});

it('「查看原对话」：那段里真有这一句，说的人也对；自测用的几段不去，免得先听了', () => {
  const l = { ja: 'はい。', side: 'me' as const }, clip = (id: string, use: string, isMe: boolean) => ({ id, use, lines: [{ ja: 'どうぞ。', isMe: false }, { ja: 'はい。', isMe }] }), u = (...clips: unknown[]) => ({ clips }) as Pick<Unit, 'clips'>;
  expect(clipOf(l, u(clip('1.1-01', 'exam', true), clip('1.1-02', 'main', false), clip('1.1-03', 'main', true)))).toEqual({ clip: '1.1-03', line: 1 }); expect(clipOf(l, u(clip('1.1-01', 'exam', true)))).toBeNull();
  let n = 0; for (const x of Object.values(all.lines)) { const at = clipOf(x, JSON.parse(readFileSync(`../content/${x.place}.json`, 'utf8')) as Unit); if (at) n++; } expect(n).toBeGreaterThan(50);
});
