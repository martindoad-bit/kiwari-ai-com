import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { common, forms, grade, sentences, title, vocab } from './copy';
import { signs } from './copy/place';
import { things } from './copy/things';
import type { Topic } from './course';
import { LONGS } from './content';
import type { FormsData } from './forms/data';
import type { Phrases } from './phrases';
import { titleOf } from './title';
import type { Vocab } from './vocab';

/** 开关自己拨，不看 flags.ts 现在写的是开是关：哪天关掉一个，这里不拦 */
const ON = { atlas: true, words: true, lines: true, towns: true, start: true, forms: true };
const set = vi.hoisted(() => ({ on: {} as Record<string, boolean>, down: false }));
vi.mock('./flags', () => ({ FLAGS: new Proxy({}, { get: (_, k: string) => set.on[k] }) }));
/** 内容用真的那几份；down：没网，读不到 */
const file = <T>(name: string): T => JSON.parse(readFileSync(`../content/${name}.json`, 'utf8')) as T;
const get = vi.hoisted(() => (name: string) => async () => { if (set.down) throw new Error(name); return file(name); });
vi.mock('./course', () => ({ getTopics: get('topics') })); vi.mock('./vocab', () => ({ getVocab: get('vocab') })); vi.mock('./phrases', () => ({ getLines: get('phrases') }));
beforeEach(() => { Object.assign(set, { on: { ...ON }, down: false }); });
afterEach(() => { vi.unstubAllGlobals(); });

/** 期望的字全从 copy 里拿：这里只管「哪个地址用哪个名字」，文案改字不用改这里 */
const { names } = common;
/** 地方 · 事；两个一样的只写一遍（邮局） */
const at = (scene: number, unit: string) => { const [sign, name] = [signs[scene]!, things[unit]!]; return sign === name ? name : title.at(sign, name); };
const till = at(1, '1.1'), drug = at(17, '1.6'), post = at(18, '6.3');

it('标签页的名字跟着页面变', () => {
  for (const [path, name] of [
    ['/search?q=%E9%A2%84%E7%BA%A6', '预约'], ['/search', names.search], ['/scene/1', signs[1]!], ['/unit/1.1', till], ['/play', names.listen],
    ['/unit/6.3', post], ['/unit/11.6', at(16, '11.6')], ['/unit/1.6', drug], ['/unit/11.8', at(16, '11.8')], ['/scene/16', signs[16]!], ['/scene/11', signs[11]!], ['/play/6.3-02', post], ['/drill/1.6', title.of(names.drill, drug)],
    ['/ask/1.1-Q1', title.of(names.phrases, till)], ['/say/1.4', title.of(names.mine, at(1, '1.4'))], ['/drill/1.1?ask=1.1-Q1', title.of(names.drill, till)], ['/try/1.1', title.of(names.drill, till)], ['/unit/0.3/bank?of=*', title.of(names.drill, at(0, '0.3'))],
    ['/review', names.review], ['/review/go?more=1', names.review], ['/me', names.me], ['/atlas', names.atlas], ['/downloads', names.download], ['/records', names.heard], ['/settings', names.settings],
    ['/words', names.vocab], ['/words/learn', vocab.run.learn], ['/words/learn?more=1', vocab.run.learn], ['/words/go', vocab.run.review],
    ['/lines', names.sentences], ['/lines/learn?from=2', sentences.run.learn], ['/lines/go', sentences.run.review],
    ['/start', grade.start.title], ['/speak', names.speak], ['/speak/reply', names.reply], ['/speak/topic', names.topic], ['/atlas?town=snow', names.atlas], ['/atlas?town=fuji', names.atlas],
    ['/forms/verb', forms.title.verb], ['/forms/adj', forms.title.adj], ['/forms/adj/go', forms.title.adj], ['/forms/verb/say', forms.say.title], ['/forms/verb/words', forms.words.verb], ['/forms/adj/words', forms.words.adj],
    ['/form/te', title.of(forms.title.verb, forms.name('te'))], ['/form/te/go?rule=te.mu', title.of(forms.title.verb, forms.page.go('te'))], ['/form/masu/go?rule=use', title.of(forms.title.verb, forms.page.go('masu', 'use'))], ['/form/a-te', title.of(forms.title.adj, forms.name('a-te'))], ['/form/a-te/go', title.of(forms.title.adj, forms.page.go('a-te'))],
  ] as const) expect(titleOf(path), path).toBe(title.page(name));
  expect(titleOf('/')).toBe(title.home);
});
it('开关关了的、换了地方的旧地址：不在这儿，标题写 App 的名字；别的页照旧', () => {
  for (const [flag, paths] of Object.entries({ atlas: ['/atlas'], words: ['/words', '/words/learn', '/words/book/c1'], lines: ['/lines', '/lines/2'], start: ['/start'], forms: ['/forms/verb', '/forms/verb/words', '/form/te', '/form/te/go'], towns: ['/atlas?town=snow'] })) {
    set.on = { ...ON, [flag]: false };
    for (const p of paths) expect(titleOf(p), p).toBe(title.home);
    expect(titleOf('/me')).toBe(title.page(names.me)); expect(titleOf('/detail/5.L1')).not.toBe(title.home);
  }
  set.on = { ...ON }; for (const p of ['/basics', '/basics/go', '/basics/lesson/1-03', '/speak/swap', '/speak/three?t=dinner', '/book']) expect(titleOf(p), p).toBe(title.home);
});

