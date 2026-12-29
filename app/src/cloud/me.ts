/** 这台设备登录着谁、上次对到哪一版、现在怎么样。只存在本机的 kiwari.cloud，不进学习记录，也不进备份 */
import { where } from './where';

/**
 * off 没有云（开关关着、没部署）；out 没登录，或者太久没用要重新登录；
 * idle 都对上了；busy 正在对；waiting 没对上（没网、云那边不通），等会儿自己再来
 */
export type State = 'off' | 'out' | 'idle' | 'busy' | 'waiting';
export interface Cloud { state: State; /** 登录的邮箱。凭据过期了也留着，重新登录不用再打一遍 */ email: string | null; /** 上一次对上是什么时候（毫秒） */ at: number | null }
export interface Me { token?: string; email?: string; /** 上次对上的是云上第几版，和那时候这边内容的印 */ v: number; mark: string; at?: number }

let doing: 'busy' | 'waiting' | null = null;
const KEY = 'kiwari.cloud', none: Me = { v: 0, mark: '' };
/** 存不进去的时候（无痕、满了），这次打开期间有效 */
let kept: Me | null = null;
export function me(): Me {
  if (kept) return kept;
  try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Me | null; if (x && typeof x === 'object') return { ...none, ...x }; } catch { /* 坏了就当没登录 */ }
  return none;
}
export function setMe(x: Me) {
  if (x.token !== me().token) doing = null;   // 换了人、退出来了：上一个人的「没对上」不算
  try { localStorage.setItem(KEY, JSON.stringify(x)); kept = null; } catch { kept = x; }
  tell();
}

export const setDoing = (x: typeof doing) => { doing = x; tell(); };
const look = (): Cloud => { const x = me(); return { state: !where() ? 'off' : !x.token ? 'out' : doing ?? 'idle', email: x.email ?? null, at: x.at ?? null }; };
let now: Cloud | null = null;
const subs = new Set<() => void>();
function tell() { const x = look(); if (now && now.state === x.state && now.email === x.email && now.at === x.at) return; now = x; subs.forEach((f) => f()); }
export const getCloud = (): Cloud => (now ??= look());
export const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
// 在另一个标签页里登录、退出的
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) tell(); });
