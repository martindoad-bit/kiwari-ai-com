/**
 * 全 App 唯一的声音。所有播放都用同一个 <audio> 反复换 src：
 * iPhone 只允许「被点击触发过的那个元素」以后自己接着放，所以不能每条录音新建一个。
 * start() 里的 play() 是同步调用的，点击处理函数直接调用它就算用户触发。
 */
import { common } from '../copy';
import { asking, sounded, unheard } from '../quiet';
import { heard, stir } from '../time';

export const BLOCKED = common.sound.blocked;
export const BROKEN = common.sound.cut;
export const UNLOADED = common.sound.failed;
/** 点了以后这么久还没有声音，算没打开 */
const PATIENCE = 12_000;
/** 比这更快出声的，不用说「正在读录音」，免得一闪 */
const QUICK = 300;

export interface Job {
  /** 被别的声音或 stopAll 停下；at 是停在第几秒 */
  stopped(at: number): void;
  /** 录音放到了结尾 */
  ended(): void;
  /** 放不出来；at 是停在第几秒 */
  failed(message: string, at: number): void;
  /** 点了还没出声（true），出声了（false） */
  loading?(on: boolean): void;
  /** 播放位置变了（前台每帧一次，后台随 timeupdate 和定时器） */
  tick?(t: number): void;
  /** 下一个不能错过的时间点 */
  edge?(t: number): number | null;
  /** 播放页的对话：换页面时不停 */
  stays?: true;
}

let el: HTMLAudioElement | null = null;
/** 正在放（或正在打开）的那一个；没有声音时是 null */
let job: Job | null = null;
let url = '';
let serial = 0;
/** 还没跳到位的目标秒数 */
let seeking: number | null = null, tries = 0;
/** 练习时间报到录音的第几秒了。null：这一条还没走起来 */
let told: number | null = null;
let raf = 0, edgeTimer = 0, patience = 0, quick = 0;

/** 对话、句子的录音。留空用的无声、自己录的不算 */
const REAL = /\/audio\//;
export const absolute = (path: string) => new URL(path, document.baseURI).href;

function audio(): HTMLAudioElement {
  if (el) return el;
  el = new Audio();
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  const p = el as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
  p.preservesPitch = true; p.webkitPreservesPitch = true; p.mozPreservesPitch = true;
  for (const e of ['loadedmetadata', 'canplay', 'seeked']) el.addEventListener(e, settle);
  el.addEventListener('playing', () => { settle(); clearTimeout(patience); sounding(); if (REAL.test(url)) sounded(); });
  el.addEventListener('waiting', wait);
  el.addEventListener('timeupdate', () => { settle(); tick(); arm(); if (!el!.paused && !el!.seeking && el!.readyState > 2) sounding(); });
  el.addEventListener('ended', () => { if (job && el!.ended) release()?.ended(); });
  el.addEventListener('error', () => { if (job && el!.error) fail(UNLOADED); });
  // 不是我们停的：来电、拔耳机、系统抢走声音。正常放完前浏览器也会发 pause，那时 ended 已经是 true
  el.addEventListener('pause', () => { if (job && el!.paused && !el!.ended && !el!.error) fail(BROKEN); });
  return el;
}

/** 放下当前这一个，返回它 */
function release(): Job | null {
  report();
  const old = job;
  job = null; serial++; seeking = null; told = null;
  cancelAnimationFrame(raf); clearTimeout(edgeTimer); clearTimeout(patience); clearTimeout(quick);
  unheard();
  return old;
}
const now = () => seeking ?? el?.currentTime ?? 0;
function fail(message: string) {
  const at = now(), old = release();
  el?.pause();
  if (message === UNLOADED) url = ''; // 下次重新打开
  old?.failed(message, at);
}
function wait() {
  clearTimeout(patience); clearTimeout(quick);
  if (!job) return;
  patience = window.setTimeout(() => { if (job) fail(UNLOADED); }, PATIENCE);
  quick = window.setTimeout(() => job?.loading?.(true), QUICK);
}
function sounding() { clearTimeout(quick); job?.loading?.(false); }
/** 录音刚打开时跳到该放的位置。有的浏览器在读到长度之前不理会 currentTime，所以要再确认一次 */
function settle() {
  if (seeking === null || !el || el.readyState < 1) return;
  const gap = el.currentTime - seeking;
  // 有的服务器不支持从中间读，跳不过去；试几次就算了，按实际位置放
  if (gap > -0.04 && gap < 1) { told = seeking; seeking = null; } else if (tries > 4) { told = el.currentTime; seeking = null; }
  else if (!el.seeking) { tries++; el.currentTime = seeking; }
}
/**
 * 又走了一截，报给练习时间（time/index.ts）：真的过去了几秒，是录音走的 ÷ 倍速。每走一点报一次，放完、停下、换快慢之前把零头也报上。
 * 播放页的对话算听；别的录音、放他自己录的，只说有动静。留空用的无声不报：跟读空着的那几秒，deck 自己说
 */
