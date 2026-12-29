/** 说的话变成字：拿假的识别器、假的麦克风，把每种坏法演一遍。真手机的脾气这里试不出来 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeAudio } from './engine.fixture';

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  desk: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
};
type Piece = [text: string, final?: boolean, confidence?: number];
/** 假的识别器。自己什么都不做，坏成什么样由每条测试演 */
class FakeRec {
  static all: FakeRec[] = [];
  /** start() 的时候叫一下，用来演「当场就抛」 */
  static onStart: ((r: FakeRec) => void) | null = null;
  lang = ''; continuous = false; interimResults = false; did: string[] = []; at = 0;
  onstart: ((e?: unknown) => void) | null = null; onaudiostart: ((e?: unknown) => void) | null = null; onsoundstart: ((e?: unknown) => void) | null = null; onspeechstart: ((e?: unknown) => void) | null = null;
  onresult: ((e: unknown) => void) | null = null; onend: ((e?: unknown) => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  constructor() { FakeRec.all.push(this); }
  start() { this.did.push('start'); this.at = Date.now(); FakeRec.onStart?.(this); }
  stop() { this.did.push('stop'); }
  abort() { this.did.push('abort'); }
  hear(...ps: Piece[]) { this.onresult?.({ results: ps.map(([transcript, isFinal = false, confidence = isFinal ? 0.9 : 0]) => Object.assign([{ transcript, confidence }], { isFinal })) }); }
  /** 顺顺当当说完一句 */
  sentence(t: string) { this.onstart?.(); this.hear([t]); this.hear([t, true]); this.onend?.(); }
  fail(error: string) { this.onerror?.({ error }); this.onend?.(); }
}
/** 假的麦克风和录音机 */
class FakeRecorder {
  static isTypeSupported = () => true;
  static bytes = 'x';
  state = 'inactive'; mimeType = 'audio/mp4'; ondataavailable: ((e: unknown) => void) | null = null; onstop: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; const { ondataavailable, onstop } = this; queueMicrotask(() => { ondataavailable?.({ data: new Blob([FakeRecorder.bytes]) }); onstop?.(); }); }
}
const track = { stop: vi.fn(), onended: null as (() => void) | null };
let doc: EventTarget & { visibilityState: string; baseURI: string; createElement(): unknown };
let synth: { speaking: boolean; cancel: ReturnType<typeof vi.fn>; getVoices(): never[] }, nav: Record<string, unknown>, mic: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(1_800_000_000_000);
  FakeAudio.all = []; FakeRec.all = []; FakeRec.onStart = null; track.onended = null; track.stop.mockClear();
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', baseURI: 'http://x/', createElement: () => ({ canPlayType: () => 'maybe' }) });
  synth = { speaking: false, cancel: vi.fn(), getVoices: () => [] };
  mic = vi.fn(async () => ({ getTracks: () => [track] }));
  vi.stubGlobal('window', globalThis); vi.stubGlobal('document', doc); vi.stubGlobal('Audio', FakeAudio); vi.stubGlobal('speechSynthesis', synth); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('webkitSpeechRecognition', FakeRec); vi.stubGlobal('MediaRecorder', FakeRecorder); vi.stubGlobal('isSecureContext', true);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms), last = () => FakeRec.all.at(-1)!;
async function open(on: keyof typeof UA, more: Record<string, unknown> = {}) {
  nav = { userAgent: UA[on], vendor: on === 'iphone' ? 'Apple Computer, Inc.' : 'Google Inc.', onLine: true, mediaDevices: { getUserMedia: mic }, ...more }; vi.stubGlobal('navigator', nav);
  const { Ear } = await import('./dictate'), ear = new Ear(), seen: string[] = []; ear.draw = (v) => { if (seen.at(-1) !== v.state) seen.push(v.state); };
  return { ear, seen, engine: await import('./engine') };
}
const job = () => ({ stopped: vi.fn(), ended: vi.fn(), failed: vi.fn() });

