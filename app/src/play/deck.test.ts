/** 换了事、换了段，一律从头放；只有同一件事「接着听」，才从停的地方起（裁决 53）。连着真的内容、真的播放器，只有 <audio> 和网页是假的 */
import fs from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeAudio } from '../audio/engine.fixture';
import type { Step } from '../grade';
import type { Mode } from './steps';

/** 一条里要开好几个 App，每开一个都重新装一遍程序：机器忙的时候五秒不够。超时的那条还会在后面接着跑，把下一条也弄红，所以每回红几条不一样 */
vi.setConfig({ testTimeout: 60_000 });
const box = new Map<string, string>(), store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } };
beforeEach(() => {
  FakeAudio.all = []; vi.resetModules(); box.clear();
  const page = Object.assign(new EventTarget(), { baseURI: 'http://x/', hidden: false, visibilityState: 'visible', documentElement: { dataset: {} } }), win = new EventTarget(), loc = { hash: '#/', href: 'http://x/' };
  vi.stubGlobal('window', globalThis); vi.stubGlobal('addEventListener', win.addEventListener.bind(win)); vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win)); vi.stubGlobal('dispatchEvent', win.dispatchEvent.bind(win));
  vi.stubGlobal('document', page); vi.stubGlobal('location', loc); vi.stubGlobal('localStorage', store); vi.stubGlobal('sessionStorage', store); vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('history', { state: null, replaceState: () => {}, pushState: () => {}, back: () => {} }); vi.stubGlobal('Audio', FakeAudio); vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('fetch', async (u: string) => { const f = `site/${String(u).replace(/^http:\/\/x\//, '').replace(/^\.\//, '').split('?')[0]}`; return { ok: fs.existsSync(f), status: 200, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; });
});
/** 开过的几个 App。收摊：还没写的写掉，不然过一会儿写进下一条测试里 */
const apps: { deck: { clear(): void }; store: { flush(): void } }[] = [];
afterEach(() => { for (const a of apps.splice(0)) { a.deck.clear(); a.store.flush(); } });
const load = async () => { const a = { ...await import('./deck'), ...await import('./open'), ...await import('./level'), store: await import('../store'), steps: await import('./steps'), one: await import('../audio/one') }; a.deck.boot(); apps.push(a); return a; };
type App = Awaited<ReturnType<typeof load>>;
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
const audio = () => FakeAudio.all[0], mode = (a: App, m: Mode) => a.store.setPrefs({ way: a.steps.wayOf({ mode: m, stop: false, loop: false }) });
/** 眼下这一条（一句、一段空白）放完了 */
const over = () => { audio().open(); audio().finish(); };
/** 听 1.1 那一段，录音也读到了 */
async function begin(a: App, line = 0) { a.playUnit('1.1', { clip: '1.1-01', line }); await settle(); audio().open(); }

/** 各种中途退出时的样子 */
const LEAVE: Record<string, (a: App) => Promise<void> | void> = {
  听到一半在放着: (a) => a.deck.playFrom(3),
  暂停了: (a) => { a.deck.playFrom(3); a.deck.pause(); },
  换你说停在第二次轮到你: (a) => { mode(a, 'role'); a.deck.playFrom(2); over(); over(); expect(a.deck.view.phase).toBe('turn'); },
  跟读空着让他跟: (a) => { mode(a, 'echo'); a.deck.playFrom(3); over(); expect(a.deck.view.phase).toBe('echo'); },
  没听懂慢放着: (a) => { a.deck.playFrom(2); a.deck.lost(); },
  没听懂放完停着: (a) => { a.deck.playFrom(2); a.deck.lost(); audio().open(); const c = a.deck.view.clip!; audio().currentTime = c.track!.starts[3] + .1; audio().run(0); expect(a.deck.view.playing).toBe(false); },
  六秒里: (a) => { location.hash = '#/play'; a.deck.playFrom(4); over(); expect(a.deck.view.phase).toBe('rest'); },
  '刚拖到最后一句，录音还没读到': (a) => { mode(a, 'role'); a.deck.playFrom(2); over(); over(); mode(a, 'listen'); a.deck.playFrom(4); expect(audio().readyState).toBe(0); },
  试听一句: (a) => { a.deck.pause(); void a.one.playOne(a.deck.view.clip!.lines[2].recording, { key: 'x' }); },
};
it.each(Object.keys(LEAVE))('%s，换一件没听过的事：从头放', async (k) => {
  const a = await load(); await begin(a); await LEAVE[k](a); location.hash = '#/unit/2.2'; const old = audio().src;
  const lines: string[] = [], off = a.deck.subscribe(() => { const v = a.deck.view; if (v.playing && v.phase === 'line') lines.push(`${v.ids[v.at]}/${v.line}`); });
  a.playUnit('2.2'); await settle(); audio().open(); off();
  const v = a.deck.view; expect([v.ids[v.at], v.line, v.phase, v.playing, audio().currentTime]).toEqual(['2.2-01', 0, 'line', true, v.clip!.track!.starts[0] > .3 ? expect.any(Number) : 0]); expect(audio().currentTime).toBeLessThan(1); expect(audio().src).not.toBe(old);
  // 旧的那段一声都不再出
  expect(lines.filter((x) => x.startsWith('1.1'))).toEqual([]);
});
it('同一件事里换一段、下一段：也从头；接着听：从停的那句', async () => {
  const a = await load(); await begin(a); a.deck.playFrom(3); a.playUnit('1.1', { clip: '1.1-03' }); await settle(); audio().open(); expect([a.deck.view.line, audio().currentTime < 1]).toEqual([0, true]);
  a.deck.playFrom(4); a.deck.next(); await settle(); expect(a.deck.view.line).toBe(0);
  a.deck.playFrom(2); a.deck.pause(); const id = a.deck.view.ids[a.deck.view.at]; a.playUnit('2.2'); await settle(); a.playUnit('1.1'); await settle(); expect([a.deck.view.ids[a.deck.view.at], a.deck.view.line]).toEqual([id, 2]);
});
it('以前听到一半的长对话：从列表里点、从那件事的单子里点，都从头', async () => {
  const a = await load(); a.store.update((l) => ({ ...l, clips: { '1.L2': { heard: 0, at: 1, stop: 9, stopAt: 1 } } })); a.store.setPrefs({ grade: 5 }); await begin(a); a.playUnit('1.1', { clip: '1.L3' }); await settle(); expect(now(a)).toBe('1.L3');
  a.deck.jump(a.deck.view.ids.indexOf('1.L2')); await settle(); expect([now(a), a.deck.view.line]).toEqual(['1.L2', 0]);
  a.playUnit('1.2'); await settle(); a.playUnit('1.1', { clip: '1.L2' }); await settle(); expect([now(a), a.deck.view.line]).toEqual(['1.L2', 0]);
});

/* ---------- 难度：1 到 5 档，全 App 一个，拨了就记住（裁决 129） ---------- */
const now = (a: App) => a.deck.view.ids[a.deck.view.at], step = (a: App) => a.stepOf(a.store.getLearn().prefs);
/** 正放着的这一段整段听完 */
const hear = (a: App) => { const x = now(a); a.store.update((l) => ({ ...l, clips: { ...l.clips, [x]: { heard: 1, at: 1 } } })); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); return x; };
/** 段尾点「容易点」「难一点」 */
const turn = async (a: App, to: Step) => { a.store.setPrefs({ grade: to }); a.deck.next(); await settle(); };
/** 几段都听过了 */
const heard = (ids: string[], at = 1) => Object.fromEntries(ids.map((x) => [x, { heard: 1, at }]));
const list = () => import('./list'), grades = () => import('../grade');