function report() {
  if (!job || !el || seeking !== null) return;
  const t = el.currentTime, secs = (t - (told ?? t)) / (el.playbackRate || 1); told = t;
  if (!(secs > 0)) return;
  if (!REAL.test(url)) { if (!job.stays) stir(); } else if (job.stays) heard(secs); else stir(secs);
}
function tick() { report(); if (job && seeking === null && el) job.tick?.(el.currentTime); }
function frame() { tick(); if (job) raf = requestAnimationFrame(frame); }
/** 后台没有动画帧，timeupdate 又只有每秒四次，所以对着下一个时间点再定一个时 */
function arm() {
  clearTimeout(edgeTimer);
  if (!job || !el || seeking !== null) return;
  const t = el.currentTime, edge = job.edge?.(t);
  if (edge != null) edgeTimer = window.setTimeout(() => { tick(); arm(); }, Math.max(4, ((edge - t) / el.playbackRate) * 1000 + 2));
}

/** 一小段无声 */
export const HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
/** 页面上的第一次点按里放一下无声：iPhone 从此允许这个 <audio> 自己接着放。main.tsx 里挂一次 */
export function wake() {
  if (el || job) return;
  const a = audio();
  a.src = HUSH; url = HUSH;
  a.play()?.catch(() => {});
}

/** 正在录音、正在听他说话的登记在这里：别的声音一响，先把它停下，不然录进去的是两个声音 */
let mic: (() => void) | null = null;
/** 返回的函数用来撤掉登记：录完了、离开了叫一次 */
export const recording = (stop: () => void) => { mic = stop; return () => { if (mic === stop) mic = null; }; };
export const stopMic = () => { const f = mic; mic = null; f?.(); };

/** 开始放。上一个声音会先停。必须在点击处理函数里直接调用 */
export function start(next: Job, src: string, from: number, rate: number) {
  stopMic();
  const a = audio();
  if (job && job !== next) halt()?.stopped(lastAt);
  else release();
  if (REAL.test(src)) asking();
  const me = ++serial;
  job = next;
  if (url !== src || a.error) { a.src = src; url = src; }
  setRate(next, rate);
  // 从头放的也要说一声「0 秒」：上一条还没打开就跳过位置的，浏览器会记着，换了录音还从那里起
  seeking = from; tries = 0;
  try { a.currentTime = from; } catch { /* 还没打开，等 loadedmetadata */ }
  settle();
  wait();
  const failed = (e: unknown) => {
    if (me !== serial) return;
    const name = (e as { name?: string } | null)?.name;
    // 换录音、暂停都会让上一次 play() 报 AbortError，不是错误；真的停住了才说明
    if (name === 'AbortError' && !a.paused) return;
    fail(name === 'NotSupportedError' || a.error ? UNLOADED : name === 'AbortError' ? BROKEN : BLOCKED);
  };
  try { a.play()?.catch(failed); } catch (e) { failed(e); }
  cancelAnimationFrame(raf);
  if (job === next) raf = requestAnimationFrame(frame);
}

let lastAt = 0;
/** 停下当前的声音，不通知它；返回被停下的那一个 */
function halt(): Job | null {
  lastAt = now();
  const old = release();
  if (old) el?.pause();
  return old;
}
/** 自己停下自己；返回停在第几秒。不是自己在放就什么都不做 */
export function rest(me: Job): number | null {
  if (job !== me) return null;
  halt();
  return lastAt;
}
/** 现在没有别的声音 */
export const idle = () => job === null;
/** 停掉所有声音 */
export function stopAll() { halt()?.stopped(lastAt); }
/** 换页面时：停掉单句、示范、自己的录音；播放页的对话接着放 */
export function stopOthers() { if (job && !job.stays) stopAll(); }
/** 放的过程中改倍速 */
export function setRate(me: Job, rate: number) {
  if (job !== me || !el) return;
  if (el.defaultPlaybackRate !== rate) el.defaultPlaybackRate = rate;
  if (el.playbackRate !== rate) { report(); el.playbackRate = rate; arm(); }
}
/** 录音要被删掉时（自己的录音），别再留着它的地址 */
export function forget(src: string) { if (url === src) url = ''; }