/* ---------- 刚放过声音就开 ---------- */
it('苹果：正在放的、正在念的先停干净，等声音通道放开了再开麦', async () => {
  const { ear, engine } = await open('iphone'), playing = job(); engine.start(playing, 'http://x/audio/a.mp3', 0, 1); synth.speaking = true;
  ear.start();
  expect(playing.stopped).toHaveBeenCalled(); expect(FakeAudio.all[0].paused).toBe(true); expect(synth.cancel).toHaveBeenCalled();
  expect(ear.view).toMatchObject({ on: true, state: 'opening' });
  await wait(349); expect(FakeRec.all).toHaveLength(0);
  await wait(200); expect(FakeRec.all).toHaveLength(0); // 还在念
  synth.speaking = false; await wait(100); expect(last().did).toEqual(['start']);
  last().onstart?.(); expect(ear.view.state).toBe('listening');
});
it('苹果：手机一直说自己在念，也不能等到天荒地老', async () => { const { ear } = await open('iphone'); synth.speaking = true; ear.start(); await wait(1_000); expect(FakeRec.all).toHaveLength(1); });
it('安卓、电脑上没在放声音的，点下去当场就开', async () => { for (const on of ['android', 'desk'] as const) { FakeRec.all = []; const { ear } = await open(on); ear.start(); expect(last().did).toEqual(['start']); ear.close(); vi.resetModules(); await wait(1_000); } });

/* ---------- 没反应 ---------- */
it('开了没动静：自己重开一次，用新的识别器，多等一会儿；这次行了就接着听', async () => {
  const { ear } = await open('iphone', { permissions: { query: async () => ({ state: 'granted' }) }, audioSession: { type: 'auto' } });
  ear.start(); await wait(350); const dead = last(); await wait(3_000);
  expect(dead.did).toEqual(['start', 'abort']); expect(FakeRec.all).toHaveLength(1); expect((nav.audioSession as { type: string }).type).toBe('play-and-record');
  await wait(700); expect(FakeRec.all).toHaveLength(2); expect(last()).not.toBe(dead);
  last().sentence('こんにちは'); expect(ear.view).toMatchObject({ on: true, text: 'こんにちは', error: null });
  ear.stop(); expect(ear.view).toMatchObject({ on: false, state: 'idle', text: 'こんにちは', error: null }); expect((nav.audioSession as { type: string }).type).toBe('auto');
});
it('开着，可一个字也没有：重开一次，还不行就写没听到，前面的字留着', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); last().sentence('はい'); ear.stop(); expect(ear.view.on).toBe(false);
  ear.start(); await wait(350); last().onstart?.(); last().onaudiostart?.(); await wait(8_000 + 700); expect(FakeRec.all).toHaveLength(3); last().onstart?.();
  expect(ear.view.on).toBe(true); await wait(8_000);
  expect(ear.view).toEqual({ on: false, state: 'unheard', text: 'はい', error: 'failed', via: 'phone' }); await wait(60_000); expect(FakeRec.all).toHaveLength(3);
});
it('一开就自己停、当场就抛：也只重开一次，不会没完没了', async () => {
  const { ear } = await open('android'); FakeRec.onStart = (r) => r.onend?.(); ear.start(); await wait(60_000);
  expect(FakeRec.all).toHaveLength(2); expect(ear.view).toMatchObject({ on: false, state: 'unheard', error: 'failed' });
  FakeRec.onStart = () => { throw new Error('InvalidStateError'); }; ear.start(); await wait(60_000); expect(FakeRec.all).toHaveLength(4); expect(ear.view.on).toBe(false);
});
it('头一次用，他还在看「允许用麦克风」：不重开，不会再问一遍；他点了允许就接着听', async () => {
  const { ear } = await open('iphone', { permissions: { query: async () => ({ state: 'prompt' }) } }); ear.start(); await wait(15_000);
  expect(FakeRec.all).toHaveLength(1); expect(last().did).toEqual(['start']); expect(ear.view.state).toBe('opening');
  last().onstart?.(); expect(ear.view.state).toBe('listening');
});
it('一直没理那个框：过了二十秒放下，也不重开', async () => { const { ear } = await open('iphone'); ear.start(); await wait(60_000); expect(FakeRec.all).toHaveLength(1); expect(ear.view.on).toBe(false); });

