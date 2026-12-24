/** 换了事、换了段，一律从头放；只有同一件事「接着听」，才从停的地方起（裁决 53）。连着真的内容、真的播放器，只有 <audio> 和网页是假的 */
import fs from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeAudio } from '../audio/engine.fixture';
import type { Mode } from './steps';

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
const load = async () => { const a = { ...await import('./deck'), ...await import('./open'), store: await import('../store'), steps: await import('./steps'), one: await import('../audio/one') }; a.deck.boot(); apps.push(a); return a; };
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
  '复习的只听，放到第二句': async (a) => { a.playHands(['m:1.1-01/2', 'm:1.1-01/4']); await settle(); a.deck.playFrom(1); expect(a.deck.view.line).toBe(1); },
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
  const a = await load(); a.store.update((l) => ({ ...l, clips: { '1.L1': { heard: 0, at: 1, stop: 9, stopAt: 1 } } })); a.store.setPrefs({ level: 'hard' }); await begin(a); a.playUnit('1.4', { clip: '1.4-09' }); await settle();
  a.deck.jump(a.deck.view.ids.indexOf('1.L1')); await settle(); expect([now(a), a.deck.view.line]).toEqual(['1.L1', 0]);
  a.playUnit('1.2'); await settle(); a.playUnit('1.4', { clip: '1.L1' }); await settle(); expect([now(a), a.deck.view.line]).toEqual(['1.L1', 0]);
});

/* ---------- 难度：拨了就记住的一个开关（裁决 69、70） ---------- */
const now = (a: App) => a.deck.view.ids[a.deck.view.at], level = (a: App) => a.store.getLearn().prefs.level;
/** 正放着的这一段整段听完 */
const hear = (a: App) => { const x = now(a); a.store.update((l) => ({ ...l, clips: { ...l.clips, [x]: { heard: 1, at: 1 } } })); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); return x; };
/** 段尾点「容易点」「难一点」 */
const turn = async (a: App, to: 'easy' | 'hard') => { a.store.setPrefs({ level: to }); a.deck.next(); await settle(); };

