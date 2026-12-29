// 【系统：练习时间】什么算练：改了先出方案（裁决 130）。先读 docs/系统.md。
/**
 * 做题、开口的时间怎么算。不数秒：只在「有动静」的那一下，把上一次动静到现在这一截结掉。所以睡着的电脑、停掉的定时器都骗不了它。
 *
 * 有动静：点、滑、打字，页面自己的声音在放，麦克风在录（stir）。两次动静隔不到 IDLE，中间是在看题、在想，整截都算；切走、锁屏，也结到那一下为止。
 * 隔了 IDLE 以上，是走开了：什么时候走的不知道，只算头上 THINK 那几秒，剩下的一秒不算。
 */
import { dayNo } from '../engine/day';
import { addTime, type What } from '../store';

/** 停手满这么久，算走开了。放下手机、三十秒后它自己锁上的，也落在这边 */
export const IDLE = 30_000;
/** 走开之前最后看的那一眼算多久。八秒是裁决 126 的数：一道题想八秒以上就算「模糊」，正常看一眼、想一想，八秒够了 */
export const THINK = 8_000;
/** 手没碰过，光靠声音最多撑多久：录音对比的「轮流听」会一直转，人走了它还在响。最长的录音 180 秒，最长的对话 133 秒、慢放不到四分钟，都装得下 */
export const HANDS = 240_000;
/** 攒够这么多才存一次。切走、关掉、离开那一页，零头也存 */
export const SAVE = 5_000;

/** 一截：从 a 到 b，里头算 ms（对话有停顿，声音比这一截短） */
interface Bit { what: What; a: number; b: number; ms: number }
/** 算好了、还没存的 */
let bits: Bit[] = [];
/** 做题的页开着，后台那段对话还在响。这一截最后算做题，它就不算；算走开了，后半截还给它 */
let held: Bit[] = [];
/** 上一次动静。0：没在算（没有这种页、切走了、走开了） */
let last = 0;
/** 上一次是手碰的 */
let hand = 0;
/** 切走了。光有声音不算回来，要他自己回来、碰一下 */
let away = false;
const pages = { say: 0, quiz: 0 };
const on = () => pages.say + pages.quiz > 0, front = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
/** 两样都挂着，算开口：录音那一块总是开在做题的页里头，不会反过来 */
const which = (): What => (pages.say ? 'say' : 'quiz');

/* ---------- 一截一截 ---------- */
const FOUR = 4 * 3_600_000;
/** 这一刻所在的那天，是几点开始的：早上四点（engine/day.ts 倒过来） */
const dawn = (t: number) => { const d = new Date(t - FOUR); d.setHours(0, 0, 0, 0); return d.getTime() + FOUR; };
/** 添一截，接得上的并成一截；跨过四点的切成两截，各算各的那天 */
function put(to: Bit[], what: What, a: number, b: number, ms = b - a): void {
  if (!(b > a) || !(ms > 0)) return;
  const cut = dawn(b);
  if (a < cut && cut < b) { const k = (cut - a) / (b - a); put(to, what, a, cut, ms * k); put(to, what, cut, b, ms * (1 - k)); return; }
  const p = to.at(-1);
  if (p && p.what === what && a >= p.a && a - p.b < 1_000 && dayNo(a) === dayNo(p.a)) { p.b = Math.max(p.b, b); p.ms += ms; } else to.push({ what, a, b, ms });
}
const full = () => { if (bits.reduce((n, x) => n + x.ms, 0) >= SAVE) save(); };

