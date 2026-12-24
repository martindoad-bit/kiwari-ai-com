/**
 * 慢网时谁先谁后：第一段录音最要紧。词典、反查表、搜索用的大文件，等它出了声再读，一个一个来。
 * 网快的时候照旧，打开两秒半就读。录音什么时候开始要、什么时候出声，audio/engine.ts 会来说。
 */
const FAST = 2_500, IDLE = 10_000, MOST = 25_000, CALM = 3_000, AFTER = 1_200, STUCK = 15_000;

let free = typeof window === 'undefined', asked = 0, tapped = 0;
const queue: (() => unknown)[] = [], heard: (() => void)[] = [];
let going = false;
async function pump() {
  if (going || !free) return;
  going = true;
  for (let f = queue.shift(); f; f = queue.shift()) try { await Promise.race([f(), new Promise((ok) => setTimeout(ok, STUCK))]); } catch { /* 没读到的，用到时自己会再读 */ }
  going = false;
}
const release = () => { free = true; void pump(); };

/** 不急的事。返回的函数用来取消 */
export function later(f: () => unknown): () => void { queue.push(f); void pump(); return () => { const i = queue.indexOf(f); if (i >= 0) queue.splice(i, 1); }; }
/** 不急着读的内容 */
export const calm = <T>(get: () => Promise<T>): Promise<T> => new Promise((ok, no) => { later(() => get().then(ok, no)); });
/** 下一段、下一句提前读：现在这一段还没出声时先等等，别抢它的 */
export const soon = (f: () => void) => { if (!waiting()) { f(); return; } heard.push(f); setTimeout(() => { if (heard.includes(f)) settle(); }, STUCK); };

/** 点了、还没出声。点了又停下的，过一会儿不算 */
const waiting = () => asked > 0 && Date.now() - asked < STUCK;
const settle = () => { asked = 0; for (const f of heard.splice(0)) f(); };
/** 开始要一段录音了 ／ 出声了 ／ 放不出来 */
export const asking = () => { asked = Date.now(); };
export const sounded = () => { settle(); if (!free) setTimeout(release, AFTER); };
export const unheard = () => { if (!asked && !heard.length) return; asked = 0; setTimeout(() => { if (!waiting()) settle(); }, 0); }; // 换成另一段时马上又会开始要，等一下再看

/** 网快不快：看主脚本下了多久。存在手机里的几乎不花时间，也算快 */
function quick(): boolean {
  const js = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((x) => /\.js(\?|$)/.test(x.name) && /assets|src\/main/.test(x.name));
  return js.length > 0 && Math.max(...js.map((x) => x.duration)) < 700;
}
/** 打开时叫一次 */
export function boot() {
  const t = Date.now();
  addEventListener('pointerdown', () => { tapped = Date.now(); }, { capture: true, passive: true });
  if (quick()) { setTimeout(release, FAST); return; }
  // 没有录音在等、手也停下来了，才算空着；一直有事的，最多等到 MOST
  const look = () => { if (free) return; const now = Date.now(); if (now - t > MOST || (!waiting() && now - tapped > CALM)) release(); else setTimeout(look, 1_000); };
  setTimeout(look, IDLE);
}

/** 画还没下完人就走了：别再下，把路让给录音。等一下再看，开发时 React 会假装拆一次 */
export function letGo(img: HTMLImageElement | null) {
  if (!img || img.complete) return;
  setTimeout(() => { if (img.isConnected || img.complete) return; img.parentElement?.querySelectorAll('source').forEach((s) => s.remove()); img.src = 'data:,'; }, 0);
}
