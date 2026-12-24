// 在命令行里试搜索，看排得对不对：node tools/try-search.mjs 发烧 快递没收到 "能不能便宜一点"
// 每个词列出：去哪儿（最上面三行）、句子、对话，跟搜索页是同一套算法。不对的，改 src/data/aka.ts（词 → 哪件事）或者 src/pages/ca-search.ts 的 SAME（意思一样的词）；内容里没有的，记进 docs/内容缺口.md
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
const root = path.resolve(import.meta.dirname, '..'), read = (n) => JSON.parse(fs.readFileSync(path.join(root, `site/content/${n}.json`), 'utf8'));
const vite = await createServer({ root, server: { middlewareMode: true, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'error', cacheDir: path.join(os.tmpdir(), 'try-search') });
const load = (f) => vite.ssrLoadModule(f);
const s = await load('/src/pages/ca-search.ts'), { unitOf } = await load('/src/content.ts'), { signs } = await load('/src/copy/place.ts'), { nameOf } = await load('/src/world/names.ts'), { askName } = await load('/src/copy/phrases.ts');
const ix = s.indexOf(read('search').filter((r) => !/-T\d/.test(r[0]))), dict = s.dictOf(read('words'), read('grammar'), read('index')), asks = read('asks');
const sign = (n) => signs[n] ?? '', where = nameOf, cut = (x, n) => { const y = x.replaceAll('\u200b', ''); return y.length > n ? `${y.slice(0, n)}…` : y; };
for (const q of process.argv.slice(2)) {
  const ts = s.terms(q), units = s.findUnits(ts, sign), hits = s.findLines(ix, ts, units, dict), near = hits.length < 3 ? s.findNear(ix, ts, hits).hits : [];
  console.log(`\n${q}`);
  console.log(`  去  ${s.goesTo(ts, asks, units, hits, sign).map((g) => ('ask' in g ? `${askName(g.ask.intent)}（${where(g.ask.unit)}）` : 'unit' in g ? where(g.unit) : sign(g.scene))).join(' ｜ ') || '—'}`);
  for (const h of s.show([...hits, ...near], () => null).slice(0, 3)) console.log(`  句  ${cut(h.row[2], 24)}  ${cut(h.row[3], 22)}  ${where(unitOf(h.row[0]))}`);
  if (!s.toSay(ts)) console.log(`  对话 ${s.findClips(ts).slice(0, 3).map((c) => c.s || c.title).join(' ｜ ') || '—'}`);
}
await vite.close(); process.exit(0);