it('3 档里点了「容易点」：往后连放三段都是 2 档；退出再接着听、换一件事，还是 2；拨回 3，3 档停在哪还在', async () => {
  const a = await load(), { stepClips } = await list(), { gradeOf } = await grades(), three = stepClips('2.2', 3), two = stepClips('2.2', 2);
  a.store.setPrefs({ grade: 3 }); location.hash = '#/play'; a.playUnit('2.2'); await settle(); expect([now(a), a.deck.view.dial]).toEqual([three[0], 3]);
  hear(a); expect(a.deck.view.phase).toBe('rest'); await turn(a, 2); expect([now(a), a.deck.view.dial]).toEqual([two[0], 2]);
  const xs: string[] = []; for (let i = 0; i < 3; i++) { xs.push(hear(a)); a.deck.next(); await settle(); } expect(xs).toEqual(two.slice(0, 3)); expect([...xs, now(a)].map(gradeOf)).toEqual([2, 2, 2, 2]);
  // 退出来，过一会儿接着听：还在 2 档，停的那一句
  a.deck.playFrom(1); a.deck.pause(); const at = now(a); location.hash = '#/unit/2.2'; a.playUnit('1.1'); await settle(); expect(now(a)).toBe(stepClips('1.1', 2)[0]);
  a.playUnit('2.2'); await settle(); expect([now(a), a.deck.view.line]).toEqual([at, 1]);
  // 拨回 3：头一段听完了，停在第二段
  a.store.setPrefs({ grade: 3 }); a.playUnit('2.2'); await settle(); expect([now(a), a.deck.view.line]).toEqual([three[1], 0]);
});
it('每一档都放得出自己那一档；拨到 4 再放，放的就是 4', async () => {
  const a = await load(), { gradeOf } = await grades(); for (const g of [1, 2, 3, 4, 5] as const) { a.store.setPrefs({ grade: g }); a.playUnit('1.1'); await settle(); expect([gradeOf(now(a)), a.deck.view.dial]).toEqual([g, g]); }
  // 正放着 5 的，拨到 4：这一段放完，接这件事的 4
  a.store.setPrefs({ grade: 4 }); hear(a); a.deck.next(); await settle(); expect(gradeOf(now(a))).toBe(4);
});
it('这件事没有 2 档：放退到的 3 档，一段段往下，开关不动；放完，下一件回到 2 档', async () => {
  const a = await load(), { stepClips, unitAt } = await list(), { gradeOf } = await grades(), three = stepClips('1.9', 3); a.store.setPrefs({ grade: 2 }); location.hash = '#/play'; a.playUnit('1.9'); await settle();
  for (const id of three) { expect([now(a), step(a)]).toEqual([id, 2]); hear(a); if (id !== three.at(-1)) { a.deck.next(); await settle(); } }
  const x = a.deck.ahead(); expect([a.deck.view.playing, x.done, unitAt(x.src, x.ids, x.to), gradeOf(x.ids[x.to])]).toEqual([false, true, '1.1', 2]);
});
it('开关存着：关掉再打开，还是他拨的那一档；退回旧版用了再回来也是', async () => {
  let a = await load(); a.store.setPrefs({ grade: 4 }); a.store.update((l) => ({ ...l, clips: heard(['1.1-01']) })); a.store.flush(); vi.resetModules(); a = await load(); expect(step(a)).toBe(4);
  const old = JSON.parse(box.get('kiwari.16')!) as { seal?: number; prefs: { level?: string; grade?: number } }; delete old.seal; delete old.prefs.level; delete old.prefs.grade; box.set('kiwari.16', JSON.stringify(old)); vi.resetModules(); a = await load(); expect(step(a)).toBe(4);
});
it('一档放完就算这件事放完：停下；从中间听起漏下的先接上；锁着屏的接下一件，还是那一档', async () => {
  const a = await load(), { stepClips } = await list(), all = stepClips('1.2', 2); location.hash = '#/play'; a.playUnit('1.2', { clip: all[3] }); await settle();
  const ran: string[] = []; for (let i = 0; i < 40; i++) { ran.push(hear(a)); if (a.deck.view.phase !== 'rest') break; a.deck.next(); await settle(); }
  expect([...ran].sort()).toEqual([...all].sort()); expect([a.deck.ahead().done, a.deck.view.playing, a.deck.view.ended]).toEqual([true, false, true]); expect(a.store.getLearn().stays['1.2']).toBeUndefined();
  Object.assign(document, { hidden: true }); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); await settle(); expect([now(a), a.deck.view.playing]).toEqual([stepClips('1.3', 2)[0], true]);
  // 正放着 2 档的，在别处把开关拨到 3：这一段放完，接这件事的 3 档
  a.store.setPrefs({ grade: 3 }); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); await settle(); expect(now(a)).toBe(stepClips('1.3', 3)[0]);
});
it('锁着屏听完一件：这个地方只有它的（邮局、药店），停下，不从头转圈；还有别的事的，照旧接下一件', async () => {
  const { stepClips, unitAt } = await list(), { SCENES, UNITS } = await import('../content'), us = SCENES.find((s) => s.no === UNITS['1.1'].scene)!.units, after = us[(us.indexOf('1.1') + 1) % us.length];
  for (const [unit, to] of [['6.3', null], ['1.6', null], ['1.1', after]] as const) for (const g of [2, 3] as const) {
    const a = await load(), all = stepClips(unit, g); a.store.setPrefs({ grade: g }); a.store.update((l) => ({ ...l, clips: heard(all), stays: {} })); a.playUnit(unit, { clip: all.at(-1) }); await settle();
    Object.assign(document, { hidden: true }); hear(a); await settle(); const v = a.deck.view, x = a.deck.ahead(), next = unitAt(x.src, x.ids, x.to);
    if (to) { expect([unitAt(v.src, v.ids, v.at), v.playing], `${unit} ${g}`).toEqual([to, true]); continue; }
    expect([now(a), v.playing, v.ended, v.phase], `${unit} ${g}`).toEqual([all.at(-1), false, true, 'idle']);
    // 底下的「下一件」（Dock 的 End）照这个出：放完了，接下去还是它自己，就没有那个键
    expect([x.done, next], `${unit} ${g}`).toEqual([true, unit]);
  }
});
it('从单子上点 3 档的一段、搜索点进来的：都不动开关，听完那段放拨着的那一档', async () => {
  const a = await load(), { stepClips } = await list(), { gradeOf } = await grades(), three = stepClips('2.2', 3), two = stepClips('2.2', 2); location.hash = '#/unit/2.2'; a.playUnit('2.2', { clip: three[1] }); await settle(); expect([now(a), step(a)]).toEqual([three[1], 2]);
  a.deck.next(); await settle(); expect(two).toContain(now(a)); a.playUnit('2.2', { clip: two[1] }); await settle(); expect(step(a)).toBe(2);
  location.hash = '#/search'; a.playClip('5.3-05'); await settle(); expect([now(a), gradeOf('5.3-05'), step(a)]).toEqual(['5.3-05', 3, 2]); a.deck.next(); await settle(); expect(now(a)).toBe(stepClips('5.3', 2)[0]); expect(a.store.getLearn().stays['5.3+']).toBeUndefined();
});
it('随便听听也只放拨着的那一档', async () => { const a = await load(), { gradeOf } = await grades(); a.store.setPrefs({ grade: 3 }); a.playMix(4); await settle(); const xs = [now(a)]; for (let i = 0; i < 4; i++) { a.deck.next(); await settle(); xs.push(now(a)); } expect(xs.map(gradeOf)).toEqual([3, 3, 3, 3, 3]); expect(new Set(xs).size).toBe(5); });
it('留多久：有「这段常用的」那张卡的十二秒，没有的六秒；碰一下就停', async () => {
  const a = await load(); location.hash = '#/play'; await begin(a); location.hash = '#/play'; hear(a); expect([a.deck.view.phase, a.deck.view.hush]).toEqual(['rest', 12]); a.deck.still(); expect([a.deck.view.playing, a.deck.view.ended]).toEqual([false, true]);
  const clip = a.deck.view.clip!; a.deck.view = { ...a.deck.view, clip: { ...clip, picks: [] } }; hear(a); expect(a.deck.view.hush).toBe(6);
});

