// 【系统：离线】救急用的：手机卡在旧版，打开 https://kiwari-ai.com/kiku/fresh.html 就把存下来的旧页面丢掉，全部从网上重新拿。记录、录音、图不动。
// 不引别的文件：这时候手里的别的文件可能都是旧的。字也只能写在这里和 fresh.html
const BASE = new URL('./', location.href).href, say = (t) => { document.getElementById('say').textContent = t; };
const db = () => new Promise((ok, no) => { const r = indexedDB.open('kiku', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
try {
  const m = await (await fetch(`./files.json?t=${Date.now()}`, { cache: 'no-store' })).json(); // 先确定有网，再丢
  for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) if (r.scope === BASE) await r.unregister();
  const d = await db(); await new Promise((ok, no) => { const t = d.transaction('files', 'readwrite'), s = t.objectStore('files'), r = s.getAllKeys(); r.onsuccess = () => { for (const k of r.result) if (/^(shell|file|data)[|/]/.test(k)) s.delete(k); }; t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); d.close();
  await Promise.all([...Object.keys(m.files), ...Object.keys(m.data)].map((p) => fetch(p === 'index.html' ? './' : `./${p}`, { cache: 'reload' })));
  location.replace(`./?t=${Date.now()}`);
} catch { say('没连上网。连上以后，重新打开这个页面。'); }
