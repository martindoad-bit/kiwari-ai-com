// 每个地方存到手机有多大：整段录音 ＋ 单句录音 ＋ 内容，一样的录音只算一次。写进 src/data/sizes.json。
// 用法：node tools/offline-size.mjs（内容、录音变了以后跑一次）
// 哪些要存，跟 src/offline.ts 的 soundsIn 是同一条规则：内容里所有的 recording 和 track.path
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), S = path.join(ROOT, 'site');
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/catalog.json'), 'utf8')), longs = JSON.parse(fs.readFileSync(path.join(S, 'content/long.json'), 'utf8'));
const soundsIn = (x, out = new Set()) => {
  if (Array.isArray(x)) for (const y of x) soundsIn(y, out);
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if ((k === 'recording' || k === 'path') && typeof v === 'string') { if (v) out.add(v); } else soundsIn(v, out);
  return out;
};
const known = new Map(), lost = new Set();
const size = (f) => { if (!known.has(f)) { const p = path.join(S, f); if (!fs.existsSync(p)) lost.add(f); known.set(f, fs.existsSync(p) ? fs.statSync(p).size : 0); } return known.get(f); };
const sum = (sounds, files) => [...sounds].reduce((n, f) => n + size('audio/' + f), 0) + files.reduce((n, f) => n + size(f), 0);
const out = {}, of = {};
// 长对话里有一截在这儿的也算，跟 engine 的 poolOf 一样
const put = (key, units) => {
  const mine = longs.filter((l) => cat.longs.find((x) => x.id === l.id)?.units.some((u) => units.includes(u)));
  out[key] = sum(new Set([...units.flatMap((u) => [...of[u]]), ...soundsIn(mine)]), [...units.map((u) => `content/${u}.json`), ...(mine.length ? ['content/long.json'] : [])]);
};
for (const id of Object.keys(cat.units)) { of[id] = soundsIn(JSON.parse(fs.readFileSync(path.join(S, `content/${id}.json`), 'utf8'))); put(id, [id]); }
for (const s of cat.scenes) put(s.no, s.units);
// 词典、说法表、地图、文桑这些哪里都要，只存一份：单独记在「all」里。图跟 src/offline.ts 的 PICTURES 一样
out.all = sum([], [...['words', 'grammar', 'index', 'asks'].map((n) => `content/${n}.json`), ...['town.avif', 'town.webp', 'wen-face.webp', 'f-wen.webp', 'f-huahua.webp'].map((n) => `art/${n}`)]);
// 到 KB 就够
fs.writeFileSync(path.join(ROOT, 'src/data/sizes.json'), JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v / 1024)]))) + '\n');
if (lost.size) console.error('没有这些录音：', lost.size, [...lost].slice(0, 5));
console.log(cat.scenes.map((s) => `${s.name} ${(out[s.no] / 1048576).toFixed(1)}MB`).join('  '));
