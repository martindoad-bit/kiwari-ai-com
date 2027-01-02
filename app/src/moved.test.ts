import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Topic } from './course';
import type { FormsData } from './forms/data';
import { goesTo, moved, pageOf } from './moved';
import type { Phrases } from './phrases';
import type { Vocab } from './vocab';

/** 开关自己拨，不看 flags.ts 现在写的是开是关：哪天关掉一个，这里不拦 */
const ON = { atlas: true, words: true, lines: true, towns: true, start: true, forms: true };
const set = vi.hoisted(() => ({ on: {} as Record<string, boolean> }));
vi.mock('./flags', () => ({ FLAGS: new Proxy({}, { get: (_, k: string) => set.on[k] }) }));
beforeEach(() => { set.on = { ...ON }; });
const file = <T>(name: string): T => JSON.parse(readFileSync(`../content/${name}.json`, 'utf8')) as T;

it('旧地址都到得了新的页面', () => {
  for (const [from, to] of [
    ['/book', '/review'], ['/saved', '/review'], ['/find', '/search'], ['/find?q=%E8%A2%8B%E5%AD%90', '/search?q=%E8%A2%8B%E5%AD%90'], ['/find?say=1&at=1', '/search'],
    ['/scenes', '/'], ['/go', '/play'], ['/listen/1.1', '/play'], ['/play/1.1-01/say', '/tell/1.1-01'],
    ['/unit/1.1/phrases', '/unit/1.1'], ['/unit/1.1/phrases?ask=say', '/say/1.1'], ['/unit/1.1/phrases?at=1.1-Q1%2F3', '/ask/1.1-Q1'], ['/unit/1.1/phrases?ask=1.1-Q2', '/ask/1.1-Q2'],
    ['/unit/1.1/quick', '/drill/1.1'], ['/unit/1.1/test', '/try/1.1'],
    // V18 的课程、口语、复习
    ['/basics', '/words'], ['/basics?t=words', '/words'], ['/basics/go', '/words/go'], ['/basics/go?more=1', '/words/go'], ['/basics/lesson/1-03', '/words'],
    ['/basics/words', '/words'], ['/basics/words/1-2', '/words/book/c1'], ['/basics/words/5-4', '/words/book/c5'], ['/basics/words/w-8', '/words/book/go'], ['/basics/words/w-40', '/words/book/work'], ['/basics/words/w-41', '/words'], ['/basics/words/x', '/words'],
    ['/speak/swap', '/speak'], ['/speak/three', '/speak/topic'], ['/speak/three?t=dinner', '/speak/topic?t=dinner'], ['/speak/three?t=last-night', '/speak/topic'], ['/speak/three?t=japanese', '/speak/topic'],
    ['/review/go?talk=1.1-02', '/review'],
  ]) { expect(moved(from), from).toBe(to); expect(goesTo(from), from).toBe(to); expect(goesTo(to), `${to} 还要再搬`).toBeNull(); expect(pageOf(to), to).not.toMatchObject({ page: 'missing' }); expect(pageOf(from), from).toEqual({ to }); }
});
it('V18 的每个话题都有去处：还在的到那个话题，换掉的到选话题那页', () => {
  const now = new Set(file<Topic[]>('topics').map((x) => x.id));
  for (const id of 'dinner breakfast weather last-weekend bought drink last-night near-home unwell came-by hobby music watching season likes cooking favourite-shop been-to japanese gift rainy-day tired this-weekend exercise left-behind shop-or-online walk-or-ride try-learning tomorrow invite'.split(' '))
    expect(moved(`/speak/three?t=${id}`), id).toBe(now.has(id) ? `/speak/topic?t=${id}` : '/speak/topic');
});
it('V18 的每张词汇表，都到收了它的那本词书', () => {
  const { books } = file<Vocab>('vocab'), core = Array.from({ length: 20 }, (_, i) => `${Math.floor(i / 4) + 1}-${(i % 4) + 1}`), rest = Array.from({ length: 40 }, (_, i) => `w-${i + 1}`);
  for (const id of [...core, ...rest]) { const to = moved(`/basics/words/${id}`); expect(books.map((b) => `/words/book/${b.id}`), id).toContain(to); }
  // 抽几张对名字：词书里的一组，就是原来的一张
  for (const [id, name] of [['1-3', '没听懂、没听清'], ['3-4', '车站、广播'], ['w-1', '应答、感叹'], ['w-12', '购物、退换'], ['w-21', '数量、大小'], ['w-33', '心情、想法'], ['w-40', '学校、社会']]) expect(moved(`/basics/words/${id}`), id).toBe(`/words/book/${books.find((b) => b.sets.some((s) => s.name === name))!.id}`);
});
const NOW = ['/', '/scene/1', '/unit/1.1', '/unit/0.3/bank?of=*', '/play', '/play/1.1-01/3', '/ask/1.1-Q1', '/search?q=x', '/me', '/detail/5.L1', '/words', '/words/learn', '/words/learn?more=1', '/words/go', '/words/book/c1', '/lines', '/lines/learn', '/lines/learn?from=2&more=1', '/lines/go', '/lines/2', '/review', '/review?add=%E6%9C%AC', '/review/go', '/review/go?more=1', '/start', '/speak', '/speak/reply', '/speak/topic', '/speak/topic?t=dinner', '/forms/verb', '/forms/adj', '/forms/verb/go', '/forms/verb/say', '/forms/verb/words', '/form/te', '/form/te/go', '/form/te/go?rule=te.mu', '/form/a-te', '/form/a-te/go', '/atlas', '/atlas?town=snow', '/atlas?town=fuji'];
it('现在的地址不动，也都认得', () => { for (const p of NOW) { expect(goesTo(p), p).toBeNull(); expect(pageOf(p), p).not.toMatchObject({ page: 'missing' }); } });

