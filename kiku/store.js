// 存东西。录音和离线外壳放 IndexedDB：主站更新时会清掉同域名下不认识的 Cache，放那儿会被它删
import { personalKey } from './session.js';
const DB = 'kiku', FILES = 'files';
let opening = null;
function db() {
  return (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(FILES);
    r.onsuccess = () => { r.result.onclose = () => { opening = null; }; ok(r.result); };
    r.onerror = () => { opening = null; no(r.error); };
  }));
}
const act = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(FILES, mode), r = f(t.objectStore(FILES)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
export const getFile = (k) => act('readonly', (s) => s.get(k));
export const putFile = (k, v) => act('readwrite', (s) => s.put(v, k));
export const delFile = (k) => act('readwrite', (s) => s.delete(k));
export const fileKeys = () => act('readonly', (s) => s.getAllKeys());

// 离线课文、录音和插图各账号共用。本机进度、草稿、同步游标和设置跟着账号走。
export const read = (k, d) => { const key = personalKey(k); if (!key) return d; try { const v = localStorage.getItem(key); return v === null ? d : JSON.parse(v); } catch { return d; } };
export const write = (k, v) => { const key = personalKey(k); if (!key) return false; try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
export const drop = (k) => { const key = personalKey(k); if (key) localStorage.removeItem(key); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