/* ---------- 一句一开 ---------- */
it('手机上不用连续模式：说完一句自己接着听下一句，字接在后面，他点了才停', async () => {
  for (const on of ['iphone', 'android'] as const) {
    FakeRec.all = []; const { ear, seen } = await open(on); ear.start(); await wait(350); expect(last().continuous).toBe(false);
    last().sentence('駅はどこですか。'); expect(ear.view.on).toBe(true); await wait(250); expect(FakeRec.all).toHaveLength(2);
    last().sentence('ありがとう。'); await wait(250); expect(FakeRec.all).toHaveLength(3);
    expect(ear.view).toMatchObject({ on: true, state: 'listening', text: '駅はどこですか。ありがとう。' });
    last().onstart?.(); ear.stop(); expect(ear.view.state).toBe('thinking'); last().onend?.();
    expect(ear.view).toEqual({ on: false, state: 'idle', text: '駅はどこですか。ありがとう。', error: null, via: 'phone' }); expect(seen).toEqual(['opening', 'listening', 'thinking', 'idle']);
    ear.close(); vi.resetModules(); await wait(1_000);
  }
});
it('电脑上照旧连续听，一段接一段；真说了两遍的不并', async () => { const { ear } = await open('desk'); ear.start(); expect(last().continuous).toBe(true); last().onstart?.(); last().hear(['はい', true], ['はい', true], ['そうです']); expect(ear.view.text).toBe('はいはいそうです'); await wait(60_000); expect(FakeRec.all).toHaveLength(1); });
it('说完一句以后一直没声音：连着三回就停，这不算没听到', async () => {
  const { ear } = await open('android'); ear.start(); last().sentence('はい'); for (let i = 0; i < 3; i++) { await wait(1_000); last().onstart?.(); last().fail('no-speech'); } await wait(60_000);
  expect(FakeRec.all).toHaveLength(4); expect(ear.view).toEqual({ on: false, state: 'idle', text: 'はい', error: null, via: 'phone' });
});
it('自己接着开的那一次手机不让开：不说成没给麦克风', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); last().sentence('はい'); await wait(250); last().fail('not-allowed'); expect(ear.view).toMatchObject({ on: false, text: 'はい', error: null }); });
it('没反应、自己重开的那一次手机不让开：写没听到，也不说成没给麦克风', async () => { const { ear } = await open('android'); ear.start(); last().onstart?.(); last().fail('no-speech'); await wait(700); expect(FakeRec.all).toHaveLength(2); last().fail('not-allowed'); expect(ear.view).toMatchObject({ on: false, state: 'unheard', error: 'failed' }); });
it('开成过一次的，以后没动静三秒就重开，不用等那么久', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); last().sentence('はい'); ear.stop(); ear.clear(); ear.start(); await wait(350); const dead = last(); await wait(2_900); expect(dead.did).toEqual(['start']); await wait(100); expect(dead.did).toEqual(['start', 'abort']); await wait(700); expect(FakeRec.all).toHaveLength(3); });
it('他点的那一次说不许：没给麦克风', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); last().fail('not-allowed'); expect(ear.view).toMatchObject({ on: false, state: 'idle', error: 'denied' }); });

