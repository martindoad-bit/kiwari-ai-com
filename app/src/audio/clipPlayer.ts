/** 放整段对话 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Clip } from '../types';
import { crowdOff, crowdOn } from './crowd';
import { absolute, rest, setRate, start, type Job } from './engine';
import { preload } from './one';
import { clampLine, lineAt, nextEdge, rateOf, seekOf, stopOf } from './timing';

export interface ClipPlayer {
  playing: boolean; /** 点了还没出声：录音还在读 */ loading: boolean; line: number; /** 放完了，停在结尾，这时 toggle 等于从头放；再放任何一句就变回 false */ ended: boolean; /** 放过任何一句 */ touched: boolean; error: string | null;
  toggle(): void; restart(): void; /** 退一句：这句刚开头就退到上一句，否则回到这句开头 */ back(): void; /** 跳到下一句 */ forward(): void; playFrom(i: number): void; /** 只放这一句 */ playLine(i: number): void; pause(): void;
}
interface Options { speed: number; noise: boolean; /** 对方的话放慢 */ slow?: boolean }
interface View { playing: boolean; loading: boolean; line: number; ended: boolean; touched: boolean; error: string | null }
const FRESH: View = { playing: false, loading: false, line: 0, ended: false, touched: false, error: null };

/** 一句开头这么多秒以内再按「退一句」，就退到上一句 */
const BACK = 1;

/** 一段对话的播放。React 只负责把 view 画出来 */
class Track implements Job {
  view = FRESH;
  /** 停在第几秒，接着放时用 */
  private at = 0;
  /** 停在录音结尾，再点就从头放。只放最后一句也会停在这里，那时 view.ended 仍是 false */
  private atEnd = false;
  /** 只放一句：在这一秒停。null 是放到最后 */
  private stop: number | null = null;
  private single = false;

  constructor(public clip: Clip, public options: Options, private draw: (v: View) => void) {}

  private get starts() { return this.clip.track.starts; }
  private set(v: Partial<View>) { this.view = { ...this.view, ...v }; this.draw(this.view); }
  private rate(line: number) { return rateOf(this.clip, this.clip.lines[line]?.isMe ?? false, this.options.speed, this.options.slow); }

  private go(from: number, line: number, single: boolean) {
    this.single = single;
    this.stop = single ? stopOf(this.starts, line) : null;
    this.at = from; this.atEnd = false;
    this.set({ playing: true, loading: false, line, ended: false, touched: true, error: null });
    session(this.clip.scene, this); // 标题常常就是答案，锁屏上也不能露出来
    start(this, absolute(`./audio/${this.clip.track.path}`), from, this.rate(line));
    // 上面可能当场就失败了，那就不放背景
    if (this.view.playing) this.crowd();
  }
  playFrom = (i: number) => { const n = clampLine(this.starts, i); this.go(seekOf(this.starts, n), n, false); };
  playLine = (i: number) => { const n = clampLine(this.starts, i); this.go(seekOf(this.starts, n), n, true); };
  restart = () => this.playFrom(0);
  back = () => { const line = lineAt(this.starts, this.at); this.playFrom(!this.atEnd && this.at - this.starts[line] < BACK ? line - 1 : line); };
  forward = () => this.playFrom(this.view.line + 1);
  /** 从停下的地方接着放到最后；停在两句中间的空白里就从下一句开始 */
  resume = () => {
    if (this.view.playing) return;
    const line = lineAt(this.starts, this.at), gap = stopOf(this.starts, line);
    if (this.atEnd) this.restart();
    else if (gap !== null && this.at >= gap) this.playFrom(line + 1);
    else this.go(this.at, line, false);
  };
  pause = () => { const at = rest(this); if (at !== null) this.stopped(at); };
  toggle = () => (this.view.playing ? this.pause() : this.resume());

