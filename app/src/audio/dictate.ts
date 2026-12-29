/**
 * 说日语，变成文字。两条路：
 * 云上：页面给了 hear，就录一段传上去，拿回文字。
 * 手机自带的：没给 hear，或者传不上去。它的毛病多，下面每一条都是绕着一个毛病写的：
 * 　刚放过声音就开，苹果上没反应 → 先停干净，等声音通道放开（ready）。
 * 　连续模式在苹果上停不下来，在安卓上一段重复好几遍 → 手机上一句一开，说完一句自己接着听（next），重复的并掉（textOf）。
 * 　开了没反应、说了不出字、停了不说一声 → 每一步都有个等的上限（arm），过了自己重开一次，还不行就写没听到。
 * 说过的字一直留着，只有 clear 会清。
 */
import { useEffect, useState } from 'react';
import { apple, blocked, Mic, takeMic } from './recorder';
import { stir } from '../time';

type Results = ArrayLike<ArrayLike<{ transcript: string; confidence?: number }> & { isFinal: boolean }>;
type On<E = unknown> = ((e: E) => void) | null;
interface Rec { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onstart: On; onaudiostart: On; onsoundstart: On; onspeechstart: On; onresult: On<{ results: Results }>; onend: On; onerror: On<{ error: string }> }
const Maker = () => (typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Rec) | undefined);

/** 一段录音变成文字。blob.type 苹果上是 audio/mp4，别的多半是 audio/webm，后面可能跟着 ;codecs=…。没听出字就给空的；传不上去给 ok: false（云的门是这样，从不抛错），reject 也行 */
export type Hear = (blob: Blob, signal: AbortSignal) => Promise<string | { ok: true; text: string } | { ok: false }>;
export interface Dictation {
  /** 这台设备能不能说成文字 */
  can: boolean;
  /** 从点下去，到最后的字出来 */
  on: boolean;
  /** opening 正在开麦（可能在等他允许）；listening 在听；thinking 他说完了，在认；unheard 没听到（这时 error 也是 failed） */
  state: 'idle' | 'opening' | 'listening' | 'thinking' | 'unheard';
  /** 说到现在的文字 */
  text: string;
  /** denied 没给麦克风；failed 别的 */
  error: 'denied' | 'failed' | null;
  /** 现在（没开的时候：下一次）是谁在听：cloud 云上；phone 手机自带的，哪家公司见 voice.ts 的 earOf */
  via: 'cloud' | 'phone';
  start(): void;
  stop(): void;
  clear(): void;
}
export interface DictationOptions { /** 录音转文字的那一头。没登录、没部署就不给 */ hear?: Hear; /** 一次最长录几秒（只管传上去的） */ longest?: number }

/** 下面都是毫秒。苹果上，声音停了以后等这么久再开麦；还在念，最多等到 HELD */
const SETTLE = 350, HELD = 900;
/** 上一个识别器放下以后，隔这么久再开下一个；没反应、重开的那一次多等一会儿 */
const GAP = 250, AGAIN = 700;
/** 开了以后这么久什么动静都没有，算没开起来。还不知道麦克风给没给的，他可能正在看「允许用麦克风」：等久一点，也不重开，重开会再问一遍 */
const OPEN = 3_000, ASKING = 20_000;
/** 开着，可一个字也没有 ／ 手机上出了字，又不往下走，也不说完 */
const SILENT = 8_000, STUCK = 4_000;
/** 他点了停，最后的字等多久：已经有字的 ／ 还一个字没有的 */
const LAST = 1_500, FIRST = 2_500;
/** 点开不到这么久又点停的，是点错了：不写没听到，也不把那一点录音传上去 */
const SLIP = 800;
/** 说过话以后，连着这么多回没声音，就当他说完了 */
const DONE = 3;
/** 录音收尾 ／ 传上去等多久（云自己等 30 秒，比它长一点）／ 等了这么久，再点一下才算不等了 */
const WRAP = 3_000, UPLOAD = 32_000, HURRY = 4_000;

