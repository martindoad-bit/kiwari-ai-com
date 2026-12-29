/** 录自己的声音，只在本机回放，离开就删 */
import { useEffect, useState } from 'react';
import { common } from '../copy';
import { forget, recording, rest, start as sound, stopAll, type Job } from './engine';
import { micMessage, pickMime } from './timing';
import { hush } from './voice';
import { stir } from '../time';

export interface Recorder { supported: boolean; state: 'idle' | 'asking' | 'recording' | 'ready' | 'playing' | 'error'; error: string | null; seconds: number; start(): void; stop(): void; play(): void; clear(): void }
type View = Pick<Recorder, 'state' | 'error' | 'seconds'>;

const LONGEST = 45;
/** 不能录音的原因；能录是 null */
export function blocked(): string | null {
  if (!window.isSecureContext) return common.mic.cannot;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return common.mic.cannot;
  return null;
}
/** 苹果的内核：iPhone 上不管哪个浏览器都是，Mac 上是 Safari */
export const apple = () => /Apple/.test(navigator.vendor);
/** 开麦之前叫：正在放的、正在念的都停干净。以后别的声音一响，就叫 stop 让开。返回的函数用来撤掉登记 */
export const takeMic = (stop: () => void) => { stopAll(); hush(); return recording(stop); };
function mime(): string | null {
  const probe = document.createElement('audio');
  return pickMime((t) => MediaRecorder.isTypeSupported(t) && probe.canPlayType(t) !== '', apple());
}

/** 不带 React 的那一半。说的话变成字（dictate.ts）也用它录 */
export class Mic implements Job {
  view: View;
  /** 录好的那一段；没有是 null */
  blob: Blob | null = null;
  /** 上一次没录成，是因为没给麦克风 */
  denied = false;
  draw: (v: View) => void = () => {};
  readonly blocked = blocked();
  private turn = 0;
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private clock = 0;
  private src = '';
  private off = () => {};

  constructor(private longest = LONGEST) { this.view = { state: 'idle', error: this.blocked, seconds: 0 }; }
  private set(v: Partial<View>) { this.view = { ...this.view, ...v }; this.draw(this.view); }
  /** 放开麦克风：浏览器上的录音标志会灭，iPhone 的声音也会回到扬声器 */
  private hangUp() {
    clearInterval(this.clock); this.off();
    this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    this.stream = null; this.rec = null;
  }
  /** 停掉一切、删掉录音，不改画面 */
  private drop() {
    this.turn++;
    rest(this);
    const r = this.rec;
    if (r) { r.ondataavailable = r.onstop = r.onerror = null; if (r.state !== 'inactive') r.stop(); }
    this.hangUp();
    this.blob = null;
    if (this.src) { forget(this.src); URL.revokeObjectURL(this.src); this.src = ''; }
  }

  start = () => {
    if (this.view.state === 'asking' || this.view.state === 'recording') return;
    const off = takeMic(() => this.stop());
    this.drop();
    if (this.blocked) { off(); this.set({ state: 'error', error: this.blocked, seconds: 0 }); return; }
    const turn = this.turn; this.denied = false;
    this.off = off;
    const lost = (e: unknown) => {
      if (turn !== this.turn) return;
      this.drop();
      const error = micMessage((e as { name?: string } | null)?.name ?? ''); this.denied = error === common.mic.denied;
      this.set({ state: 'error', error, seconds: 0 });
    };
    this.set({ state: 'asking', error: null, seconds: 0 });
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then((stream) => {
      // 等用户点允许的时候，可能已经离开或者取消了
      if (turn !== this.turn) { stream.getTracks().forEach((t) => t.stop()); return; }
      stopAll();
      this.stream = stream;
      const type = mime();
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const parts: Blob[] = [];
      this.rec = rec;
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      rec.onerror = lost;
      rec.onstop = () => {
        if (turn !== this.turn) return;
        this.hangUp();
        if (!parts.length) { this.set({ state: 'error', error: common.mic.empty, seconds: 0 }); return; }
        this.blob = new Blob(parts, { type: rec.mimeType || type || undefined }); this.src = URL.createObjectURL(this.blob);
        this.set({ state: 'ready' });
      };
      // 录到一半麦克风被拔掉或被系统收走：留下已经录到的
      stream.getTracks().forEach((t) => { t.onended = () => this.finish(); });
      rec.start();
      const began = performance.now(); let n = 0;
      this.clock = window.setInterval(() => {
        // 录着就算在练，半秒说一声。录多久有上限，忘了停也不会一直算
        if (n++ % 5 === 0) stir();
        const s = Math.min(this.longest, Math.floor((performance.now() - began) / 1000));
        if (s !== this.view.seconds) this.set({ seconds: s });
        if (s >= this.longest) this.finish();
      }, 100);
      this.set({ state: 'recording' });
    }).catch(lost);
  };
  private finish() { clearInterval(this.clock); if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); }
  /** 停止录音；正在回放时停止回放；还在等麦克风时取消 */
  stop = () => {
    if (this.view.state === 'recording') this.finish();
    else if (this.view.state === 'asking') this.clear();
    else if (rest(this) !== null) this.stopped();
  };
  play = () => {
    if (!this.src || (this.view.state !== 'ready' && this.view.state !== 'playing')) return;
    this.set({ state: 'playing', error: null });
    sound(this, this.src, 0, 1);
  };
  clear = () => { this.drop(); this.set({ state: 'idle', error: this.blocked, seconds: 0 }); };
  close = () => { this.draw = () => {}; this.drop(); this.view = { state: 'idle', error: this.blocked, seconds: 0 }; };

  stopped() { this.set({ state: 'ready' }); }
  ended() { this.set({ state: 'ready' }); }
  failed(error: string) { this.set({ state: 'ready', error }); }
}

/** 录自己的声音，只在本机回放，离开就删。最长 45 秒，讲一整段的可以写长一点（秒） */
export function useRecorder(longest?: number): Recorder {
  const [mic] = useState(() => new Mic(longest));
  const [view, draw] = useState(mic.view);
  useEffect(() => { mic.draw = draw; draw(mic.view); return mic.close; }, [mic]);
  return { supported: !mic.blocked, ...view, start: mic.start, stop: mic.stop, play: mic.play, clear: mic.clear };
}
