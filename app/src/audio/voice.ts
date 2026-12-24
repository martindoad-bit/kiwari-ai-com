/** 手机自带的日语声音和语音识别。都不一定有，没有就返回 false / null，界面上别显示 */
import { useEffect, useRef, useState } from 'react';
import { stopAll } from './engine';

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
const jaVoice = () => synth()?.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja')).sort((a, b) => Number(b.localService) - Number(a.localService))[0];
/** 有没有日语声音。有的浏览器过一会儿才把声音列出来 */
export function useCanSay(): boolean {
  const [ok, set] = useState(() => !!jaVoice());
  useEffect(() => { const s = synth(); if (!s) return; const f = () => set(!!jaVoice()); f(); s.addEventListener?.('voiceschanged', f); return () => s.removeEventListener?.('voiceschanged', f); }, []);
  return ok;
}
/** 念一个词。念假名，免得汉字念错；要在点击里直接叫 */
export function say(text: string) {
  const s = synth(), v = jaVoice(); if (!s || !v) return;
  stopAll(); s.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.voice = v; u.rate = 0.9;
  s.speak(u);
}

interface Rec { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const Maker = () => (typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Rec) | undefined);
export interface Dictation { /** 这台设备能不能说成文字 */ can: boolean; on: boolean; /** 说到现在的文字 */ text: string; /** denied 没给麦克风；failed 别的 */ error: 'denied' | 'failed' | null; start(): void; stop(): void; clear(): void }
/** 说日语，变成文字。手机上说完一句会自己停，再点接着说，文字接在后面 */
export function useDictation(): Dictation {
  const rec = useRef<Rec | null>(null), had = useRef('');
  const [st, set] = useState<{ on: boolean; text: string; error: Dictation['error'] }>({ on: false, text: '', error: null });
  useEffect(() => () => { const r = rec.current; rec.current = null; r?.abort(); }, []);
  const start = () => {
    const M = Maker(); if (!M || rec.current) return;
    stopAll();
    const r = new M(); rec.current = r; r.lang = 'ja-JP'; r.interimResults = true; r.continuous = true;
    let now = '';
    r.onresult = (e) => { now = Array.from(e.results, (x) => x[0].transcript).join(''); if (rec.current === r) set((s) => ({ ...s, text: had.current + now })); };
    r.onerror = (e) => { if (rec.current === r && e.error !== 'no-speech' && e.error !== 'aborted') set((s) => ({ ...s, error: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : 'failed' })); };
    r.onend = () => { if (rec.current !== r) return; rec.current = null; had.current += now; set((s) => ({ ...s, on: false })); };
    set((s) => ({ ...s, on: true, error: null }));
    try { r.start(); } catch { rec.current = null; set((s) => ({ ...s, on: false, error: 'failed' })); }
  };
  return { can: !!Maker(), ...st, start, stop: () => rec.current?.stop(), clear: () => { had.current = ''; set({ on: false, text: '', error: null }); } };
}
