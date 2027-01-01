// 【系统：离线】换新版。每次打开，sw.js 先问网上有没有新的，有就换好再给页面。这里管的是开着不关的：切回来、来网、每半小时看一次，有新的、又没在听没在读，就自己重新载入；
// 在听在读就等他离开这一篇。首页和记录页各有一个键，他随时能自己点
import { VERSION, BUILT } from './version.js';
import { T } from './copy.js';
const sw = navigator.serviceWorker, BASE = new URL('./', location.href).href; let idle = () => true, ready = false, last = 0;
/** 新版放好了，等着换 */
export const due = () => ready;
const note = (k, v) => { try { if (v === undefined) { const x = sessionStorage.getItem('kiku.' + k); sessionStorage.removeItem('kiku.' + k); return x; } sessionStorage.setItem('kiku.' + k, v); } catch { /* 存不了就算了 */ } return null; };
/** 问 sw.js。它答的时候，新的已经下齐放好了。它不在、半分钟不吭声，就抛错 */
const ask = () => new Promise((ok, no) => { const c = sw?.controller; if (!c) return no(new Error('none')); const ch = new MessageChannel(), t = setTimeout(() => no(new Error('mute')), 30000); ch.port1.onmessage = (e) => { clearTimeout(t); ok(e.data); }; c.postMessage({ do: 'look' }, [ch.port2]); });
/** same 一样，new 有新的、放好了，off 没连上或者网上还没换齐，none 没有 sw.js 帮忙 */
async function look() {
  last = Date.now(); let r; try { r = await ask(); } catch (e) { return e.message === 'mute' ? 'mute' : 'none'; }
  return !r.version ? 'off' : r.version === VERSION ? 'same' : (ready = true, 'new');
}
/** 自己换。同一版只自己换一次：换了还不对，不来回重载，等他自己点 */
const auto = async () => { if (await look() === 'new' && idle()) { const v = note('tried'); note('tried', VERSION); if (v !== VERSION) location.reload(); } };
export function watch(isIdle) {
  idle = isIdle; if (location.search) history.replaceState(null, '', location.pathname + location.hash); if (!sw) return;
  sw.register('./sw.js', { scope: './' }).then(() => { if (sw.controller) auto(); }).catch(() => {}); sw.addEventListener('controllerchange', auto);
  const again = () => { if (!document.hidden && Date.now() - last > 15000) auto(); };
  document.addEventListener('visibilitychange', again); addEventListener('pageshow', again); addEventListener('online', again); setInterval(() => { if (Date.now() - last > 1800000) again(); }, 60000);
}
/** 绕过存下来的那一份，全部从网上重新拿。记录、录音、图不动 */
async function anew() {
  for (const r of (await sw?.getRegistrations?.().catch(() => [])) || []) if (r.scope === BASE) await r.unregister();
  const m = await (await fetch(`./files.json?t=${Date.now()}`, { cache: 'no-store' })).json(); await Promise.all(Object.keys(m.files).map((p) => fetch(p === 'index.html' ? './' : `./${p}`, { cache: 'reload' }))); location.replace(`./?t=${Date.now()}`);
}
/** 首页右上角的键 */
export const key = () => `<button class="btn small upd" data-do="update">${T.update.check}</button>`;
/** 记录页最下面那一行 */
export const panel = () => `<div class="row2"><p class="muted small wide">${T.update.at(BUILT)}</p><button class="btn text small" data-do="update">${T.update.check}</button></div>`;
/** 他自己点的。say 弹一句话。有新的就换上，换好了再说一声；sw.js 不吭声，就全部重新拿 */
export async function check(b, say) {
  const t = b.textContent; b.disabled = true; b.textContent = T.update.busy; const got = await look();
  if (got === 'new') { note('fresh', VERSION); return location.reload(); }
  if (got === 'same' || got === 'off') { b.disabled = false; b.textContent = t; return say(got === 'same' ? T.update.same(BUILT) : navigator.onLine === false ? T.update.off : T.update.later); }
  note('fresh', VERSION); try { await anew(); } catch { b.disabled = false; b.textContent = t; say(T.update.off); }
}
/** 刚点了「检查更新」换过来的：告诉他现在是哪一版 */
export const hello = (say) => { const was = note('fresh'); if (was) say(was === VERSION ? T.update.same(BUILT) : T.update.done(BUILT)); };
