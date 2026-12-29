// 【系统：词库】把 tools/vocab/ 里的稿写成 content/vocab.json：2000 个词，分成一本一本。
// 稿：books.json 分本、分张、先后；words.json 每个词的写法、中文、说明、例句。怎么写看 tools/vocab/说明.md，查稿用 tools/vocab/check.mjs。
// 日文带标记 {漢字|かな}，文节之间空半格（换行点，界面上看不见）。例句写「1.1-01/3」（第几段/第几句，从 0 数）、「5.1-Q1/2」（问法）、「5.1-Q1/r0」（答法），
// 中文离开上文就对不上的写 {at: 编号, zh: 单独看也对得上的中文}；对话里没有合适的，自己写 {ja, zh}。
// 要先有 content/编号.json（tools/build-data.mjs 写的）。
// 录音：对话里有一字不差的用对话里的，没有才用自己配的。名字跟原来课程里的算法一样，1500 个词配过的还用得上。
// 用法：node tools/build-vocab.mjs [--out 目录] [--need 只列还要配哪些录音：日文、读音、文件名，读音以 kana 为准；word: true 的是单念一个词]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), AUDIO = path.join(ROOT, 'site/audio');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const BREAK = '\u200b';

/** 片假名 → 平假名。kana 一律平假名，跟对话里的一样 */
export const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 带标记的一句拆成 ja、kana、ruby。标记不对就报错 */
export function parse(src) {
  const bad = (why) => { throw new Error(`${why}：${src}`); };
  if (typeof src !== 'string' || !src.trim()) bad('没有日文');
  if (src !== src.trim() || src.includes('  ')) bad('多了空格');
  const parts = src.split(/(\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).map((x) => { const m = /^\{([^|]+)\|(.+)\}$/.exec(x); return m ? [m[1], m[2]] : x; });
  for (const p of parts) {
    if (typeof p === 'string') { if (/[{}|]/.test(p)) bad('标记拆不开'); if (/[一-鿿々〆0-9０-９A-Za-z]/.test(p)) bad('有字没标读音'); }
    else { if (!/^[ぁ-ゖァ-ヶー]+$/.test(p[1])) bad('读音不是假名'); if (/\s/.test(p[0])) bad('标记里有空格'); }
  }
  const put = (f) => parts.map((p) => (typeof p === 'string' ? p : f(p))).join('');
  const ruby = put(([b, r]) => `{${b}|${r}}`).replaceAll(' ', BREAK);
  return { ja: put((p) => p[0]).replaceAll(' ', ''), kana: hira(put((p) => p[1]).replaceAll(' ', '')), ...(/[{\u200b]/.test(ruby) ? { ruby } : {}) };
}
/** 自己配的录音叫什么。同形不同音的词（「入れる（はいれる）」）拿编号算，不然跟「入れる」撞成一个文件 */
export const audioOf = (ja) => { const h = crypto.createHash('sha256').update('course/' + ja).digest('hex').slice(0, 16); return `items/${h.slice(0, 2)}/${h}.mp3`; };
/** 编号后面的括号只用来分开写法一样的词 */
export const formOf = (id) => id.replace(/（.+）$/, '');
/** 例句用的是对话里的哪一句；自己写的没有 */
export const refOf = (ex) => (typeof ex === 'string' ? ex : ex?.at);

/** 稿和对话。has 问一条录音在不在 */
export function load() {
  const order = (a, b) => a.localeCompare(b, 'en', { numeric: true });
  return { books: read(path.join(ROOT, 'tools/vocab/books.json')), words: read(path.join(ROOT, 'tools/vocab/words.json')),
    units: fs.readdirSync(C).filter((f) => /^\d+\.\d+\.json$/.test(f)).sort(order).map((f) => read(path.join(C, f))),
    has: (file) => fs.existsSync(path.join(AUDIO, file)) };
}
/** 对话里现成的句子：按编号找，按字找录音 */
export function lines(units) {
  const at = new Map(), sound = new Map(), key = (ja) => ja.replace(/。$/, '');
  const add = (p) => { if (p?.recording && !sound.has(key(p.ja))) sound.set(key(p.ja), { kana: hira(p.kana ?? '').replace(/。$/, ''), recording: p.recording }); };
  for (const u of units) {
    for (const c of u.clips) c.lines.forEach((l, i) => { at.set(`${c.id}/${i}`, { ...l, clip: c.id, line: i, use: c.use }); add(l); });
    for (const a of u.asks) { a.variants.forEach((v, i) => { if (!v.off) { at.set(`${a.id}/${i}`, v); add(v); } }); a.replies.forEach((r, i) => { if (!r.off) { at.set(`${a.id}/r${i}`, r); add(r); } }); }
  }
  return { at, sound: (ja, kana) => { const x = sound.get(key(ja)); return x && x.kana === kana.replace(/。$/, '') ? x.recording : undefined; } };
}

export function build({ books, words: src, units, has }) {
  const { at, sound } = lines(units), bad = [], need = new Map(), words = {};
  const sayOf = (x, who, word) => {
    const p = parse(x.ja), own = audioOf(word?.includes('（') ? word : p.ja), rec = sound(p.ja, p.kana) ?? (has(own) ? own : undefined);
    if (!x.zh) throw new Error('没有中文：' + x.ja);
    if (!rec) { const same = need.get(own); if (same && same.kana !== p.kana) throw new Error(`读音跟 ${same.who} 的不一样，录音会撞：${p.ja}`); need.set(own, same ?? { ja: p.ja, kana: p.kana, file: own, who, ...(word ? { word: true } : {}) }); }
    return { ja: p.ja, zh: x.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), ...(rec ? { recording: rec } : {}) };
  };
  const exOf = (ex, who) => {
    if (!ex) throw new Error('没有例句');
    const ref = refOf(ex); if (!ref) return sayOf(ex, who);
    const l = at.get(ref); if (!l) throw new Error(`例句没有这一句 ${ref}`);
    return { ja: l.ja, zh: ex.zh ?? l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), ...(l.recording ? { recording: l.recording } : {}), ...(l.clip ? { clip: l.clip, line: l.line } : {}) };
  };
  for (const b of books) for (const s of b.sets) for (const id of s.words) {
    const w = src[id]; if (!w) { bad.push(`${id} 分了张，词表里没有`); continue; }
    if (words[id]) { bad.push(`${id} 分了两次：${words[id].book}、${b.id}`); continue; }
    try { words[id] = { id, ...sayOf(w, id, id), ...(w.note ? { note: w.note } : {}), book: b.id, ex: exOf(w.ex, `${id} 的例句`) }; } catch (e) { bad.push(`${id} ${e.message}`); }
  }
  return { vocab: { books, words }, bad, need: [...need.values()] };
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), out = arg.includes('--out') ? path.resolve(arg[arg.indexOf('--out') + 1]) : C, r = build(load());
  if (arg.includes('--need')) console.log(JSON.stringify(r.need, null, 1));
  else {
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'vocab.json'), JSON.stringify(r.vocab));
    console.log(`词库　词 ${Object.keys(r.vocab.words).length}　分 ${r.vocab.books.length} 本 ${r.vocab.books.reduce((n, b) => n + b.sets.length, 0)} 张　还要配录音的 ${r.need.length} 条`);
  }
  if (r.bad.length) { console.error('词库的稿有错：', r.bad.length, r.bad.slice(0, 20)); process.exitCode = 1; }
}
