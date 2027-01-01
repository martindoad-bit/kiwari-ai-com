// 【系统：离线】换新版。打开时、切回来时、每半小时自己看一次有没有新的；有就在背后装好，没在听就马上换上，在听就等他离开这一篇。
// 手机桌面上的 App 切回来不算重新打开，浏览器不会自己去看，所以要在这里看
import { VERSION, BUILT } from './version.js';
import { T } from './copy.js';
const sw = navigator.serviceWorker; let reg = null, idle = () => true, ready = false, last = 0;
/** 新版装好了，等着换 */
export const due = () => ready;
/** 去看一眼网上的是哪一版：same 一样，new 有新的，off 没连上 */
async function look() {
  last = Date.now();
  try { const r = await fetch('./sw.js', { cache: 'no-store' }); if (!r.ok) return 'off'; const v = /const VERSION = '(.*?)'/.exec(await r.text())?.[1]; if (!v) return 'off'; if (v === VERSION) return 'same'; } catch { return 'off'; }
  await reg?.update().catch(() => {}); return 'new';
}
export function watch(isIdle) {
  idle = isIdle; if (!sw) return; const had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (!had) return; ready = true; if (idle()) location.reload(); });
  sw.register('./sw.js', { scope: './' }).then((r) => { reg = r; look(); }).catch(() => {});
  const again = () => { if (!document.hidden && Date.now() - last > 60000) look(); };
  document.addEventListener('visibilitychange', again); setInterval(() => { if (Date.now() - last > 1800000) again(); }, 60000);
}
/** 记录页最下面那一行 */
export const panel = () => `<div class="row2"><p class="muted small wide" id="ver">${T.update.at(BUILT)}</p><button class="btn text small" data-do="update">${T.update.check}</button></div>`;
/** 他自己点的。20 秒还没换上，就绕过装好的那份，直接从网上重开。记录和录音不动 */
export async function check(b) {
  const say = (t) => { const e = document.getElementById('ver'); if (e) e.textContent = t; }; b.disabled = true; say(T.update.busy);
  const got = await look(); if (got !== 'new') { say(T.update[got]); b.disabled = false; return; }
  say(T.update.new); if (ready) return location.reload();
  setTimeout(async () => { for (const r of (await sw?.getRegistrations?.()) || []) if (r.scope === new URL('./', location.href).href) await r.unregister(); location.reload(); }, 20000);
}
