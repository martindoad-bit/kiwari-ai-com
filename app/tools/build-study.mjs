// 学习用的数据：能点的词、说法、值得记的、词典、长对话。build-data.mjs 叫它；素材没有的部分跳过。
//   tools/tok.json      台词 → 能点的词（tools/words.py 写的）
//   tools/words-fix.json  切词切错的：碰到这个写法就整截换成对的词（空字符串＝不让点）；补写的词
//   tools/words.json    词典：词 → {read, zh, note?} ／ {skip:true}
//   tools/says.json     说法表：[{id, ja, alt?, zh, note, ex?, re, mark?, heard?: 1 几乎都是店员、职员在说}]
//   tools/picks.json    每段值得记的：段落编号 → [{line, ja, base, zh, why}]
//   tools/long.json     长对话：[{id, scene_no, title, scene, who?: {原来写的: 这里叫什么}, parts:[{id, gap?}]}]；录音由 tools/build-long.mjs 接好
import fs from 'node:fs';
import path from 'node:path';
import { numbersIn } from './numbers.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const read = (n, or) => { const p = path.join(ROOT, 'tools', n); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : or; };
const FIX = read('words-fix.json', { spans: [], words: {} });
const TOK = read('tok.json', {}), WORDS = { ...read('words.json', {}), ...FIX.words }, SAYS = read('says.json', []), PICKS = read('picks.json', {}), SPEAKERS = read('speakers.json', {});
const RUBY = read('ruby-lines.json', {}), kinds = new Map();
for (const r of Object.values(RUBY)) for (const m of r.matchAll(/\{([^{}|]*\d[^{}|]*)\|([^{}|]+)\}/g)) kinds.set(m[1], (kinds.get(m[1]) ?? new Set()).add(m[2]));
const KATA = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const bare = (s) => KATA(s).replace(/[〜~（）()\s、。？！?!…]/g, '');
const rules = SAYS.map((s) => ({ id: s.id, ja: s.ja, mark: s.mark !== false, re: new RegExp(s.re, 'gu'), names: [s.ja, ...(s.alt ?? [])].map(bare) }));
const fixes = FIX.spans.map(([re, id]) => [new RegExp(re, 'gu'), id]);
/** 前面的规则已经改过这一截 */
const done = (w, s, e) => w.some((t) => t.fixed && t[0] < e && s < t[1]);
/** 一句里的词和说法，同样的句子只算一次 */
const memo = new Map();
export function marks(ja) {
  let m = memo.get(ja); if (m) return m;
  let w = TOK[ja] ?? [];
  for (const [re, id] of fixes) for (const x of ja.matchAll(re)) {
    const s = x.index, e = s + x[0].length;
    if (!x[0] || w.some((t) => t[0] === s && t[1] === e && t[2] === id) || done(w, s, e)) continue;
    w = w.filter(([a, b]) => b <= s || a >= e); const t = [s, e, id]; t.fixed = true; w.push(t);
  }
  for (const [s, e, id, word] of numbersIn(RUBY[ja] ?? '', (b) => kinds.get(b)?.size > 1)) if (!w.some((t) => t[0] < e && s < t[1] && t[2] && WORDS[t[2]] && !WORDS[t[2]].skip)) { WORDS[id] ??= word; w.push([s, e, id]); }
  w = w.filter(([, , id]) => id && WORDS[id] && !WORDS[id].skip).sort((a, b) => a[0] - b[0]).map((t) => [t[0], t[1], t[2]]);
  const all = [];
  for (const r of rules) for (const x of ja.matchAll(r.re)) if (x[0]) all.push([x.index, x.index + x[0].length, r.id, r.mark]);
  // 重叠的：要画虚线的先，再取长的。太常见的（mark: false）末尾带个 1，点得开，不画线
  const g = []; for (const x of all.sort((a, b) => Number(b[3]) - Number(a[3]) || b[1] - b[0] - (a[1] - a[0]) || a[0] - b[0])) if (!g.some((y) => x[0] < y[1] && y[0] < x[1])) g.push(x[3] ? x.slice(0, 3) : [...x.slice(0, 3), 1]);
  m = { w, g: g.sort((a, b) => a[0] - b[0]), says: [...new Set(all.map((a) => a[2]))] };
  memo.set(ja, m); return m;
}
/** 给一句台词加上 w、g */
export function markLine(l) { const m = marks(l.ja); if (m.w.length) l.w = m.w; else delete l.w; if (m.g.length) l.g = m.g; else delete l.g; }
export const badPicks = [];
/** 一段的「值得记的」：找到位置，对上词典和说法表 */
export function picksOf(id, lines) {
  return (PICKS[id] ?? []).flatMap((p) => {
    const l = lines[p.line], s = l ? l.ja.indexOf(p.ja) : -1;
    if (s < 0) { badPicks.push(`${id}/${p.line} ${p.ja}`); return []; }
    const e = s + p.ja.length, m = marks(l.ja), b = bare(p.base);
    // 写法一字不差是说法表里的 → 就是那条；是词典里的词、这一句里也有它 → 是那个词；再比说法的别的写法。位置重叠不算数，会挂到不相干的条目上
    const word0 = WORDS[p.base] && !WORDS[p.base].skip && m.w.some((x) => x[2] === p.base && x[0] < e && s < x[1]) ? p.base : undefined;
    const say = rules.find((r) => r.ja === p.base) ?? (word0 ? undefined : rules.find((r) => r.names.includes(b))), word = say ? undefined : word0;
    return [{ line: p.line, ja: p.ja, base: p.base, zh: p.zh, why: p.why, s, ...(word ? { w: word } : {}), ...(say ? { g: say.id } : {}) }];
  });
}
/** 词典、说法表、反查表写进 content/ */
export function writeStudy(dir, clips) {
  const refs = {}, add = (k, at) => { const r = (refs[k] ??= []); if (r.at(-1) !== at) r.push(at); }, used = new Set(), free = new Map();
  for (const c of clips) for (const p of c.picks ?? []) if (!p.w && !p.g) { const f = free.get(p.base) ?? new Set(); f.add(p.ja); free.set(p.base, f); }
  const byText = [...free].map(([base, xs]) => [base, [...xs].filter((x) => x.length >= 4)]);
  for (const c of clips) {
    if (c.parts) continue; // 长对话是短的接起来的，不重复算
    c.lines.forEach((l, i) => {
      const at = `${c.id}/${i}`, m = marks(l.ja);
      for (const [, , id] of m.w) { add('w:' + id, at); used.add(id); }
      for (const id of m.says) add('g:' + id, at);
      for (const [base, xs] of byText) if (xs.some((x) => l.ja.includes(x)) || c.picks?.some((p) => p.line === i && p.base === base && !p.w && !p.g)) add('s:' + base, at);
    });
  }
  for (const k of Object.keys(TOK)) for (const [, , id] of marks(k).w) used.add(id);
  const words = Object.fromEntries(Object.entries(WORDS).filter(([k, v]) => !v.skip && used.has(k)).map(([k, v]) => [k, { read: v.read, zh: v.zh, ...(v.note ? { note: v.note } : {}) }]));
  const says = Object.fromEntries(SAYS.map((s) => [s.id, { ja: s.ja, zh: s.zh, note: s.note, ...(s.ex ? { ex: s.ex } : {}), ...(s.heard ? { heard: 1 } : {}) }]));
  // 只出现一次的没法「别的对话里也有」，不用带
  const index = Object.fromEntries(Object.entries(refs).filter(([, v]) => new Set(v.map((x) => x.split('/')[0])).size > 1));
  for (const [n, x] of [['words', words], ['grammar', says], ['index', index]]) fs.writeFileSync(path.join(dir, n + '.json'), JSON.stringify(x));
  if (badPicks.length) console.error('值得记的对不上台词：', badPicks.length, badPicks.slice(0, 5));
  return { words: Object.keys(words).length, says: SAYS.length, index: Object.keys(index).length, picks: clips.reduce((n, c) => n + (c.picks?.length ?? 0), 0) };
}
/** 长对话：由现有的段落接成。录音没接好的不放 */
export function buildLong(dir, raw, segOf) {
  const LONG = read('long.json', []), CUT = read('long-cut.json', {}), out = [];
  for (const x of LONG) {
    const cut = CUT[x.id]; if (!cut) { console.error('长对话的录音还没接：', x.id); continue; }
    if (x.lines) { // 新写的，有自己的录音
      const parts = [{ id: '', from: 0 }], lines = x.lines.map(({ gap, ...l }, i) => { if (gap) parts.push({ id: '', from: i, gap }); l.speaker = SPEAKERS[l.speaker] ?? l.speaker; if (RUBY[l.ja]) l.ruby = RUBY[l.ja]; markLine(l); return l; });
      out.push({ id: x.id, title: x.title, use: 'main', scene: x.scene, seg: segOf[x.id], note: null, lines, track: { path: cut.path, starts: cut.starts }, lv: x.lv, pace: 0, noise: 0, point: '', picks: picksOf(x.id, lines), ...(parts.length > 1 ? { parts } : {}), units: [x.unit], sec: cut.sec, scene_no: x.scene_no });
      continue;
    }
    const lines = [], picks = [], parts = [];
    for (const p of x.parts) {
      const c = raw[p.id.split('-')[0]].clips.find((k) => k.id === p.id), from = lines.length;
      parts.push({ id: p.id, from, ...(p.gap ? { gap: p.gap } : {}) });
      lines.push(...c.lines.map((l) => ({ ...l, speaker: x.who?.[l.speaker] ?? l.speaker })));
      picks.push(...(c.picks ?? []).map((k) => ({ ...k, line: k.line + from })));
    }
    // 同一个说法只留第一次；最多 6 条
    const seen = new Set(), keep = picks.filter((k) => !seen.has(k.base) && seen.add(k.base)).slice(0, 8);
    const units = [...new Set(x.parts.map((p) => p.id.split('-')[0]))];
    out.push({ id: x.id, title: x.title, use: 'main', scene: x.scene, seg: segOf[x.id], note: null, lines, track: { path: cut.path, starts: cut.starts }, lv: 3, pace: 0, noise: 0, point: '', picks: keep, parts, units, sec: cut.sec, scene_no: x.scene_no });
  }
  fs.writeFileSync(path.join(dir, 'long.json'), JSON.stringify(out.map(({ units, sec, scene_no, ...c }) => (c.seg ? c : (delete c.seg, c)))));
  return out;
}
