/** 测试用的假 <audio>。只在 *.test.ts 里用 */
/** 照浏览器的规矩：还没打开就设 currentTime，记成「打开以后从这里起」；换了录音也还记着，打开的那一刻才用掉 */
export class FakeAudio extends EventTarget {
  /** 建过的几个，先建的是播放器自己的那个（后面的是背景人声） */
  static all: FakeAudio[] = [];
  readyState = 0; paused = true; ended = false; seeking = false; error = null; playbackRate = 1; defaultPlaybackRate = 1; preload = '';
  private at = 0; private first = 0; private url = '';
  constructor() { super(); FakeAudio.all.push(this); }
  setAttribute() {}
  get src() { return this.url; } set src(x: string) { this.url = x; this.readyState = 0; this.at = 0; this.ended = false; }
  get currentTime() { return this.readyState ? this.at : this.first; } set currentTime(t: number) { if (this.readyState) this.at = t; else this.first = t; }
  play() { this.paused = false; this.ended = false; return Promise.resolve(); } pause() { this.paused = true; }
  get playing() { return !this.paused && this.readyState > 0; }
  /** 过了 secs 秒 */
  run(secs: number) { this.at += secs; this.dispatchEvent(new Event('timeupdate')); }
  /** 放到了头 */
  finish() { this.ended = true; this.paused = true; this.dispatchEvent(new Event('ended')); }
  /** 录音读到了 */
  open() { this.at = this.first; this.first = 0; this.readyState = 4; this.dispatchEvent(new Event('loadedmetadata')); this.dispatchEvent(new Event('playing')); }
}