/* ---------- 一段放完问一句（裁决 106） ---------- */
/** 装上提问，问第 i 句；播到 1.1-01 整段放完，正停在问之前的那一下 */
async function asked(a: App, { i = 2 as number | null, clip = '1.1-01', id = '' } = {}) {
  const asker = vi.fn((c: { id: string }) => (id && c.id !== id ? null : i)); location.hash = '#/play'; a.playUnit('1.1', { clip }); await settle(); a.deck.asker = asker; over(); return asker;
}
const see = (a: App) => { const v = a.deck.view; return [v.asking, v.phase, v.playing, v.ended]; };
/** 问的那一句放到了头（整段录音里的一截） */
const said = (a: App) => { const { clip, line } = a.deck.view, s = clip!.track!.starts; audio().open(); if (line + 1 < s.length) { audio().currentTime = s[line + 1] - .1; audio().run(0); } else audio().finish(); };
/** 问完了，正在倒数 */
const counting = async (a: App, o?: Parameters<typeof asked>[1]) => { const f = await asked(a, o); over(); said(a); expect(see(a)).toEqual([o?.i ?? 2, 'rest', true, true]); return f; };
/** 这件事只剩这一段：放完就 done */
const last = async (a: App) => { const { stepClips } = await list(), all = stepClips('1.1', 2), id = all.at(-1)!; a.store.update((l) => ({ ...l, clips: heard(all.filter((x) => x !== id)) })); return id; };
const hide = (on = true) => { Object.assign(document, { hidden: on, visibilityState: on ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); };
/** 另开一个 App：同一条测试里要从头来几次的 */
const fresh = () => { for (const x of apps.splice(0)) { x.deck.clear(); x.store.flush(); } vi.resetModules(); box.clear(); FakeAudio.all = []; Object.assign(document, { hidden: false, visibilityState: 'visible' }); return load(); };
const REST = [null, 'idle', false, true];

it('放完一段：停一下，那一句原速再放一遍，倒数十二秒，不答就直接接下一段，答案一直不给；只叫一次；全程一个 <audio>', async () => {
  const a = await load(), f = await asked(a), v = () => a.deck.view; expect([...see(a), v().told, v().line, v().hush]).toEqual([2, 'gap', true, true, true, 2, .6]); expect(audio().src).toMatch(/^blob:/);
  over(); expect([...see(a), v().told]).toEqual([2, 'line', true, true, true]); expect(audio().src).toMatch(/1\.1-01\.mp3$/); audio().open(); expect(audio().currentTime).toBeCloseTo(v().clip!.track!.starts[2] - .05); expect(audio().playbackRate).toBe(1);
  said(a); expect([...see(a), v().hush, v().told]).toEqual([2, 'rest', true, true, 12, true]); expect([v().leaving, audio().src.slice(0, 5)]).toEqual([false, 'blob:']);
  // 一段无声走到底，倒数不从头来；最后四秒说一声要走了，别的都没变，题还能答
  const src = audio().src; audio().open(); audio().run(7.9); expect(v().leaving).toBe(false); audio().run(.2); expect([...see(a), v().hush, v().leaving, v().told, v().line, now(a)]).toEqual([2, 'rest', true, true, 12, true, true, 2, '1.1-01']); expect(audio().src).toBe(src);
  audio().finish(); await settle(); expect([see(a)[0], v().phase, v().playing, v().ended, v().leaving]).toEqual([null, 'between', true, false, false]); expect(now(a)).not.toBe('1.1-01'); expect(f).toHaveBeenCalledTimes(1); expect(f.mock.calls[0][0].id).toBe('1.1-01'); expect(FakeAudio.all.filter((x) => /1\.1-01|^blob/.test(x.src)).length).toBeLessThanOrEqual(1);
});
it('不答的什么都不记：不算听懂也不算没听懂，不进复习', async () => {
  const a = await load(); await counting(a); const { cards, book, clips } = a.store.getLearn(), { seenIn } = await import('./shown'), was = clips['1.1-01']; over(); await settle(); expect(now(a)).not.toBe('1.1-01');
  const l = a.store.getLearn(); expect([l.cards, l.book, l.clips['1.1-01'], a.deck.view.misses]).toEqual([cards, book, was, 0]); expect([Object.keys(l.cards), seenIn('1.1-01').ja, seenIn('1.1-01').zh]).toEqual([[], [], []]);
});
it('问的是最后一句也一样；照他拨的快慢', async () => { const a = await load(); a.store.setPrefs({ pace: 'fast' }); await asked(a, { i: 4 }); over(); expect(audio().playbackRate).toBeCloseTo(1.2); said(a); expect(see(a)).toEqual([4, 'rest', true, true]); });
it('不该问的都不叫', async () => {
  const ask = async (set: (a: App) => void | Promise<void>) => { const a = await fresh(), f = vi.fn(() => 2); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.1-01' }); await settle(); a.deck.asker = f; await set(a); over(); expect(a.deck.view.asking).toBeNull(); return f.mock.calls.length; };
  const way = (a: App, p: object) => a.store.setPrefs({ way: a.steps.wayOf({ mode: 'listen', stop: false, loop: false, ...p }) });
  expect({
    锁屏: await ask(() => { Object.assign(document, { hidden: true }); }), 别的页: await ask(() => { location.hash = '#/'; }), 循环: await ask((a) => way(a, { loop: true })), 放完这段停: await ask((a) => a.deck.setTimer('clip')), 定时到了: await ask((a) => a.deck.setTimer(Date.now() - 1)),
    跟读: await ask((a) => { way(a, { mode: 'echo' }); a.deck.playFrom(4); }), 随便听听: await ask(async (a) => { a.playMix(1); await settle(); }), 点出去听的: await ask(async (a) => { a.playClip('1.1-03'); await settle(); }), 自己跳到最后一句: await ask((a) => a.deck.playFrom(4)), 装了又拿掉: await ask((a) => { a.deck.asker = null; }),
  }).toEqual({ 锁屏: 0, 别的页: 0, 循环: 0, 放完这段停: 0, 定时到了: 0, 跟读: 0, 随便听听: 0, 点出去听的: 0, 自己跳到最后一句: 0, 装了又拿掉: 0 });
});
it('没有能问的（null）：跟现在一样留几秒', async () => { const a = await load(), f = await asked(a, { i: null }); expect([...see(a), a.deck.view.hush]).toEqual([null, 'rest', true, true, 12]); expect(f).toHaveBeenCalledTimes(1); });
it('从停的那句接着听、往回退过的，放完也问', async () => {
  const a = await load(), f = vi.fn(() => 2); await begin(a, 3); location.hash = '#/play'; a.deck.asker = f; a.deck.playFrom(2); over(); expect([f.mock.calls.length, a.deck.view.asking]).toEqual([1, 2]);
});
it('再放一遍：放完重新倒数；碰过屏幕的，放完停着', async () => {
  const a = await load(), f = await counting(a); a.deck.replayAsked(); expect(see(a)).toEqual([2, 'line', true, true]); said(a); expect([...see(a), a.deck.view.hush]).toEqual([2, 'rest', true, true, 12]);
  a.deck.still(); expect([...see(a), a.deck.view.hush]).toEqual([2, 'idle', false, true, 0]); expect(audio().playing).toBe(false); a.deck.replayAsked(); said(a); expect(see(a)).toEqual([2, 'idle', false, true]); expect(f).toHaveBeenCalledTimes(1);
});
it('那一句正放着就碰了屏幕：声音不断，放完不倒数', async () => { const a = await load(); await asked(a); a.deck.still(); expect(see(a)[2]).toBe(true); over(); a.deck.still(); expect(audio().paused).toBe(false); said(a); expect(see(a)).toEqual([2, 'idle', false, true]); });
it('按停、来电话：再按放，把那一句放完；停着的再按放，去下一段', async () => {
  const a = await load(); await asked(a); a.deck.pause(); expect(see(a)).toEqual([2, 'gap', false, true]); a.deck.toggle(); expect(see(a)).toEqual([2, 'line', true, true]); audio().open(); audio().pause(); audio().dispatchEvent(new Event('pause')); expect(see(a)).toEqual([2, 'line', false, true]);
  a.deck.toggle(); said(a); expect(see(a)).toEqual([2, 'rest', true, true]); a.deck.pause(); expect(see(a)).toEqual([2, 'idle', false, true]); a.deck.toggle(); await settle(); expect([a.deck.view.asking, now(a) !== '1.1-01', a.deck.view.playing]).toEqual([null, true, true]);
});
it('没听懂：说的是问的那句，慢放，放完停着，题还在；页面收题的时候，慢放不断', async () => {
  const a = await load(); await counting(a); const x = a.deck.lost(); expect([x!.line, x!.clip.id, a.deck.view.misses]).toEqual([2, '1.1-01', 1]); expect(audio().playbackRate).toBeCloseTo(.8); said(a); expect(see(a)).toEqual([2, 'idle', false, true]); a.deck.answered(false); expect(see(a)).toEqual(REST);
  const b = a.deck; b.restart(); over(); over(); b.lost(); b.answered(false); audio().open(); expect([...see(a), audio().playing]).toEqual([null, 'line', true, true, true]); said(a); expect(see(a)).toEqual(REST);
});
it('选了一个：声音、倒数都停；页面自己放一句别的说法，两边不抢；放完叫 answered(true)，六秒后接下一段', async () => {
  const a = await load(), { stopOthers } = await import('../audio/engine'); await counting(a); a.deck.holdAsk(); expect(see(a)).toEqual([2, 'idle', false, true]); expect(audio().paused).toBe(true); const ok = a.one.playOne('x.mp3', { key: 'k' }); expect(audio().src).toMatch(/x\.mp3$/);
  a.deck.still(); audio().open(); expect(audio().playing).toBe(true); expect(see(a)).toEqual([2, 'idle', false, true]); audio().finish(); expect(await ok).toBe(true); a.deck.answered(true); expect([...see(a), a.deck.view.hush]).toEqual([null, 'rest', true, true, 6]);
  stopOthers(); a.deck.answered(true); expect(a.deck.view.hush).toBe(6); over(); expect([a.deck.view.phase, now(a) !== '1.1-01']).toEqual(['between', true]);
});
it('那一句还没放完就选了：停住，不会自己又响', async () => { const a = await load(); await asked(a); over(); a.deck.holdAsk(); expect([...see(a), audio().paused]).toEqual([2, 'idle', false, true, true]); a.deck.answered(false); expect(see(a)).toEqual(REST); });
it('别的说法还在放，他点了下一段：晚到的 answered 不算数', async () => {
  const a = await load(); await counting(a); a.deck.holdAsk(); const ok = a.one.playOne('x.mp3', { key: 'k' }); a.deck.next(); await settle(); expect(await ok).toBe(false); const v = a.deck.view; a.deck.answered(true); expect(a.deck.view).toBe(v); expect(v.asking).toBeNull();
});
it('选了以后锁屏：题收掉，别的说法照放；放完叫 answered(true)，马上接下一段', async () => {
  const a = await load(); await counting(a); a.deck.holdAsk(); const ok = a.one.playOne('x.mp3', { key: 'k' }); audio().open(); hide(); expect(see(a)).toEqual(REST); expect(audio().playing).toBe(true); audio().finish(); await ok; a.deck.answered(true); await settle(); expect([a.deck.view.playing, a.deck.view.phase, now(a) !== '1.1-01']).toEqual([true, 'between', true]);
});
it.each(['停一下的时候', '那一句放着', '倒数中'])('%s锁屏、去别的页：题收掉，马上接下一段', async (when) => {
  for (const go of [() => hide(), (a: App) => { location.hash = '#/unit/1.1'; a.deck.leave(); }]) {
    const a = await fresh(); const f = await asked(a); if (when !== '停一下的时候') over(); if (when === '倒数中') said(a); go(a); await settle(); expect([a.deck.view.asking, a.deck.view.phase, a.deck.view.playing, now(a) !== '1.1-01']).toEqual([null, 'between', true, true]); expect(f).toHaveBeenCalledTimes(1);
  }
});
it('碰过屏幕停着的，锁屏、去别的页、去复述：收掉，不出声', async () => {
  for (const go of [() => hide(), (a: App) => { location.hash = '#/'; a.deck.leave(); }, (a: App) => { location.hash = '#/tell/1.1-01'; a.deck.pause(); }]) { const a = await fresh(); await counting(a); a.deck.still(); go(a); expect(see(a)).toEqual(REST); expect(now(a)).toBe('1.1-01'); }
});
it('定时到了：倒数走完就停，不接；停一下的时候到的，不再放那一句', async () => {
  const a = await load(); await counting(a); a.deck.setTimer(Date.now() - 1); over(); expect([...see(a), a.deck.view.timer]).toEqual([...REST, null]);
  a.deck.restart(); over(); a.deck.setTimer(Date.now() - 1); over(); expect([...see(a), a.deck.view.timer]).toEqual([...REST, null]);
});
it('那一句读不到：不问了，照常留几秒往下；他自己点的，照实说，题还在，再按放就再试', async () => {
  const broken = () => { Object.assign(audio(), { error: {} }); audio().dispatchEvent(new Event('error')); Object.assign(audio(), { error: null }); };
  const a = await load(); await asked(a); over(); broken(); expect([...see(a), a.deck.view.error]).toEqual([null, 'rest', true, true, null]);
  a.deck.restart(); over(); over(); said(a); a.deck.still(); a.deck.replayAsked(); broken(); expect(see(a)).toEqual([2, 'line', false, true]); expect(a.deck.view.error).toBeTruthy(); a.deck.toggle(); expect([...see(a), a.deck.view.error]).toEqual([2, 'line', true, true, null]);
});
it('断着网倒数完：题收掉，等网；断着网点下一段也是', async () => {
  for (const go of [() => { over(); over(); }, (a: App) => a.deck.next()]) { vi.stubGlobal('navigator', { onLine: true }); const a = await fresh(); await counting(a); vi.stubGlobal('navigator', { onLine: false }); go(a); expect([a.deck.view.asking, a.deck.view.offline]).toEqual([null, true]); }
});
it('这件事放完了：问，不倒数，停着等；答对了也停着，不替他换一件', async () => {
  const a = await load(), id = await last(a), f = await asked(a, { clip: id, i: 0 }); expect(a.deck.ahead().done).toBe(true); over(); said(a); expect(see(a)).toEqual([0, 'idle', false, true]); a.deck.replayAsked(); said(a); expect(see(a)).toEqual([0, 'idle', false, true]); a.deck.holdAsk(); a.deck.answered(true); expect(see(a)).toEqual(REST); expect([now(a), f.mock.calls.length]).toEqual([id, 1]);
});
it('每句停一下：问，不倒数，答完停着', async () => { const a = await load(), f = vi.fn(() => 2); location.hash = '#/play'; await begin(a); a.store.setPrefs({ way: a.steps.wayOf({ mode: 'listen', stop: true, loop: false }) }); location.hash = '#/play'; a.deck.asker = f; a.deck.playFrom(0); for (let i = 0; i < 4; i++) { over(); expect(a.deck.view.waiting).toBe(true); a.deck.forward(); } over(); expect(a.deck.view.asking).toBe(2); over(); said(a); expect(see(a)).toEqual([2, 'idle', false, true]); a.deck.answered(true); expect(see(a)).toEqual(REST); });
it('再来一遍、上一句、点别的句子、换放法、点列表：题都收掉；再来一遍放完再问一次', async () => {
  const a = await load(), f = await counting(a); a.deck.restart(); expect(see(a)).toEqual([null, 'line', true, false]); over(); expect([a.deck.view.asking, f.mock.calls.length]).toEqual([2, 2]);
  a.deck.back(); expect([...see(a), a.deck.view.line]).toEqual([null, 'line', true, false, 4]); over(); expect([see(a)[0], a.deck.view.phase, f.mock.calls.length]).toEqual([null, 'rest', 2]);
  a.deck.restart(); over(); over(); a.deck.only(0); expect([see(a)[0], a.deck.view.solo]).toEqual([null, { line: 0, end: true }]); said(a); expect([...see(a), a.deck.view.picked]).toEqual([...REST, 0]);
  a.deck.restart(); over(); over(); mode(a, 'role'); expect(see(a)).toEqual(REST); mode(a, 'listen');
  a.deck.restart(); over(); over(); a.deck.jump(2); await settle(); expect([see(a)[0], a.deck.view.playing]).toEqual([null, true]); expect(f).toHaveBeenCalledTimes(5);
});
it('提问时点开一个词再关上：那一句重放，题还在', async () => { const a = await load(); await asked(a); over(); a.deck.hold(); expect(see(a)).toEqual([2, 'line', false, true]); a.deck.unhold(); expect(see(a)).toEqual([2, 'line', true, true]); });
it('提问时点出去听一段例句：回来停在这一段的结尾，没有半截的题', async () => { const a = await load(); await counting(a); a.deck.still(); a.playClip('1.1-03'); await settle(); expect([a.deck.view.asking, a.deck.view.before!.line]).toEqual([null, 4]); a.deck.goBack({ play: false }); await settle(); expect([...see(a), now(a)]).toEqual([...REST, '1.1-01']); });
it('记账不变：几遍、停在哪、几秒，问跟不问一个样；关掉再开也没有半截的题', async () => {
  const count = async (ask: boolean) => {
    const a = await fresh(); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.1-01' }); await settle(); a.deck.asker = ask ? () => 2 : null; audio().open(); for (let i = 0; i < 6; i++) audio().run(2); audio().finish();
    if (ask) { over(); audio().open(); for (let i = 0; i < 2; i++) audio().run(1); said(a); a.deck.replayAsked(); audio().open(); audio().run(1); audio().run(.9); said(a); }
    dispatchEvent(new Event('pagehide')); const q = JSON.parse(box.get('kiwari.queue')!) as { line: number; end?: boolean }, l = a.store.getLearn(), out = { clips: { ...l.clips['1.1-01'], at: 0 }, stay: { ...l.stays['1.1'], at: 0 }, days: l.days, q: [q.line, q.end] }; return out;
  };
  const no = await count(false), yes = await count(true); expect(yes).toEqual(no); expect(no.clips.heard).toBe(1); expect(no.q).toEqual([4, true]);
});

/** 没答，倒数到最后四秒 */
const going = async (a: App) => { const f = await counting(a); audio().open(); audio().run(9); expect([...see(a), a.deck.view.leaving]).toEqual([2, 'rest', true, true, true]); return f; };
const gone = (a: App) => [a.deck.view.asking, a.deck.view.leaving];
it('最后四秒里碰了屏幕、按了停：不走了，停着等，题还在；再按放，去下一段', async () => {
  for (const stop of [(a: App) => a.deck.still(), (a: App) => a.deck.pause()]) { const a = await fresh(); await going(a); stop(a); expect([...see(a), a.deck.view.leaving, a.deck.view.hush]).toEqual([2, 'idle', false, true, false, 0]); expect(audio().playing).toBe(false); a.deck.toggle(); await settle(); expect([...gone(a), a.deck.view.playing, now(a) !== '1.1-01']).toEqual([null, false, true, true]); }
});
it('最后四秒里再放一遍：放完重新等十二秒；这时候选了，照样算', async () => {
  const a = await load(); await going(a); a.deck.replayAsked(); expect([...see(a), a.deck.view.leaving]).toEqual([2, 'line', true, true, false]); said(a); expect([a.deck.view.hush, a.deck.view.leaving]).toEqual([12, false]); audio().open(); audio().run(9); expect(a.deck.view.leaving).toBe(true); a.deck.holdAsk(); expect([...see(a), a.deck.view.leaving]).toEqual([2, 'idle', false, true, false]); a.deck.answered(true); expect([...see(a), a.deck.view.hush]).toEqual([null, 'rest', true, true, 6]);
});
const CLEAR: Record<string, (a: App) => void | Promise<void>> = {
  走完: () => over(), 锁屏: () => hide(), 去别的页: (a) => { location.hash = '#/'; a.deck.leave(); }, 去复述: (a) => { location.hash = '#/tell/1.1-01'; a.deck.pause(); }, 碰过再锁屏: (a) => { a.deck.still(); hide(); }, 下一段: (a) => a.deck.next(), 断网下一段: (a) => { vi.stubGlobal('navigator', { onLine: false }); a.deck.next(); }, 断网走完: () => { vi.stubGlobal('navigator', { onLine: false }); over(); },
  上一段: (a) => a.deck.prev(), 上一句: (a) => a.deck.back(), 下一句: (a) => a.deck.forward(), 再来一遍: (a) => a.deck.restart(), 从某一句放: (a) => a.deck.playFrom(1), 点别的句子: (a) => a.deck.only(0), 换放法: (a) => mode(a, 'role'), 点列表: (a) => a.deck.jump(2), 换一件事: (a) => a.playUnit('2.2'), 点出去听: (a) => a.playClip('1.1-03'),
  '答完接着走': (a) => a.deck.answered(true), '答完停着': (a) => a.deck.answered(false), 没听懂再收题: (a) => { a.deck.lost(); a.deck.answered(false); }, 定时到了: (a) => { a.deck.setTimer(Date.now() - 1); over(); }, 清空记录: (a) => a.deck.clear(),
};
it.each(Object.keys(CLEAR))('最后四秒里，%s：题收掉，不留半截', async (k) => { const a = await load(), f = await going(a); await CLEAR[k](a); expect(gone(a)).toEqual([null, false]); await settle(); expect(gone(a)).toEqual([null, false]); expect(f).toHaveBeenCalledTimes(1); });
it('碰过屏幕的、这件事放完了的：停着等，不倒数，也不说要走', async () => {
  const a = await load(); await counting(a); a.deck.still(); expect([...see(a), a.deck.view.leaving]).toEqual([2, 'idle', false, true, false]);
  const b = await fresh(), id = await last(b); await asked(b, { clip: id, i: 0 }); over(); said(b); expect([...see(b), b.deck.view.leaving]).toEqual([0, 'idle', false, true, false]);
});

/* ---------- 「没听懂」一次给全（裁决 108） ---------- */
const lostApp = async (show: 'none' | 'ja' | 'zh' | 'cn') => {
  const a = await fresh(), { lostNow } = await import('./lost'), { seenIn } = await import('./shown'); a.store.setPrefs({ show }); await begin(a); a.deck.playFrom(2); audio().open(); audio().currentTime = a.deck.view.clip!.track!.starts[2] + 1.5; audio().run(0);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); const secs = () => { const c = a.deck.view.clip!, s = c.track!.starts; return (s[3] - s[2] - .3) / .8; };
  return { a, lostNow, secs, seen: () => { const s = seenIn('1.1-01'); return `${s.ja.includes(2) ? '日' : ''}${s.zh.includes(2) ? '中' : ''}`; } };
};
afterEach(() => { vi.useRealTimers(); });
it('盖着的：慢放到一半出日文，放完出中文；再按就再慢放一遍', async () => {
  const { a, lostNow, secs, seen } = await lostApp('none'); lostNow(); expect([a.deck.view.line, a.deck.view.solo!.rate, seen()]).toEqual([2, .8, '']); vi.advanceTimersByTime(secs() * 500 - 20); expect(seen()).toBe(''); vi.advanceTimersByTime(40); expect(seen()).toBe('日'); vi.advanceTimersByTime(secs() * 500 - 40); expect(seen()).toBe('日'); vi.advanceTimersByTime(40); expect(seen()).toBe('日中');
  lostNow(); expect([a.deck.view.solo?.line, a.deck.view.playing, seen()]).toEqual([2, true, '日中']);
});
it('没等到又按了：马上都出，再慢放', async () => { const { a, lostNow, seen } = await lostApp('none'); lostNow(); lostNow(); expect([seen(), a.deck.view.solo?.line, a.deck.view.playing]).toEqual(['日中', 2, true]); });
it('本来就看得见日文的：放完出中文；中文也看得见的、只看中文的，不等', async () => {
  const x = await lostApp('ja'); x.lostNow(); expect(x.seen()).toBe('日'); vi.advanceTimersByTime(x.secs() * 1000 - 20); expect(x.seen()).toBe('日'); vi.advanceTimersByTime(40); expect(x.seen()).toBe('日中'); vi.useRealTimers();
  for (const show of ['zh', 'cn'] as const) { const y = await lostApp(show); y.lostNow(); expect(y.seen()).toBe('日中'); vi.useRealTimers(); }
});
it('提问时按的：页面当场都揭了、收了题，等着的那两下不再改什么，慢放不断', async () => {
  const a = await load(), { lostNow } = await import('./lost'), { reveal, seenIn } = await import('./shown'); await counting(a); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); lostNow(); reveal('1.1-01', 2, 'ja'); reveal('1.1-01', 2, 'zh'); a.deck.answered(false); const was = seenIn('1.1-01'); vi.advanceTimersByTime(9000); expect(seenIn('1.1-01')).toBe(was); expect([...see(a), a.deck.view.solo?.line]).toEqual([null, 'line', true, true, 2]);
});

