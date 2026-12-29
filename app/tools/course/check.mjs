// 【系统：话题】查 tools/course/ 的稿：话题，和不再生成的小节、1500 词。错的退 1；提醒只列出来，人来看。
// 用法：node tools/course/check.mjs [--topics 只查话题] [1-03 只看这一节的提醒，也可以写 1 看一组] [--taught 到这一节为止教过的说法和词] [--dict 词典里还没有的词] [--same 同音的词]
import fs from 'node:fs';
import { audioOf, build, formOf, groupOf, hira, layerOf, load, parse, refOf, wordOf } from '../build-course.mjs';

/** 小节里一句最多几个字（标点不算）：越往后越长 */
const LONGEST = { 1: 18, 2: 20, 3: 28, 4: 22, 5: 24 };
const size = (ja) => ja.replace(/[、。？！「」…\s]/g, '').length;
const blocks = (marked) => [...marked.matchAll(/\{([^|]+)\|[^}]+\}/g)].map((m) => m[1]);
const kata = (ja) => ja.match(/[ァ-ヶー]{2,}/g) ?? [];
/** 数字、时间、日期、量词不用先教（另有专项题）；人名只用 ワン */
const FREE = /^[0-9０-９一二三四五六七八九十百千万]+[時分円人個枚本杯階回日月年番線名度歳]*[間半目]?$|^[月火水木金土日]曜日?$/;
/** 句子里有没有这个词：写法、去掉词尾的写法、汉字，有一样就算 */
export function hasWord(ja, id) {
  const f = formOf(id), s = hira(ja), h = hira(f), kanji = f.match(/[一-鿿々]+/g);
  if (f === 'する') return /[しす]/.test(ja); if (f === '来る') return /来/.test(ja);
  if (/^[ぁ-ん][うくすつぬむるぐぶ]$/.test(f)) return new RegExp(`${f[0]}[${'うわいえおっ くかきけこい すさしせそ つたちてとっ ぬなにねのん むまみめもん るらりれろっ ぐがぎげごい ぶばびべぼん'.split(' ').find((x) => x[0] === f[1])}]`).test(s); // なる → なりました
  return s.includes(h) || (kanji ? kanji.every((k) => ja.includes(k)) : h.length > 2 && /[うくすつぬむるぐぶい]$/.test(h) && s.includes(h.slice(0, -1)));
}

/** 「听差别」的两句是不是一个人念的，只看录音从哪来，听不了声音。返回哪里不放心；两句没配齐的不管（--need 会列）。
 *  also 写了要另配、还在用对话里的：没配好。两句都是对话里的：谁念的没人对过。一句另配、一句对话里的：录音那边（speak-course.json）要写过照谁的声音配。两句都另配：写的声音要一样。
 *  跟 speak.py 一样：连在一起比的几句算一伙，voices 写了其中一句，一伙都用它 */
export function voicesOf(lessons, { voices = {}, also = [] }) {
  const up = new Map(), top = (x) => { while (up.has(x)) x = up.get(x); return x; }, ja = (x) => x.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1').replaceAll(' ', '');
  for (const h of lessons.flatMap((l) => l.hear ?? [])) { const a = top(ja(h.say.ja)), b = top(ja(h.vs.ja)); if (a !== b) up.set(a, b); }
  const extra = new Map(also.map((x) => [x.ja, x.voice])), group = new Map(Object.entries(voices).map(([k, v]) => [top(k), v.voice])), who = (x) => extra.get(x) ?? group.get(top(x));
  return ({ say, vs }) => {
    if (!say.recording || !vs.recording) return;
    const own = [say, vs].filter((x) => x.recording === audioOf(x.ja)), pair = `${say.ja}／${vs.ja}`;
    const wait = [say, vs].find((x) => !own.includes(x) && extra.has(x.ja)); if (wait) return `听差别的两句不是一个人念的，「${wait.ja}」要另配，还没配：${pair}`;
    if (!own.length) return `听差别的两句都是对话里的录音，没对过是不是一个人念的：${pair}`;
    if (own.length === 1) return who(own[0].ja) ? undefined : `听差别的两句，一句另配、一句是对话里的，没写照谁的声音配：${pair}`;
    return who(say.ja) === who(vs.ja) ? undefined : `听差别的两句，另配的声音不一样（${who(say.ja) ?? '没写'}／${who(vs.ja) ?? '没写'}）：${pair}`;
  };
}

