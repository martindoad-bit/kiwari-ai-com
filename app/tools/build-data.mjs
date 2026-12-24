// 把 levels/*.json 并进 site/content/*.json，生成目录 src/data/catalog.json 和搜索用的 site/content/search.json。
// 用法：node tools/build-data.mjs [原始内容 json 的路径]
import fs from 'node:fs';
import path from 'node:path';
import { buildLong, markLine, picksOf, writeStudy } from './build-study.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const C = path.join(ROOT, 'site/content'), LV = path.join(ROOT, 'levels');
const scenes = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/scenes.json'), 'utf8'));
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const has = (p) => fs.existsSync(p);

const SCENE_ART = { 0: 'repeat', 1: 'store', 2: 'food', 3: 'chat', 4: 'station', 5: 'clinic', 6: 'home', 7: 'office', 8: 'emergency', 9: 'dinner', 10: 'phone', 11: 'counter', 12: 'rent', 13: 'business', 14: 'call', 15: 'salon' };
// 大图：小写开头是配图 art/名字.webp；没有写的用场景的图；会误导的（车站的图放在「打车」上）宁可用图标，写「i」
const UNIT_ART = {
  '0.2': 'counter', '0.8': 'counter', '0.9': 'phone', '0.11': 'chat', '0.12': 'chat', '1.3': 'selfcheckout', '1.6': 'i', '2.4': 'cafe', '2.6': 'dinner',
  '3.5': 'context', '3.6': 'phone', '3.8': 'dinner', '3.9': 'station', '4.1': 'i', '4.3': 'i', '4.4': 'carriage', '4.8': 'i', '5.1': 'phone', '5.3': 'doctor', '5.4': 'doctor',
  '6.2': 'phone', '6.4': 'i', '6.6': 'i', '6.7': 'i', '6.8': 'i', '6.9': 'i', '6.10': 'i', '7.2': 'context', '7.5': 'context', '7.6': 'business', '7.7': 'business',
  '8.2': 'i', '8.3': 'i', '8.4': 'i', '8.5': 'i', '8.6': 'i', '8.7': 'i', '8.8': 'i', '15.2': 'i', '15.3': 'i',
};
// 小图标：每一节一个，列表里用，一眼分得开
const ICONS = read(path.join(ROOT, 'tools/icons.json'));
const artOf = (id, scene) => { const a = UNIT_ART[id] ?? SCENE_ART[scene]; return a.startsWith('i') ? 'i:' + ICONS[id] : a; };
const shared = has(path.join(LV, '0.0.json')) ? read(path.join(LV, '0.0.json')).asks : {};
const sharedMap = read(path.join(ROOT, 'tools/shared.json')); // 公共问法名 → 0.0 里的问题 id
const PATCH = read(path.join(ROOT, 'tools/patches.json'));
const opt = (n, or = {}) => (has(path.join(ROOT, 'tools', n)) ? read(path.join(ROOT, 'tools', n)) : or);
const SPEAKERS = opt('speakers.json'), TODO = opt('todo.json'), SCENE_FIX = opt('scene-fix.json'), SCENE_SEG = opt('scene-seg.json'), KANA = opt('kana.json'), RUBY = opt('ruby-lines.json'), BANK_LINES = opt('bank-lines.json');
const OFF = opt('shared-off.json'), REPLY_SHARED = opt('reply-shared.json'), REPLY_OWN = opt('variant-replies.json');
const REPLY_LAST = opt('reply-fix-3.json'); // 最后一遍逐对审过的，压过前面所有的
const REPLY_FIX = { ...opt('reply-fix-1.json'), ...opt('reply-fix-2.json'), ...REPLY_LAST };
const INTENTS = opt('intents.json'), BANK_WHY = opt('bank-why.json');
const QUICK = opt('quick.json', { same: [], extra: {} });
/** 假名统一用核对过的那一份 */
const kana = (p) => { const k = KANA[p.ja]; ruby(p); if (k) p.kana = k; else if (Object.keys(KANA).length && p.ja) noKana.add(p.ja); return p; };
/** 标好读音 {袋|ふくろ}、切好换行（零宽空格）的写法；都没有的句子不带 */
const ruby = (p) => { const r = RUBY[p.ja]; if (r) p.ruby = r; else delete p.ruby; };
const noKana = new Set(), badReply = [], staleSeg = [];
// 场合、标题、说明里的「王」改成「你」（台词和译文不动；名字、引号里的不动）
const you = (t) => t && t.replace(/(?<![「小姓『京])王(?!明(?!天)|先生|小姐|さん|様|」|』|・|ワン|姓|府)/g, '你');
/** 中文里的电话号码不断行 */
const solid = (t) => t && t.replace(/(?<=\d)-(?=\d)/g, '\u2011').replace(/(周[一二三四五六日天])(十[一二]?|二十)点/g, (_, d, h) => `${d} ${{ 十: 10, 十一: 11, 十二: 12, 二十: 20 }[h]} 点`);
const cut = ({ ja, zh, kana: k, ruby: r, recording }) => ({ ja, zh, kana: k, ...(r ? { ruby: r } : {}), recording });
const raw = Object.fromEntries(scenes.flatMap((s) => s.units).map((id) => [id, read(path.join(C, id + '.json'))]));
/** 一句台词当示范：clip 里你说的那一句 */
const fromClip = (clip, ja) => { const l = raw[clip.split('-')[0]].clips.find((c) => c.id === clip)?.lines.find((x) => x.isMe && x.ja === ja); return l && cut(l); };
const fromAsk = (ask, i) => { const r = raw[ask.split('-')[0]].asks.find((a) => a.id === ask)?.replies[i]; return r && cut(r); };
/** 这句问法配哪一句示范。null = 没有对得上的录音 */
function replyOf(a, v, i) {
  const key = `${a.id}/${i}`;
  if (key in REPLY_OWN && !(key in REPLY_LAST)) { const r = { ...REPLY_OWN[key] }; kana(r); return cut(r); }
  let f = REPLY_FIX[key];
  if (f === undefined) return a.replies[0] ? cut(a.replies[0]) : null;
  if (typeof f === 'number') f = { clip: a.id, reply: f };
  if (f === null) f = REPLY_SHARED[v.ja];
  if (!f || f.off) return null;
  const r = 'reply' in f ? fromAsk(f.clip, f.reply) : fromClip(f.clip, f.ja);
  if (!r) badReply.push(key);
  return r ?? null;
}
const SEC = opt('sec.json');
const units = {}, search = [];
let missing = 0;
for (const s of scenes) for (const id of s.units) {
  const f = path.join(C, id + '.json'); const u = raw[id];
  const L = has(path.join(LV, id + '.json')) ? read(path.join(LV, id + '.json')) : { clips: {}, asks: {}, tests: {}, groups: {} };
  u.name = PATCH.name[id] ?? u.name; u.canDo = PATCH.canDo[id] ?? u.canDo;
  for (const c of u.clips) {
    Object.assign(c, PATCH.clips[c.id]);
    if (SCENE_FIX[c.id]) c.scene = SCENE_FIX[c.id];
    c.title = you(c.title); c.scene = you(c.scene).replace(/京你线/g, '京王线'); c.note = you(c.note);
    const seg = SCENE_SEG[c.id]; if (seg && seg.replaceAll('|', '') === c.scene) c.seg = seg; else { delete c.seg; staleSeg.push(c.id); }
    if (TODO[c.id]) c.todo = TODO[c.id];
    for (const [i, l] of c.lines.entries()) { l.zh = PATCH.lines[`${c.id}/${i}`] ?? PATCH.lines[l.ja] ?? l.zh; l.zh = solid(l.zh); l.speaker = SPEAKERS[l.speaker] ?? l.speaker; kana(l); markLine(l); }
    const picks = picksOf(c.id, c.lines); if (picks.length) c.picks = picks; else delete c.picks;
    const k = L.clips[c.id]; if (!k) missing++;
    c.lv = k?.lv ?? 2; c.pace = k?.pace ?? 0; c.noise = k?.noise ?? 0; c.point = you(k?.point ?? '');
    c.lines.forEach((l, i) => search.push([c.id, i, l.ja, l.zh, l.ruby?.includes('{') ? l.ruby : l.kana]));
  }
  for (const a of u.asks) {
    a.intent = INTENTS[a.id] ?? PATCH.intents[a.id] ?? you(a.intent);
    const arr = a.shared ? shared[sharedMap[a.shared]] : L.asks[a.id];
    a.variants.forEach((v, i) => { const z = PATCH.variants[`${a.id}/${i}`]; if (z) v.zh = z; v.zh = solid(v.zh); v.lv = arr?.[i] ?? 2; if (!arr) missing++; kana(v); });
    a.replies.forEach((r) => { r.zh = solid(r.zh); kana(r); });
    const off = OFF[a.shared]?.[id] ?? [];
    a.variants.forEach((v, i) => { if (off.includes(i)) v.off = true; else delete v.off; });
  }
  for (const t of u.tests) { t.context = you(t.context); t.listen.zh = solid(t.listen.zh); for (const p of [t.correct, ...t.wrong]) p.zh = solid(p.zh); t.why = PATCH.why[t.id] ?? you(t.why); t.lv = L.tests[t.id] ?? 2; for (const p of [t.listen, t.correct, ...t.wrong]) if (/[ぁ-んァ-ン一-龥]/.test(p.ja) && KANA[p.ja]) { p.kana = KANA[p.ja]; ruby(p); } }
  for (const p of [...u.say, ...u.keywords]) kana(p);
  for (const b of u.bank) { b.why = BANK_WHY[b.id] ?? PATCH.bankWhy[b.id] ?? b.why; b.group = PATCH.bank[b.id] ?? b.group; b.lv = L.groups?.[b.group] ?? 2; delete b.ruby; delete b.kana; const z = BANK_LINES[b.id]; if (z && z[0].replaceAll('\u200b', '') === b.audio) { if (z[0] !== b.audio) b.ruby = z[0]; if (z[1]) b.kana = z[1]; } }
  units[id] = {
    id, scene: s.no, name: u.name, type: u.type, canDo: u.canDo, art: artOf(id, s.no), icon: ICONS[id],
    clips: u.clips.map((c) => ({ id: c.id, title: c.title, lv: c.lv, use: c.use, sec: SEC[c.track.path] ?? Math.round((c.track.starts.at(-1) ?? 0) + 2) })),
    asks: u.asks.length, tests: u.tests.length, bank: u.bank.length,
  };
}
// 示范要等所有小节的假名、中文都改好再配
for (const u of Object.values(raw)) {
  for (const a of u.asks) a.variants.forEach((v, i) => { v.reply = v.off ? null : replyOf(a, v, i); });
  const mine = QUICK.same.filter((p) => p[0].startsWith(u.id + '-'));
  if (mine.length) u.same = mine; else delete u.same;
  if (QUICK.extra[u.id]) u.extra = QUICK.extra[u.id];
  fs.writeFileSync(path.join(C, u.id + '.json'), JSON.stringify(u));
}
if (badReply.length) { console.error('示范对不上：', badReply); process.exitCode = 1; }
if (staleSeg.length) console.error('场合改过，要重跑 tools/scene_seg.py：', staleSeg.length, staleSeg.slice(0, 5));
if (noKana.size) console.error('没有核对过的假名：', noKana.size, [...noKana].slice(0, 5));
const longs = buildLong(C, raw, SCENE_SEG);
const study = writeStudy(C, [...Object.values(raw).flatMap((u) => u.clips), ...longs]);
fs.writeFileSync(path.join(ROOT, 'src/data/catalog.json'), JSON.stringify({ scenes: scenes.map((s) => ({ ...s, art: SCENE_ART[s.no] })), units, longs: longs.map((l) => ({ id: l.id, title: l.title, lv: l.lv, use: l.use, sec: Math.round(l.sec), scene: l.scene_no, units: l.units, parts: (l.parts ?? []).map((p) => p.id).filter(Boolean) })) }));
const names = [...new Set([...Object.values(ICONS), ...Object.values(SCENE_ART).filter((a) => a.startsWith('i:')).map((a) => a.slice(2))])].sort();
fs.writeFileSync(path.join(ROOT, 'src/data/icons.ts'), `/* 由 tools/build-data.mjs 生成，不要手改 */\nexport { ${names.join(', ')} } from 'lucide-react';\n`);
// 常用说法、自测的听力句也能搜到。跟对话里一模一样的不重复放，没有录音的不放
{
  const exam = new Set(Object.values(raw).flatMap((u) => u.clips.filter((c) => c.use === 'exam').map((c) => c.id)));
  const seen = new Set(search.filter((r) => !exam.has(r[0])).map((r) => r[2]));
  const add = (where, i, p) => { if (!p.recording || seen.has(p.ja)) return; seen.add(p.ja); search.push([where, i, p.ja, p.zh, p.ruby?.includes('{') ? p.ruby : p.kana ?? p.ja]); };
  for (const u of Object.values(raw)) {
    for (const a of u.asks) { a.variants.forEach((v, i) => { if (!v.off) add(a.id, i, v); }); a.replies.forEach((r, i) => add(`${a.id}/r`, i, r)); }
    u.say.forEach((p, i) => add(`${u.id}-say`, i, p));
    for (const t of u.tests) add(t.id, 0, t.listen);
  }
}
fs.writeFileSync(path.join(C, 'search.json'), JSON.stringify(search));
console.log('学习', study, '长对话', longs.length);
console.log('小节', Object.keys(units).length, '缺难度', missing, '搜索句', search.length);
