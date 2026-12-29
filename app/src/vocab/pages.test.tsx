/** 单词的页面：看几个考几个、学到一半接得上、今天那张卡写的都是真的。这里没有浏览器，页面画成一串字来看 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { due as dueCopy, vocab as words } from '../copy';
import { next, stateOf } from '../memory';
import type { Grade, MemBox } from '../store';
import { books, keyOf, learned } from '.';
import { allAsked, answered, check, extraOf, FEW, forget, leave, LONG, nextWord, open, questions, restOf, resume, unseen, type Group } from './group';
import { Far, Today } from './Home';
import { all, boxOf, ids, mem } from './vocab.fixture';

const DAY = 20800, can = () => true;
/** 记一回，跟 parts.tsx 的 mark 一样 */
const mark = (b: MemBox, id: string, g: Grade, day = DAY): MemBox => ({ ...b, items: { ...b.items, [keyOf(id)]: next(b.items[keyOf(id)], g, day, 'ear') } });
const start = (b: MemBox, goal = b.set.words): Group => open(b, all, DAY, goal)!;
/** 一直说不认识，看到该考为止 */
const look = (g: Group, b: MemBox): Group => { for (let w = nextWord(g, b, all, DAY); w; w = nextWord(g, b, all, DAY)) g = { ...g, ids: [...g.ids, w.id], seen: g.seen + 1 }; return g; };
const kept = new Map<string, string>();
beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); });

describe('一组', () => {
  it('看五个就考，一个词三种问法各一回，十五道装得进一组；一天十个是两组', () => {
    let b = boxOf(), g = look(start(b), b); expect(g.ids).toEqual(ids.length ? unseen(b, all, DAY).slice(0, FEW) : []);
    const qs = questions(g, all, { can }); expect(qs).toHaveLength(15); for (const id of g.ids) expect(new Set(qs.filter((q) => q.id === keyOf(id)).map((q) => q.k)).size).toBe(3);
    for (const id of g.ids) b = mark(b, id, 3); g = look(start(b, g.goal), b); expect([g.want, g.goal]).toEqual([5, 10]);
    for (const id of g.ids) b = mark(b, id, 3); expect(learned(b, DAY)).toBe(10);
  });
  it('不留一个词的尾巴：六个一起考；再少的，有几个是几个', () => { expect([1, 2, 5, 6, 7, 11, 30].map((n) => start(boxOf({}, { words: n })).want)).toEqual([1, 2, 5, 6, 5, 5, 5]); });
  it('说认识又考对的不占份额，也不算在这一组里；攒不够的，翻过十张有几个考几个', () => {
    let b = boxOf(), g = start(b); const first = nextWord(g, b, all, DAY)!; g = { ...g, ids: [first.id], seen: 1 };
    while (g.seen < LONG) { const w = nextWord(g, b, all, DAY)!; expect(w).toBeTruthy(); b = mark(b, w.id, 4); g = { ...g, seen: g.seen + 1 }; }
    expect(nextWord(g, b, all, DAY)).toBeNull(); expect([learned(b, DAY), restOf(g, b, all, DAY)]).toEqual([0, 9]);
    // 一个不认识的都没有，就一直往下翻
    expect(nextWord({ ...g, ids: [], seen: 99 }, b, all, DAY)).toBeTruthy();
  });
  it('今天的学够了还要学：再给一组，「今天还有几个」跟着往后挪，不写 0 个', () => {
    let b = boxOf(); for (const id of unseen(b, all, DAY).slice(0, 10)) b = mark(b, id, 3);
    const g = start(b); expect([g.want, g.goal, restOf(g, b, all, DAY)]).toEqual([5, 15, 5]); expect(start(b, 10 + extraOf(b)).goal).toBe(20);
    expect([boxOf({}, { words: 50 }), boxOf({}, { words: 5 }), boxOf({}, { words: 0 })].map(extraOf)).toEqual([10, 5, 10]);
  });
  it('2000 个都学过了，没有下一组；只剩两个，就给两个', () => {
    const full = boxOf(Object.fromEntries(ids.map((id) => [keyOf(id), mem()]))), two = { ...full, items: Object.fromEntries(Object.entries(full.items).slice(2)) };
    expect(open(full, all, DAY, 10)).toBeNull(); expect(start(two).want).toBe(2);
  });
  it('认识的那一题：听音；放不出声的换看中文选日文', () => { const w = all.words.会社; expect(check(w, all, boxOf(), 'a', { can })!.k).toBe('ear'); expect(check(w, all, boxOf(), 'a', { can: () => false })!.k).toBe('zh'); });
});

