// 做一份只有几个小节的私人试用版：node tools/preview.mjs <输出目录> [小节编号…]
// 录音按小节打成一个包，打开那一节时一次读进来，不用上传几千个小文件。产品代码不改，由 index.html 里的一小段脚本接管录音地址。
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
const ROOT = path.resolve(import.meta.dirname, '..'), SITE = path.join(ROOT, 'site');
const OUT = path.resolve(process.argv[2] ?? 'preview'), ids = process.argv.slice(3);
const UNITS = ids.length ? ids : ['1.1', '2.2', '3.1', '5.3', '6.1', '7.4', '4.5', '0.3'];
const unitOf = (x) => x.split('-')[0];

const few = {
  name: 'few-units', enforce: 'pre',
  load(id) {
    if (!id.endsWith('data/catalog.json')) return;
    const c = JSON.parse(fs.readFileSync(id, 'utf8'));
    const scenes = c.scenes.map((s) => ({ ...s, units: s.units.filter((u) => UNITS.includes(u)) })).filter((s) => s.units.length);
    return JSON.stringify({ scenes, units: Object.fromEntries(Object.entries(c.units).filter(([k]) => UNITS.includes(k))) });
  },
};
await build({ root: ROOT, configFile: false, base: './', publicDir: false, plugins: [few, react()], build: { outDir: OUT, emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' } }, target: 'es2021', chunkSizeWarningLimit: 900 }, logLevel: 'warn' });

const cp = (f) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.copyFileSync(path.join(SITE, f), path.join(OUT, f)); };
fs.mkdirSync(path.join(OUT, 'content'), { recursive: true });
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/catalog.json'), 'utf8'));
const art = new Set([...cat.scenes.map((s) => s.art), ...UNITS.map((u) => cat.units[u].art)].filter((a) => a && !a.startsWith('i:')));
for (const a of art) cp(`art/${a}.webp`);
for (const f of fs.readdirSync(path.join(SITE, 'art'))) if (/^(town|p-|f-|a-|i-|s-)/.test(f)) cp(`art/${f}`); // 街区地图、各处的画、头像
cp('mark.svg'); cp('pwa-512.png');
const rows = JSON.parse(fs.readFileSync(path.join(SITE, 'content/search.json'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'content/search.json'), JSON.stringify(rows.filter((r) => UNITS.includes(unitOf(r[0])))));

fs.mkdirSync(path.join(OUT, 'packs'));
for (const id of UNITS) {
  cp(`content/${id}.json`);
  const u = JSON.parse(fs.readFileSync(path.join(SITE, `content/${id}.json`), 'utf8')), files = new Set();
  JSON.stringify(u, (k, v) => { if (k === 'recording' && v) files.add(v); if (k === 'track' && v?.path) files.add(v.path); return v; });
  const index = [], bufs = []; let at = 0;
  for (const f of files) { const b = fs.readFileSync(path.join(SITE, 'audio', f)); index.push([f, at, b.length]); bufs.push(b); at += b.length; }
  fs.writeFileSync(path.join(OUT, `packs/${id}.mp3`), Buffer.concat(bufs));
  fs.writeFileSync(path.join(OUT, `packs/${id}.json`), JSON.stringify(index));
}

const shim = `<script>
// 试用版专用：录音按小节打包，读到内存里，再把 audio/ 开头的地址换成内存里的那一段
(() => {
  const got = new Map(), packs = new Map(), real = window.fetch.bind(window), key = (u) => /\\/audio\\/(.+)$/.exec(String(u).split('?')[0])?.[1];
  // 预览页里不能录音、不能下载文件：把这两样收起来，免得点了没反应
  try { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); } catch {}
  const note = document.createElement('div');
  note.setAttribute('role', 'status');
  note.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:99;padding:12px 16px;border-radius:14px;background:#1d3b33;color:#fff;font:15px/1.5 system-ui;text-align:center;display:none';
  document.addEventListener('DOMContentLoaded', () => document.body.append(note));
  const say = (t) => { note.textContent = t; note.style.display = t ? 'block' : 'none'; };
  const pack = (id) => {
    if (!packs.has(id)) packs.set(id, (async () => {
      const list = await (await real('./packs/' + id + '.json')).json(), all = list.reduce((n, x) => n + x[2], 0), mb = (n) => (n / 1e6).toFixed(1);
      const r = await real('./packs/' + id + '.mp3'); if (!r.ok) throw new Error('pack');
      const buf = new Uint8Array(all), rd = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf.set(value, n); n += value.length; say('正在读这一节的录音，' + mb(n) + ' / ' + mb(all) + ' MB'); }
      for (const [f, at, len] of list) got.set(f, URL.createObjectURL(new Blob([buf.subarray(at, at + len)], { type: 'audio/mpeg' })));
    })().catch((e) => { packs.delete(id); throw e; }).finally(() => say('')));
    return packs.get(id);
  };
  window.fetch = async (u, o) => {
    const url = typeof u === 'string' ? u : u.url ?? String(u), a = key(url);
    if (a && got.has(a)) return real(got.get(a), o);
    const m = /content\\/([\\d.]+)\\.json/.exec(url);
    if (m) await pack(m[1]);
    return real(u, o);
  };
  const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  Object.defineProperty(HTMLMediaElement.prototype, 'src', { ...d, set(v) { const a = key(v); d.set.call(this, (a && got.get(a)) || v); } });
})();
</script>
<style>.st-acts{display:none!important}</style>`;
const search = '日语听力和口语练习 App 的试用版，中文界面。选一个生活场景（便利店结账、餐馆点餐、看医生、收快递、请假等），先看场合再听一段日语对话，选听懂了多少，然后换自己说，最后做几道听力题。手机优先，米白底配深绿色。';
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
html = html.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n?/g, '').replace(/<\/title>/, `</title>\n<meta name="claude:search" content="${search}">\n${shim}`);
fs.writeFileSync(path.join(OUT, 'index.html'), html);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const fs2 = walk(OUT); console.log('文件', fs2.length, '共', (fs2.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1), 'MB');
