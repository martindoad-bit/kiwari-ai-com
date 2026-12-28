// 【系统：台词】一句一句新写的长对话：稿在 tools/long-new.json，录音的起点在 tools/long-cut.json。build-data.mjs 叫它，接在拼起来的长对话后面。先读 docs/系统.md。
// 配音交来的起点放在 /tmp/录音/*.json（换地方：LONG_CUT_DIR=目录），格式跟 long-cut.json 一样：{"1.L51": {"path": "long/1.L51.mp3", "starts": [0, 3.2, …], "sec": 98.4}}。
//   一句也配了单独的一条，再加 "recordings": ["items/…", …]，一句一个；不写，点单句由手机念。
// npm run data 先把它们收进 long-cut.json，以后只认 long-cut.json。没有录音的那一段照旧跳过；对不上稿子的不收，报出来。
import fs from 'node:fs';
import path from 'node:path';
import { askLine, markLine, picksOf } from './build-study.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), CUTS = path.join(ROOT, 'tools/long-cut.json');
const read = (p, or) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : or), tool = (n, or) => read(path.join(ROOT, 'tools', n), or);

/** 这份起点跟稿子对不对得上。对不上说哪里不对 */
export function wrong(x, cut) {
  const { path: file, starts, sec, recordings } = cut ?? {};
  if (typeof file !== 'string' || !Array.isArray(starts)) return '没写 path 或 starts';
  if (starts.length !== x.lines.length) return `稿子 ${x.lines.length} 句，起点 ${starts.length} 个`;
  if (starts.some((s, i) => typeof s !== 'number' || (i && s <= starts[i - 1]))) return '起点不是一句比一句晚';
  if (!(sec > starts.at(-1))) return 'sec 比最后一句的起点还早';
  if (recordings && recordings.length !== x.lines.length) return `稿子 ${x.lines.length} 句，单句录音 ${recordings.length} 条`;
  return '';
}
/** 把配音交来的收进 long-cut.json。返回这次收了哪几段 */
function take(news, cuts) {
  const dir = process.env.LONG_CUT_DIR ?? '/tmp/录音', got = [];
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort() : []) {
    let all; try { all = read(path.join(dir, f), {}); } catch { console.error('读不了：', path.join(dir, f)); continue; }
    for (const x of news) {
      const cut = all?.[x.id]; if (!cut || JSON.stringify(cut) === JSON.stringify(cuts[x.id])) continue;
      const why = wrong(x, cut); if (why) { console.error('长对话的录音对不上稿子，没收：', x.id, why); continue; }
      cuts[x.id] = cut; got.push(x.id);
    }
  }
  if (got.length) fs.writeFileSync(CUTS, JSON.stringify(cuts, null, 1));
  return got;
}
/** 有录音的新长对话，样子跟 build-study 的 buildLong 交出来的一样。segOf：场合在哪儿换行 */
export function buildNew(segOf) {
  const news = tool('long-new.json', []), cuts = read(CUTS, {}), got = take(news, cuts), RUBY = tool('ruby-lines.json', {}), SPEAKERS = tool('speakers.json', {}), out = [], none = [], bare = new Set();
  for (const x of news) {
    const cut = cuts[x.id]; if (!cut) { none.push(x.id); continue; }
    const why = wrong(x, cut); if (why) { console.error('长对话的录音对不上稿子，先不放：', x.id, why); continue; }
    const parts = [{ id: '', from: 0 }], lines = x.lines.map(({ gap, ...l }, i) => {
      if (gap) parts.push({ id: '', from: i, gap });
      const y = { ...l, speaker: SPEAKERS[l.speaker] ?? l.speaker, recording: cut.recordings?.[i] ?? '' };
      if (RUBY[l.ja]) y.ruby = RUBY[l.ja]; else if (/[一-龥々]/.test(l.ja)) bare.add(l.ja);
      markLine(y); askLine(y, `${x.id}/${i}`); return y;
    });
    out.push({ id: x.id, title: x.title, use: 'main', scene: x.scene, seg: segOf[x.id]?.replaceAll('|', '') === x.scene ? segOf[x.id] : undefined, note: null, lines, track: { path: cut.path, starts: cut.starts }, lv: x.lv, pace: 0, noise: 0, point: '', picks: picksOf(x.id, lines), ...(parts.length > 1 ? { parts } : {}), units: [x.unit], sec: cut.sec, scene_no: x.scene_no });
  }
  if (got.length) console.log('收进新的录音：', got.length, got.join(' '));
  if (none.length) console.log('新的长对话还没有录音，先跳过：', none.length, none.join(' '));
  if (bare.size) console.error('新的长对话没有标读音的句子（tools/ruby.py 要重跑）：', bare.size);
  return out;
}