/** 正放着最后一句，点了没听懂；慢放完，停着 */
const lostLast = async (a: App, set: (a: App) => void = () => {}) => {
  const f = vi.fn((): number | null => 2); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.1-01' }); await settle(); set(a); a.deck.asker = f; audio().open(); const n = a.deck.view.clip!.lines.length - 1;
  for (let i = 0; i < 60 && a.deck.view.line < n; i++) { audio().open(); if (a.deck.view.waiting) a.deck.toggle(); else if (audio().src.startsWith('blob:') || !/1\.1-01\.mp3$/.test(audio().src)) audio().finish(); else { audio().currentTime = a.deck.view.clip!.track!.starts[n] + 1.2; audio().run(0); } }
  // 一句一个录音的，也放了一会儿了：才开口就按，算的是前一句
  audio().open(); if (!/1\.1-01\.mp3$/.test(audio().src)) { audio().currentTime = 1.2; audio().run(0); }
  expect(a.deck.lost()!.line).toBe(n); said(a); expect([a.deck.view.line, a.deck.view.playing, a.deck.view.ended, a.deck.view.told, f.mock.calls.length]).toEqual([n, false, false, false, 0]); return f;
};
it('最后一句点没听懂，慢放完停着，再按放：跟平常放完一段一样，先到段尾问一句；不替他去下一段', async () => {
  const a = await load(), f = await lostLast(a); a.deck.toggle(); await settle(); expect([...see(a), a.deck.view.told, now(a), f.mock.calls.length]).toEqual([2, 'gap', true, true, true, '1.1-01', 1]);
  over(); expect(see(a)).toEqual([2, 'line', true, true]); said(a); expect(see(a)).toEqual([2, 'rest', true, true]); expect(a.deck.view.misses).toBe(1);
  // 没有能问的（问的就是刚揭开的那句）：留几秒，看得完「常用表达」
  const b = await fresh(), g = await lostLast(b); g.mockReturnValue(null); b.deck.toggle(); await settle(); expect([...see(b), b.deck.view.hush, b.deck.view.told, now(b)]).toEqual([null, 'rest', true, true, 12, true, '1.1-01']);
});
it('跟读、换你说、每句停一下，最后一句点没听懂再按放：也先到段尾；停在段尾的再按放，才去下一段', async () => {
  for (const [p, want] of [[{ mode: 'echo' }, [null, 'rest', true, true]], [{ mode: 'role' }, REST], [{ stop: true }, [2, 'gap', true, true]]] as const) {
    const a = await fresh(); await lostLast(a, (x) => x.store.setPrefs({ way: x.steps.wayOf({ mode: 'listen', stop: false, loop: false, ...p }) })); a.deck.toggle(); await settle(); expect([...see(a), a.deck.view.told, now(a)], JSON.stringify(p)).toEqual([...want, true, '1.1-01']);
    if (want === REST) { a.deck.toggle(); await settle(); expect(now(a)).not.toBe('1.1-01'); }
  }
});
it('最后一句点没听懂再按放，不停在段尾的照旧：循环的从头来；锁着屏的接下一段', async () => {
  const a = await load(); await lostLast(a, (x) => x.store.setPrefs({ way: x.steps.wayOf({ mode: 'listen', stop: false, loop: true }) })); a.deck.toggle(); expect([now(a), a.deck.view.line, a.deck.view.phase, a.deck.view.playing]).toEqual(['1.1-01', 0, 'line', true]);
  const b = await fresh(); await lostLast(b); Object.assign(document, { hidden: true }); b.deck.toggle(); await settle(); expect([now(b) !== '1.1-01', b.deck.view.playing]).toEqual([true, true]);
});
it('不是最后一句点没听懂，再按放：接着放下一句', async () => { const a = await load(); await begin(a); a.deck.playFrom(2); a.deck.lost(); said(a); expect(a.deck.view.playing).toBe(false); a.deck.toggle(); expect([now(a), a.deck.view.line, a.deck.view.phase, a.deck.view.playing]).toEqual(['1.1-01', 3, 'line', true]); });