type Kind = 'apple' | 'android' | 'desk';
const kindOf = (): Kind => (apple() ? 'apple' : /Android/.test(navigator.userAgent) ? 'android' : 'desk');
const speaking = () => 'speechSynthesis' in window && !!window.speechSynthesis?.speaking;

const bare = (s: string) => s.replace(/[\s、。，．,.!?！？]/g, '');
/**
 * 这一回听到的字。电脑上一段接一段，直接连起来。
 * 手机上一回只有一句，分成几条的多半是同一句重复：后一条是前一条接着长的，留长的；安卓把没定的字也标成定了的（confidence 是 0），后面来了新的就不要它
 */
export function textOf(results: Results, kind: Kind): string {
  const xs = Array.from(results, (x) => ({ t: x[0]?.transcript ?? '', fake: kind === 'android' && x.isFinal && x[0]?.confidence === 0 }));
  if (kind === 'desk') return xs.map((x) => x.t).join('');
  const out: typeof xs = [];
  for (const x of xs) {
    const now = bare(x.t), last = out.at(-1), was = last && bare(last.t);
    if (!now) continue;
    if (last && (last.fake || now.startsWith(was!))) out[out.length - 1] = x;
    else if (!was?.startsWith(now)) out.push(x);
  }
  return out.map((x) => x.t).join('');
}