/* ---------- 停不下来、拿不到最后的字 ---------- */
it('点了停，手机不理：等一下就收，字留着，还能再开', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); const r = last(); r.onstart?.(); r.hear(['すみません']); ear.stop(); expect(r.did).toContain('stop'); expect(ear.view).toMatchObject({ on: true, state: 'thinking' });
  await wait(1_500); expect(ear.view).toMatchObject({ on: false, state: 'idle', text: 'すみません', error: null }); expect(r.did.at(-1)).toBe('abort');
  ear.start(); await wait(350); expect(last()).not.toBe(r);
});
it('点了停以后才来的最后几个字，收得到；收尾补一条空的，不会把字冲掉', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); last().onstart?.(); last().hear(['すみませ']); ear.stop(); await wait(800); last().hear(['すみません、これください', true]); last().hear(['', true]); last().onend?.();
  expect(ear.view).toMatchObject({ on: false, text: 'すみません、これください' });
});
it('点了停又点一下：不等了', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); last().onstart?.(); last().hear(['はい']); ear.stop(); ear.stop(); expect(ear.view).toMatchObject({ on: false, text: 'はい' }); });
it('说了话点了停，一个字也没有：照实说没听到。刚点开就停的不算', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); last().onstart?.(); await wait(3_000); ear.stop(); await wait(2_500); expect(ear.view).toMatchObject({ on: false, state: 'unheard', error: 'failed' });
  ear.start(); await wait(400); ear.stop(); expect(ear.view).toMatchObject({ on: false, state: 'idle', error: null });
});
it('出了字又不动了，也不说完：请它收尾，还不理就带着字往下听', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); const r = last(); r.onstart?.(); r.hear(['えっと']); await wait(4_000); expect(r.did).toEqual(['start', 'stop']); await wait(1_500 + 250);
  expect(FakeRec.all).toHaveLength(2); last().hear(['駅です']); expect(ear.view).toMatchObject({ on: true, text: 'えっと駅です' });
});
it('放下的识别器后来又说话：不听', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); const r = last(), late = { result: r.onresult, end: r.onend }; r.onstart?.(); r.hear(['はい']); ear.clear();
  late.result?.({ results: [Object.assign([{ transcript: 'おばけ' }], { isFinal: true })] }); late.end?.(); await wait(5_000); expect(ear.view).toMatchObject({ on: false, state: 'idle', text: '' }); expect(FakeRec.all).toHaveLength(1);
});

/* ---------- 安卓重复 ---------- */
it('安卓把同一句越来越长地报好几条、报两遍：只留一份', async () => {
  const { textOf } = await import('./dictate'), of = (...ps: Piece[]) => ps.map(([transcript, isFinal = true, confidence = 0]) => Object.assign([{ transcript, confidence }], { isFinal }));
  expect(textOf(of(['今日'], ['今日は'], ['今日はいい天気']), 'android')).toBe('今日はいい天気');
  expect(textOf(of(['きょう'], ['今日は'], ['今日はいい天気', true, 0.9], ['今日はいい天気', true, 0.9]), 'android')).toBe('今日はいい天気');
  expect(textOf(of(['今日はいい天気ですね', true, 0.9], ['今日は、いい', true, 0.9]), 'android')).toBe('今日はいい天気ですね');
  expect(textOf(of(['駅まで', true, 0.9], ['行きます', true, 0.8]), 'android')).toBe('駅まで行きます');
  expect(textOf(of([''], ['はい', true, 0.9], ['']), 'android')).toBe('はい');
});

/* ---------- 切走、锁屏、别的声音 ---------- */
it('切走、锁屏：马上收，字留着，回来不会自己又开', async () => {
  const { ear } = await open('iphone'); ear.start(); await wait(350); last().onstart?.(); last().hear(['すみません']); doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'));
  expect(ear.view).toMatchObject({ on: false, state: 'idle', text: 'すみません', error: null }); expect(last().did.at(-1)).toBe('abort'); doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange')); await wait(60_000); expect(FakeRec.all).toHaveLength(1);
});
it('来电话，手机把麦克风收走：字留着，重开几次不行就停', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); last().onstart?.(); last().hear(['すみません']); FakeRec.onStart = (r) => r.fail('audio-capture'); last().fail('aborted'); await wait(60_000); expect(ear.view).toMatchObject({ on: false, text: 'すみません', error: null }); expect(FakeRec.all).toHaveLength(4); });
it('别的声音一响就让开，正等着开的也不开了', async () => {
  const { ear, engine } = await open('iphone'); ear.start(); engine.start(job(), 'http://x/audio/a.mp3', 0, 1); expect(ear.view.on).toBe(false); await wait(5_000); expect(FakeRec.all).toHaveLength(0); engine.stopAll();
  ear.start(); await wait(350); last().onstart?.(); last().hear(['はい']); engine.start(job(), 'http://x/audio/a.mp3', 0, 1); expect(ear.view).toMatchObject({ on: false, text: 'はい' }); expect(last().did.at(-1)).toBe('abort');
});
it('离开页面：什么都不留', async () => { const { ear } = await open('iphone'); ear.start(); await wait(350); const r = last(); r.onstart?.(); ear.close(); expect(r.did.at(-1)).toBe('abort'); await wait(60_000); expect(FakeRec.all).toHaveLength(1); });