/* ---------- 换你说：选完了、说完了，放示范，再空几秒跟着说（裁决 111） ---------- */
/** 停在轮到你的第 3 句（从 0 数）。end：那一句就是这一段的最后一句 */
const myTurn = async (a: App, end = false) => {
  await begin(a); location.hash = '#/play'; mode(a, 'role'); if (end) { const c = a.deck.view.clip!; a.deck.view = { ...a.deck.view, clip: { ...c, lines: c.lines.slice(0, 4) } }; }
  a.deck.playFrom(2); over(); over(); expect(at(a)).toEqual(['turn', 3, false]);
};
const at = (a: App) => { const v = a.deck.view; return [v.phase, v.line, v.playing]; };
/** 示范放完，正空着跟着说 */
const echoing = async (a: App, end = false) => { await myTurn(a, end); a.deck.spoke({ echo: true }); over(); expect(at(a)).toEqual(['echo', 3, true]); };
/** 做 go，记下画面一步步怎么变，直到又停下来 */
const trace = (a: App, go: () => void) => { const out: unknown[] = [], off = a.deck.subscribe(() => { const { clip: _, ...v } = a.deck.view; out.push({ ...v, src: audio().src.slice(0, 5) }); }); go(); for (let i = 0; i < 2; i++) over(); off(); return out; };

