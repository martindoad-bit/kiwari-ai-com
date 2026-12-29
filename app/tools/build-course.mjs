// 【系统：话题】把 tools/course/ 里的稿写成 content/ 里的几份：topics.json（聊一个话题）；course.json（目录和 1500 词）、lessons-1…5.json（小节正文）。
// 后两样 V19 拆完页面就不生成了：那之前默认照旧全写，只要话题的加 --topics。
// 稿：words.json 词和分张；lessons/1…5.json 一组一个文件；topics.json 话题。日文带标记 {漢字|かな}，文节之间空半格（换行点，界面上看不见）。怎么写看 tools/course/说明.md。
// 词的读音、中文从词典（tools/words.json）拿，稿里写了的用稿里的。例句写「1.1-01/3」（第几段/第几句，从 0 数）、「5.1-Q1/2」（问法）、「5.1-Q1/r0」（答法），或者自己写一句 {ja, zh}。对话里的中文离开上文就对不上的，写 {at: 编号, zh: 单独看也对得上的中文}：日文、录音还是那一句的。
// 要先有 content/编号.json（tools/build-data.mjs 写的）。正文还空着的小节、话题先跳过，目录里也不列。
// 录音：对话里有一字不差的先用对话里的，没有才用课程自己配的。「听差别」反过来，先用自己配的：两句要是同一个人念，不然听声音就猜得出。话题也反过来，而且对话里有的也列进单子：一个话题从头到尾，对方是一个人，自己是一个人。单子的 who：「dinner」是自己说的，「dinner/them」是对方说的，两个要用不同的声音。
// 用法：node tools/build-course.mjs [--topics 只要话题的，跟 --need 也能一起用] [--all 目录里连没写正文的也列] [--need 只列还要配哪些录音：日文、读音、文件名，配音照这张单子来，读音以 kana 为准。对话里有、「听差别」还要另配的（speak-course.json 的 also）也在里面] [--out 目录]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), AUDIO = path.join(ROOT, 'site/audio');
const read = (p, or) => (or !== undefined && !fs.existsSync(p) ? or : JSON.parse(fs.readFileSync(p, 'utf8')));
const BREAK = '\u200b';

