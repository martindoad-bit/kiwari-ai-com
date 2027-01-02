/** 外壳：哪一页画什么；同步的时候怎么合（App.tsx 的 pack、join）。两台手机是假的，存取和合的规矩走真的 */
import { afterEach, expect, it, vi } from 'vitest';
import { markOf } from './cloud/zip';
import type { Learn } from './types';

let data = new Map<string, string>();
const local = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
/** 一台手机：自己的存储、自己的一份程序 */
async function phone(seed: Record<string, unknown> = {}) {
  const mine = (data = new Map(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]))); vi.stubGlobal('localStorage', local); vi.resetModules();
  const app = await import('./App'), store = await import('./store'), on = () => { data = mine; };
  return { ...app, ...store, on, /** 云上来的一份：过一遍 JSON，跟真的一样 */ meet(theirs: unknown) { on(); const x = app.join(JSON.parse(JSON.stringify(theirs)), app.pack()); return JSON.parse(JSON.stringify(x)) as ReturnType<typeof app.pack>; } };
}
const today = 20816, secs = (x: { time: { days: Record<string, Record<string, Record<string, number>>> } }) => Object.values(x.time.days).flatMap((d) => Object.values(d)).reduce((n, t) => n + Object.values(t).reduce((a, b) => a + b, 0), 0);
/** V18 用了一阵的：课程学过两个词，听过一段，听的秒数还记在 learn.days 里 */
const old = () => ({
  'kiwari.17': { v: 15, clips: { '1.1-01': { heard: 2, at: 1 } }, days: { [today - 2]: { clips: 1, secs: 300, study: 0, notes: 0 } } },
  'kiwari.base': { v: 1, got: { words: { 袋: { ear: { step: 1, due: today, tried: [{ day: today - 3, ok: true }] } }, 箸: { sift: { yes: true, day: today - 3 } } }, says: {}, lessons: {}, topics: { weather: today - 5 } } },
  'kiwari.awards': { v: 1, got: { 1: { lv: 2, rule: 1, at: [1, 2] } } },
});
afterEach(() => { vi.unstubAllGlobals(); });

it('导航认得的每一页，外壳都画得出；占满屏又晚读的，叉有地方去', async () => {
  const { SCREENS } = await phone(), { pageOf } = await import('./moved');
  for (const path of ['/words/learn', '/words/go', '/lines/learn', '/lines/go', '/start', '/speak/reply', '/speak/topic', '/review/go', '/forms/verb/go', '/forms/verb/say', '/form/a-te/go?rule=a-te.i', '/ask/1.1-Q1', '/unit/0.1/bank']) {
    const at = pageOf(path); if (at.to !== undefined) throw new Error(path);
    expect([path, at.full, !!SCREENS[at.page].from, !!at.up]).toEqual([path, true, true, true]);
  }
});
it('变形的六页：那一包里都有这个名字，编号传得对；跟首页分开装', async () => {
  const { SCREENS, formPages } = await phone(), { pageOf } = await import('./moved'), all = await import('./forms/pages');
  for (const [path, name, props] of [['/forms/adj', 'Forms', { of: 'adj' }], ['/forms/verb/go', 'FormsGo', { of: 'verb' }], ['/forms/verb/say', 'FormsSay', { of: 'verb' }], ['/forms/verb/words', 'FormsWords', { of: 'verb' }], ['/form/a-te', 'FormOne', { id: 'a-te' }], ['/form/te/go?rule=te.mu', 'FormGo', { id: 'te' }]] as const) {
    const at = pageOf(path); if (at.to !== undefined) throw new Error(path); const { draw, from } = SCREENS[at.page];
    expect(from, path).toBe(formPages); expect(typeof all[name], path).toBe('function'); expect((draw(at) as { props: object }).props, path).toEqual(props);
  }
});
it('变形练的也跟着同步：两台各练各的，合起来都在，照时刻排先后；老版本存的那份里没有，这台的不丢', async () => {
  const a = await phone(), b = await phone(), at = today * 86_400, one = (ok: boolean, sec: number) => ({ day: today, at: at + sec, ok, k: 'tail' });
  a.on(); a.addForm('読む/te', true, 'tail', today, at + 9); a.sawForm('te', today - 1); b.on(); b.addForm('読む/te', false, 'tail', today, at + 5); b.addForm('書く/ta', false, 'tail', today, at + 7); b.sawForm('te', today);
  a.on(); const got = b.meet(JSON.parse(JSON.stringify(a.pack()))); expect(got.forms).toEqual({ tries: { '読む/te': [one(false, 5), one(true, 9)], '書く/ta': [one(false, 7)] }, seen: { te: today - 1 } });
  expect(markOf(a.meet(got))).toBe(markOf(got)); expect(a.getForms()).toEqual(got.forms);
  const { forms: _, ...old } = got; expect(b.meet(old).forms).toEqual(got.forms);
});
it('两台合成一份：老课程的词、星、话题、听过的都在，时间相加、不数两遍', async () => {
  const a = await phone(old()), b = await phone(); b.addTime('hear', 60); b.updateMem((m) => ({ ...m, items: { 'w:水': { s: 3, d: 5, due: today + 3, last: today, from: today, n: 1, tries: [] } } }));
  a.on(); const cloud = JSON.parse(JSON.stringify(a.pack())), got = b.meet(cloud);
  expect(Object.keys(got.mem.items).sort()).toEqual(['w:水', 'w:箸', 'w:袋'].sort());
  expect(got.learn.clips['1.1-01'].heard).toBe(2); expect(got.awards['1'].lv).toBe(2); expect(got.base.topics.weather).toBe(today - 5);
  expect(secs(got)).toBe(360);
});
it('合完就停：两台的印一样，再合一遍不变，不会你推我我推你', async () => {
  const a = await phone(old()), b = await phone(); b.addTime('quiz', 30); a.on(); const one = b.meet(JSON.parse(JSON.stringify(a.pack()))), two = a.meet(one), three = b.meet(two);
  expect(markOf(two)).toBe(markOf(one)); expect(markOf(three)).toBe(markOf(one));
});
it('以后的版本写的、读不懂的：不碰，这台的不变', async () => {
  const a = await phone(old()); const was = markOf(a.pack());
  for (const x of [null, {}, { app: 'kiwari', version: 18, learn: {} as Learn }, { app: 'other', version: 17, learn: {} }]) expect(() => a.meet(x)).toThrow();
  expect(markOf(a.pack())).toBe(was);
});