it('spoke echo 假：跟点「说完了」一步不差，最后一句也是', async () => {
  for (const end of [false, true]) {
    const a = await fresh(); await myTurn(a, end); const old = trace(a, () => a.deck.toggle());
    const b = await fresh(); await myTurn(b, end); expect(trace(b, () => b.deck.spoke({ echo: false }))).toEqual(old);
  }
});
it('spoke echo 真：点下去当场就放示范，放完空几秒跟着说，再放下一句；下一回点「说完了」不带着', async () => {
  const a = await load(); await myTurn(a); const hop = a.deck.view.hop; a.deck.spoke({ echo: true }); const v = a.deck.view, l = v.clip!.lines[3];
  expect([...at(a), v.model, v.waiting, v.hop - hop]).toEqual(['line', 3, true, true, false, 1]); expect([audio().src.endsWith(l.recording), audio().paused]).toEqual([true, false]);
  over(); expect(at(a)).toEqual(['echo', 3, true]); expect(a.deck.view.hush).toBeGreaterThanOrEqual(2); expect(audio().src).toMatch(/^blob:/); over(); expect(at(a)).toEqual(['line', 4, true]);
  a.deck.playFrom(3); expect(at(a)).toEqual(['turn', 3, false]); a.deck.toggle(); over(); expect(at(a)).toEqual(['gap', 3, true]);
});
it('最后一句：也空几秒，空完这一段才算放完；循环的从头来', async () => {
  const a = await load(); await echoing(a, true); expect([a.deck.view.ended, a.deck.view.told]).toEqual([false, false]); over(); expect([...at(a), a.deck.view.ended, a.deck.view.told]).toEqual(['idle', 3, false, true, true]);
  const b = await fresh(); await echoing(b, true); b.store.setPrefs({ way: b.steps.wayOf({ mode: 'role', stop: false, loop: true }) }); expect(at(b)).toEqual(['echo', 3, true]); over(); expect(at(b)).toEqual(['between', 0, true]);
});
it('不是轮到你的时候叫 spoke：什么都不做', async () => {
  const a = await load(); await begin(a); const still = () => { const v = a.deck.view; a.deck.spoke({ echo: true }); expect(a.deck.view).toBe(v); };
  still(); a.deck.pause(); still(); await echoing(a); still(); a.deck.pause(); still();
});
it('正空着跟着说，点下一句：马上放下一句；最后一句的，去下一段', async () => {
  const a = await load(); await echoing(a); a.deck.forward(); expect(at(a)).toEqual(['line', 4, true]);
  const b = await fresh(); await echoing(b, true); b.deck.forward(); await settle(); expect([now(b) !== '1.1-01', b.deck.view.playing]).toEqual([true, true]);
});
it('正空着跟着说，点上一句：回到轮到你的这一句', async () => { const a = await load(); await echoing(a); a.deck.back(); expect(at(a)).toEqual(['turn', 3, false]); });
it('正空着跟着说，点没听懂：慢放对方的上一句，放完还是轮到你', async () => {
  const a = await load(); await echoing(a); expect(a.deck.lost()!.line).toBe(2); expect([...at(a), a.deck.view.solo?.rate]).toEqual(['line', 2, true, expect.any(Number)]); said(a); expect(at(a)).toEqual(['turn', 3, false]);
});
it('正空着跟着说，按停、锁屏上按停：停着；再放，接下一句。示范放到一半停的，再放完照样空着', async () => {
  const a = await load(); await echoing(a); a.deck.pause(); expect(at(a)).toEqual(['echo', 3, false]); a.deck.toggle(); expect(at(a)).toEqual(['line', 4, true]);
  a.deck.playFrom(3); a.deck.spoke({ echo: true }); audio().open(); a.deck.pause(); expect(at(a)).toEqual(['line', 3, false]); a.deck.toggle(); expect(at(a)).toEqual(['line', 3, true]); over(); expect(at(a)).toEqual(['echo', 3, true]);
});
it('换回「听」：正空着的，不空了，接着往下；示范放到一半换的，放完也不空', async () => {
  const a = await load(); await echoing(a); mode(a, 'listen'); expect(at(a)).toEqual(['gap', 3, true]); over(); expect(at(a)).toEqual(['line', 4, true]);
  const b = await fresh(); await myTurn(b); b.deck.spoke({ echo: true }); mode(b, 'listen'); over(); expect(at(b)).toEqual(['gap', 3, true]);
});
it('正空着跟着说，只换快慢、开循环：不打断', async () => {
  const a = await load(); await echoing(a); const src = audio().src; a.store.setPrefs({ pace: 'slow' }); expect([...at(a), audio().src]).toEqual(['echo', 3, true, src]); a.store.setPrefs({ pace: 'normal', way: a.steps.wayOf({ mode: 'role', stop: false, loop: true }) }); expect([...at(a), audio().src]).toEqual(['echo', 3, true, src]);
});
it('定时到了：示范放完就停；再按放，空几秒跟着说，再往下', async () => {
  const a = await load(); await myTurn(a); a.deck.spoke({ echo: true }); a.deck.setTimer(Date.now() - 1); over(); expect(at(a)).toEqual(['idle', 3, false]); a.deck.toggle(); expect(at(a)).toEqual(['echo', 3, true]); over(); expect(at(a)).toEqual(['line', 4, true]);
});

it('练习时间：跟读、说完示范空着的那几秒，两头各说一声；对话放几遍算几遍，问的时候重放的那句也算，倒数的无声不算', async () => {
  const got = { hear: 0, pokes: 0 }; vi.doMock('../time', () => ({ heard: (s: number) => { got.hear += s; }, stir: (s = 0) => { if (!s) got.pokes++; } }));
  try {
    const a = await load(); await echoing(a); expect(got.pokes).toBe(1); over(); expect(got.pokes).toBe(2);
    const b = await fresh(); await begin(b); location.hash = '#/play'; b.deck.asker = () => 2; got.hear = 0; for (const want of [10, 20]) { b.deck.playFrom(0); audio().open(); audio().run(6); audio().run(4); audio().finish(); expect(Math.round(got.hear)).toBe(want); }
    b.deck.pause(); audio().run(5); expect(Math.round(got.hear)).toBe(20); b.deck.toggle(); audio().open(); audio().run(1); expect(Math.round(got.hear)).toBe(21); said(b); expect(b.deck.view.phase).toBe('rest'); const n = got.hear; audio().open(); audio().run(9); over(); expect([got.hear, got.pokes]).toEqual([n, 2]);
  } finally { vi.doUnmock('../time'); }
});

