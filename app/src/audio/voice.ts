/** 手机自带的日语声音。不一定有，没有就返回 false / null，界面上别显示。说的话变成字在 dictate.ts */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { stopAll, stopMic } from './engine';
import { rateNow } from './pace';

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
const jaVoice = () => synth()?.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja')).sort((a, b) => Number(b.localService) - Number(a.localService))[0];
/** 有没有日语声音，现在就要知道的时候用。列表还是空的，等它一小会儿 */
export const canSay = async (): Promise<boolean> => {
  const s = synth(); if (!s) return false;
  if (!s.getVoices().length) await new Promise<void>((ok) => { s.addEventListener?.('voiceschanged', () => ok(), { once: true }); setTimeout(ok, 800); });
  return !!jaVoice();
};
/** 有没有日语声音。有的浏览器过一会儿才把声音列出来 */
export function useCanSay(): boolean {
  const [ok, set] = useState(() => !!jaVoice());
  useEffect(() => { const s = synth(); if (!s) return; const f = () => set(!!jaVoice()); f(); s.addEventListener?.('voiceschanged', f); return () => s.removeEventListener?.('voiceschanged', f); }, []);
  return ok;
}
/** 正在念的这一句。留着它：不留的话，有的浏览器念完了不说一声 */
let now: SpeechSynthesisUtterance | null = null, saying: string | null = null;
const watch = new Set<() => void>(), tell = (s: string | null) => { if (saying === s) return; saying = s; watch.forEach((f) => f()); };
const sub = (f: () => void) => { watch.add(f); return () => { watch.delete(f); }; };
/** 手机正在念哪一句，没在念是 null。key 不写就是那句话 */
export const useSaying = (): string | null => useSyncExternalStore(sub, () => saying, () => null);
/** 念一句。短的词念假名，免得汉字念错；要在点击里直接叫。rate 不写，就照他拨的速度（手机念得偏快，平常是 0.9）。念完 true，中间停了、念不了 false */
export function say(text: string, key = text, rate = 0.9 * rateNow()): Promise<boolean> {
  const s = synth(), v = jaVoice(); if (!s || !v) return Promise.resolve(false);
  stopMic(); stopAll(); s.cancel();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text), over = (ok: boolean) => { const mine = now === u; if (mine) { now = null; tell(null); } done(ok && mine); }; u.lang = 'ja-JP'; u.voice = v; u.rate = rate;
    u.onend = () => over(true); u.onerror = () => over(false);
    now = u; tell(key);
    s.speak(u);
  });
}
/** 念一整句，念完叫 done（播放页放没有录音的句子）。返回的函数用来打断；这台设备没有日语声音，返回 null */
export function readOut(text: string, rate: number, done: () => void): (() => void) | null {
  const s = synth(), v = jaVoice(); if (!s || !v) return null;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.voice = v; u.rate = Math.min(2, Math.max(0.5, 0.9 * rate));
  let on = true;
  const end = () => { if (!on) return; on = false; clearTimeout(late); if (now === u) now = null; done(); };
  // 有的浏览器念完了不说一声：怎么也该念完了，就当念完
  const late = setTimeout(end, 4000 + (text.length * 400) / rate);
  u.onend = u.onerror = end; now = u; tell(null); s.speak(u);
  return () => { if (!on) return; on = false; clearTimeout(late); if (now === u) now = null; s.cancel(); };
}
/** 别念了。离开页面、开始录音之前叫一次 */
export function hush() { now = null; tell(null); synth()?.cancel(); }
/** iPhone 只让点击里念过一次的页面，以后自己开口。等回答的时候要用：发出去那一下先念个空的 */
let primed = false;
export function readyToSay() { const s = synth(); if (primed || !s || !jaVoice()) return; primed = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; s.speak(u); }

/** 说的话变成字，是哪家公司在听：按下去之前要写清 */
export const earOf = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string => (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Edg/.test(ua)) ? 'Apple' : /Edg/.test(ua) ? 'Microsoft' : 'Google');
