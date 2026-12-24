/**
 * 一段接一段放（泛听）。锁屏、切到别的 App 也接着放：段和段之间的停顿放的是无声录音，
 * 不能用定时器，手机在后台会把没有声音的页面停掉。
 */
import { useEffect, useRef, useState } from 'react';
import { absolute, rest, setRate, start, UNLOADED, type Job } from './engine';
import { preload } from './one';
import { lineAt, nextEdge, seekOf } from './timing';

export interface StreamItem {
  /** 唯一的键 */ key: string;
  /** 相对 audio/ 的路径 */ recording: string;
  /** 锁屏上显示的 */ title: string;
  /** 锁屏上第二行 */ by?: string;
  /** 放几遍，不写是一遍 */ times?: number;
  /** 每句从第几秒开始。有就能跟着亮 */ starts?: number[];
  /** 放多快 */ rate?: number;
  /** 每一句放多快（对方快、自己平常），写了就不看 rate */ rateAt?(line: number): number;
  /** 大约几秒：没放完就走的，用它算放没放到一大半 */ secs?: number;
}
/** 停顿多久（秒） */
const GAP = 1.5;
let hush = '';
/** 一段无声的 wav */
function silence(): string {
  if (hush) return hush;
  const rate = 8000, n = rate * GAP, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(b, 44).fill(128);
  return (hush = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
}

/** 放了这么多才算听过 */
const MOST = 0.6;
/** 连着这么多条放不出来，多半是没网：回到第一条放不出来的那里等 */
const MISSES = 3;
/** 等网的时候，隔几段无声试一次；一共等多久（毫秒） */
const TRY_EVERY = 4, HOLD = 180_000;

export interface StreamState { playing: boolean; loading: boolean; at: number; line: number; error: string | null; /** 到时间自己停的 */ slept: boolean; /** 没网，在等，连上了自己接着放 */ waiting: boolean }
const FRESH: StreamState = { playing: false, loading: false, at: 0, line: 0, error: null, slept: false, waiting: false };
export interface Stream extends StreamState { toggle(): void; next(): void; prev(): void; to(i: number): void; pause(): void; /** 从这一条的第几句放 */ from(line: number): void }
interface Options {
  /** 一共几条；第 i 条是什么，要读的话返回 Promise。读不到返回 null，跳过去 */
  count: number; get(i: number): Promise<StreamItem | null>;
  speed: number;
  /** 从第几条开始，不写是第一条 */
  first?: number;
  /** 一条放了一大半（放完了，或者放到后面点走了），真的放了几秒 */
  onHeard?(item: StreamItem, secs: number): void;
  /** 到这个时间（毫秒）就停在这一条结尾；null 一直放 */
  until?: number | null;
}

class Runner {
  view: StreamState;
  private item: StreamItem | null = null;
  /** 读好了的。锁屏时要在上一段放完的那一下接着放，等不了再去读 */
  private ready = new Map<number, StreamItem>();
  private left = 0; private pos = 0; private played = 0; private serial = 0; private misses = 0; private missed = 0;
  private job: Job | null = null;
  /** 停在两条中间：再点就放下一条 */
  private gap = false;
  constructor(public o: Options, private draw: (v: StreamState) => void) { this.view = { ...FRESH, at: this.wrap(o.first ?? 0) }; }
  private set(v: Partial<StreamState>) { this.view = { ...this.view, ...v }; this.draw(this.view); }
  private wrap(i: number) { return this.o.count ? ((i % this.o.count) + this.o.count) % this.o.count : 0; }
  private clock(on: boolean) { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; }
  /** 放下现在的声音，不改画面 */
  private drop() { const j = this.job; this.job = null; if (j) rest(j); }
  private late() { return !!this.o.until && Date.now() >= this.o.until; }
  /** 离开一条之前算一下：放了一大半就算听过 */
  private settle(long = this.item?.secs) { const secs = this.played; this.played = 0; if (this.item && long && secs > long * MOST) this.o.onHeard?.(this.item, secs); }
  private read(i: number) { return this.o.get(i).then((x) => { if (x) this.ready.set(i, x); return x; }, () => null); }

  /** 去第 i 条，从头放 */
  private load(i: number) {
    if (!this.o.count) return;
    this.settle(); this.drop();
    const me = ++this.serial, at = this.wrap(i), hit = this.ready.get(at);
    this.item = null; this.gap = false;
    this.set({ at, line: 0, playing: true, loading: true, error: null, slept: false, waiting: false });
    if (hit) this.begin(hit); else void this.read(at).then((x) => { if (me === this.serial) { if (x) this.begin(x); else this.miss(); } });
  }
  private begin(item: StreamItem) {
    this.item = item; this.left = item.times ?? 1; this.pos = 0; this.played = 0;
    if ('mediaSession' in navigator && 'MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: item.title, artist: item.by ?? 'Kiwari', album: 'Kiwari', artwork: [{ src: absolute('./pwa-512.png'), sizes: '512x512', type: 'image/png' }] });
    this.play(0);
    for (const n of [1, 2]) void this.read(this.wrap(this.view.at + n)).then((x) => x && preload([x.recording]));
  }
  private rate(line: number) { return (this.item?.rateAt?.(line) ?? this.item?.rate ?? 1) * this.o.speed; }
  private play(from: number) {
    const item = this.item; if (!item) return;
    this.drop(); this.gap = false; this.pos = from;
    const first = item.starts ? lineAt(item.starts, from) : 0;
    const mine = (f: () => void) => { if (this.job === me) f(); };
    const me: Job = {
      // 锁屏时一秒才来一次，隔得再远也是真放过的（换句、换段会重设 pos）
      tick: (t) => { const d = t - this.pos; if (d > 0) this.played += d; this.pos = t; if (d > 0) this.misses = 0; const line = item.starts ? lineAt(item.starts, t) : 0; if (line !== this.view.line) { this.set({ line }); setRate(me, this.rate(line)); } },
      edge: (t) => (item.starts ? nextEdge(item.starts, t, null) : null),
      loading: (on) => { if (on !== this.view.loading) this.set({ loading: on }); },
      stopped: (t) => mine(() => { this.pos = t; this.job = null; this.set({ playing: false, loading: false }); this.clock(false); }),
      // 来电话、拔耳机、浏览器不让放：停下等他点。录音读不出来：先放下一条
      failed: (error, t) => mine(() => { this.pos = t; this.job = null; if (error === UNLOADED) { this.miss(); return; } this.set({ playing: false, loading: false, error }); this.clock(false); }),
      ended: () => mine(() => {
        this.job = null;
        if (--this.left > 0) { this.rest_(); return; }
        this.settle(this.pos);
        if (this.late()) { this.gap = true; this.set({ playing: false, loading: false, slept: true }); this.clock(false); } else this.rest_();
      }),
    };
    this.job = me;
    this.set({ playing: true, line: first, error: null, slept: false, waiting: false }); this.clock(true);
    start(me, absolute(`./audio/${item.recording}`), from, this.rate(first));
  }
  /** 放一小段无声，放完做 then。中间停下了就做 off */
  private quiet(then: () => void, off: () => void, broken = then) {
    this.drop();
    const mine = (f: () => void) => () => { if (this.job === me) { this.job = null; f(); } };
    const me: Job = { ended: mine(then), failed: mine(broken), stopped: mine(() => { off(); this.set({ playing: false, loading: false, waiting: false }); this.clock(false); }) };
    this.job = me;
    start(me, silence(), 0, 1);
  }
  /** 段和段之间的停顿 */
  private rest_() { this.quiet(() => { if (this.left > 0) this.play(0); else this.load(this.view.at + 1); }, () => { this.pos = 0; this.gap = this.left <= 0; }); }

  /** 这一条放不出来：先放下一条。连着几条都不行，就回到第一条不行的那里等网 */
  private miss() {
    this.settle();
    if (!this.misses++) this.missed = this.view.at;
    this.item = null;
    if (this.misses < Math.min(MISSES, this.o.count)) { this.load(this.view.at + 1); return; }
    this.misses = 0; this.hold(this.missed);
  }
  /** 等网。一直放着无声的：停了声音，锁屏的手机就把这一页停了，网回来也接不上 */
  private hold(at: number) {
    const me = ++this.serial, since = Date.now(); let n = 0;
    this.set({ at, line: 0, playing: true, loading: false, waiting: true, error: null }); this.clock(true);
    const again = () => { void this.read(at).then((x) => x && fetch(absolute(`./audio/${x.recording}`)).then((r) => { if (r.ok && me === this.serial) this.load(at); })).catch(() => {}); };
    const give = () => { this.serial++; this.set({ playing: false, waiting: false, error: UNLOADED }); this.clock(false); };
    const go = () => {
      if (me !== this.serial) return;
      if (this.late() || Date.now() - since > HOLD) { give(); return; }
      if (++n % TRY_EVERY === 0) again();
      this.quiet(go, () => { this.serial++; }, give);
    };
    go();
  }

  toggle = () => {
    if (this.view.playing) this.pause();
    else if (this.gap) this.load(this.view.at + 1);
    else if (this.item) this.play(this.pos);
    else this.load(this.view.at);
  };
  pause = () => {
    if (!this.view.playing) return;
    const j = this.job;
    if (!j) { this.serial++; this.set({ playing: false, loading: false }); this.clock(false); return; } // 还在读
    const t = rest(j); if (t !== null) j.stopped(t);
  };
  to = (i: number) => this.load(i);
  next = () => this.load(this.view.at + 1);
  /** 放了 3 秒以上先回到开头 */
  prev = () => { if (this.item && this.pos > 3) { this.settle(); this.left = this.item.times ?? 1; this.play(0); } else this.load(this.view.at - 1); };
  from = (line: number) => { if (this.item?.starts) { this.left = 1; this.play(seekOf(this.item.starts, line)); } };
  speed() { if (this.job && this.item) setRate(this.job, this.rate(this.view.line)); }
  close() { this.settle(); this.serial++; this.drop(); this.draw = () => {}; }
}
const handle = (action: MediaSessionAction, f: (() => void) | null) => { try { navigator.mediaSession.setActionHandler(action, f); } catch { /* 不认识的按钮 */ } };

/** id 换了就是换了一批，从头来 */
export function useStream(id: string, o: Options): Stream {
  const run = useRef<Runner | null>(null), latest = useRef(o);
  const [shot, draw] = useState<{ id: string; view: StreamState } | null>(null);
  latest.current = o;
  if (run.current) run.current.o = o;
  useEffect(() => {
    const r = new Runner(latest.current, (view) => draw({ id, view })); run.current = r; draw({ id, view: r.view });
    // 锁屏上的「播放」有时在放着的时候也会来一下，不能当成开关
    if ('mediaSession' in navigator) { handle('play', () => { if (!r.view.playing) r.toggle(); }); handle('pause', r.pause); handle('previoustrack', r.prev); handle('nexttrack', r.next); }
    return () => { r.close(); run.current = null; if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; for (const a of ['play', 'pause', 'previoustrack', 'nexttrack'] as const) handle(a, null); } };
  }, [id]);
  useEffect(() => { run.current?.speed(); }, [o.speed]);
  const [act] = useState(() => ({ toggle: () => run.current?.toggle(), next: () => run.current?.next(), prev: () => run.current?.prev(), pause: () => run.current?.pause(), to: (i: number) => run.current?.to(i), from: (line: number) => run.current?.from(line) }));
  return { ...(shot?.id === id ? shot.view : { ...FRESH, at: o.first ?? 0 }), ...act };
}