/** 话题一句最多几个字（标点不算），照难度：对方问的、他答的、连起来那段里的一句 */
const TOPIC_LONGEST = { 1: [20, 19, 22], 2: [26, 22, 30], 3: [28, 24, 32] };
/** 连起来那段里，一句开头的接头 */
const LINK = /^(それで|でも|だから|それから|それに|そのあと|じゃあ|あと|ただ|実は)、/;
/** 不碰的：工作、家人、钱、签证、住哪 */
const OFF = /仕事|会社|職場|残業|給料|年収|家賃|お金|家族|両親|お父さん|お母さん|父|母|(?<!丈)夫|妻|奥さん|主人|子ども|子供|結婚|ビザ|在留|住んで|どこに住|いくら/;
/** 一句完整的话的尾巴：です、ます，和跟不太熟的人也说得的那几样 */
const POLITE = /(です|ます|ました|ません|でした|でしょう|ましょう|ください|ございます)(か|ね|よ|よね|けど)?$/;
/** 查话题。问和答接不接得上，机器看不出来，要人从头到尾读 */
export function checkTopics(topics) {
  const bad = [], warn = [], err = (at, why) => bad.push(`${at}　${why}`), tip = (at, why) => warn.push(`${at}　${why}`), ids = new Set(), titles = new Set(), said = new Map(); let last = 1;
  for (const t of topics) {
    if (!/^[a-z]+(-[a-z]+)*$/.test(t.id ?? '') || ids.has(t.id)) err(t.id, '编号要是小写英文，不重'); ids.add(t.id);
    if (!t.title || [...t.title].length > 14 || titles.has(t.title)) err(t.id, `名字要有，14 个字以内，不重：${t.title}`); titles.add(t.title);
    if (![1, 2, 3].includes(t.lv)) err(t.id, `难度要是 1、2、3：${t.lv}`); if (t.lv < last) err(t.id, `要由易到难排：${t.lv} 排在 ${last} 后面`); last = t.lv;
    const turns = t.turns ?? [], whole = t.whole ?? [], max = TOPIC_LONGEST[t.lv] ?? TOPIC_LONGEST[3];
    if (turns.length < 2 || turns.length > 5) err(t.id, `有 ${turns.length} 轮，要 2 到 5 轮`); if (whole.length < 3 || whole.length > 5) err(t.id, `连起来那段有 ${whole.length} 句，要 3 到 5 句`);
    /** role：them 对方说的，me 他说的 */
    const line = (x, role, long, where) => {
      let p; try { p = parse(x?.ja); } catch (e) { err(t.id, `${where} ${e.message}`); return ''; }
      if (/[、。？]\S/.test(x.ja)) err(t.id, `${where} 标点后面要空半格：${x.ja}`);
      if (size(p.ja) > long) err(t.id, `${where} 太长（${size(p.ja)} 个字，这一档最多 ${long}）：${p.ja}`);
      if (!x.zh) err(t.id, `${where} 没有中文：${p.ja}`); else { if (/我/.test(x.zh)) err(t.id, `${where} 中文里不写「我」：${x.zh}`); if (/[ぁ-ゖァ-ヶ]/.test(x.zh)) err(t.id, `${where} 中文里有假名：${x.zh}`); }
      if (/あなた|さん(は|が|も|の|、|？)/.test(p.ja)) err(t.id, `${where} 不带称呼：${p.ja}`); if (OFF.test(p.ja)) err(t.id, `${where} 说到了不碰的事：${p.ja}`);
      for (const s of p.ja.split(/[。？]/).filter(Boolean)) if (!POLITE.test(s) && !/^(はい|いえ|いいえ)$/.test(s)) err(t.id, `${where} 不是です、ます：${s}`);
      const key = `${t.id}/${role}`, was = said.get(p.ja); if (was && was !== key) (was.split('/')[0] === t.id ? err : tip)(t.id, `跟 ${was} 是同一句，录音只有一条，声音会串：${p.ja}`); said.set(p.ja, was ?? key);
      return p.ja;
    };
    const mine = [];
    for (const [i, r] of turns.entries()) {
      const n = `第 ${i + 1} 轮`, them = line(r.them, 'them', max[0], `${n}对方`), me = line(r.me, 'me', max[1], `${n}示范`), alt = (r.alt ?? []).map((x) => line(x, 'me', max[1], `${n}别的答法`)); mine.push(me);
      if (them && !/？$/.test(them)) err(t.id, `${n}对方要用问话收尾：${them}`);
      if (!r.tip || [...r.tip].length > 14 || /[我ぁ-ゖァ-ヶ]/.test(r.tip)) err(t.id, `${n}的提示要有，14 个字以内，不写「我」，不露日文：${r.tip}`); else if (r.tip.replace(/。$/, '') === r.me?.zh.replace(/。$/, '')) err(t.id, `${n}的提示就是示范的中文，等于给了答案：${r.tip}`);
      if (alt.length < 1 || alt.length > 2) err(t.id, `${n}别的答法 ${alt.length} 种，要一两种`); if (new Set([me, ...alt]).size !== alt.length + 1) err(t.id, `${n}的几种答法有一样的`);
    }
    const all = whole.map((x) => line(x, 'me', max[2], '连起来')).filter(Boolean);
    if (!all.some((x) => LINK.test(x))) err(t.id, '连起来那段没有「それで」「でも」这样的接头'); if (LINK.test(all[0] ?? '')) err(t.id, `连起来那段一开头就是接头：${all[0]}`); if (all.length && all.every((x) => mine.includes(x))) err(t.id, '连起来那段跟几轮的答案一字不差，等于没连');
    const spots = new Set();
    for (const s of t.swaps ?? []) {
      if (spots.has(s.at)) err(t.id, `第 ${s.at + 1} 轮有两处能换，只认得一处`); spots.add(s.at); if (!mine[s.at]?.includes(s.from)) err(t.id, `第 ${s.at + 1} 轮的示范里没有「${s.from}」`); if (!s.to.length) err(t.id, `「${s.from}」没有能换的`);
      for (const x of s.to) { let p; try { p = parse(x.ja); } catch (e) { err(t.id, `能换的词 ${e.message}`); continue; } if (p.ja === s.from) err(t.id, `「${s.from}」换成了它自己`); if (!x.zh || /我/.test(x.zh)) err(t.id, `能换的词中文不对：${p.ja}`); if (OFF.test(p.ja)) err(t.id, `能换的词说到了不碰的事：${p.ja}`); }
    }
    if (t.back) { const b = line(t.back, 'me', max[0], '反问'); if (b && !/？$/.test(b)) err(t.id, `反问要是一句问话：${b}`); }
  }
  return { bad, warn };
}