/* ---------- 从旧版升上来：开关还是三堆的，放到一半的接得上（裁决 129） ---------- */
/** 照 V17、V18 存下来的样子打开：没定过档，开关是老的三堆，1.1 里一段长对话（4 档）停在第 9 句；ran 是听过的几段。没写 queue 的，「正在放什么」也没存住 */
const oldUser = async ({ ran = [] as string[], queue = true, k = '1.1', level = 'hard' as 'easy' | 'hard' | 'long' } = {}) => {
  let a = await fresh(); const t = Date.now(); a.store.setPrefs({ level });
  a.store.update((l) => ({ ...l, clips: { ...heard(ran, 5), '1.L1': { heard: 0, at: 0, stop: 9, stopAt: t } }, stays: { [`${k}+`]: { clip: '1.L1', line: 9, at: t } }, recent: [k[0] === 's' ? { scene: 1, unit: null } : { scene: 1, unit: k }] })); a.store.flush(); for (const x of apps.splice(0)) x.deck.clear();
  if (queue) box.set('kiwari.queue', JSON.stringify({ src: k[0] === 's' ? { by: 'mix', scene: 1, level } : { by: 'unit', unit: k, level }, id: '1.L1', line: 9, t, dial: level }));
  vi.resetModules(); FakeAudio.all = []; a = await load(); await settle(); return a;
};
/** 换成旧版存下的这一份「正在放什么」，再打开。先收摊：不然还没写的那一下过一会儿会盖掉它 */
const openWith = async (saved: object) => { for (const x of apps.splice(0)) { x.deck.clear(); x.store.flush(); } box.set('kiwari.queue', JSON.stringify(saved)); vi.resetModules(); FakeAudio.all = []; const b = await load(); await settle(); return b; };
/** 关掉再打开 */
const reopen = async (a: App) => { dispatchEvent(new Event('pagehide')); a.store.flush(); apps.splice(0); vi.resetModules(); FakeAudio.all = []; const b = await load(); await settle(); return b; };
/** 首页那张卡片上点一下；浏览器会给地址补上 # */
const card = async (a: App) => { location.hash = '#/'; a.resumeLast(); if (location.hash === '/play') location.hash = '#/play'; await settle(); };
const spot = (a: App) => [now(a), a.deck.view.line, a.deck.view.playing];
/** 眼下这一段放到头，接下去的那一段也读好 */
const end = async (a: App) => { hear(a); await settle(); };

it('停在长对话中间升上来：首页点「继续听」，还是那段那句；开关照老的猜，不动；没存住「正在放什么」的、随机播放的也一样', async () => {
  const { stepClips } = await list(), three = stepClips('1.1', 3);
  for (const o of [{}, { queue: false }, { ran: three }, { ran: three.slice(0, 2), queue: false }, { k: 's1' }, { k: 's1', queue: false }]) {
    const a = await oldUser(o); expect([a.deck.view.dial, a.stepOf(a.store.getLearn().prefs)]).toEqual(['queue' in o ? null : 3, 3]);
    await card(a); expect([...spot(a), step(a), location.hash], JSON.stringify(o)).toEqual(['1.L1', 9, true, 3, '#/play']);
  }
});
it('旧版三堆各停在一段中间，升上来：打开就是那段那句，点「继续听」也是；哪一档的都接得上', async () => {
  // V18 里 1.1 的三堆，一堆里每一档拿一段
  const piles = { easy: ['1.1-01', '1.1-24', '1.1-02'], hard: ['1.1-09', '1.1-10', '1.1-42'], long: ['1.L1', '1.L2'] }, { gradeOf } = await grades(), seen = new Set<number>();
  for (const level of ['easy', 'hard', 'long'] as const) for (const clip of piles[level]) {
    let a = await fresh(); const t = Date.now(), at = { clip, line: 2, at: t }; a.store.setPrefs({ level }); a.store.update((l) => ({ ...l, stays: { [level === 'easy' ? '1.1' : '1.1+']: at }, clips: { [clip]: { heard: 0, at: 0, stop: 2, stopAt: t } }, recent: [{ scene: 1, unit: '1.1' }] })); a.store.flush(); for (const x of apps.splice(0)) x.deck.clear();
    box.set('kiwari.queue', JSON.stringify({ src: { by: 'unit', unit: '1.1', level }, id: clip, line: 2, t, dial: level })); vi.resetModules(); FakeAudio.all = []; a = await load(); await settle(); expect([now(a), a.deck.view.line], `${level} ${clip}`).toEqual([clip, 2]);
    await card(a); expect(spot(a), `${level} ${clip}`).toEqual([clip, 2, true]); seen.add(gradeOf(clip));
  }
  expect([...seen].sort()).toEqual([1, 2, 3, 4, 5]);
});
it('旧版停在复习的「连着放」上：那一批没有了，当没在放，不报错；点「继续听」接那件事停的地方。从那里点出去听的一段，照旧还在，只是没有「返回」', async () => {
  await oldUser(); const old = { src: { by: 'made' }, id: 'hands/m%3A1.1-01%2F2', line: 0, t: Date.now() }; let a = await openWith(old); expect([now(a), a.deck.view.bad, a.deck.view.clip]).toEqual([undefined, null, null]); await card(a); expect(spot(a)).toEqual(['1.L1', 9, true]);
  a = await openWith({ src: { by: 'unit', unit: '1.1', level: 1 }, id: '1.1-01', line: 1, t: Date.now(), before: old }); expect([now(a), a.deck.view.line, a.deck.view.before]).toEqual(['1.1-01', 1, null]);
});
it('接上的那段放完：接拨着的那一档里没听过的；这一档都听过了，这件事就算放完，不把听过的从头再放。锁着屏的接下一件', async () => {
  const { stepClips, unitAt } = await list(), three = stepClips('1.1', 3), then = stepClips('1.2', 3)[0];
  const a = await oldUser({ ran: three.slice(0, 2) }); await card(a); await end(a); expect([a.deck.view.phase, a.deck.ahead().done]).toEqual(['rest', false]); over(); await settle(); expect([now(a), a.deck.view.playing, step(a)]).toEqual([three[2], true, 3]);
  const b = await oldUser({ ran: three }); await card(b); await end(b); const x = b.deck.ahead(); expect([b.deck.view.phase, b.deck.view.playing, b.deck.view.ended, x.done, unitAt(x.src, x.ids, x.to), x.ids[x.to]]).toEqual(['idle', false, true, true, '1.2', then]);
  b.deck.nextThing(); await settle(); expect(now(b)).toBe(then);
  const c = await oldUser({ ran: three }); await card(c); Object.assign(document, { hidden: true }); await end(c); expect([now(c), c.deck.view.playing]).toEqual([then, true]);
});
it('接上的那段放完、点了「容易点」：听他的，都听过了也从头放容易的', async () => {
  const { stepClips } = await list(), all = [...stepClips('1.1', 2), ...stepClips('1.1', 3)], a = await oldUser({ ran: all }); await card(a); expect(now(a)).toBe('1.L1'); await end(a); await turn(a, 2); expect(spot(a)).toEqual([stepClips('1.1', 2)[0], 0, true]);
  // 在 4 档里点「容易点」回 3，也是
  const b = await fresh(); b.store.setPrefs({ grade: 4 }); b.store.update((l) => ({ ...l, clips: heard(all) })); location.hash = '#/play'; b.playUnit('1.1'); await settle(); await end(b); await turn(b, 3); expect(spot(b)).toEqual([stepClips('1.1', 3)[0], 0, true]);
});

/* ---------- 接着听 ---------- */
it('自己从 4 拨回 3 的：首页「继续听」照开关来；关掉再打开也一样。拨回 4，还在那一句', async () => {
  const { stepClips } = await list(); let a = await load(); a.store.setPrefs({ grade: 4 }); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.L1', line: 9 }); await settle(); audio().open(); a.deck.pause(); a.store.setPrefs({ grade: 3 }); location.hash = '#/'; a = await reopen(a);
  await card(a); expect([now(a), step(a)]).toEqual([stepClips('1.1', 3)[0], 3]); a.deck.pause();
  a.store.setPrefs({ grade: 4 }); await card(a); expect(spot(a)).toEqual(['1.L1', 9, true]);
});
it('从单子上点了一段别的档的，听到一半走了：「继续听」接着它，关掉再打开也是；开关不动', async () => {
  for (const g of [3, 2, 5] as const) {
    let a = await fresh(); a.store.setPrefs({ grade: g }); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.L1' }); await settle(); a.deck.playFrom(9); audio().open(); a.deck.pause(); location.hash = '#/'; a = await reopen(a); expect(a.deck.view.dial).toBe(g); await card(a);
    expect([now(a), a.deck.view.line, step(a)]).toEqual(['1.L1', 9, g]);
  }
});
it('刷新：拨着 4 放到一半，打开还是那段那句，点放接着往下', async () => {
  let a = await load(); a.store.setPrefs({ grade: 4 }); location.hash = '#/play'; a.playUnit('1.1'); await settle(); const id = now(a); a.deck.playFrom(2); audio().open(); a = await reopen(a); expect([...spot(a), a.deck.view.dial]).toEqual([id, 2, false, 4]); a.deck.toggle(); expect(spot(a)).toEqual([id, 2, true]);
});
it('停着不动点「继续听」：接着那半句，不从这句开头再来', async () => { const a = await oldUser(); await card(a); audio().open(); audio().run(1); const t = audio().currentTime; a.deck.pause(); await card(a); expect([...spot(a), audio().currentTime]).toEqual(['1.L1', 9, true, t]); });