/* ---------- 录一段，传上去 ---------- */
it('给了 hear：录一段传上去，拿回文字；说完点一下就停', async () => {
  const { ear, seen } = await open('iphone'); let give = (_: string) => {}; const hear = vi.fn((_blob: Blob, _signal: AbortSignal) => new Promise<string>((ok) => { give = ok; })); ear.hear = hear; expect(ear.way()).toBe('cloud');
  ear.start(); await wait(0); expect(ear.view).toMatchObject({ on: true, state: 'listening', via: 'cloud' }); expect(FakeRec.all).toHaveLength(0);
  await wait(3_000); ear.stop(); await wait(0); expect(ear.view).toMatchObject({ on: true, state: 'thinking' }); expect(track.stop).toHaveBeenCalled(); expect(hear.mock.calls[0][0]).toMatchObject({ type: 'audio/mp4', size: 1 });
  give(' 駅はどこですか '); await wait(0); expect(ear.view).toMatchObject({ on: true, text: '駅はどこですか' }); await wait(60);
  expect(ear.view).toEqual({ on: false, state: 'idle', text: '駅はどこですか', error: null, via: 'cloud' }); expect(seen).toEqual(['opening', 'listening', 'thinking', 'idle']);
  ear.start(); await wait(1_000); ear.stop(); await wait(0); give('はい'); await wait(60); expect(ear.view.text).toBe('駅はどこですかはい');
});
it('传不上去、等太久：写没听到，下一次用手机自带的', async () => {
  for (const hear of [async () => ({ ok: false as const }), async () => { throw new Error('502'); }, () => { throw new Error('当场就抛'); }, () => new Promise<string>(() => {})]) {
    FakeRec.all = []; const { ear } = await open('iphone'); ear.hear = hear; ear.start(); await wait(1_000); ear.stop(); await wait(32_000); expect(ear.view).toMatchObject({ on: false, state: 'unheard', error: 'failed' });
    expect(ear.way()).toBe('phone'); ear.start(); await wait(350); last().sentence('はい'); expect(ear.view).toMatchObject({ on: true, via: 'phone', text: 'はい' }); ear.close(); vi.resetModules(); await wait(1_000);
  }
});
it('网慢：三十秒之内都等着，急着再点一下也不丢；等久了再点，就不等了', async () => {
  const { ear } = await open('iphone'); ear.hear = () => new Promise(() => {}); ear.start(); await wait(1_000); ear.stop(); await wait(500); ear.stop(); await wait(3_000); expect(ear.view).toMatchObject({ on: true, state: 'thinking' }); await wait(28_000); expect(ear.view.on).toBe(true); await wait(1_000); expect(ear.view.on).toBe(false);
  ear.clear(); vi.stubGlobal('webkitSpeechRecognition', undefined); ear.start(); await wait(1_000); ear.stop(); await wait(5_000); ear.stop(); expect(ear.view).toMatchObject({ on: false, state: 'unheard' });
});
it('手机没有自带的：传不上去过也还是传', async () => { vi.stubGlobal('webkitSpeechRecognition', undefined); const { ear } = await open('iphone'); expect(ear.can()).toBe(false); ear.hear = async () => { throw new Error('502'); }; expect(ear.can()).toBe(true); ear.start(); await wait(1_000); ear.stop(); await wait(100); expect(ear.view.state).toBe('unheard'); expect(ear.way()).toBe('cloud'); });
it('没网：直接用手机自带的', async () => { const { ear } = await open('android', { onLine: false }); ear.hear = async () => 'x'; expect(ear.way()).toBe('phone'); });
it('照云的门给回来的（ok、text），一样认', async () => { const { ear } = await open('iphone'); ear.hear = async () => ({ ok: true, text: '袋はいりません' }); ear.start(); await wait(1_000); ear.stop(); await wait(100); expect(ear.view).toMatchObject({ on: false, state: 'idle', text: '袋はいりません', error: null }); });
it('传上去了，没有字：写没听到，下次还传', async () => { const { ear } = await open('iphone'); ear.hear = async () => ' '; ear.start(); await wait(1_000); ear.stop(); await wait(100); expect(ear.view).toMatchObject({ on: false, state: 'unheard', error: 'failed' }); expect(ear.way()).toBe('cloud'); });
it('录音：没给麦克风照实说；刚点开就停的不传', async () => {
  const { ear } = await open('iphone'), hear = vi.fn(async () => 'x'); ear.hear = hear; mic.mockRejectedValueOnce(Object.assign(new Error(), { name: 'NotAllowedError' })); ear.start(); await wait(0); expect(ear.view).toMatchObject({ on: false, state: 'idle', error: 'denied' }); expect(ear.way()).toBe('cloud');
  ear.start(); await wait(300); ear.stop(); await wait(1_000); expect(ear.view).toMatchObject({ on: false, state: 'idle', error: null }); expect(hear).not.toHaveBeenCalled(); expect(track.stop).toHaveBeenCalled();
});
it('录着的时候锁屏、麦克风被收走、录到头：录到的照样传', async () => {
  for (const [i, end] of [() => { doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange')); }, () => track.onended?.(), () => vi.advanceTimersByTime(60_000)].entries()) {
    doc.visibilityState = 'visible'; const { ear } = await open('iphone'); ear.hear = async () => `${i}`; ear.start(); await wait(2_000); end(); await wait(200); expect(ear.view).toMatchObject({ on: false, text: `${i}`, error: null }); ear.close(); vi.resetModules();
  }
});
it('正在传的时候清掉、离开：回来的字不要', async () => { const { ear } = await open('iphone'); let give = (_: string) => {}, sig: AbortSignal | undefined; ear.hear = (_, s) => { sig = s; return new Promise((ok) => { give = ok; }); }; ear.start(); await wait(1_000); ear.stop(); await wait(0); ear.clear(); expect(sig?.aborted).toBe(true); give('おばけ'); await wait(100); expect(ear.view).toMatchObject({ on: false, state: 'idle', text: '' }); });

/* ---------- 练习时间 ---------- */
/** 在开口的页里，手不碰屏幕：到现在记了几秒开口。用真的 time，不假装 */
async function spending() {
  const data = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } });
  const x = await open('iphone'), { enter } = await import('../time/spend'), { getTime } = await import('../store'), off = enter('say');
  return { ...x, leave: () => { off(); return Object.values(getTime().days).flatMap((d) => Object.values(d)).reduce((n, d) => n + (d.say ?? 0), 0); } };
}
it('一口气说 36 秒，手没碰：手机自带的，出着字，整段都算', async () => {
  const { ear, leave } = await spending(); ear.start(); await wait(350); last().onstart?.(); for (let i = 1; i <= 36; i++) { await wait(1_000); last().hear(['あ'.repeat(i)]); } expect(leave()).toBeCloseTo(36.35, 1);
});
it('录一段的，36 秒整段都算；停了就不再叫', async () => {
  const { ear, leave } = await spending(); ear.hear = () => new Promise(() => {}); ear.start(); await wait(36_000); ear.stop(); await wait(100); await wait(31_000); const secs = leave(); expect(secs).toBeGreaterThan(43); expect(secs).toBeLessThan(45);
});
it('说了 10 秒就没声了，麦克风还开着，同一句还在反复报：不接着算，只多那八秒', async () => {
  const { ear, leave } = await spending(); ear.start(); await wait(350); last().onstart?.(); for (let i = 1; i <= 10; i++) { await wait(1_000); last().hear(['あ'.repeat(i)]); } for (let i = 0; i < 40; i++) { await wait(1_000); last().hear(['あ'.repeat(10)]); } expect(leave()).toBeCloseTo(18.35, 1);
});
