// 同步：记录放在他自己的 GitHub 私有仓库里。每台设备只写自己那个文件，只读别人的，所以不会打架
import { T } from './copy.js';
import { read, write, drop } from './store.js';
const API = 'https://api.github.com/repos/';
export const REPO = 'martindoad-bit/jp-log';
export class Stop extends Error { constructor(why, text) { super(text); this.why = why; } }
const b64 = (s) => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
async function call(token, path, opt = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  let r;
  try { r = await fetch(API + path, { ...opt, cache: 'no-store', signal: ctl.signal, headers: { Authorization: 'Bearer ' + token, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } }); } catch { throw new Stop('net', T.sync.net); } finally { clearTimeout(t); }
  if (r.status === 401) throw new Stop('key', T.sync.wrong);
  if (r.status === 403 || r.status === 429) throw new Stop('deny', T.sync.deny);
  return r;
}
/** 试一下钥匙能不能用 */
export async function check(token, repo) {
  const r = await call(token, repo);
  if (r.status === 404) throw new Stop('repo', T.sync.missing(repo));
  if (!r.ok) throw new Stop('other', T.sync.other);
  const j = await r.json();
  if (!j.private) throw new Stop('open', T.sync.open(repo));
}
/** 走一遍：先收别的设备的，再交自己的。返回有没有新东西 */
export async function run(mine, device) {
  const token = read('token', ''), repo = read('repo', REPO);
  if (!token) return false;
  const own = device + '.json', others = read('others', {});
  let changed = false, mySha = null;
  const r = await call(token, `${repo}/contents/events`);
  if (r.status !== 404 && !r.ok) throw new Stop('other', T.sync.other);
  const list = r.status === 404 ? [] : await r.json();
  for (const f of Array.isArray(list) ? list : []) {
    if (!f.name.endsWith('.json')) continue;
    if (f.name === own) { mySha = f.sha; continue; }
    if (others[f.name]?.sha === f.sha) continue;
    const g = await call(token, `${repo}/contents/events/${encodeURIComponent(f.name)}`, { raw: true });
    if (!g.ok) continue;
    try { const j = JSON.parse(await g.text()); others[f.name] = { sha: f.sha, events: Array.isArray(j.events) ? j.events : [] }; changed = true; } catch { /* 写坏了的文件跳过，别的照收 */ }
  }
  if (changed) write('others', others);
  const body = JSON.stringify({ device, events: mine });
  if (mine.length && read('sent', '') !== `${repo}:${mine.length}:${mine[mine.length - 1].id}` ) {
    const put = (sha) => call(token, `${repo}/contents/events/${own}`, { method: 'PUT', body: JSON.stringify({ message: '记录', content: b64(body), ...(sha ? { sha } : {}) }) });
    let p = await put(mySha);
    if (p.status === 409 || p.status === 422) { const a = await call(token, `${repo}/contents/events/${own}`); p = await put(a.ok ? (await a.json()).sha : null); }
    if (p.status === 404) throw new Stop('repo', T.sync.cannot(repo));
    if (!p.ok) throw new Stop('other', T.sync.other);
    write('sent', `${repo}:${mine.length}:${mine[mine.length - 1].id}`);
  }
  write('synced', Date.now());
  return changed;
}
export const leave = () => { for (const k of ['token', 'sent', 'synced']) drop(k); };