  /** 倍速或背景声的设置变了，马上生效 */
  apply() {
    setRate(this, this.rate(this.view.line));
    if (this.view.playing) this.crowd();
  }
  private crowd() { if (this.options.noise && this.clip.noise === 1) crowdOn(this.clip.lv); else crowdOff(); }

  tick(t: number) {
    this.at = t;
    if (this.stop !== null && t >= this.stop) { this.pause(); return; }
    const line = lineAt(this.starts, t);
    if (line === this.view.line) return;
    setRate(this, this.rate(line));
    this.set({ line });
  }
  loading(on: boolean) { if (this.view.loading !== on) this.set({ loading: on }); }
  edge(t: number) { return nextEdge(this.starts, t, this.stop); }
  stopped(at: number) { this.at = at; crowdOff(); this.set({ playing: false, loading: false }); paused(this); }
  failed(error: string, at: number) { this.at = at; crowdOff(); this.set({ playing: false, loading: false, error }); paused(this); }
  ended() {
    this.atEnd = true;
    crowdOff(); paused(this);
    this.set({ playing: false, loading: false, ...(this.single ? {} : { ended: true, line: this.starts.length - 1 }) });
  }
  close() { this.pause(); this.draw = () => {}; leave(this); }
}

/* ---------- 锁屏上的标题和按钮，浏览器没有就跳过 ---------- */
let shown: Track | null = null;
const handle = (action: MediaSessionAction, f: (() => void) | null) => { try { navigator.mediaSession.setActionHandler(action, f); } catch { /* 不认识的按钮 */ } };
function session(title: string, t: Track) {
  if (!('mediaSession' in navigator)) return;
  if (shown !== t) {
    shown = t;
    if ('MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Kiwari', artwork: [{ src: absolute('./pwa-512.png'), sizes: '512x512', type: 'image/png' }] });
    handle('play', t.resume);
    handle('pause', t.pause);
    handle('previoustrack', () => t.playFrom(t.view.line - 1));
    handle('nexttrack', () => t.playFrom(t.view.line + 1));
  }
  navigator.mediaSession.playbackState = 'playing';
}
function paused(t: Track) { if (shown === t) navigator.mediaSession.playbackState = 'paused'; }
function leave(t: Track) {
  if (shown !== t) return;
  shown = null;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = 'none';
  for (const a of ['play', 'pause', 'previoustrack', 'nexttrack'] as const) handle(a, null);
}

/** 放整段对话。clip 换了会自动停下、归零 */
export function useClipPlayer(clip: Clip | null, o: Options): ClipPlayer {
  const id = clip?.id ?? null;
  const track = useRef<Track | null>(null);
  const latest = useRef({ clip, o });
  const [shot, draw] = useState<{ id: string | null; view: View }>({ id: null, view: FRESH });

  // 用 layout effect：页面自己的 effect 里就可以直接叫它放
  useLayoutEffect(() => {
    latest.current = { clip, o };
    const t = track.current;
    if (t) { t.options = o; if (clip?.id === t.clip.id) t.clip = clip; }
  });
  useLayoutEffect(() => {
    const c = latest.current.clip;
    if (!c) return;
    const t = new Track(c, latest.current.o, (view) => draw({ id: c.id, view }));
    track.current = t;
    draw({ id: c.id, view: FRESH });
    return () => { t.close(); track.current = null; };
  }, [id]);
  useEffect(() => { track.current?.apply(); }, [id, o.speed, o.noise]);
  useEffect(() => { const c = latest.current.clip; if (c) preload([c.track.path]); }, [id]);

  const [act] = useState(() => ({
    toggle: () => track.current?.toggle(),
    restart: () => track.current?.restart(),
    back: () => track.current?.back(),
    forward: () => track.current?.forward(),
    playFrom: (i: number) => track.current?.playFrom(i),
    playLine: (i: number) => track.current?.playLine(i),
    pause: () => track.current?.pause(),
  }));
  return { ...(shot.id === id ? shot.view : FRESH), ...act };
}