it('哪一页、占不占满屏、亮哪个标签、直接打开的返回去哪', () => {
  for (const [path, want] of [
    ['/', { page: 'home', full: false, tab: 'home' }],
    ['/words', { page: 'words', full: false, tab: 'home', up: '/' }], ['/words/learn?more=1', { page: 'wordsLearn', full: true, up: '/words' }], ['/words/go', { page: 'wordsGo', full: true, up: '/words' }], ['/words/book/c1', { page: 'wordsBook', id: 'c1', full: false, tab: 'home', up: '/words' }],
    ['/lines', { page: 'lines', full: false, tab: 'home', up: '/' }], ['/lines/learn?from=2', { page: 'linesLearn', full: true, up: '/lines' }], ['/lines/go', { page: 'linesGo', full: true, up: '/lines' }], ['/lines/2', { page: 'linesGroup', id: '2', full: false, tab: 'home', up: '/lines' }],
    ['/review', { page: 'review', full: false, tab: 'review' }], ['/review/go', { page: 'reviewGo', full: true, up: '/review' }],
    ['/start', { page: 'start', full: true, up: '/' }], ['/speak', { page: 'speak', full: false, tab: 'home', up: '/' }], ['/speak/reply', { page: 'reply', full: true, up: '/speak' }], ['/speak/topic', { page: 'topic', full: true, up: '/speak' }], ['/speak/topic?t=dinner', { page: 'topic', full: true, up: '/speak/topic' }],
    ['/atlas?town=snow', { page: 'atlas', full: false, tab: 'atlas' }], ['/records', { page: 'records', full: false, tab: 'me', up: '/me' }],
    ['/play/1.1-01/3', { page: 'play', id: '1.1-01', line: '3', full: true, up: '/' }], ['/ask/1.1-Q1', { page: 'ask', id: '1.1-Q1', full: true, up: '/unit/1.1' }], ['/unit/0.3/bank?of=*', { page: 'bank', id: '0.3', full: true, up: '/unit/0.3' }],
    ['/talk/1.1', { page: 'talk', id: '1.1', full: true, up: '/say/1.1' }], ['/talk/1.1-02', { page: 'talk', id: '1.1-02', full: true, up: '/unit/1.1' }], ['/talk/5.L1', { page: 'talk', id: '5.L1', full: true, up: '/' }],
    ['/unit/1.1', { page: 'unit', id: '1.1', full: false, tab: 'home' }],
    ['/forms/verb', { page: 'forms', id: 'verb', full: false, tab: 'home', up: '/scene/0' }], ['/forms/verb/go', { page: 'formsGo', id: 'verb', full: true, up: '/forms/verb' }], ['/forms/verb/say', { page: 'formsSay', id: 'verb', full: true, up: '/forms/verb' }], ['/forms/adj/words', { page: 'formsWords', id: 'adj', full: false, tab: 'home', up: '/forms/adj' }],
    ['/form/te', { page: 'form', id: 'te', full: false, tab: 'home', up: '/forms/verb' }], ['/form/te/go?rule=te.mu', { page: 'formGo', id: 'te', full: true, up: '/form/te' }], ['/form/a-te', { page: 'form', id: 'a-te', full: false, tab: 'home', up: '/forms/adj' }], ['/form/a-te/go', { page: 'formGo', id: 'a-te', full: true, up: '/form/a-te' }],
  ] as const) expect(pageOf(path), path).toEqual(want);
  for (const p of NOW) { const x = pageOf(p); if (x.to === undefined && x.full) expect(goesTo(x.up!), `${p} 返回的地方要在`).toBeNull(); }
});
it('没有的地址：找不到这个页面', () => { for (const p of ['/abc', '/words/abc', '/words/book', '/words/learn/1', '/speak/abc', '/ask', '/scene', '/unit', '/detail', '/start/1', '/forms', '/form', '/constructor']) expect(pageOf(p), p).toEqual({ page: 'missing', full: false, up: '/' }); });
it('句子每一组的编号都不跟 learn、go 撞', () => { for (const g of file<Phrases>('phrases').groups) expect(pageOf(`/lines/${g.id}`)).toMatchObject({ page: 'linesGroup', id: g.id }); });

