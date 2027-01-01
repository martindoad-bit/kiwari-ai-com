// 同步：记录放在他自己的 GitHub 私有仓库里。每台设备只写自己那个文件，只读别人的，所以不会打架
import { read, write, drop } from './store.js';
const API = 'https://api.github.com/repos/';
export const REPO = 'martindoad-bit/jp-log';
export class Stop extends Error { constructor(why, text) { super(text); this.why = why; } }
const b64 = (s) => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
async function call(token, path, opt = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  let r;
  try { r = await fetch(API + path, { ...opt, cache: 'no-store', signal: ctl.signal, headers: { Authorization: 'Bearer ' + token, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } }); } catch { throw new Stop('net', '连不上 GitHub，记录先存在这台设备里，有网再传'); } finally { clearTimeout(t); }
  if (r.status === 401) throw new Stop('key', '钥匙不对或者过期了，重新做一把贴进来');
  if (r.status === 403 || r.status === 429) throw new Stop('deny', '这把钥匙没有权限写这个仓库，或者今天请求太多。检查 Contents 是不是 Read and write');
  return r;
}
/** 试一下钥匙能不能用 */
export async function check(token, repo) {
  const r = await call(token, repo);
  if (r.status === 404) throw new Stop('repo', `找不到仓库 ${repo}。先建好它，再确认钥匙选的是这个仓库`);
  if (!r.ok) throw new Stop('other', 'GitHub 没接受，过一会儿再试');
  const j = await r.json();
  if (!j.private) throw new Stop('open', `${repo} 是公开的，别人看得到你的记录。在 GitHub 改成 Private 再连`);
}
/** 走一遍：先收别的设备的，再交自己的。返回有没有新东西 */
export async function run(mine, device) {
  const token = read('token', ''), repo = read('repo', REPO);
  if (!token) return false;
  const own = device + '.json', others = read('others', {});
  let changed = false, mySha = null;
  const r = await call(token, `${repo}/contents/events`);
  if (r.status !== 404 && !r.ok) throw new Stop('other', 'GitHub 没接受，过一会儿再试');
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
    if (p.status === 404) throw new Stop('repo', `写不进 ${repo}。确认钥匙选了这个仓库，Contents 是 Read and write`);
    if (!p.ok) throw new Stop('other', 'GitHub 没接受，过一会儿再试');
    write('sent', `${repo}:${mine.length}:${mine[mine.length - 1].id}`);
  }
  write('synced', Date.now());
  return changed;
}
export const leave = () => { for (const k of ['token', 'sent', 'synced']) drop(k); };
