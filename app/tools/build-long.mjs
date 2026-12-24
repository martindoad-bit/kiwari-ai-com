// 把长对话的几段录音接成一条。用法：node tools/build-long.mjs   要有 ffmpeg、ffprobe
// 读 tools/long.json，写 audio/long/编号.mp3 和 tools/long-cut.json（每句从第几秒开始）。改过的才重做。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), AUDIO = path.join(ROOT, 'site/audio'), GAP = 1.4;
const json = (p, or) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : or);
const LONG = json(path.join(ROOT, 'tools/long.json'), []), at = path.join(ROOT, 'tools/long-cut.json'), CUT = json(at, {});
const secs = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
/** 解码以后真正有多长：文件头写的长度带着编码器补的零头，接几段就差出零点几秒 */
const real = (f) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '24000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).length / 48000;
const units = {}; const clip = (id) => { const u = id.split('-')[0]; units[u] ??= json(path.join(ROOT, `site/content/${u}.json`)); return units[u].clips.find((c) => c.id === id); };
fs.mkdirSync(path.join(AUDIO, 'long'), { recursive: true });
const keep = new Set(LONG.map((x) => x.id));
for (const k of Object.keys(CUT)) if (!keep.has(k)) { if (!k.match(/L5\d$/)) { fs.rmSync(path.join(AUDIO, CUT[k].path), { force: true }); delete CUT[k]; } }
for (const x of LONG) {
  if (!x.parts) continue; // 新写的长对话由配音的脚本写进 long-cut.json
  const of = x.parts.map((p) => p.id).join(' '), out = `long/${x.id}.mp3`, file = path.join(AUDIO, out);
  if (CUT[x.id]?.of === of && fs.existsSync(file)) continue;
  const cs = x.parts.map((p) => { const c = clip(p.id); if (!c) throw new Error(`${x.id}：没有 ${p.id}`); return c; });
  const args = cs.flatMap((c) => ['-i', path.join(AUDIO, c.track.path)]), n = cs.length;
  // 先都解成一样的格式，每段后面补一截静音，再接起来
  const filter = cs.map((_, i) => `[${i}:a]aresample=24000,aformat=sample_fmts=fltp:channel_layouts=mono${i < n - 1 ? `,apad=pad_dur=${GAP}` : ''}[a${i}]`).join(';') + ';' + cs.map((_, i) => `[a${i}]`).join('') + `concat=n=${n}:v=0:a=1[o]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-filter_complex', filter, '-map', '[o]', '-c:a', 'libmp3lame', '-b:a', '64k', file]);
  let t = 0; const starts = [];
  cs.forEach((c) => { starts.push(...c.track.starts.map((s) => Math.round((s + t) * 1000) / 1000)); t += real(path.join(AUDIO, c.track.path)) + GAP; });
  CUT[x.id] = { of, path: out, starts, sec: Math.round(secs(file) * 10) / 10 };
  console.log(x.id, x.title, CUT[x.id].sec, '秒，应为', (t - GAP).toFixed(1));
}
fs.writeFileSync(at, JSON.stringify(CUT, null, 1));