export function check(data) {
  const { src, lessons, topics, dict, says } = data, bad = [], warn = [], err = (at, why) => bad.push(`${at}　${why}`), tip = (at, why) => warn.push(`${at}　${why}`);
  // 分张
  const want = [...[1, 2, 3, 4, 5].flatMap((g) => [1, 2, 3, 4].map((n) => `${g}-${n}`)), ...Array.from({ length: 40 }, (_, i) => `w-${i + 1}`)];
  if (src.sets.map((s) => s.id).join() !== want.join()) err('分张', '要正好是 1-1…5-4、w-1…w-40，按顺序');
  const where = new Map();
  for (const s of src.sets) {
    if (s.words.length !== 25) err(s.id, `有 ${s.words.length} 个词，要 25 个`); if (!s.name) err(s.id, '没有名字');
    for (const w of s.words) { if (where.has(w)) err(w, `${where.get(w)} 和 ${s.id} 都有`); where.set(w, s.id); if (!src.words[w]) err(w, '词表里没有这一条'); }
  }
  for (const w of Object.keys(src.words)) if (!where.has(w)) err(w, '没分到哪一张');
  // 词：读音、中文、例句
  const { at, bad: broken, bodies } = (() => { const b = build(data, true); return { at: b.course.words, bad: b.bad, bodies: b.bodies.flat() }; })(); for (const x of broken) err('稿', x);
  const sound = new Map(), lines = new Map(data.units.flatMap((u) => u.clips.flatMap((c) => c.lines.map((l, i) => [`${c.id}/${i}`, l])))), exam = new Set(data.units.flatMap((u) => u.clips.filter((c) => c.use === 'exam').map((c) => c.id)));
  for (const [id, w] of Object.entries(at)) {
    if (!/^[ぁ-ゖー、。！？]+$/.test(w.kana)) err(id, `读音不是一个：${w.kana}`);
    if (!hasWord(w.ex.ja, id) && !lines.get(refOf(src.words[id].ex))?.w?.some((t) => t[2] === id)) err(id, `例句里没有它：${w.ex.ja}`);
    if (exam.has(w.ex.clip)) err(id, `例句是自测用的对话里的，会漏题：${refOf(src.words[id].ex)}`);
    if (size(w.ex.ja) > 40) err(id, `例句太长：${w.ex.ja}`); else if (w.layer === 1 && size(w.ex.ja) > 26) tip(id, `例句长：${w.ex.ja}`);
    const k = w.kana; sound.set(k, [...(sound.get(k) ?? []), id]);
  }
  // 小节
  const known = new Map(), order = [1, 2, 3, 4, 5].flatMap((g) => lessons.filter((l) => l.id.startsWith(`${g}-`)).map((_, i) => `${g}-${String(i + 1).padStart(2, '0')}`)), taught = [];
  if (lessons.map((l) => l.id).join() !== order.join()) err('小节', '编号要一组一组从 01 接着往下数，不跳、不重');
  const kanjiOf = (id) => { const w = wordOf(id, src, dict); return w.ja ? [...blocks(w.ja), ...kata(formOf(id))] : []; };
  /** 教过的字块自己、它的一截，或者几块拼起来的（中国＋人）。只有一个字的，要一字不差：教了「大丈夫」不算教了「大きい」 */
  const joined = (b) => taught.some((t) => t === b || (b.length > 1 && t.includes(b))) || [...b].some((_, i) => i > 0 && taught.includes(b.slice(0, i)) && joined(b.slice(i)));
  const apart = voicesOf(lessons, data.cast), used = new Map(), re = (ids) => says.filter((s) => ids.includes(s.id)).map((s) => [s.ja, new RegExp(s.re, 'u')]);
  for (const [n, l] of lessons.entries()) {
    const g = Number(l.id[0]);
    for (const w of l.words) { if (known.has(w)) err(l.id, `${w} 在 ${known.get(w)} 教过了`); known.set(w, l.id); taught.push(...kanjiOf(w)); if (!where.has(w) || groupOf(where.get(w)) !== g || layerOf(where.get(w)) !== 1) err(l.id, `${w} 不在这一组`); }
    if (l.words.length < 3 || l.words.length > 7) err(l.id, `有 ${l.words.length} 个词，要 3–7 个`);
    if (!l.title || [...l.title].length > 14) err(l.id, `标题要有，14 个字以内：${l.title}`); if (/我/.test(l.title)) err(l.id, '标题里不写「我」'); if (!l.point) err(l.id, '没有 point');
    for (const s of l.says ?? []) if (!says.some((x) => x.id === s)) err(l.id, `说法表里没有 ${s}`);
    if (exam.has(l.clip)) err(l.id, `${l.clip} 是自测用的`);
    if (l.clip && !lines.has(`${l.clip}/0`)) err(l.id, `没有这一段对话：${l.clip}`);
    if (!l.hear?.length && !l.note?.length && !l.ex?.length && !l.say?.length) continue; // 正文还没写
    // 正文
    const max = LONGEST[g], all = [...l.hear.flatMap((h) => [h.say, h.vs]), ...l.ex, ...l.say];
    if (l.hear.length !== 3) err(l.id, `听差别 ${l.hear.length} 题，要 3 题`); if (l.say.length !== 4) err(l.id, `换着说 ${l.say.length} 句，要 4 句`);
    if (l.ex.length < 2 || l.ex.length > 3) err(l.id, `说明的例句 ${l.ex.length} 句，要 2、3 句`); if (l.note.length < 1 || l.note.length > 3) err(l.id, `说明 ${l.note.length} 行，要 1–3 行`);
    for (const x of l.note) if ([...x].length > 50) err(l.id, `说明一行 50 个字以内：${x}`);
    for (const h of l.hear) {
      if (h.opts.length < 2 || h.opts.length > 3 || new Set(h.opts).size !== h.opts.length) err(l.id, `选项要两三个、不重样：${h.opts}`);
      if (h.opts[h.ok] !== h.say.zh) err(l.id, `对的那个选项要跟这句的中文一字不差：${h.say.zh}`); if (!h.opts.includes(h.vs.zh)) err(l.id, `拿来比的那句，中文也要是选项里的一个：${h.vs.zh}`); if (h.say.ja === h.vs.ja) err(l.id, `两句一样：${h.say.ja}`);
    }
    for (const h of bodies.find((b) => b.id === l.id)?.hear ?? []) { const why = apart(h); if (why) tip(l.id, why); }
    if (l.hear.length > 1 && new Set(l.hear.map((h) => h.ok)).size === 1) tip(l.id, '三题的答案都在同一个位置');
    if (new Set(l.say.map((x) => x.ja)).size !== l.say.length) err(l.id, '换着说里有一样的句子');
    const later = re(lessons.slice(n + 1).flatMap((x) => x.says ?? []).filter((s) => !lessons.slice(0, n + 1).some((x) => x.says?.includes(s)))), text = [];
    for (const x of all) {
      let p; try { p = parse(x.ja); } catch { continue; } text.push(p.ja); // 标记拆不开的上面已经报了
      if (size(p.ja) > max) err(l.id, `太长（${size(p.ja)} 个字，这一组最多 ${max}）：${p.ja}`);
      if (/我/.test(x.zh) === false && /私/.test(p.ja)) tip(l.id, `日文有「私」，中文没有：${x.zh}`);
      const fresh = [...blocks(x.ja), ...kata(p.ja)].filter((b) => b !== 'ワン' && !FREE.test(b) && !joined(b));
      if (fresh.length) tip(l.id, `还没教过 ${[...new Set(fresh)].join('、')}：${p.ja}`);
      for (const [ja, r] of later) if (r.test(p.ja)) tip(l.id, `用了后面才教的 ${ja}：${p.ja}`);
    }
    const zh = new Map(); for (const x of all) { if (zh.has(x.ja) && zh.get(x.ja) !== x.zh) tip(l.id, `同一句，中文写得不一样：${zh.get(x.ja)}／${x.zh}`); zh.set(x.ja, x.zh); }
    for (const s of l.say) { const at = used.get(s.ja); if (at) tip(l.id, `${at} 里说过一样的：${s.ja}`); used.set(s.ja, l.id); }
    const never = l.words.filter((w) => !text.some((t) => hasWord(t, w))); if (never.length) tip(l.id, `这几个词正文里没用上：${never.join('、')}`);
  }
  for (const [w, s] of where) if (layerOf(s) === 1 && !known.has(w)) err(w, '没有哪一节教它');
  // 一张词表，正好是挨着的几节教的词，先后也一样
  for (const g of [1, 2, 3, 4, 5]) if (src.sets.filter((s) => layerOf(s.id) === 1 && groupOf(s.id) === g).flatMap((s) => s.words).join() !== lessons.filter((l) => l.id.startsWith(`${g}-`)).flatMap((l) => l.words).join()) err(`第 ${g} 组`, '四张词表连起来，要跟小节教词的先后一样');
  for (const s of src.sets.filter((x) => layerOf(x.id) === 1)) { const on = lessons.filter((l) => l.words.some((w) => s.words.includes(w))); if (on.some((l) => l.words.some((w) => !s.words.includes(w)))) err(s.id, '有一节的词分在了两张表上'); }
  // 话题
  const talk = checkTopics(topics); bad.push(...talk.bad); warn.push(...talk.warn);
  return { bad, warn, same: [...sound.values()].filter((x) => x.length > 1), dict: Object.keys(at).filter((w) => !dict[w]).map((w) => at[w]), written: lessons.filter((l) => l.hear?.length).length, lessons: lessons.length };
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), only = arg.find((a) => /^\d/.test(a));
  if (arg.includes('--topics')) {
    const { topics } = load(), t = checkTopics(topics); for (const x of t.warn) console.log('提醒　' + x); for (const x of t.bad) console.log('错　' + x);
    console.log(`话题的稿：错 ${t.bad.length}，提醒 ${t.warn.length}。${topics.length} 个话题，难度 1、2、3 各 ${[1, 2, 3].map((n) => topics.filter((x) => x.lv === n).length).join('、')} 个`); process.exit(t.bad.length ? 1 : 0);
  }
  const r = check(load());
  if (arg.includes('--dict')) for (const w of r.dict) console.log([w.id, w.kana, w.zh].join('\t'));
  if (arg.includes('--same')) for (const x of r.same) console.log(x.join('　'));
  if (arg.includes('--taught')) { const ls = load().lessons, i = ls.findIndex((l) => l.id === only); for (const l of ls.slice(0, i + 1)) console.log(`${l.id}　${l.point}　｜　${l.words.join(' ')}`); }
  const tips = r.warn.filter((w) => !only || w.startsWith(only)); for (const x of tips) console.log('提醒　' + x);
  for (const x of r.bad) console.log('错　' + x);
  console.log(`课程的稿：错 ${r.bad.length}，提醒 ${tips.length}。写了正文的 ${r.written}/${r.lessons} 节，同音的 ${r.same.length} 组，词典里还没有的 ${r.dict.length} 个`);
  process.exit(r.bad.length ? 1 : 0);
}