it('难的里头点了「容易点」：往后连放三段都是容易的；退出再接着听、换一件事，还是容易的；拨回难的，难的那堆停在哪还在', async () => {
  const a = await load(), { levelOf, pileOf } = await import('./list'), hard = pileOf('7.6', 'hard'), easy = pileOf('7.6', 'easy');
  a.store.setPrefs({ level: 'hard' }); location.hash = '#/play'; a.playUnit('7.6'); await settle(); expect(now(a)).toBe(hard[0]);
  hear(a); expect(a.deck.view.phase).toBe('rest'); await turn(a, 'easy'); expect(now(a)).toBe(easy[0]);
  const xs: string[] = []; for (let i = 0; i < 3; i++) { xs.push(hear(a)); a.deck.next(); await settle(); } expect(xs).toEqual(easy.slice(0, 3)); expect(new Set([...xs, now(a)].map(levelOf))).toEqual(new Set(['easy']));
  // 退出来，过一会儿接着听：还在容易的那堆，停的那一句
  a.deck.playFrom(1); a.deck.pause(); const at = now(a); location.hash = '#/unit/7.6'; a.playUnit('1.1'); await settle(); expect([now(a), levelOf(now(a))]).toEqual([pileOf('1.1', 'easy')[0], 'easy']);
  a.playUnit('7.6'); await settle(); expect([now(a), a.deck.view.line]).toEqual([at, 1]);
  // 拨回难的：头一段听完了，停在第二段
  a.store.setPrefs({ level: 'hard' }); a.playUnit('7.6'); await settle(); expect([now(a), a.deck.view.line]).toEqual([hard[1], 0]);
});
it('开关存着：关掉再打开，还是他拨的那边；退回旧版用了再回来也是', async () => {
  let a = await load(); a.store.setPrefs({ level: 'hard' }); a.store.update((l) => ({ ...l, clips: { '1.1-01': { heard: 1, at: 1 } } })); a.store.flush(); vi.resetModules(); a = await load(); expect(level(a)).toBe('hard');
  const old = JSON.parse(box.get('kiwari.16')!) as { seal?: number; prefs: { level?: string } }; delete old.seal; delete old.prefs.level; box.set('kiwari.16', JSON.stringify(old)); vi.resetModules(); a = await load(); expect(level(a)).toBe('hard');
});
it('一堆放完就算这件事放完：停下；从中间听起漏下的先接上；锁着屏的接下一件，还是那一堆', async () => {
  const a = await load(), { levelOf, pileOf } = await import('./list'), { SCENES } = await import('../content'), us = SCENES.find((x) => x.units.includes('7.1'))!.units, next = us[(us.indexOf('7.1') + 1) % us.length], all = pileOf('7.1', 'easy'); location.hash = '#/play'; a.playUnit('7.1', { clip: all[3] }); await settle();
  const heard: string[] = []; for (let i = 0; i < 40; i++) { heard.push(hear(a)); if (a.deck.view.phase !== 'rest') break; a.deck.next(); await settle(); }
  expect([...heard].sort()).toEqual([...all].sort()); expect([a.deck.ahead().done, a.deck.view.playing, a.deck.view.ended]).toEqual([true, false, true]); expect(a.store.getLearn().stays['7.1']).toBeUndefined();
  Object.assign(document, { hidden: true }); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); await settle(); expect([now(a), a.deck.view.playing]).toEqual([pileOf(next, 'easy')[0], true]);
  // 正放着容易的，在别处把开关拨到难的：这一段放完，接这件事难的那堆
  a.store.setPrefs({ level: 'hard' }); a.deck.playFrom(a.deck.view.clip!.lines.length - 1); over(); await settle(); expect([now(a), levelOf(now(a))]).toEqual([pileOf(next, 'hard')[0], 'hard']);
});
it('锁着屏听完一件：这个地方只有它的（邮局、药店），停下，不从头转圈；还有别的事的，照旧接下一件', async () => {
  const { pileOf, unitAt } = await import('./list'), { SCENES, UNITS } = await import('../content'), us = SCENES.find((s) => s.no === UNITS['1.1'].scene)!.units, after = us[(us.indexOf('1.1') + 1) % us.length];
  for (const [unit, to] of [['6.3', null], ['1.6', null], ['1.1', after]] as const) for (const lv of ['easy', 'hard'] as const) {
    const a = await load(), all = pileOf(unit, lv); a.store.setPrefs({ level: lv }); a.store.update((l) => ({ ...l, clips: Object.fromEntries(all.map((x) => [x, { heard: 1, at: 1 }])), stays: {} })); a.playUnit(unit, { clip: all.at(-1) }); await settle();
    Object.assign(document, { hidden: true }); hear(a); await settle(); const v = a.deck.view, x = a.deck.ahead(), next = unitAt(x.src, x.ids, x.to);
    if (to) { expect([unitAt(v.src, v.ids, v.at), v.playing], `${unit} ${lv}`).toEqual([to, true]); continue; }
    expect([now(a), v.playing, v.ended, v.phase], `${unit} ${lv}`).toEqual([all.at(-1), false, true, 'idle']);
    // 底下的「下一件」（Dock 的 End）照这个出：放完了，接下去还是它自己，就没有那个键
    expect([x.done, next], `${unit} ${lv}`).toEqual([true, unit]);
  }
});
it('从单子上点难的那一段、搜索点进来的：都不动开关，听完那段放拨着的那一堆', async () => {
  const a = await load(), { levelOf, pileOf } = await import('./list'), hard = pileOf('2.2', 'hard'); location.hash = '#/unit/2.2'; a.playUnit('2.2', { clip: hard[1] }); await settle(); expect([now(a), level(a)]).toEqual([hard[1], 'easy']);
  a.deck.next(); await settle(); expect(pileOf('2.2', 'easy')).toContain(now(a)); a.playUnit('2.2', { clip: pileOf('2.2', 'easy')[1] }); await settle(); expect(level(a)).toBe('easy');
  location.hash = '#/search'; a.playClip('5.3-05'); await settle(); expect([now(a), levelOf('5.3-05'), level(a)]).toEqual(['5.3-05', 'hard', 'easy']); a.deck.next(); await settle(); expect(now(a)).toBe(pileOf('5.3', 'easy')[0]); expect(a.store.getLearn().stays['5.3+']).toBeUndefined();
});
it('随便听听也只放拨着的那一堆', async () => { const a = await load(), { levelOf } = await import('./list'); a.store.setPrefs({ level: 'hard' }); a.playMix(4); await settle(); const xs = [now(a)]; for (let i = 0; i < 4; i++) { a.deck.next(); await settle(); xs.push(now(a)); } expect(new Set(xs.map(levelOf))).toEqual(new Set(['hard'])); expect(new Set(xs).size).toBe(5); });
it('留多久：有「这段常用的」那张卡的十二秒，没有的六秒；碰一下就停', async () => {
  const a = await load(); location.hash = '#/play'; await begin(a); location.hash = '#/play'; hear(a); expect([a.deck.view.phase, a.deck.view.hush]).toEqual(['rest', 12]); a.deck.still(); expect([a.deck.view.playing, a.deck.view.ended]).toEqual([false, true]);
  const clip = a.deck.view.clip!; a.deck.view = { ...a.deck.view, clip: { ...clip, picks: [] } }; hear(a); expect(a.deck.view.hush).toBe(6);
});
