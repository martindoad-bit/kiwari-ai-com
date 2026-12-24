// 复习用的小表 src/data/turns.json：每段对话的每一句是谁说的、在问哪件事。一个字一句：m 你说的；. 对方说的，不在问哪件事，或者一句里问了两件；
// 1–9 问的是这件事的第几问；[2.1-Q3] 问的是别处的。短对话照目录的先后，用空格隔开；长对话一段一条。
// 用法：node tools/turns.mjs（npm run data 会带着跑）
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const { units } = read(path.join(ROOT, 'src/data/catalog.json')), all = Object.fromEntries(Object.keys(units).map((id) => [id, read(path.join(C, `${id}.json`))]));
const real = new Set(Object.values(all).flatMap((u) => u.asks.map((a) => a.id)));
const one = (l, unit) => {
  if (l.isMe) return 'm';
  const qs = [l.q ?? []].flat().filter((q) => real.has(q)); if (qs.length !== 1) return '.';
  const n = qs[0].split('-Q')[1]; return qs[0] === `${unit}-Q${n}` && n.length === 1 ? n : `[${qs[0]}]`;
};
const out = {};
for (const [id, u] of Object.entries(all)) {
  if (units[id].clips.map((c) => c.id).join() !== u.clips.map((c) => c.id).join()) throw new Error(`${id}：目录和内容的先后对不上，先跑 build-data`);
  if (u.clips.length) out[id] = u.clips.map((c) => c.lines.map((l) => one(l, id)).join('')).join(' ');
}
for (const c of read(path.join(C, 'long.json'))) out[c.id] = c.lines.map((l) => one(l, '')).join('');
fs.writeFileSync(path.join(ROOT, 'src/data/turns.json'), JSON.stringify(out));
console.log(`turns.json：${Object.keys(out).length} 条，${JSON.stringify(out).length} 字节`);