it('每种形直接打开，都返回它那一类的变形首页', () => { for (const f of file<FormsData>('forms').forms) expect(pageOf(`/form/${f.id}`), f.id).toMatchObject({ page: 'form', id: f.id, up: `/forms/${f.of}` }); });

it('开关关了的，回到原来放入口的那一页；旧地址也跟着，别的照旧', () => {
  const shut = (flag: keyof typeof ON, want: Record<string, string>) => {
    set.on = { ...ON, [flag]: false };
    for (const [p, to] of Object.entries(want)) expect(pageOf(p), `${flag} ${p}`).toEqual({ to });
    for (const p of NOW) if (!(p in want)) expect(goesTo(p), `${flag} ${p}`).toBeNull();
  };
  const home = (...xs: string[]) => Object.fromEntries(xs.map((p) => [p, '/']));
  shut('words', home('/words', '/words/learn', '/words/learn?more=1', '/words/go', '/words/book/c1', '/basics', '/basics/go', '/basics/words/1-2'));
  shut('lines', home('/lines', '/lines/learn', '/lines/learn?from=2&more=1', '/lines/go', '/lines/2'));
  shut('start', home('/start'));
  shut('forms', Object.fromEntries(NOW.filter((p) => p.startsWith('/form')).map((p) => [p, '/scene/0'])));
  expect(goesTo('/basics'), '课程换成的单词，听 words 的').toBe('/words');
  shut('towns', { '/atlas?town=snow': '/atlas', '/atlas?town=fuji': '/atlas' });
  shut('atlas', { '/atlas': '/me', '/atlas?town=snow': '/me', '/atlas?town=fuji': '/me' });
  set.on = { ...ON, atlas: false, towns: false }; expect(goesTo('/atlas?town=snow')).toBe('/me');
  set.on = {}; for (const p of NOW.filter((x) => x.startsWith('/speak'))) expect(goesTo(p), `口语不设开关 ${p}`).toBeNull();
});