/* ---------- 5 档：又长又绕，长对话都在 4、5 ---------- */
it('一件事的 5 档挨着放，放完停下，下一件是有 5 档的那件；锁着屏的自己接过去，还是 5 档', async () => {
  const { stepClips, unitAt } = await list(), { gradeOf } = await grades(), a = await load(); a.store.setPrefs({ grade: 5 }); location.hash = '#/play'; a.playUnit('1.1'); await settle();
  const all = stepClips('1.1', 5); for (const id of all) { expect(now(a)).toBe(id); await end(a); if (id !== all.at(-1)) { expect(a.deck.view.phase).toBe('rest'); over(); await settle(); expect(a.deck.view.phase).toBe('between'); over(); } }
  const x = a.deck.ahead(), next = unitAt(x.src, x.ids, x.to); expect([x.done, a.deck.view.playing, next, gradeOf(x.ids[x.to]), stepClips(next, 5).includes(x.ids[x.to])]).toEqual([true, false, '1.4', 5, true]); expect(a.store.getLearn().stays['1.1+']).toBeUndefined();
  Object.assign(document, { hidden: true }); await end(a); expect([now(a), a.deck.view.playing]).toEqual([x.ids[x.to], true]);
});
it('拨着 5，这件事最难只有 3：放它的 3；放完，下一件是有 5 的，从单子上点进来的也是。整个地方都没有 2 的，照 3 一件件接', async () => {
  const { stepClips, unitAt } = await list(), { gradeOf } = await grades(), three = stepClips('1.2', 3);
  for (const how of ['绿键', '单子', '搜索', '半路拨的'] as const) {
    const a = await fresh(); a.store.setPrefs({ grade: how === '半路拨的' ? 3 : 5 }); location.hash = '#/unit/1.2'; if (how !== '绿键') a.store.update((l) => ({ ...l, clips: heard(three) }));
    if (how === '绿键') { a.playUnit('1.2'); await settle(); expect(spot(a)).toEqual([three[0], 0, true]); a.store.update((l) => ({ ...l, clips: heard(three) })); a.playUnit('1.2', { clip: three.at(-1) }); } else if (how === '搜索') a.playClip(three.at(-1)!); else a.playUnit('1.2', { clip: three.at(-1) });
    location.hash = '#/play'; await settle(); a.store.setPrefs({ grade: 5 }); expect(a.deck.list().at, how).toBe(a.deck.list().ids.indexOf(three.at(-1)!)); expect(a.deck.list().at).toBeGreaterThanOrEqual(0); await end(a); const x = a.deck.ahead(); expect([x.done, a.deck.view.playing, unitAt(x.src, x.ids, x.to), gradeOf(x.ids[x.to])], how).toEqual([true, false, '1.4', 5]);
    a.deck.nextThing(); await settle(); expect([now(a), step(a)], how).toEqual([stepClips('1.4', 5)[0], 5]);
  }
  const { SCENES } = await import('../content'), { units: [u, then] } = SCENES.find((s) => s.units.length > 1 && s.units.every((x) => stepClips(x, 2).length && stepClips(x, 2).every((c) => gradeOf(c) === 3)))!, all = stepClips(u, 2), b = await fresh(); b.store.setPrefs({ grade: 2 }); b.store.update((l) => ({ ...l, clips: heard(all) })); b.playUnit(u, { clip: all.at(-1) }); location.hash = '#/play'; await settle(); await end(b); const y = b.deck.ahead(); expect([y.done, y.ids[y.to]]).toEqual([true, stepClips(then, 2)[0]]);
});
it('锁着屏，拨着 5：这个地方只有它一件的，停下不转圈', async () => {
  const { stepClips } = await list(); for (const unit of ['6.3', '1.6']) for (const from of [5, 3] as const) { const a = await fresh(), all = stepClips(unit, 5); a.store.setPrefs({ grade: from }); a.store.update((l) => ({ ...l, clips: heard(all) })); a.playUnit(unit, { clip: all.at(-1) }); await settle(); a.store.setPrefs({ grade: 5 }); Object.assign(document, { hidden: true }); await end(a); expect([now(a), a.deck.view.playing, a.deck.view.ended], `${unit} ${from}`).toEqual([all.at(-1), false, true]); }
});
it('随机播放：只放拨着的那一档，自己一段段接；这个地方没有那一档的，放退到的', async () => {
  const { stepIn } = await list(), { gradeOf } = await grades(), { SCENES } = await import('../content'), none = SCENES.find((s) => s.units.length > 1 && stepIn(`s${s.no}`, 2) === 3)!.no;
  for (const [scene, g, to] of [[1, 5, 5], [none, 2, 3]] as const) { const a = await fresh(); a.store.setPrefs({ grade: g }); location.hash = '#/place/1'; a.playMix(scene); await settle(); const xs = [now(a)]; for (let i = 0; i < 3; i++) { await end(a); xs.push(now(a)); } expect([xs.map(gradeOf), new Set(xs).size, a.deck.view.playing], `${scene}`).toEqual([[to, to, to, to], 4, true]); }
});
it('长对话放完留十五秒，够他看见、点「做听力题」；碰一下就一直停着，去做题再回来还在段尾。平常的还是十二秒', async () => {
  const a = await load(); location.hash = '#/play'; a.playUnit('1.1', { clip: '1.L1' }); await settle(); hear(a); expect([a.deck.view.phase, a.deck.view.hush]).toEqual(['rest', 15]); a.deck.still(); location.hash = '#/detail/1.L1'; a.deck.leave(); location.hash = '#/play'; expect([...see(a), now(a)]).toEqual([...REST, '1.L1']);
  a.playUnit('1.1', { clip: '1.1-01' }); await settle(); hear(a); expect(a.deck.view.hush).toBe(12);
});
it('长对话听到一半点错了「下一段」，点「上一段」：回到那段那句，单子也是原来那张', async () => {
  const { stepClips } = await list(); for (const level of ['hard', 'long'] as const) {
    const a = await oldUser({ level }); await card(a); audio().open(); const { src } = a.deck.view; a.deck.next(); await settle(); expect(now(a)).toBe(stepClips('1.1', step(a))[0]); audio().open(); over(); a.deck.prev(); await settle(); expect([...spot(a), a.deck.view.src], level).toEqual(['1.L1', 9, true, src]);
  }
});

/* ---------- 没有录音，手机念 ---------- */
/** 一台念得出日语的手机：记下它念了什么，叫一声就算念完 */
const phone = () => {
  const said: { text: string; onend: (() => void) | null }[] = [];
  vi.stubGlobal('SpeechSynthesisUtterance', class { onend = null; constructor(public text: string) {} });
  vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'ja-JP', localService: true }], speak: (u: (typeof said)[number]) => { if (u.text.trim()) said.push(u); }, cancel: () => {} });
  return said;
};
afterEach(() => { Reflect.deleteProperty(globalThis, 'speechSynthesis'); Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance'); });
it('没有录音的，手机念：整句照原文，助词 は、へ 不念成 ha、he；短短一个词念假名，汉字不念错；没有假名的照原文。一句接一句念完', async () => {
  const said = phone(), a = await load(); await begin(a); a.deck.pause(); const clip = a.deck.view.clip!, xs = [['袋は要りません。', 'ふくろはいりません。', '袋は要りません。'], ['駅へ行きます。', 'えきへいきます。', '駅へ行きます。'], ['入れる', 'はいれる', 'はいれる'], ['お会計は', 'おかいけいは', 'お会計は'], ['領収書をください。', '', '領収書をください。']];
  a.deck.view = { ...a.deck.view, clip: { ...clip, track: null, lines: xs.map(([ja, kana]) => ({ ...clip.lines[0], ja, kana, recording: '' })) } };
  a.deck.playFrom(0); for (let i = 0; i < xs.length; i++) { expect(said.at(-1)!.text).toBe(xs[i][2]); said.at(-1)!.onend!(); over(); } expect(said.map((u) => u.text)).toEqual(xs.map((x) => x[2]));
});
