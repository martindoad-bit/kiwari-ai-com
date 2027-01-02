// 每个地方、单词和句子那一份存到手机有多大：整段录音 ＋ 单句录音 ＋ 内容，一样的录音只算一次。写进 src/data/sizes.json。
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
  out[key] = sum(new Set([...units.flatMap((u) => [...of[u]]), ...soundsIn(mine)]), [...units.map((u) => `content/${u}.json`), ...(mine.length ? ['content/long.json', 'content/details.json'] : [])]);
};
for (const id of Object.keys(cat.units)) { of[id] = soundsIn(JSON.parse(fs.readFileSync(path.join(S, `content/${id}.json`), 'utf8'))); put(id, [id]); }
// 换了地方的几件事（data/places.json）算在新地方，原来那处不算：跟 src/content.ts 是同一条规则
const places = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/places.json'), 'utf8')), moved = new Set(Object.values(places).flat());
for (const s of cat.scenes) put(s.no, [...places[s.no] ?? [], ...s.units.filter((u) => !moved.has(u))]);
for (const [no, us] of Object.entries(places)) if (!cat.scenes.some((s) => String(s.no) === no)) put(no, us);
// 单词和句子：词和例句、200 句和该怎么回、话题、变形的声音。wordParts 是分几份存，下载的进度照它走。跟 src/offline.ts 的 wordBatches 是同一条规则
const files = ['vocab', 'phrases', 'topics', 'forms'], [vocab, phrases, topics, forms] = files.map((n) => JSON.parse(fs.readFileSync(path.join(S, `content/${n}.json`), 'utf8')));
const heard = [Object.values(vocab.words), Object.values(phrases.lines).map((l) => [{ recording: l.recording }, l.back?.ok]), topics, forms];
out.words = sum(soundsIn(heard), files.map((n) => `content/${n}.json`));
// 词典、说法表、搜索用的句子、哪儿都用的图，只存一份：单独记在「all」里。图跟 src/offline.ts 的 PICTURES 是同一条规则：data/pictures.json，加上变形的两张、things.ts 里每件事的小图
const icons = [...fs.readFileSync(path.join(ROOT, 'src/world/things.ts'), 'utf8').matchAll(/'\d+\.\d+': '([a-z0-9-]+)'/g)].map((m) => `i-${m[1]}.webp`);
const pictures = [...new Set([...JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pictures.json'), 'utf8')), 'i-wen-note.webp', 'i-wen-point.webp', ...icons])];
out.all = sum([], [...['words', 'grammar', 'index', 'asks', 'search'].map((n) => `content/${n}.json`), ...pictures.map((n) => `art/${n}`)]);
// 到 KB 就够
fs.writeFileSync(path.join(ROOT, 'src/data/sizes.json'), JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v / 1024)]).concat([['wordParts', phrases.groups.length + vocab.books.reduce((n, b) => n + b.sets.length, 0) + topics.length + forms.forms.length]]))) + '\n');
if (lost.size) console.error('没有这些录音：', lost.size, [...lost].slice(0, 5));
console.log(cat.scenes.map((s) => `${s.name} ${(out[s.no] / 1048576).toFixed(1)}MB`).join('  '), ` 单词和句子 ${(out.words / 1048576).toFixed(1)}MB`);