describe('学到一半', () => {
  it('看到一半的接着往下看，看过的不用再看；考到一半的，考过的不再考', () => {
    const b = boxOf(); let g = start(b); for (let i = 0; i < 3; i++) g = { ...g, ids: [...g.ids, nextWord(g, b, all, DAY)!.id], seen: i + 1 };
    leave(g); const back = resume(b, all, DAY)!; expect(back).toEqual(g); expect(g.ids).not.toContain(nextWord(back, b, all, DAY)!.id);
    g = { ...look(g, b), quiz: true }; const qs = questions(g, all, { can }), done = mark(b, g.ids[0], 3); g = answered(answered(g, qs.find((q) => q.id === keyOf(g.ids[0]))!), qs.find((q) => q.id === keyOf(g.ids[0]))!); leave(g);
    expect(questions(resume(done, all, DAY)!, all, { can })).toHaveLength(14);
  });
  it('考到一半点了「不方便出声」，或者又能出声了：开考时定下的几道答完就算完，不留尾巴', () => {
    const b = boxOf(), g0 = look(start(b), b), qs = questions(g0, all, { can: () => false }); expect(qs).toHaveLength(10); let g: Group = { ...g0, quiz: true };
    for (const q of qs) { expect(allAsked(g, qs)).toBe(false); g = answered(g, q); } expect(allAsked(g, qs)).toBe(true); expect(questions(g, all, { can })).toHaveLength(5);
  });
  it('过了夜、清空过记录、别处学过了、存坏了，都当没有；一个都没攒下的不记', () => {
    const b = boxOf(), g = { ...look(start(b), b), quiz: true as const }, q = questions(g, all, { can })[0], id = q.id.slice(2); leave(answered(g, q));
    expect(resume(mark(b, id, 3), all, DAY)).toBeTruthy(); expect(resume(mark(b, id, 3), all, DAY + 1)).toBeNull(); expect(resume(b, all, DAY)).toBeNull();
    expect(resume(boxOf({ [keyOf(id)]: mem({ from: DAY - 9 }) }), all, DAY)).toBeNull();
    for (const bad of ['', '{', 'null', '[]', '{"day":20800}', JSON.stringify({ ...g, ids: ['没有这个词'] })]) { kept.set('kiwari.words.on', bad); expect(resume(b, all, DAY), bad).toBeNull(); }
    leave(g); expect(kept.size).toBe(1); leave(start(b)); expect(kept.size).toBe(0); leave(g); forget(); expect(kept.size).toBe(0);
  });
});

describe('今天那张卡', () => {
  const no = () => {}, show = (b: MemBox, p: Partial<Parameters<typeof Today>[0]>) => { const html = renderToStaticMarkup(createElement(Today, { rows: books(b, all, stateOf), fresh: 0, old: 0, half: null, extra: 10, soon: Infinity, later: 0, onLearn: no, onReview: no, ...p })); return { text: html.replace(/<[^>]*>/g, ''), green: (html.match(/btn primary/g) ?? []).length }; };
  const some = boxOf(Object.fromEntries(ids.slice(0, 40).map((id) => [keyOf(id), mem()]))), full = boxOf(Object.fromEntries(ids.map((id) => [keyOf(id), mem()])));
  it('第一天：从哪本学起、学几个，不提复习', () => { const { text, green } = show(boxOf(), { fresh: 10 }); expect(text).toContain(all.books[0].name); expect(text).toContain(words.learn(10)); expect(text).not.toContain('复习'); expect(green).toBe(1); });
  it('绿的只有一个：有新词是学新词，新词学完了是复习；都做完了没有绿的，写着哪天再来，还想学也有得点', () => {
    const a = show(some, { fresh: 10, old: 7 }); expect([a.green, a.text.includes(words.learn(10)), a.text.includes(words.review(7))]).toEqual([1, true, true]);
    const b = show(some, { old: 7 }); expect(b.green).toBe(1); for (const x of [words.enough, words.review(7), words.extra(10)]) expect(b.text).toContain(x);
    const c = show(some, { soon: 3 }); expect(c.green).toBe(0); for (const x of [words.entry(0, 0), words.extra(10), dueCopy.next(3)]) expect(c.text).toContain(x);
    expect(show(some, { fresh: 10 }).text).toContain(words.none);
  });
  it('到日子的太多，排到后面几天的写出来：做之前、做完了都写，不写「没有要复习的」「下次复习」', () => {
    for (const p of [{ fresh: 10, old: 100 }, { fresh: 10 }, { old: 100 }, { soon: 1 }]) { const { text } = show(some, { ...p, later: 186 }); expect(text).toContain(dueCopy.later(186)); expect(text).not.toContain(words.none); expect(text).not.toContain(dueCopy.next(1)); }
  });
  it('学到一半的是「继续学」；只剩几道没考、今天没有新词了，也接得上，不写「还有 0 个」', () => {
    expect(show(some, { fresh: 10, half: 7 }).text).toContain(words.done.part(7)); const x = show(some, { half: 0 }).text; expect(x).toContain(words.done.more); expect(x).not.toMatch(/还有 0/);
  });
  it('2000 个都学过了，不再给「再学」', () => { const { text } = show(full, { extra: 0, old: 5 }); expect(text).toContain(words.all(2000)); expect(text).toContain(words.review(5)); expect(text).not.toContain('再学'); });
  it('学到哪了：两个数都写，一开始就是 0', () => { const text = renderToStaticMarkup(createElement(Far, { seen: 42, mastered: 0, all: 2000 })).replace(/<[^>]*>/g, ''); expect(text).toContain(words.known(0, 2000)); expect(text).toContain(words.books.seen(42, 2000)); });
});