/** 片假名 → 平假名。kana 一律平假名，跟对话里的一样，听写、挑读音像的选项好比 */
export const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 带标记的一句拆成 ja、kana、ruby。标记不对就报错：括号不配对、汉字和数字没标读音、读音里有假名以外的字 */
export function parse(src) {
  const bad = (why) => { throw new Error(`${why}：${src}`); };
  if (typeof src !== 'string' || !src.trim()) bad('没有日文');
  if (src !== src.trim() || src.includes('  ')) bad('多了空格');
  const parts = src.split(/(\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).map((x) => { const m = /^\{([^|]+)\|(.+)\}$/.exec(x); return m ? [m[1], m[2]] : x; });
  for (const p of parts) {
    if (typeof p === 'string') { if (/[{}|]/.test(p)) bad('标记拆不开'); if (/[一-鿿々〆0-9０-９]/.test(p)) bad('有字没标读音'); }
    else { if (!/^[ぁ-ゖァ-ヶー]+$/.test(p[1])) bad('读音不是假名'); if (/\s/.test(p[0])) bad('标记里有空格'); }
  }
  const put = (f) => parts.map((p) => (typeof p === 'string' ? p : f(p))).join('');
  const ruby = put(([b, r]) => `{${b}|${r}}`).replaceAll(' ', BREAK);
  return { ja: put((p) => p[0]).replaceAll(' ', ''), kana: hira(put((p) => p[1]).replaceAll(' ', '')), ...(/[{\u200b]/.test(ruby) ? { ruby } : {}) };
}
/** 词典里的词没有标记：照读音对出来，書く＋かく → {書|か}く。对不上返回 null */
export function align(word, kana) {
  const parts = word.split(/([ぁ-ゖァ-ヶー]+)/).filter(Boolean), kanaOnly = (p) => /^[ぁ-ゖァ-ヶー]+$/.test(p);
  const m = new RegExp('^' + parts.map((p) => (kanaOnly(p) ? `(${hira(p)})` : '(.+?)')).join('') + '$').exec(hira(kana));
  return m && parts.map((p, i) => (kanaOnly(p) ? p : `{${p}|${m[i + 1]}}`)).join('');
}
/** 课程自己配的录音叫什么。同形不同音的词（「入れる（はいれる）」）拿编号算，不然跟「入れる」撞成一个文件 */
export const audioOf = (ja) => { const h = crypto.createHash('sha256').update('course/' + ja).digest('hex').slice(0, 16); return `items/${h.slice(0, 2)}/${h}.mp3`; };
/** 词的写法：「入れる（はいれる）」后面的括号只用来分开同形的词 */
export const formOf = (id) => id.replace(/（.+）$/, '');
export const layerOf = (set) => (set.startsWith('w-') ? 2 : 1);
export const groupOf = (set) => (set.startsWith('w-') ? 0 : Number(set[0]));

/** 稿，和它要用的词典、对话。cast 是录音那边写的：also 对话里有现成的、可是跟「听差别」的另一句不是一个人，要另配的；voices 照对话里那个人的声音配的。has 问一条录音在不在 */
export function load() {
  const src = read(path.join(ROOT, 'tools/course/words.json')), topics = read(path.join(ROOT, 'tools/course/topics.json'), []);
  const lessons = [1, 2, 3, 4, 5].flatMap((g) => read(path.join(ROOT, `tools/course/lessons/${g}.json`), []));
  const dict = { ...read(path.join(ROOT, 'tools/words.json')), ...read(path.join(ROOT, 'tools/words-fix.json'), {}).words };
  const units = fs.readdirSync(C).filter((f) => /^\d+\.\d+\.json$/.test(f)).sort((a, b) => parseFloat(a) - parseFloat(b) || a.localeCompare(b, 'en', { numeric: true })).map((f) => read(path.join(C, f)));
  return { src, lessons, topics, dict, units, says: read(path.join(ROOT, 'tools/says.json')),
    cast: read(path.join(ROOT, 'tools/speak-course.json'), {}), has: (file) => fs.existsSync(path.join(AUDIO, file)) };
}
/** 对话里现成的句子：按编号找，按字找录音 */
export function lines(units) {
  const at = new Map(), sound = new Map(), key = (ja) => ja.replace(/。$/, '');
  const add = (p) => { if (p?.recording && !sound.has(key(p.ja))) sound.set(key(p.ja), { kana: hira(p.kana ?? '').replace(/。$/, ''), recording: p.recording }); };
  for (const u of units) {
    for (const c of u.clips) c.lines.forEach((l, i) => { at.set(`${c.id}/${i}`, { ...l, clip: c.id, line: i, use: c.use, lv: c.lv }); add(l); });
    for (const a of u.asks) { a.variants.forEach((v, i) => { if (!v.off) { at.set(`${a.id}/${i}`, v); add(v); } }); a.replies.forEach((r, i) => { if (!r.off) { at.set(`${a.id}/r${i}`, r); add(r); } }); }
  }
  return { at, sound: (ja, kana) => { const x = sound.get(key(ja)); return x && x.kana === kana.replace(/。$/, '') ? x.recording : undefined; } };
}
/** 例句用的是对话里的哪一句；自己写的没有 */
export const refOf = (ex) => (typeof ex === 'string' ? ex : ex?.at);
/** 一个词的读音、中文：稿里写了用稿里的，没写用词典的 */
export function wordOf(id, src, dict) {
  const own = src.words[id] ?? {}, d = dict[id] ?? {};
  const ja = own.ja ?? (d.read ? align(formOf(id), d.read) : null), zh = own.zh ?? d.zh, note = own.note ?? d.note;
  return { ja, zh, ...(note ? { note } : {}), ex: own.ex, dict: Boolean(dict[id]) };
}

export function build({ src, lessons, topics, dict, units, says, cast, has }, all = false) {
  const { at, sound } = lines(units), bad = [], need = new Map(), also = new Set((cast.also ?? []).map((x) => x.ja));
  /** first：先用自己配的，'hear' 听差别、'talk' 话题 */
  const sayOf = (x, who, id = '', first = '') => {
    try {
      const p = parse(x.ja), own = audioOf(id.includes('（') ? id : p.ja), mine = has(own) ? own : undefined, talk = sound(p.ja, p.kana), rec = first ? mine ?? talk : talk ?? mine;
      if (!x.zh) throw new Error('没有中文：' + x.ja);
      if (!rec || (!mine && (first === 'talk' || (first === 'hear' && also.has(p.ja))))) { const same = need.get(own); if (same && same.kana !== p.kana) throw new Error(`读音跟 ${same.who} 的不一样，录音会撞：${p.ja}`); need.set(own, same ?? { ja: p.ja, kana: p.kana, file: own, who }); }
      return { ja: p.ja, zh: x.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), ...(rec ? { recording: rec } : {}) };
    } catch (e) { bad.push(`${who} ${e.message}`); return { ja: String(x?.ja), zh: x?.zh ?? '', kana: '' }; }
  };
  const words = {}, sets = src.sets.map((s) => ({ id: s.id, layer: layerOf(s.id), g: groupOf(s.id), name: s.name, words: s.words }));
  for (const s of sets) for (const id of s.words) {
    const w = wordOf(id, src, dict);
    if (!w.ja || !w.zh) { bad.push(`${id} 没有读音或中文`); continue; }
    let ex;
    const ref = refOf(w.ex); if (ref) {
      const l = at.get(ref); if (!l) { bad.push(`${id} 例句没有这一句 ${ref}`); continue; }
      ex = { ja: l.ja, zh: w.ex.zh ?? l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), ...(l.recording ? { recording: l.recording } : {}), ...(l.clip ? { clip: l.clip, line: l.line } : {}) };
    } else if (w.ex) ex = sayOf(w.ex, `${id} 的例句`); else { bad.push(`${id} 没有例句`); continue; }
    words[id] = { id, ...sayOf(w, id, id), layer: s.layer, g: s.g, set: s.id, ...(s.layer === 2 || s.g === 3 ? { ear: true } : {}), ...(w.note ? { note: w.note } : {}), ex };
  }
  const clips = new Map(lessons.map((l) => [l.id, clipFor(l, units, says)])), withClip = (id) => (clips.get(id) ? { clip: clips.get(id) } : {});
  const written = lessons.filter((l) => l.hear?.length), bodies = [1, 2, 3, 4, 5].map((g) => written.filter((l) => l.id[0] === String(g)).map((l) => ({
    id: l.id, g, title: l.title, point: l.point, words: l.words,
    hear: l.hear.map((h) => ({ say: sayOf(h.say, l.id, '', 'hear'), opts: h.opts, ok: h.ok, vs: sayOf(h.vs, l.id, '', 'hear') })), note: l.note, ex: l.ex.map((x) => sayOf(x, l.id)), say: l.say.map((x) => sayOf(x, l.id)), ...withClip(l.id),
  })));
  const talk = topics.filter((t) => t.turns?.length).map((t) => {
    const me = (x) => sayOf(x, t.id, '', 'talk'), turns = t.turns.map((r) => ({ them: sayOf(r.them, `${t.id}/them`, '', 'talk'), tip: r.tip, me: me(r.me), alt: r.alt.map(me) }));
    // asks、model：老的「连说三句」还在用，V19 拆完页面就删
    return { id: t.id, title: t.title, lv: t.lv, turns, swaps: (t.swaps ?? []).map((s) => ({ at: s.at, from: s.from, to: s.to.map((x) => sayOf(x, t.id)) })), whole: t.whole.map(me), ...(t.back ? { back: me(t.back) } : {}), asks: turns.map((r) => r.tip), model: turns.map((r) => r.me) };
  });
  const head = { sets, lessons: (all ? lessons : written).map((l) => ({ id: l.id, g: Number(l.id[0]), title: l.title, point: l.point, words: l.words, ...withClip(l.id) })), topics: (all ? topics : talk).map((t) => ({ id: t.id, title: t.title })) };
  return { course: { head, words }, bodies, topics: talk, bad, need: [...need.values()] };
}
/** 只留话题：词、小节都不看，也不查它们的错 */
export const justTopics = (data) => ({ ...data, src: { sets: [], words: {} }, lessons: [] });
/** 学完去听哪一段：稿里写了 clip 就用它；没写，挑这一节的词出现得最多的。难一档、上班见客户的各让一步；还一样多，挑用到这一节说法的、短的。只碰上一个词的不给。
 *  出急事的（报警、救护车、漏煤气）不拿来当练习；第 ④⑤ 组聊的是自己，只在买东西、吃饭、聊天、坐车、聚餐里挑 */
