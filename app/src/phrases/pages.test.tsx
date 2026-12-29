/** 句子的页面：看几句考几句、学到一半接得上、今天那张卡写的都是真的、去哪段对话不乱指。这里没有浏览器，页面画成一串字来看 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { common, due as dueCopy, quiz, sentences as words } from '../copy';
import { next } from '../memory';
import type { Grade, Mem, MemBox } from '../store';
import type { Unit } from '../types';
import { shelves, type Phrases } from '.';
import { answered, extraOf, FEW, forget, learned, leave, open, questions, restOf, resume, scopeOf, unseen, type Group } from './group';
import { Far, Today } from './Home';
import { queue } from './parts';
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
    for (const id of g.ids) b = mark(b, id, 3); expect(learned(b, DAY)).toBe(5); expect(restOf({ ...g, at: 5 }, b, all, DAY)).toBe(0);
  });
  it('一天学得多的，五句一组；不留一句的尾巴：一句话不连着问两回', () => { expect([1, 2, 5, 6, 7, 11, 20].map((n) => start(box({}, n)).ids.length)).toEqual([1, 2, 5, 3, 5, 5, 5]); });
  it('今天的学够了还要学：再给一组，「今天还剩几个」跟着往后挪', () => {
    let b = box(); for (const id of start(b).ids) b = mark(b, id, 3);
    const g = start(b); expect([g.ids.length, g.goal, restOf(g, b, all, DAY)]).toEqual([5, 10, 5]); expect([box(), box({}, 20), box({}, 0)].map(extraOf)).toEqual([5, 10, 5]);
  });
  it('从一组里点进来的，只出那一组的；那一组学完了，照先后往下；没有这一组的，当没写', () => {
    const g17 = all.groups.find((g) => g.id === '17')!, g = start(box(), 5, '17'); expect(g.ids.every((id) => g17.lines.includes(id))).toBe(true); expect(g.from).toBe('17');
    const b = box(Object.fromEntries(g17.lines.map((id) => [id, mem()]))), h = start(b, 5, '17'); expect(all.groups[0].lines).toEqual(expect.arrayContaining(h.ids.slice(0, 1))); expect(h.from).toBeUndefined(); expect(scopeOf(all, '99')).toBe(all);
  });
  it('200 句都学过了，没有下一组', () => { expect(open(box(Object.fromEntries(IDS.map((id) => [id, mem()]))), all, DAY, 5)).toBeNull(); });
});

describe('学到一半', () => {
  it('看到第三句关掉，回来还是第三句；考到一半的，考过的不再考', () => {
    let b = box(), g: Group = { ...start(b), at: 2 }; leave(g); expect(resume(b, all, DAY)).toEqual(g); expect(restOf(g, b, all, DAY)).toBe(3);
    g = { ...g, at: 5 }; const q = questions(g, all)[0]; b = mark(b, q.id, 3); g = answered(answered(g, q), q); leave(g); expect(questions(resume(b, all, DAY)!, all)).toHaveLength(9);
  });
  it('点了别的一组，听这回点的；主页的「继续学」接着上次那一组', () => { const b = box(), g = { ...start(b, 5, '17'), at: 1 }; leave(g); expect(resume(b, all, DAY, '17')).toEqual(g); expect(resume(b, all, DAY, '3')).toBeNull(); expect(resume(b, all, DAY)).toEqual(g); });
  it('过了夜、清空过记录、别的设备上学过了、存坏了，都当没有；一句都没看过的不记', () => {
    const b = box(), g = { ...start(b), at: 5 }, q = questions(g, all)[0], h = answered(g, q); leave(h);
    expect(resume(mark(b, q.id, 3), all, DAY)).toBeTruthy(); expect(resume(mark(b, q.id, 3), all, DAY + 1)).toBeNull(); expect(resume(b, all, DAY)).toBeNull(); leave(g); expect(resume(mark(b, q.id, 3), all, DAY)).toBeNull();
    for (const bad of ['', '{', 'null', '[]', '{"day":20820}', JSON.stringify({ ...g, ids: ['s:99-01'] }), JSON.stringify({ ...g, from: 3 })]) { kept.set('kiwari.lines.on', bad); expect(resume(b, all, DAY), bad).toBeNull(); }
    leave({ ...g, at: 0 }); expect(kept.size).toBe(0); leave(g); expect(kept.size).toBe(1); forget(); expect(kept.size).toBe(0);
  });
});

it('复习的一组答着答着，还剩几个跟着少：他自己收来的今天答过了，也不再算', () => {
  const own = { lines: {}, due: ['l:1.1-01/0', 'n:u1'], cant: [], away: [] }, b = box({ [IDS[0]]: mem({ due: DAY }) }), full = { ...all, own };
  expect(queue(b, full, DAY)).toEqual([IDS[0], 'l:1.1-01/0', 'n:u1']); expect(queue(mark(mark(b, 'n:u1', 1), IDS[0], 3), full, DAY)).toEqual(['l:1.1-01/0']);
});

describe('今天那张卡', () => {
  const no = () => {}, show = (b: MemBox, p: Partial<Parameters<typeof Today>[0]>) => { const { groups } = shelves(b, all), html = renderToStaticMarkup(createElement(Today, { groups, at: groups.find((g) => g.now), fresh: 0, old: 0, half: null, extra: 5, later: Infinity, onLearn: no, onReview: no, ...p })); return { text: html.replace(/<[^>]*>/g, ''), green: (html.match(/btn primary/g) ?? []).length }; };
  const some = box(Object.fromEntries(IDS.slice(0, 20).map((id) => [id, mem()]))), full = box(Object.fromEntries(IDS.map((id) => [id, mem()])));
  it('第一天：从哪一组学起、学几句，不提复习', () => { const { text, green } = show(box(), { fresh: 5 }); expect(text).toContain(all.groups[0].name); expect(text).toContain(words.learn(5)); expect(text).not.toContain('复习'); expect(green).toBe(1); });
  it('绿的只有一个：有新的是学新的，学完了是复习；都做完了没有绿的，写着哪天再来，还想学也有得点', () => {
    const a = show(some, { fresh: 5, old: 7 }); expect([a.green, a.text.includes(words.learn(5)), a.text.includes(words.review(7))]).toEqual([1, true, true]);
    const b = show(some, { old: 7 }); expect(b.green).toBe(1); for (const x of [words.enough, words.review(7), words.extra(5)]) expect(b.text).toContain(x);
    const c = show(some, { later: 3 }); expect(c.green).toBe(0); for (const x of [words.entry(0, 0), words.extra(5), dueCopy.next(3)]) expect(c.text).toContain(x);
    expect(show(some, { fresh: 5 }).text).toContain(words.none);
  });
  it('学到一半的是「继续学」，写的是正学着的那一组；只剩几道没考的，不写「还剩 0 个」', () => {
    const at = shelves(some, all).groups.find((g) => g.id === '17')!, x = show(some, { fresh: 5, half: 3, at }).text; for (const w of [at.name, quiz.over.left(3), common.study.more]) expect(x).toContain(w); expect(show(some, { half: 0 }).text).not.toMatch(/还剩 0/);
  });
  it('200 句都学过了，不再给「再学」', () => { const { text } = show(full, { extra: 0, old: 5 }); expect(text).toContain(words.all(200)); expect(text).toContain(words.review(5)); expect(text).not.toContain('再学'); });
  it('学到哪了：两个数都写，一开始就是 0', () => { const { them, me } = shelves(box(), all), text = renderToStaticMarkup(createElement(Far, { them, me })).replace(/<[^>]*>/g, ''); expect(text).toContain(words.known(0, 200)); expect(text).toContain(common.study.seen(0, 200)); });
});

it('「查看原对话」：那段里真有这一句，说的人也对；自测用的几段不去，免得先听了', () => {
  const l = { ja: 'はい。', side: 'me' as const }, clip = (id: string, use: string, isMe: boolean) => ({ id, use, lines: [{ ja: 'どうぞ。', isMe: false }, { ja: 'はい。', isMe }] }), u = (...clips: unknown[]) => ({ clips }) as Pick<Unit, 'clips'>;
  expect(clipOf(l, u(clip('1.1-01', 'exam', true), clip('1.1-02', 'main', false), clip('1.1-03', 'main', true)))).toEqual({ clip: '1.1-03', line: 1 }); expect(clipOf(l, u(clip('1.1-01', 'exam', true)))).toBeNull();
  let n = 0; for (const x of Object.values(all.lines)) { const at = clipOf(x, JSON.parse(readFileSync(`../content/${x.place}.json`, 'utf8')) as Unit); if (at) n++; } expect(n).toBeGreaterThan(50);
});
