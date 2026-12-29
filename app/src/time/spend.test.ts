/** 什么算练。用假时钟把切走、锁屏、发呆、跨过四点、两个标签页都演一遍：真练了的都算上，没练的一秒不算，同一刻只算一样 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimeBox } from '../store';

/** 晚上八点（这台机器的当地时间） */
const T = new Date(2026, 11, 20, 20).getTime(), D = 20807;
let data: Map<string, string>, wrote: number;

/** 一个标签页：自己的程序、自己的页面，存的地方是公用的。做什么之前都先换到它身上 */
async function open() {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' }), win = new EventTarget();
  const be = () => { vi.stubGlobal('window', win); vi.stubGlobal('document', doc); vi.stubGlobal('addEventListener', win.addEventListener.bind(win)); };
  be(); vi.resetModules(); const store = await import('../store'), m = await import('./spend');
  const see = (v: string) => { be(); doc.visibilityState = v; doc.dispatchEvent(new Event('visibilitychange')); };
  return {
    enter: (what: 'quiz' | 'say') => { be(); const off = m.enter(what); return () => { be(); off(); }; },
    tap: (e = 'pointerdown') => { be(); win.dispatchEvent(new Event(e)); },
    heard: (s: number) => { be(); m.heard(s); }, stir: (s?: number) => { be(); m.stir(s); },
    /** 切走、锁屏 ／ 回来 */
    hide: () => see('hidden'), show: () => see('visible'),
    time: () => { be(); return store.getTime(); },
  };
}
type Tab = Awaited<ReturnType<typeof open>>;
const wait = (secs: number) => { vi.advanceTimersByTime(secs * 1000); };
/** 放声音放这么久，step 秒报一次 */
const play = (f: (s: number) => void, secs: number, step = 0.25) => { for (let n = 0; n < secs; n += step) { wait(step); f(step); } };
/** 存着的：哪天各几秒 */
const saved = (day = D) => { const box = JSON.parse(data.get('kiwari.time') ?? '{"got":{"days":{}}}').got as TimeBox, all = Object.values(box.days[day] ?? {}); const of = (w: 'hear' | 'say' | 'quiz') => Math.round(all.reduce((n, x) => n + (x[w] ?? 0), 0) * 10) / 10; return [of('quiz'), of('say'), of('hear')]; };

