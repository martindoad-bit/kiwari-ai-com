/** 只有一个 <audio>，反复换录音：上一条要跳到哪，不能带到下一条去。放出来几秒，报给练习时间 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudio } from './engine.fixture';

/** 报给练习时间的：听了几秒、别的声音几秒；光说一声有动静的几次 */
const told = vi.hoisted(() => ({ hear: 0, stir: 0, pokes: 0 }));
vi.mock('../time', () => ({ heard: (s: number) => { told.hear += s; }, stir: (s = 0) => { if (s) told.stir += s; else told.pokes++; } }));
beforeEach(() => { Object.assign(told, { hear: 0, stir: 0, pokes: 0 }); FakeAudio.all = []; vi.resetModules(); vi.stubGlobal('Audio', FakeAudio); vi.stubGlobal('window', globalThis); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('document', Object.assign(new EventTarget(), { baseURI: 'http://x/' })); vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => {}); });
const job = () => ({ stopped: vi.fn(), ended: vi.fn(), failed: vi.fn() });

it('刚要跳到半截、还没打开就换了一条：新的从头放', async () => {
  const { start } = await import('./engine');
  start(job(), 'http://x/audio/a.mp3', 12, 1); start(job(), 'http://x/audio/b.mp3', 0, 1); FakeAudio.all[0].open();
  expect(FakeAudio.all[0].currentTime).toBe(0);
});
it('要从半截放的，还是从半截', async () => { const { start } = await import('./engine'); start(job(), 'http://x/audio/a.mp3', 12, 1); FakeAudio.all[0].open(); expect(FakeAudio.all[0].currentTime).toBe(12); });
it('同一条，停了再从头', async () => { const { start } = await import('./engine'); start(job(), 'http://x/audio/a.mp3', 12, 1); FakeAudio.all[0].open(); start(job(), 'http://x/audio/a.mp3', 0, 1); expect(FakeAudio.all[0].currentTime).toBe(0); });

describe('报练习时间', () => {
  const talk = () => ({ ...job(), stays: true as const }), el = () => FakeAudio.all[0], sums = () => [told.hear, told.stir].map((x) => Math.round(x * 100) / 100), over = (secs: number) => { el().currentTime += secs; el().finish(); };
  it('对话算听，照真的过去了几秒：快放的少，慢放的多；放完那一下，最后一点也补上', async () => {
    const { start } = await import('./engine'); start(talk(), 'http://x/audio/a.mp3', 0, 1); el().open(); for (let i = 0; i < 4; i++) el().run(2.5); over(.4); expect(sums()).toEqual([10.4, 0]);
    start(talk(), 'http://x/audio/a.mp3', 0, 1.2); el().run(12); expect(sums()).toEqual([20.4, 0]); start(talk(), 'http://x/audio/a.mp3', 0, .8); el().run(8); expect(sums()).toEqual([30.4, 0]);
  });
  it('一段放两遍算两遍；从半截放的，前面没放的不算；锁着屏十秒才报一次的，十秒都算', async () => {
    const { start } = await import('./engine'); for (let i = 0; i < 2; i++) { start(talk(), 'http://x/audio/a.mp3', 0, 1); if (!i) el().open(); el().run(5); over(0); } expect(sums()).toEqual([10, 0]);
    start(talk(), 'http://x/audio/b.mp3', 30, 1); el().open(); expect(sums()).toEqual([10, 0]); el().run(10); expect(sums()).toEqual([20, 0]);
  });
  it('停着不算：停下以前的零头算上，停多久都不加；接着放，从停的地方算', async () => {
    const { rest, start } = await import('./engine'), a = talk(); start(a, 'http://x/audio/a.mp3', 0, 1); el().open(); el().run(3); el().currentTime += .5; expect(rest(a)).toBe(3.5); expect(sums()).toEqual([3.5, 0]); el().dispatchEvent(new Event('timeupdate')); expect(sums()).toEqual([3.5, 0]);
    start(talk(), 'http://x/audio/a.mp3', 3.5, 1); el().run(2); expect(sums()).toEqual([5.5, 0]);
  });
  it('放到一半换快慢：前一截照原来的算；来电话断了的，算到断的那一下', async () => {
    const { setRate, start } = await import('./engine'), a = talk(); start(a, 'http://x/audio/a.mp3', 0, 1); el().open(); el().run(2); el().currentTime += 1; setRate(a, 1.2); el().run(6); expect(sums()).toEqual([8, 0]);
    el().currentTime += 1.2; el().pause(); el().dispatchEvent(new Event('pause')); expect(a.failed).toHaveBeenCalledTimes(1); expect(sums()).toEqual([9, 0]);
  });
  it('单句、问法是别的声音；放他自己录的，只说一声有动静；留空的无声，什么都不报', async () => {
    const { start } = await import('./engine'); start(job(), 'http://x/audio/a.mp3', 0, 1); el().open(); el().run(2); expect(sums()).toEqual([0, 2]);
    start(job(), 'blob:http://x/mine', 0, 1); el().open(); el().run(3); expect([...sums(), told.pokes]).toEqual([0, 2, 1]); start(talk(), 'blob:http://x/hush', 0, 1); el().open(); el().run(12); el().finish(); expect([...sums(), told.pokes]).toEqual([0, 2, 1]);
  });
});
describe('手机念的，也报', () => {
  type U = { text: string; rate: number; onstart?(): void; onend?(): void; onerror?(): void }; let u: U;
  const phone = () => { vi.useFakeTimers(); vi.stubGlobal('SpeechSynthesisUtterance', class { rate = 1; constructor(public text: string) {} }); vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'ja-JP', localService: true }], speak: (x: U) => { u = x; }, cancel: () => {} }); return import('./voice'); }, wait = (s: number) => vi.advanceTimersByTime(s * 1000);
  afterEach(() => { vi.useRealTimers(); Reflect.deleteProperty(globalThis, 'speechSynthesis'); Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance'); });
  it('对话里的算听，别的只算动静：开始说一声，念完报几秒，不把等它开口的那会儿算进去', async () => {
    const { readOut, say } = await phone(), done = vi.fn(); readOut('袋は要りません。', 1, done); expect([told.pokes, told.hear]).toEqual([1, 0]); wait(1); u.onstart!(); wait(1.5); u.onend!(); expect([done.mock.calls.length, told.hear, told.stir]).toEqual([1, 1.5, 0]);
    void say('お会計は'); u.onstart!(); wait(1); u.onend!(); u.onend!(); expect([told.pokes, told.hear, told.stir]).toEqual([2, 1.5, 1]);
  });
  it('念到一半打断的，算念了的；一声没出的不算；念完了没人说一声的，照字数算，不多报', async () => {
    const { readOut } = await phone(); const off = readOut('袋は要りません。', 1, () => {})!; u.onstart!(); wait(.5); off(); expect(told.hear).toBe(.5); readOut('袋は要りません。', 1, () => {}); wait(1); u.onerror!(); expect(told.hear).toBe(.5);
    const done = vi.fn(); readOut('袋は要りません。', 1, done); u.onstart!(); wait(60); expect(done).toHaveBeenCalledTimes(1); expect(told.hear - .5).toBeGreaterThan(1); expect(told.hear - .5).toBeLessThan(3);
  });
});