/** 麦克风早就给过了：没动静就不是在等他点允许 */
const granted = async (): Promise<boolean> => { try { return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted'; } catch { return false; } };

type View = Pick<Dictation, 'on' | 'state' | 'text' | 'error' | 'via'>;
const REST: View = { on: false, state: 'idle', text: '', error: null, via: 'phone' };
/** 这次打开网页以后，手机自带的开成过没有 */
let opened = false;
/** 上一个识别器什么时候放下的 */
let freed = 0;

/** 不带 React，测试直接用它 */
export class Ear {
  view = REST;
  draw: (v: View) => void = () => {};
  hear?: Hear;
  longest = 60;
  /** 前几句 ／ 正在听的这一句 */
  private had = ''; private now = '';
  private rec: Rec | null = null; private mic: Mic | null = null; private ctl: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private off = () => {};
  /** 这一次：什么时候点的；听到过字没有；第几回；连着几回没字；这一回有动静没有；他点停了没有（什么时候）；录音传不上去过 */
  private began = 0; private got = false; private round = 0; private dead = 0; private sign = false; private ending = 0; private down = false;

  private set(v: Partial<View>) { this.view = { ...this.view, ...v }; this.draw(this.view); }
  private arm(ms: number, f: () => void) { clearTimeout(this.timer); this.timer = setTimeout(f, ms); }
  /** 下一次走哪条路。云上传不上去过、没网，有手机自带的就用它 */
  way = (): View['via'] => (this.hear && !blocked() && !(Maker() && (this.down || navigator.onLine === false)) ? 'cloud' : 'phone');
  can = () => !!Maker() || this.way() === 'cloud';

  start = () => {
    if (this.view.on || !this.can()) return;
    this.began = Date.now(); this.got = false; this.round = this.dead = this.ending = 0;
    const via = this.way();
    document.addEventListener('visibilitychange', this.away);
    this.set({ on: true, state: 'opening', error: null, via });
    if (via === 'cloud') { this.record(); return; }
    this.off = takeMic(this.cut);
    this.ready(kindOf() === 'apple' ? SETTLE : 0);
  };
  /** 说完了。最后几个字要等一下才来，这时 on 还是 true；再点一下就不等了 */
  stop = () => {
    if (!this.view.on) return;
    const again = this.ending > 0;
    if (!again) this.ending = Date.now();
    if (this.mic) {
      if (again) return;
      if (this.ending - this.began < SLIP) { this.over('quiet'); return; }
      this.set({ state: 'thinking' }); this.arm(WRAP, this.lost); this.mic.stop(); return;
    }
    if (this.ctl) { if (Date.now() - this.ending > HURRY) this.over('unheard'); return; }
    // 还没开起来，或者正等着开下一句：没有字在路上
    if (again || !this.rec || !this.sign) { this.finish(); return; }
    this.set({ state: 'thinking' });
    this.arm(this.now ? LAST : FIRST, this.finish);
    try { this.rec.stop(); } catch { this.finish(); }
  };
  clear = () => { this.drop(); this.had = this.now = ''; this.set({ ...REST, via: this.view.via }); };
  close = () => { this.draw = () => {}; this.clear(); };

  /** 别的声音要响了：马上让开，听到的留着 */
  private cut = () => { if (this.view.on) this.over('quiet'); };
  /** 切走、锁屏、接电话：手机自带的马上收；录音收住，照样传上去 */
  private away = () => { if (document.visibilityState !== 'hidden') return; if (this.mic) this.stop(); else if (!this.ctl) this.cut(); };
  /** 他点了停：听到了就好；没听到，照实说。刚点开就停的不算 */
  private finish = () => this.over(this.got || (this.ending || Date.now()) - this.began < SLIP ? 'quiet' : 'unheard');
  /** 这一次到这儿。听到过字的，都不算错 */
  private over(how: 'quiet' | 'unheard' | 'denied' | 'failed') {
    this.had += this.now; this.now = '';
    this.drop();
    const bad = this.got ? 'quiet' : how;
    this.set({ on: false, text: this.had, state: bad === 'unheard' ? 'unheard' : 'idle', error: bad === 'quiet' ? null : bad === 'denied' ? 'denied' : 'failed' });
  }
  /** 手上的都放下，不改画面 */
  private drop() {
    clearTimeout(this.timer); this.off(); this.off = () => {};
    document.removeEventListener('visibilitychange', this.away);
    this.letGo(); session(false);
    const m = this.mic, c = this.ctl; this.mic = this.ctl = null; m?.close(); c?.abort();
  }
  /** 放下这个识别器：它以后再说什么都不听 */
  private letGo() {
    const r = this.rec; if (!r) return;
    this.rec = null; freed = Date.now();
    r.onstart = r.onaudiostart = r.onsoundstart = r.onspeechstart = r.onresult = r.onerror = r.onend = null;
    try { r.abort(); } catch { /* 已经停了 */ }
  }

  /* ---------- 手机自带的 ---------- */

  /** 等声音通道放开，再开。什么都不用等的时候当场就开：有的浏览器要在点击里开 */
  private ready(least: number) {
    const from = Date.now(), look = () => {
      const left = Math.max(from + least, freed + GAP) - Date.now();
      if (left > 0) this.arm(left, look);
      else if (speaking() && Date.now() - from < HELD) this.arm(100, look);
      else this.open();
    };
    look();
  }
  private open() {
    const kind = kindOf(), first = this.round++ === 0, mine = <E,>(f: (e: E) => void) => (e: E) => { if (this.rec === r) f(e); };
    let r: Rec;
    try { r = new (Maker()!)(); } catch { this.over('failed'); return; }
    this.rec = r; this.now = ''; this.sign = false;
    r.lang = 'ja-JP'; r.interimResults = true; r.continuous = kind === 'desk';
    r.onstart = r.onaudiostart = r.onsoundstart = r.onspeechstart = mine(() => this.alive(kind));
    r.onresult = mine((e) => {
      const t = textOf(e.results, kind);
      // 有的手机收尾时补一条空的：已经有的字不丢
      // 出了新的字，才是真的在说：没人说话、同一句又报一遍的，不算练习时间
      if (t && t !== this.now) stir();
      if (t) { this.now = t; this.got = true; this.dead = 0; this.set({ text: this.had + t }); }
      this.alive(kind);
    });
    r.onerror = mine((e) => {
      // 头一回是他点的，说不许就是不许。后面几回是自己开的，有的手机不让，不能说成他没给麦克风
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.over(first ? 'denied' : 'unheard');
      else if (e.error === 'language-not-supported') this.over('failed');
      else this.arm(500, this.next); // 后面应该还有一个 end；没有就自己往下走
    });
    r.onend = mine(() => this.next());
    if (opened) this.arm(OPEN, this.next);
    else { this.arm(ASKING, () => this.over('unheard')); void granted().then((ok) => { if (ok && this.rec === r && !this.sign && !this.ending) this.arm(OPEN, this.next); }); }
    try { r.start(); } catch { this.next(); }
  }
  /** 有动静了 */
  private alive(kind: Kind) {
    this.sign = opened = true;
    if (this.ending) { this.arm(this.now ? LAST : FIRST, this.finish); return; }
    if (this.view.state === 'opening') this.set({ state: 'listening' });
    if (!this.now) this.arm(SILENT, this.next);
    else if (kind === 'desk') clearTimeout(this.timer);
    // 出了字又不动了：先请它收尾，还不理就带着已经有的字往下走
    else this.arm(STUCK, () => { this.arm(LAST, this.next); try { this.rec?.stop(); } catch { this.next(); } });
  }
  /** 这一回完了：说了一句的，接着听下一句；没字的，自己重开一次，还没有就算了 */
  private next = () => {
    clearTimeout(this.timer);
    const said = !!this.now;
    this.letGo(); this.had += this.now; this.now = '';
    if (!said) this.dead++;
    if (this.ending) this.finish();
    else if (this.dead > (this.got ? DONE - 1 : 1)) this.over('unheard');
    else { if (!said) session(true); this.ready(said ? 0 : AGAIN); }
  };

  /* ---------- 录一段，传上去 ---------- */

  private record() {
    const m = this.mic = new Mic(this.longest);
    m.draw = (v) => {
      if (this.mic !== m) return;
      if (v.state === 'recording') { if (this.view.state === 'opening') this.set({ state: 'listening' }); }
      else if (v.state === 'ready' && m.blob) this.send(m.blob);
      else if (v.state === 'error') { if (m.denied) this.over('denied'); else this.lost(); }
      else if (v.state === 'idle') this.over('quiet'); // 还在等他允许，就不录了
    };
    m.start();
  }
  /** 录不成、传不上去：这一段没了，照实说。这一页里下一次用手机自带的 */
  private lost = () => { this.down = true; this.over('unheard'); };
  private send(blob: Blob) {
    const m = this.mic, c = this.ctl = new AbortController(), mine = (f: () => void) => { if (this.ctl === c) f(); };
    this.mic = null; m?.close();
    if (!this.ending) this.ending = Date.now(); // 录到头了，自己停的
    this.set({ state: 'thinking' });
    this.arm(UPLOAD, this.lost);
    new Promise<Awaited<ReturnType<Hear>>>((ok) => { ok(this.hear!(blob, c.signal)); }).then((x) => mine(() => {
      if (typeof x !== 'string' && !x.ok) { this.lost(); return; }
      const t = (typeof x === 'string' ? x : x.text).trim(); if (!t) { this.over('unheard'); return; }
      // 字先到，过一下再说完了：页面在说完的那一刻看字
      this.got = true; this.now = t; this.set({ text: this.had + t }); this.arm(60, () => this.over('quiet'));
    }), () => mine(this.lost));
  }
}

let forced = false;
/** 重开的那一次，跟 iPhone 说清楚现在要用麦克风（有的版本放完声音，自己转不过来）。用完还回去 */
function session(mic: boolean) {
  const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (!s || forced === mic) return;
  try { s.type = mic ? 'play-and-record' : 'auto'; forced = mic; } catch { /* 没有就算了 */ }
}

/** 说日语，变成文字。点一下开始，说完一句会自己接着听，再点一下停 */
export function useDictation({ hear, longest = 60 }: DictationOptions = {}): Dictation {
  const [ear] = useState(() => new Ear()), [view, draw] = useState(ear.view);
  ear.hear = hear; ear.longest = longest;
  useEffect(() => { ear.draw = draw; draw(ear.view); return ear.close; }, [ear]);
  return { can: ear.can(), ...view, via: view.on ? view.via : ear.way(), start: ear.start, stop: ear.stop, clear: ear.clear };
}
