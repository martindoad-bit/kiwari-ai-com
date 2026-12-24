/** 放一条单独的录音，和提前读录音 */
import { useSyncExternalStore } from 'react';
import { absolute, rest, start, type Job } from './engine';
import { rateNow } from './pace';

let playing: string | null = null;
let why: string | null = null;
let loading = false;
const watch = new Set<() => void>();
const tell = () => watch.forEach((f) => f());
const show = (key: string | null) => { if (playing !== key || loading) { playing = key; loading = false; tell(); } };

/** 放一条单独的录音（问法、示范、自测）。rate 不写，就是他拨的那个速度。放完 resolve(true)，被打断或失败 resolve(false)。同一时间全 App 只有一个声音 */
export function playOne(recording: string, o: { rate?: number; key?: string } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const key = o.key ?? recording;
    let live = true;
    const done = (ok: boolean, message: string | null) => { if (!live) return; live = false; why = message; show(null); resolve(ok); };
    const me: Job = { ended: () => done(true, null), stopped: () => done(false, null), failed: (message) => done(false, message), loading: (on) => { if (loading !== on) { loading = on; tell(); } } };
    start(me, absolute(`./audio/${recording}`), 0, o.rate ?? rateNow());
    if (live) { why = null; show(key); }
  });
}
/** 只放一条录音的一截（第几秒到第几秒）。别的跟 playOne 一样 */
export function playPart(recording: string, [from, to]: [number, number], o: { rate?: number; key?: string } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    let live = true;
    const done = (ok: boolean, message: string | null) => { if (!live) return; live = false; why = message; show(null); resolve(ok); };
    const me: Job = { ended: () => done(true, null), stopped: () => done(false, null), failed: (message) => done(false, message), tick: (t) => { if (t >= to) { rest(me); done(true, null); } }, edge: () => to };
    start(me, absolute(`./audio/${recording}`), from, o.rate ?? rateNow());
    if (live) { why = null; show(o.key ?? recording); }
  });
}
const sub = (f: () => void) => { watch.add(f); return () => { watch.delete(f); }; };
/** 刚才那条 playOne 为什么没放完：放不出来时是一句说明，被打断或放完了是 null */
export const whyFailed = (): string | null => why;
/** 现在正在放哪一条（playOne 的 key 或 recording），没有就是 null */
export const usePlaying = (): string | null => useSyncExternalStore(sub, () => playing, () => null);
/** playOne 点了还没出声：网慢，录音还在读 */
export const useLoading = (): boolean => useSyncExternalStore(sub, () => loading, () => false);

/* ---------- 提前读，最多同时两个 ---------- */
const asked = new Set<string>();
const queue: string[] = [];
let busy = 0;
function pump() {
  while (busy < 2 && queue.length) {
    const r = queue.shift()!;
    busy++;
    // 读完整个文件，浏览器才会存下来
    fetch(absolute(`./audio/${r}`)).then((x) => { if (!x.ok) throw 0; return x.arrayBuffer(); }).catch(() => { asked.delete(r); }).finally(() => { busy--; pump(); });
  }
}
/** 提前读好，减少点了以后的等待 */
export const preload = (recordings: string[]) => {
  for (const r of recordings) if (r && !asked.has(r)) { asked.add(r); queue.push(r); }
  pump();
};