beforeEach(() => {
  data = new Map(); wrote = 0; vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k); }, setItem: (k: string, v: string) => { if (k === 'kiwari.time') wrote++; data.set(k, v); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('做着题', () => {
  it('点一下、想一会儿、再点一下：中间都算，离开那一下也算到', async () => {
    const t = await open(), off = t.enter('quiz'); for (const s of [3, 12, 29, 6]) { wait(s); t.tap(); } wait(2); off(); expect(saved()).toEqual([52, 0, 0]);
  });
  it('滑、打字都算动过；页面自己卷的、鼠标晃过去的不算', async () => {
    const t = await open(); t.enter('say'); for (const e of ['touchmove', 'wheel', 'keydown', 'input', 'pointerup']) { wait(20); t.tap(e); } expect(saved()).toEqual([0, 100, 0]);
    for (const e of ['scroll', 'pointermove']) { wait(20); t.tap(e); } t.hide(); expect(saved()).toEqual([0, 108, 0]);
  });
  it('没打开做题的页，点来点去不算', async () => { const t = await open(); for (let i = 0; i < 10; i++) { wait(5); t.tap(); } t.hide(); expect(saved()).toEqual([0, 0, 0]); t.enter('quiz')(); wait(5); t.tap(); t.hide(); expect(saved()).toEqual([0, 0, 0]); });
  it('攒够五秒才写一次；手一直在滑，也不是动一下写一下', async () => {
    const t = await open(); t.enter('quiz'); for (let i = 0; i < 600; i++) { wait(0.1); t.tap('touchmove'); } expect(wrote).toBeLessThanOrEqual(12); t.hide(); expect(saved()).toEqual([60, 0, 0]);
  });
});

describe('没在练', () => {
  it('发呆：停手满三十秒，只算头上八秒；回来碰一下，从那一下接着算', async () => {
    const t = await open(); t.enter('quiz'); wait(10); t.tap(); wait(600); t.tap(); wait(5); t.hide(); expect(saved()).toEqual([10 + 8 + 5, 0, 0]);
  });
  it('三十秒的线：差一点，整截算；到了，算走开', async () => { const t = await open(); t.enter('quiz'); wait(29.9); t.tap(); t.hide(); expect(saved()).toEqual([29.9, 0, 0]); t.show(); wait(30); t.tap(); t.hide(); expect(saved()).toEqual([37.9, 0, 0]); });
  it('切走、锁屏：算到那一下，外面的一秒不算；回来马上接着', async () => {
    const t = await open(); t.enter('quiz'); wait(10); t.hide(); expect(saved()).toEqual([10, 0, 0]); wait(20); t.show(); wait(5); t.tap(); t.hide(); expect(saved()).toEqual([15, 0, 0]);
  });
  it('放下手机，过一会儿它自己锁上：照发呆算', async () => { const t = await open(); t.enter('quiz'); wait(4); t.tap(); wait(60); t.hide(); wait(3000); t.show(); t.hide(); expect(saved()).toEqual([12, 0, 0]); });
  it('锁着屏，题里的声音还没放完：不算', async () => { const t = await open(); t.enter('quiz'); wait(3); t.hide(); play(t.stir, 8); expect(saved()).toEqual([3, 0, 0]); });
  it('电脑上点到旁边的窗口去了：页面还看得见，也不算；声音放完不算回来', async () => { const t = await open(); t.enter('quiz'); wait(6); t.tap('blur'); play(t.stir, 4); wait(15); t.tap('focus'); wait(2); t.tap('pagehide'); expect(saved()).toEqual([8, 0, 0]); });
  it('电脑合上盖子睡了一夜，页面没收到通知；时钟往回拨：都不多算', async () => {
    const t = await open(); t.enter('quiz'); wait(6); t.tap(); wait(7 * 3600); t.tap(); wait(2); t.hide(); expect(saved()).toEqual([16, 0, 0]);
    t.show(); wait(3); vi.setSystemTime(Date.now() - 600_000); t.tap(); wait(4); t.tap(); t.hide(); expect(saved()).toEqual([20, 0, 0]);
  });
  it('在后台打开的页，没看见之前不算', async () => { const t = await open(); t.hide(); t.enter('quiz'); wait(20); t.show(); wait(4); t.hide(); expect(saved()).toEqual([4, 0, 0]); });
});

describe('放着声音、录着音', () => {
  it('题里的声音放了两分钟，手没碰：都算做题，不另算听', async () => { const t = await open(); t.enter('quiz'); play(t.stir, 120); wait(5); t.tap(); t.hide(); expect(saved()).toEqual([125, 0, 0]); });
  it('录音三分钟（不报秒数）：都算开口', async () => { const t = await open(); t.enter('say'); play(() => t.stir(), 180, 0.125); t.hide(); expect(saved()).toEqual([0, 180, 0]); });
  it('「轮流听」一直转，人走了：手没碰过，最多撑四分钟，之后照发呆算', async () => { const t = await open(); t.enter('say'); play(t.stir, 3600, 1); t.hide(); expect(saved()).toEqual([0, 239 + 8, 0]); });
  it('跟读：放一句、空一句，手没碰：整个来回都算开口', async () => { const t = await open(); t.enter('say'); for (let i = 0; i < 10; i++) { play(t.heard, 4); play(() => t.stir(), 4); } t.hide(); expect(saved()).toEqual([0, 80, 0]); });
  it('没有做题的页：点一句听一句，算听', async () => { const t = await open(); play(t.stir, 3); wait(10); play(t.stir, 4); t.hide(); expect(saved()).toEqual([0, 0, 7]); });
});

describe('听对话', () => {
  it('锁着屏一直放：放了多久算多久，几秒存一次，一秒一次地报也一样；停着的不算', async () => {
    const t = await open(); play(t.heard, 20, 0.05); t.hide(); play(t.heard, 600, 1); expect(saved()).toEqual([0, 0, 620]); expect(wrote).toBeLessThan(130);
    wait(900); play(t.heard, 10, 1); expect(saved()).toEqual([0, 0, 630]);
  });
  it('句子中间的停顿不算；关掉的时候，不到五秒的零头也存上', async () => { const t = await open(); for (let i = 0; i < 3; i++) { play(t.heard, 2); wait(0.6); } play(t.heard, 3); t.tap('pagehide'); expect(saved()).toEqual([0, 0, 9]); });
  it('坏的秒数不理', async () => { const t = await open(); for (const x of [0, -1, NaN, Infinity]) t.heard(x); t.hide(); expect(saved()).toEqual([0, 0, 0]); });
  it('一边做题，后台的对话还响着：只算做题；锁了屏、对话没停，从那儿起算听', async () => {
    const t = await open(); play(t.heard, 10); t.enter('quiz'); for (let i = 0; i < 4; i++) { play(t.heard, 15); t.tap(); } t.hide(); expect(saved()).toEqual([60, 0, 10]); play(t.heard, 30, 1); expect(saved()).toEqual([60, 0, 40]);
  });
  it('做题的页开着，人在发呆，对话还响着：头八秒算做题，后面都是听，加起来不多不少', async () => { const t = await open(); t.enter('quiz'); play(t.heard, 100); t.tap(); t.hide(); expect(saved()).toEqual([8, 0, 92]); });
});

describe('同时挂了两个', () => {
  it('只算一样，算开口，不管谁先谁后；里头那个关了，接着算做题', async () => {
    const t = await open(), quiz = t.enter('quiz'); wait(10); const say = t.enter('say'); wait(20); t.tap(); say(); wait(5); quiz(); expect(saved()).toEqual([15, 20, 0]);
    const s = t.enter('say'), q = t.enter('quiz'); wait(7); s(); s(); wait(3); q(); expect(saved()).toEqual([18, 27, 0]);
  });
  it('两页之间换过去，不断也不重', async () => { const t = await open(); for (let i = 0; i < 5; i++) { const off = t.enter('quiz'); wait(10); t.tap(); off(); } expect(saved()).toEqual([50, 0, 0]); });
});

describe('早上四点换天', () => {
  /** 离四点还有这么多秒 */
  const before = (secs: number) => vi.setSystemTime(new Date(2026, 11, 21, 4).getTime() - secs * 1000);
  it('跨过去的那一截切开，各算各的那天；半夜十二点不切', async () => {
    const t = await open(); before(4 * 3600 + 5); let off = t.enter('quiz'); wait(20); t.tap(); off(); before(10); off = t.enter('quiz'); wait(25); t.tap(); off(); expect(saved()).toEqual([30, 0, 0]); expect(saved(D + 1)).toEqual([15, 0, 0]);
  });
  it('放着对话过了四点，一样', async () => { const t = await open(); before(30); t.hide(); play(t.heard, 100, 1); expect([saved(), saved(D + 1)]).toEqual([[0, 0, 30], [0, 0, 70]]); });
  it('发呆的那八秒跨过四点，也切开', async () => { const t = await open(); before(3); t.enter('say'); wait(300); t.tap(); t.hide(); expect([saved(), saved(D + 1)]).toEqual([[0, 3, 0], [0, 5, 0]]); });
});

describe('两个标签页', () => {
  /** 两个窗口并排，点来点去 */
  const swap = (from: Tab, to: Tab) => { from.tap('blur'); to.tap('focus'); to.tap(); };
  it('并排开着，来回做：哪边在做算哪边，加起来就是过去的时间', async () => {
    const a = await open(), b = await open(); a.enter('quiz'); a.tap(); b.enter('say'); swap(b, a);
    for (let i = 0; i < 6; i++) { wait(10); swap(a, b); wait(5); swap(b, a); } a.hide(); b.hide(); expect(saved()).toEqual([60, 30, 0]);
  });
  it('没收到切走的通知，两边都以为自己在前台：同一刻也只算一次', async () => {
    const a = await open(), b = await open(); a.enter('quiz'); b.enter('quiz'); for (let i = 0; i < 12; i++) { wait(5); a.tap(); b.tap(); } a.hide(); b.hide(); expect(saved()).toEqual([60, 0, 0]);
  });
  it('一边放着对话，一边在另一页做题：加起来不超过过去的时间', async () => {
    const a = await open(), b = await open(); a.hide(); b.enter('quiz'); for (let i = 0; i < 6; i++) { play(a.heard, 10); b.tap(); } a.tap('pagehide'); b.hide(); const [quiz, say, hear] = saved(); expect(quiz + say + hear).toBeCloseTo(60, 0);
  });
  it('存着的那几截坏了、存不进去：照样记，当只开了一个', async () => { data.set('kiwari.time.tabs', '[[1],"x",{"a":1},[null,5]]'); const t = await open(); t.enter('quiz'); wait(10); t.tap(); expect(saved()).toEqual([10, 0, 0]); data.set('kiwari.time.tabs', '{'); wait(10); t.tap(); expect(saved()).toEqual([20, 0, 0]); });
});