export function clipFor(l, units, says = []) {
  if (l.clip !== undefined) return l.clip || undefined;
  const mine = says.filter((s) => l.says?.includes(s.id)).map((s) => s.re), re = mine.length ? new RegExp(mine.join('|'), 'u') : null; let best = null;
  for (const u of units) for (const c of u.clips) {
    if (c.use === 'exam' || /^(8\.|6\.10$)/.test(u.id) || (/^[45]/.test(l.id) && !/^[12349]\./.test(u.id))) continue;
    const has = new Set(c.lines.flatMap((x) => (x.w ?? []).map((t) => t[2])).filter((w) => l.words.includes(w))).size; if (has < 2) continue;
    const score = has - (c.lv - 1) - (/^(7|13|14)\./.test(u.id) ? 1 : 0) + (re && c.lines.some((x) => re.test(x.ja)) ? 0.5 : 0) - c.lines.length / 100;
    if (!best || score > best.score) best = { id: c.id, score };
  }
  return best?.id;
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), only = arg.includes('--topics'), out = arg.includes('--out') ? path.resolve(arg[arg.indexOf('--out') + 1]) : C, r = build(only ? justTopics(load()) : load(), arg.includes('--all'));
  if (arg.includes('--need')) console.log(JSON.stringify(r.need, null, 1));
  else {
    fs.mkdirSync(out, { recursive: true });
    for (const [n, x] of [...(only ? [] : [['course', r.course], ...r.bodies.map((b, i) => [`lessons-${i + 1}`, b])]), ['topics', r.topics]]) fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(x));
    console.log(`${only ? '' : `课程　词 ${Object.keys(r.course.words).length}　小节 ${r.bodies.flat().length}　`}话题 ${r.topics.length}　还要配录音的 ${r.need.length} 句`);
  }
  if (r.bad.length) { console.error('稿有错：', r.bad.length, r.bad.slice(0, 20)); process.exitCode = 1; }
}
