/**
 * 云的门。没登录、没网、没部署，App 照常用：这里从不抛错，不行就说为什么（call.ts 的 Why），或者只看状态（me.ts 的 State）。
 * 云那一头在 cloud/worker.ts；地址写在 where.ts。
 */
import { useSyncExternalStore } from 'react';
import { call, type Done } from './call';
import { getCloud, sub } from './me';
import { pieces } from './wav';

export { forget, login, logout, verify, type Done, type Why } from './call';
export { getCloud, type Cloud, type State } from './me';
export { follow, poke, sync, syncNow, type Join, type Open, type Pack } from './sync';
export const useCloud = () => useSyncExternalStore(sub, getCloud, getCloud);

/** 现在能不能传上去转：有云、登录着、有网。不能就用手机自带的 */
export const canHear = (): boolean => { const s = getCloud().state; return s !== 'off' && s !== 'out' && (typeof navigator === 'undefined' || navigator.onLine !== false); };
/** 一段录音变成日语文字。没听到说话是空的。录音传到 Cloudflare，转完就没了，不存 */
export async function hear(blob: Blob, signal?: AbortSignal): Promise<Done<{ text: string }>> {
  if (!canHear()) return { ok: false, why: getCloud().state === 'off' ? 'off' : getCloud().state === 'out' ? 'out' : 'net' };
  const texts: string[] = [];
  for (const body of await pieces(blob)) {
    const g = await call<{ text: string }>('/hear', { body, mine: true, secs: 30, signal });
    if (!g.ok) return { ok: false, why: g.why };
    texts.push(g.x.text);
  }
  return { ok: true, text: texts.join('') };
}
