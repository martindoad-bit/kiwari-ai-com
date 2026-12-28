import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { common, title } from './copy';
import { signs } from './copy/place';
import { things } from './copy/things';
import type { CourseHead, Topic } from './course';
import { LONGS } from './content';
import { titleOf } from './title';

/** 图鉴、课程的开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true, basics: true, down: false }));
vi.mock('./flags', async (real) => { const m = await real<typeof import('./flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; }, get basics() { return set.basics; } } }; });
/** 课程的内容用真的那几份；down：没网，读不到 */
const file = <T>(name: string): T => JSON.parse(readFileSync(`../content/${name}.json`, 'utf8')) as T;
vi.mock('./course', () => { const get = (name: string) => async () => { if (set.down) throw new Error(name); return file(name); }; return { getCourse: get('course'), getTopics: get('topics') }; });
beforeEach(() => { Object.assign(set, { atlas: true, basics: true, down: false }); });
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
    ['/basics', names.basics], ['/basics/go', names.wordReview], ['/basics/go?more=1', names.wordReview], ['/speak', names.speak], ['/speak/reply', names.reply], ['/speak/swap', names.swap], ['/speak/three', names.three],
  ] as const) expect(titleOf(path), path).toBe(title.page(name));
  expect(titleOf('/')).toBe(title.home);
});
it('图鉴的开关关了：网址进不去，标题写 App 的名字；别的页照旧', () => {
  set.atlas = false;
  expect(titleOf('/atlas')).toBe(title.home);
  expect(titleOf('/me')).toBe(title.page(names.me));
});
it('课程的开关关了：课程和口语的网址进不去，标题写 App 的名字；听力题不归它管', () => {
  set.basics = false;
  for (const p of ['/basics', '/basics/go', '/basics/lesson/1-03', '/basics/words/1-2', '/speak', '/speak/reply', '/speak/three?t=dinner']) expect(titleOf(p), p).toBe(title.home);
  expect(titleOf('/detail/5.L1')).not.toBe(title.home);
});

/** 打开一个地址：App 写一次标题，内容读到了再看标签页上是什么。每次都像刚打开 App，什么都没读过 */
async function visit(path: string) {
  vi.resetModules(); const fresh = (await import('./title')).titleOf, page = { title: '' }, at = { hash: `#${path}` }, online: (() => void)[] = [];
  vi.stubGlobal('document', page); vi.stubGlobal('location', at); vi.stubGlobal('addEventListener', (what: string, f: () => void) => { if (what === 'online') online.push(f); });
  page.title = fresh(path);
  return { first: page.title, page, at, titleOf: fresh, online: () => { for (const f of online.splice(0)) f(); }, read: () => new Promise((ok) => setTimeout(ok, 20)) };
}
const { head } = file<{ head: CourseHead }>('course'), topics = file<Topic[]>('topics');
const lesson = head.lessons.find((x) => x.id === '1-03')!, words = head.sets.find((x) => x.id === 'w-3')!, topic = topics[0]!;
it('一节、一张词汇表、一个话题：先写是哪一类，内容读到了补上是哪一个', async () => {
  for (const [path, kind, name] of [['/basics/lesson/1-03', names.basics, lesson.title], ['/basics/words/w-3', names.wordList, words.name], [`/speak/three?t=${topic.id}`, names.three, topic.title]] as const) {
    const v = await visit(path); expect(v.first, path).toBe(title.page(kind));
    await v.read(); expect(v.page.title, path).toBe(title.page(title.of(kind, name)));
    expect(v.titleOf(path), '读过的，下一次当场写全').toBe(title.page(title.of(kind, name)));
  }
});
it('还没读到就走开了：不改别的页的标题', async () => {
  const v = await visit('/basics/lesson/1-03'); v.at.hash = '#/me'; v.page.title = v.titleOf('/me');
  await v.read(); expect(v.page.title).toBe(title.page(names.me));
});
it('没网：写是哪一类；网回来了补上', async () => {
  set.down = true; const v = await visit('/basics/lesson/1-03');
  await v.read(); expect(v.page.title).toBe(title.page(names.basics));
  set.down = false; v.online(); await v.read(); expect(v.page.title).toBe(title.page(title.of(names.basics, lesson.title)));
});
it('没有这一节、这一张、这个话题：读到了，写 App 的名字', async () => {
  for (const p of ['/basics/lesson/9-99', '/basics/words/x', '/speak/three?t=abc']) { const v = await visit(p); await v.read(); expect(v.page.title, p).toBe(title.home); }
});
it('每一节、每一张、每个话题、每段听力题，标题都不一样', async () => {
  const v = await visit('/basics/lesson/1-03'); await v.read(); v.titleOf(`/speak/three?t=${topic.id}`); await v.read();
  const paths = [...head.lessons.map((x) => `/basics/lesson/${x.id}`), ...head.sets.map((x) => `/basics/words/${x.id}`), ...topics.map((x) => `/speak/three?t=${x.id}`), ...LONGS.map((x) => `/detail/${x.id}`)];
  v.titleOf('/basics/words/1-1'); await v.read();
  const all = paths.map(v.titleOf); expect(all).not.toContain(title.home); expect(new Set(all).size).toBe(paths.length);
});
it('单独听一段时只写在哪，标题可能就是答案', () => {
  expect(titleOf('/play/1.1-01/3')).toBe(title.page(till));
  expect(titleOf('/tell/1.1-01')).toBe(title.page(title.of(names.retell, till)));
  expect(titleOf('/play/5.L1')).toBe(title.page(signs[5]!));
});
it('听力题写那段对话的短名：标题可能就是答案，不写', () => { for (const c of LONGS) expect(titleOf(`/detail/${c.id}`), c.id).toBe(title.page(title.of(names.detail, c.s!))); });
it('打不开的地址写 App 的名字', () => { for (const p of ['/unit/99.9', '/play/99.9-01', '/play/99.L1', '/scene/99', '/ask/99.9-Q1', '/ask', '/abc', '/detail', '/detail/99.L1', '/basics/abc', '/basics/lesson', '/basics/words', '/speak/abc']) expect(titleOf(p)).toBe(title.home); });