/* ---------- 存。同一台设备开着两个标签页，同一刻也只算一样 ---------- */
/** 这台设备最近算过的几截 [从, 到]，各标签页共用。只留两分钟，不是记录，丢了也没事 */
const TABS = 'kiwari.time.tabs', KEEP = 120_000;
type Span = [number, number];
const isSpan = (x: unknown): x is Span => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite);
const taken = (now: number): Span[] => { try { const x: unknown = JSON.parse(localStorage.getItem(TABS) ?? '[]'); return Array.isArray(x) ? x.filter(isSpan).filter(([a, b]) => b > now - KEEP && a < now + KEEP) : []; } catch { return []; } };
/** 并成不重叠的几截 */
const merge = (xs: Span[]): Span[] => [...xs].sort((x, y) => x[0] - y[0]).reduce<Span[]>((out, [a, b]) => { const p = out.at(-1); if (p && a <= p[1]) p[1] = Math.max(p[1], b); else out.push([a, b]); return out; }, []);
/** 把攒着的存了。别的标签页算过的那几秒扣掉 */
export function save(): void {
  const mine = bits; bits = []; if (!mine.length) return;
  let was = merge(taken(mine.at(-1)!.b)); const add: [What, number, number][] = [];
  for (const { what, a, b, ms } of mine) {
    const free = was.reduce((n, [x, y]) => n - Math.max(0, Math.min(y, b) - Math.max(x, a)), b - a);
    add.push([what, Math.min(ms, free) / 1000, a]); was = merge([...was, [a, b]]);
  }
  try { localStorage.setItem(TABS, JSON.stringify(was)); } catch { /* 存不了，就当只开了这一个 */ }
  for (const x of add) addTime(...x);
}

/* ---------- 动静 ---------- */
/** 把上一次动静到现在这一截结掉 */
function settle(now: number): void {
  const a = last, gone = now - a >= IDLE, b = gone ? a + THINK : now, kept = held; last = 0; held = [];
  if (!a) return;
  put(bits, which(), a, b);
  if (gone) for (const x of kept) if (x.b > b) { const from = Math.max(x.a, b); put(bits, 'hear', from, x.b, (x.ms * (x.b - from)) / (x.b - x.a)); }
  full();
}
/** 手碰了一下，或者刚切回来 */
function touch(now = Date.now()): void { if (!on() || !front()) return; settle(now); away = false; last = hand = now; }
/** 切走、锁屏、关掉 */
function leave(now = Date.now()): void { settle(now); away = true; save(); }

let wired = false;
/** 头一次用到的时候挂上，不拿掉 */
function wire(): void {
  if (wired || typeof document === 'undefined') return; wired = true;
  // 不听 scroll：页面自己也会卷。打字听 input：手机上的输入法不一定报 keydown
  for (const e of ['pointerdown', 'pointerup', 'touchmove', 'wheel', 'keydown', 'input']) addEventListener(e, () => touch(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (front()) touch(); else leave(); });
  // 电脑上并排开着两个窗口，都看得见：点到别处去，就是切走
  addEventListener('focus', () => touch()); addEventListener('blur', () => leave()); addEventListener('pagehide', () => leave());
}

/** 一页做题、开口的打开了。返回的函数在离开时叫 */
export function enter(what: 'quiz' | 'say'): () => void {
  wire(); settle(Date.now()); pages[what]++; touch();
  let open = true;
  return () => { if (!open) return; open = false; const going = last > 0, now = Date.now(); settle(now); pages[what]--; if (on() && going) last = now; save(); };
}
/** 对话又放出来这么多秒，刚刚。在哪一页、锁没锁屏，都是听；做题的页正在算的，先扣着（held） */
export function heard(secs: number, now = Date.now()): void {
  if (!(secs > 0) || !Number.isFinite(secs)) return;
  wire(); if (last && now - last >= IDLE) settle(now);
  put(last ? held : bits, 'hear', now - secs * 1000, now); full();
}
/** 别的动静：单句在放（secs 是刚放了几秒）、麦克风在录（不写）。做题的页开着，说明没走开；没有这种页，放出来的几秒算听 */
export function stir(secs = 0, now = Date.now()): void {
  if (!on()) { heard(secs, now); return; }
  if (away || !front() || now - hand >= HANDS) return;
  settle(now); last = now;
}