/** 打开一个地址：App 写一次标题，内容读到了再看标签页上是什么。每次都像刚打开 App，什么都没读过 */
async function visit(path: string) {
  vi.resetModules(); const fresh = (await import('./title')).titleOf, page = { title: '' }, at = { hash: `#${path}` }, online: (() => void)[] = [];
  vi.stubGlobal('document', page); vi.stubGlobal('location', at); vi.stubGlobal('addEventListener', (what: string, f: () => void) => { if (what === 'online') online.push(f); });
  page.title = fresh(path);
  return { first: page.title, page, at, titleOf: fresh, online: () => { for (const f of online.splice(0)) f(); }, read: () => new Promise((ok) => setTimeout(ok, 20)) };
}
const { books } = file<Vocab>('vocab'), { groups } = file<Phrases>('phrases'), topics = file<Topic[]>('topics'), book = books[1]!, group = groups[1]!, topic = topics[0]!, PATH = `/words/book/${book.id}`;
it('一本词书、一组句子、一个话题：先写是哪一类，内容读到了补上是哪一个', async () => {
  for (const [path, kind, name] of [[PATH, names.vocab, book.name], [`/lines/${group.id}`, names.sentences, group.name], [`/speak/topic?t=${topic.id}`, names.topic, topic.title]] as const) {
    const v = await visit(path); expect(v.first, path).toBe(title.page(kind));
    await v.read(); expect(v.page.title, path).toBe(title.page(title.of(kind, name)));
    expect(v.titleOf(path), '读过的，下一次当场写全').toBe(title.page(title.of(kind, name)));
  }
});
it('每种形、练每种形，标题都有，也都不一样：动词、形容词都有て形', () => {
  const all = file<FormsData>('forms').forms.flatMap((f) => [titleOf(`/form/${f.id}`), titleOf(`/form/${f.id}/go`)]); expect(all).not.toContain(title.home); expect(new Set(all).size).toBe(all.length);
});
it('还没读到就走开了：不改别的页的标题', async () => {
  const v = await visit(PATH); v.at.hash = '#/me'; v.page.title = v.titleOf('/me');
  await v.read(); expect(v.page.title).toBe(title.page(names.me));
});
it('没网：写是哪一类；网回来了补上', async () => {
  set.down = true; const v = await visit(PATH);
  await v.read(); expect(v.page.title).toBe(title.page(names.vocab));
  set.down = false; v.online(); await v.read(); expect(v.page.title).toBe(title.page(title.of(names.vocab, book.name)));
});
it('没有这一本、这一组、这个话题：读到了，写 App 的名字', async () => {
  for (const p of ['/words/book/x', '/lines/99', '/speak/topic?t=abc']) { const v = await visit(p); await v.read(); expect(v.page.title, p).toBe(title.home); }
});
it('每一本、每一组、每个话题、每段听力题，标题都不一样', async () => {
  const v = await visit(PATH); v.titleOf('/lines/1'); v.titleOf(`/speak/topic?t=${topic.id}`); await v.read();
  const paths = [...books.map((x) => `/words/book/${x.id}`), ...groups.map((x) => `/lines/${x.id}`), ...topics.map((x) => `/speak/topic?t=${x.id}`), ...LONGS.map((x) => `/detail/${x.id}`)];
  const all = paths.map(v.titleOf); expect(all).not.toContain(title.home); expect(new Set(all).size).toBe(paths.length);
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe(title.page(till));
  expect(titleOf('/tell/1.1-01')).toBe(title.page(title.of(names.retell, till)));
  expect(titleOf('/play/5.L1')).toBe(title.page(signs[5]!));
});
it('听力题写那段对话的短名：标题可能就是答案，不写', () => { for (const c of LONGS) expect(titleOf(`/detail/${c.id}`), c.id).toBe(title.page(title.of(names.detail, c.s!))); });
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/ask/99.9-Q1', '/ask', '/abc', '/detail', '/detail/99.L1', '/words/abc', '/words/book', '/speak/abc', '/forms', '/forms/x', '/forms/x/go', '/form/x', '/form/x/go']) expect(titleOf(p)).toBe(title.home); });
