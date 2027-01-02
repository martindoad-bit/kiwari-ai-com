// 【系统：变形库】把 tools/forms/ 里的稿写成 content/forms.json：动词、形容词，每个词变好的样子，每种形的讲解，放进句子的例句。
// 稿：words.json 有哪些词、哪几种形能给；forms.json 每种形的讲解和规则；lines.json 例句。怎么写看 tools/forms/说明.md，查稿用 tools/forms/check.mjs、check.py。
// 变好的样子不写在稿里，照 forms.json 的规则算；算不出来、两条规则都对得上、规则和样子对不上，就报错。
// 要先有 content/编号.json（tools/build-data.mjs 写的）和 content/vocab.json（tools/build-vocab.mjs 写的）：找现成的录音，认写法一样读音不一样的词。
// 录音：对话里有一字不差的用对话里的，没有的自己配，名字跟词库一个算法。文件还没有，recording 也写上，缺哪些看 --need。
// 用法：node tools/build-forms.mjs [--out 目录] [--need 只列还要配哪些录音：日文、读音、文件名，读音以 kana 为准；word: true 的是单念一个词]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), AUDIO = path.join(ROOT, 'site/audio'), SRC = path.join(ROOT, 'tools/forms');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const BREAK = '\u200b';
/** 句子里挖的空 */
export const GAP = '＿＿';

/** 片假名 → 平假名。kana 一律平假名 */
export const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 带标记的一句拆成 ja、kana、ruby（跟词库一个写法）。标记不对就报错。空留着 */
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
  return { ja: put((p) => p[0]).replaceAll(' ', ''), kana: hira(put((p) => p[1]).replaceAll(' ', '')), ruby: put(([b, r]) => `{${b}|${r}}`).replaceAll(' ', BREAK) };
}
/** 自己配的录音叫什么 */
export const audioOf = (ja) => { const h = crypto.createHash('sha256').update('course/' + ja).digest('hex').slice(0, 16); return `items/${h.slice(0, 2)}/${h}.mp3`; };

/** 一个词尾换一个：ends 和 to 一样多就一个对一个，to 只有一个就都换成它。'' 是直接加在后面 */
export const pairs = (r) => r.ends.map((e, i) => [e, r.to.length > 1 ? r.to[i] : r.to[0]]);
/** 照一条规则变。x 是 {ja, kana}；对不上词尾是 null。汉字的读音在词尾里的（くる → きて），写法上只换假名那一截（来る → 来て） */
export function change(x, r) {
  const hit = pairs(r).filter(([e]) => x.kana.endsWith(e)).sort((a, b) => b[0].length - a[0].length)[0]; if (!hit) return null;
  const [end, to] = hit; let same = 0; while (same < x.ja.length && x.ja.at(-1 - same) === x.kana.at(-1 - same)) same++;
  const under = Math.max(0, end.length - same), tail = to.slice(under);
  return { ja: x.ja.slice(0, x.ja.length - (end.length - under)) + tail, kana: x.kana.slice(0, x.kana.length - end.length) + to, tail };
}
/** 变好的样子带上读音：词干照词的标记，读音变了的（来 く → き）换掉。词尾那一截接在后面，都是假名，不进花括号 */
function withRuby(marked, s) {
  const stem = s.ja.slice(0, s.ja.length - s.tail.length), sound = s.kana.slice(0, s.kana.length - s.tail.length); let out = '', n = 0;
  for (const p of marked.split(/(\{[^{}]+\})/).filter(Boolean)) { const m = /^\{(.+)\|.+\}$/.exec(p), plain = m ? m[1] : p; if (n >= stem.length) break; out += m ? p : plain.slice(0, stem.length - n); n += plain.length; }
  if (out && parse(out).kana !== sound) out = `{${stem}|${sound}}`;
  return out + s.tail;
}
const VOWEL = { a: 'あかがさざただなはばぱまやらわ', i: 'いきぎしじちぢにひびぴみり', u: 'うくぐすずつづぬふぶぷむゆる', e: 'えけげせぜてでねへべぺめれ', o: 'おこごそぞとどのほぼぽもよろ' };
const TYPES = ['一类', '二类', '三类'];
/** 分三类那一页：这条规则管不管这个词。「iる」是る前面的音是 i */
export const sorts = (w, r) => TYPES[w.type - 1] === r.to[0] && r.ends.some((e) => (/^[aiueo]る$/.test(e) ? /る$/.test(w.kana) && VOWEL[e[0]].includes(w.kana.at(-2)) : w.kana.endsWith(e)));

