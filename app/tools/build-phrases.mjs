// 【系统：句库】把 tools/phrases/ 里的稿写成 content/phrases.json：200 句，分组，场合，错的意思，挖空，拆块，该怎么回。
// 稿一组一个文件（01.json…21.json），怎么写看 tools/phrases/说明.md，查错用 tools/phrases/check.mjs。
// 日文、读音、录音不在稿里：稿只写 at（「1.1-Q1/0」问法、「1.1-Q1/r0」答法、「1.4-say/0」你要怎么说、「1.1-01/3」对话里的第几句，都从 0 数），照原句搬过来，一个字不改。
// 要先有 content/编号.json（tools/build-data.mjs 写的）。用法：node tools/build-phrases.mjs [--out 目录]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), SRC = path.join(ROOT, 'tools/phrases');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const BREAK = '\u200b';

/** 片假名 → 平假名：读音好比 */
export const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const cut = (marked) => marked.split(/(\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).map((x) => { const m = /^\{([^|]+)\|(.+)\}$/.exec(x); return m ? { ja: m[1], kana: m[2], marked: x } : { ja: x, kana: x, marked: x }; });
/** 稿里错的选项带标记写「{箸|はし}」：拆成日文和读音。汉字、数字没标读音就报错 */
export function parse(marked) {
  const parts = cut(marked);
  for (const p of parts) if (p.ja === p.kana ? /[{}|一-鿿々0-9０-９]/.test(p.ja) : !/^[ぁ-ゖァ-ヶー]+$/.test(p.kana)) throw new Error(`读音没标好：${marked}`);
  return { ja: parts.map((p) => p.ja).join(''), kana: hira(parts.map((p) => p.kana).join('')), marked };
}
/** 从原句里取出一截，带着读音。切在一个标记的中间（{左側|ひだりがわ} 只要「左」）就报错 */
export function slice(line, piece) {
  const at = line.ja.indexOf(piece), end = at + piece.length;
  if (at < 0 || line.ja.indexOf(piece, at + 1) >= 0) throw new Error(`「${piece}」在原句里要正好出现一次：${line.ja}`);
  let i = 0, marked = '', kana = '';
  for (const p of cut((line.ruby ?? line.ja).replaceAll(BREAK, ''))) {
    const from = Math.max(at, i), to = Math.min(end, i + p.ja.length);
    if (from < to) {
      if (p.marked === p.ja) { marked += p.ja.slice(from - i, to - i); kana += p.ja.slice(from - i, to - i); }
      else if (to - from === p.ja.length) { marked += p.marked; kana += p.kana; }
      else throw new Error(`「${piece}」切在读音中间：${p.marked}`);
    }
    i += p.ja.length;
  }
  return { ja: piece, kana: hira(kana), marked };
}

/** 全部现成的句子：编号 → 那一句，加上在哪件事里、谁说的、是不是自测用的 */
export function lines(units) {
  const at = new Map();
  for (const u of units) {
    u.say.forEach((l, i) => at.set(`${u.id}-say/${i}`, { ...l, place: u.id, me: true }));
    for (const a of u.asks) { a.variants.forEach((l, i) => at.set(`${a.id}/${i}`, { ...l, place: u.id, me: false })); a.replies.forEach((l, i) => at.set(`${a.id}/r${i}`, { ...l, place: u.id, me: true })); }
    for (const c of u.clips) c.lines.forEach((l, i) => at.set(`${c.id}/${i}`, { ...l, place: u.id, me: l.isMe, exam: c.use === 'exam' }));
  }
  return at;
}
export function load() {
  const groups = fs.readdirSync(SRC).filter((f) => /^\d\d\.json$/.test(f)).sort().map((f) => read(path.join(SRC, f)));
  const units = fs.readdirSync(C).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read(path.join(C, f)));
  return { groups, at: lines(units), has: (file) => fs.existsSync(path.join(ROOT, 'site/audio', file)) };
}

/** 回答写编号；原来的中文带着括号说明、离开那段对话就对不上的，写 {at: 编号, zh: 单独看也对的中文} */
export const refOf = (x) => (typeof x === 'string' ? x : x.at);
const say = (l, zh) => ({ ja: l.ja, ...(l.ruby ? { ruby: l.ruby } : {}), kana: l.kana, zh, ...(l.recording ? { recording: l.recording } : {}) });
/** 稿 → 成品。对不上的句子跳过，写进 bad */
export function build({ groups, at }) {
  const bad = [], out = {};
  for (const x of groups.flatMap((g) => g.lines)) {
    try {
      const l = at.get(x.at); if (!l) throw new Error(`没有这一句：${x.at}`);
      const reply = (x) => { const ref = refOf(x), r = at.get(ref); if (!r) throw new Error(`没有这一句：${ref}`); return say(r, x.zh ?? r.zh); };
      const opts = [slice(l, x.gap[0]), ...x.gap.slice(1).map(parse)];
      out[`s:${x.id}`] = {
        id: `s:${x.id}`, side: x.side, place: l.place, where: x.where, ...say(l, x.zh), not: x.not,
        gap: { ja: x.gap[0], opts: opts.map((o) => o.ja), ruby: opts.map((o) => o.marked) }, blocks: x.blocks.split('|'),
        ...(x.back ? { back: { ok: reply(x.back.ok), ng: x.back.ng.map(reply) } } : {}),
      };
    } catch (e) { bad.push(`${x.id}　${e.message}`); }
  }
  return { data: { groups: groups.map((g) => ({ id: g.id, name: g.name, lines: g.lines.map((x) => `s:${x.id}`).filter((id) => out[id]) })), lines: out }, bad };
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const i = process.argv.indexOf('--out'), dir = i > 0 ? path.resolve(process.argv[i + 1]) : C, { data, bad } = build(load());
  if (bad.length) { console.error(`句库的稿有错，没写：${bad.length}\n${bad.join('\n')}`); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'phrases.json'), JSON.stringify(data));
  console.log(`句库　${data.groups.length} 组　${Object.keys(data.lines).length} 句`);
}