/** 稿和现成的东西。has 问一条录音在不在 */
export function load() {
  return { words: read(path.join(SRC, 'words.json')), forms: read(path.join(SRC, 'forms.json')), lines: read(path.join(SRC, 'lines.json')),
    units: fs.readdirSync(C).filter((f) => /^\d+\.\d+\.json$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((f) => read(path.join(C, f))),
    vocab: Object.values(read(path.join(C, 'vocab.json')).words).map(({ id, ja, kana }) => ({ id, ja, kana })), has: (file) => fs.existsSync(path.join(AUDIO, file)) };
}
/** 对话里现成的录音：一字不差、读音也一样才算 */
function sounds(units) {
  const all = new Map(), key = (s) => s.replace(/。$/, ''), add = (p) => { if (p?.recording && !p.off && !all.has(key(p.ja))) all.set(key(p.ja), { kana: key(hira(p.kana ?? '')), recording: p.recording }); };
  for (const u of units) { for (const c of u.clips) c.lines.forEach(add); for (const a of u.asks) { a.variants.forEach(add); a.replies.forEach(add); } }
  return (ja, kana) => { const x = all.get(key(ja)); return x && x.kana === key(kana) ? x.recording : undefined; };
}

/** 稿 → 成品。对不上的写进 bad */
export function build({ words: src, forms: drafts, lines: say, units, vocab, has }) {
  const bad = [], need = new Map(), sound = sounds(units), words = [], belongs = new Map(), of = { verb: drafts.filter((f) => f.of === 'verb' && f.id !== 'type'), adj: drafts.filter((f) => f.of === 'adj') };
  const err = (who, why) => bad.push(`${who}　${why}`), put = (rule, id) => belongs.set(rule, [...(belongs.get(rule) ?? []), id]);
  // 词，和它变好的样子
  for (const [kind, list] of Object.entries(src)) for (const [id, w] of Object.entries(list)) {
    try {
      const p = parse(w.ja), x = { id, of: kind, type: w.type, ja: p.ja, kana: p.kana, ruby: p.ruby, zh: w.zh, shapes: {} }, known = of[kind].map((f) => f.id);
      if (id.replace(/（.+）$/, '') !== p.ja) throw new Error(`编号跟写法不一样：${p.ja}`);
      for (const f of [...(w.more ?? []), ...(w.no ?? [])]) if (!known.includes(f)) throw new Error(`没有这种形：${f}`);
      /** 动词：基本的五种和ば形都给，再往上的写在 more 里才给。形容词都给。写在 no 里的不给 */
      const given = known.filter((f) => !w.no?.includes(f) && (kind === 'adj' || ['masu', 'te', 'ta', 'nai', 'dic', 'ba'].includes(f) || w.more?.includes(f)));
      for (const f of of[kind].filter((f) => given.includes(f.id))) {
        const from = f.from === 'masu' ? x.shapes.masu : x; if (!from) throw new Error(`${f.name}从ます形变来，可是没给ます形`);
        const fits = f.rules.filter((r) => r.type.includes(w.type)).map((r) => ({ r, got: change(from, r), long: Math.max(-1, ...r.ends.filter((e) => from.kana.endsWith(e)).map((e) => e.length)) })).filter((m) => m.got).sort((a, b) => b.long - a.long);
        if (!fits.length) throw new Error(`${f.name}没有管它的规则`);
        const s = fits[0].got, same = f.rules.filter((r) => change(from, r)?.kana === s.kana);
        if (same.length !== 1) throw new Error(`${f.name}「${s.ja}」两条规则都对得上：${same.map((r) => r.id)}`);
        if (f.id === 'dic' && (s.ja !== p.ja || s.kana !== p.kana)) throw new Error(`从ます形变不回来：${s.ja}（${s.kana}）`);
        x.shapes[f.id] = { ja: s.ja, kana: s.kana, ruby: withRuby(p.ruby, s), tail: s.tail }; put(fits[0].r.id, id);
      }
      if (kind === 'verb') { const r = drafts.find((f) => f.id === 'type').rules.filter((r) => sorts(x, r)); if (r.length !== 1) throw new Error(`分类对不上：${r.map((y) => y.id)}`); put(r[0].id, id); }
      if (words.some((y) => y.id === id)) throw new Error('有两个'); words.push(x);
    } catch (e) { err(id, e.message); }
  }
  // 录音的名字。写法一样读音不一样的（降ります：おります、ふります），名字里带上读音，跟词库的「入れる（はいれる）」一个办法
  const reads = new Map(), note = (x) => reads.set(x.ja, new Set([...(reads.get(x.ja) ?? []), x.kana]));
  for (const x of [...vocab, ...words.flatMap((w) => [w, ...Object.values(w.shapes)])]) note(x);
  const voice = (x, who, word) => {
    const own = vocab.find((v) => v.ja === x.ja && v.kana === x.kana)?.id ?? (word && reads.get(x.ja)?.size > 1 ? `${x.ja}（${x.kana}）` : x.ja), file = audioOf(own), rec = sound(x.ja, x.kana) ?? file;
    if (rec === file && !has(file)) { const old = need.get(file); if (old && old.kana !== x.kana) err(who, `读音跟 ${old.who} 的不一样，录音会撞：${x.ja}`); need.set(file, old ?? { ja: x.ja, kana: x.kana, file, who, ...(word ? { word: true } : {}) }); }
    return rec;
  };
  for (const w of words) { const shapes = w.shapes; delete w.shapes; w.recording = voice(w, w.id, true); w.shapes = {}; for (const [f, s] of Object.entries(shapes)) w.shapes[f] = { ...s, recording: voice(s, `${w.id}/${f}`, true) }; }
  // 例句
  const byId = new Map(words.map((w) => [w.id, w])), order = drafts.map((f) => f.id), seen = new Set();
  const line = (form, l, to) => {
    const w = byId.get(l.word), s = w?.shapes[form];
    if (seen.has(l.id)) throw new Error('编号有两个'); seen.add(l.id);
    if (!s) throw new Error(`${l.word} 没有这一形`); if (!l.zh) throw new Error('没有中文'); if (l.ja.split(GAP).length !== 2) throw new Error('要正好挖一个空');
    for (const f of l.also ?? []) if (f === form || !w.shapes[f]) throw new Error(`also 里的 ${f}，${l.word} 没有`);
    // 样子一模一样的（食べられる：可能、被动），放进去当然也对
    const also = order.filter((f) => f !== form && (l.also?.includes(f) || (w.shapes[f]?.ja === s.ja && w.shapes[f].kana === s.kana)));
    if ((to === 'lines') !== !!l.hint) throw new Error(to === 'lines' ? '没写为什么用这种形（hint）' : '讲解的三句不写 hint');
    const gap = parse(l.ja), full = parse(l.ja.replace(GAP, s.ruby));
    if (to === 'use' && full.ja.split(s.ja).length !== 2) throw new Error(`「${s.ja}」在整句里不是正好一处，页面标不出来`);
    return { id: l.id, form, word: l.word, zh: l.zh, ja: gap.ja, kana: gap.kana, ruby: gap.ruby, full: { ...full, recording: voice(full, l.id) }, ...(to === 'use' ? { mark: s.ja } : { hint: l.hint }), ...(also.length ? { also } : {}) };
  };
  const lines = [], use = {};
  for (const [form, x] of Object.entries(say)) {
    if (!order.includes(form)) { err(form, '没有这种形'); continue; }
    for (const to of ['use', 'lines']) for (const l of x[to]) try { (to === 'use' ? (use[form] ??= []) : lines).push(line(form, l, to)); } catch (e) { err(l.id, e.message); }
  }
  // 讲解。eg：稿里挑的排前面，这条规则管的别的词跟在后面
  const forms = drafts.map((f) => ({ id: f.id, of: f.of, tier: f.tier, name: f.name, zh: f.zh, from: f.from, use: use[f.id] ?? [], rules: f.rules.map((r) => {
    const all = belongs.get(r.id) ?? []; for (const id of r.eg) if (!all.includes(id)) err(r.id, `${id} 不归这一条`);
    if (r.to.length !== 1 && r.to.length !== r.ends.length) err(r.id, 'ends 和 to 对不齐');
    return { id: r.id, ends: r.ends, to: r.to, eg: [...r.eg, ...all.filter((id) => !r.eg.includes(id))], ...(r.note ? { note: r.note } : {}) };
  }), ...(f.note ? { note: f.note } : {}) }));
  return { data: { v: 1, forms, words, lines }, bad, need: [...need.values()] };
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), out = arg.includes('--out') ? path.resolve(arg[arg.indexOf('--out') + 1]) : C, { data, bad, need } = build(load());
  if (bad.length) { console.error(`变形库的稿有错，没写：${bad.length}\n${bad.join('\n')}`); process.exit(1); }
  if (arg.includes('--need')) console.log(JSON.stringify(need, null, 1));
  else {
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'forms.json'), JSON.stringify(data));
    const n = (k) => data.words.filter((w) => w.of === k).length;
    console.log(`变形库　动词 ${n('verb')}　形容词 ${n('adj')}　变好的样子 ${data.words.reduce((s, w) => s + Object.keys(w.shapes).length, 0)}　例句 ${data.lines.length}　还要配录音的 ${need.length} 条`);
  }
}
