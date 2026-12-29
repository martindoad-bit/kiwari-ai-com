// 【系统：难度】一把尺：每段对话、每种问法、每句「对方先说的」听起来几档（1–5）。先读 docs/系统.md。
// 用法：node tools/build-grade.mjs                     算一遍，写 src/grade/table.ts（各多少档）、tools/grade/eg.json、air.json（每档一句例子：人说的、广播和机器说的）、tools/grade/quiz.json（找起点的题）
//       node tools/build-grade.mjs -v 1.1-01 5.5-08   看这几段是怎么算出来的
//       node tools/build-grade.mjs --count            只数各档多少段、跟标尺对得怎么样，不写
//
// 量的是「听」，不是事情绕不绕。先给对方的每一句算一个分量，单位是拍，再合成一段：
//   长短　　这一句一共几拍占八成，中间不停顿的最长一截占两成。套话（いらっしゃいませ、はい）和刚说过一遍的，只算三成
//   生词　　2000 词（content/vocab.json；还没有就用 content/course.json 的 1500 个）以外的，一个加 2.5 拍（只有 1500 词的时候是 2 拍：表大了，剩下的更少见，更费耳朵）。他自己刚说过的不算。地名、店名加 0.5
//   几件事　一口气每多说一件，加 2.5 拍：前一件还没想完，后一件来了
//   数字　　一个加 1 拍：别的漏了能猜，数字漏了就没了
//   敬语　　18 拍以上还用敬语的加 2 拍：要紧的动词拖在最后
//   省略　　「袋は？」「〜とこっか」这样的口气，一处加 2 拍，最多两处
//   快、吵　快的乘 1.06，慢的乘 0.88，吵的乘 1.04。录音本身快慢几乎一样（每秒九拍上下），播放时才拨，所以不多算
//   老的四档 人念过标的，说的是意不意外、绕不绕。只当半个意见：每差一档加减 3 拍（问法 3.5 拍，那边标的本来就是听）
// 一段 = 最难的一句占八成，几句平均占两成；对方每多说一句（三句以上）加 0.6 拍；长对话要一直跟着听，再加 6 拍。
// 各占多少，是跟先标好的一百零四段对出来的（tools/grade/ruler.json）。最管用的是长短，别的都是小修正。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8')), opt = (p) => (fs.existsSync(p) ? read(p) : null);

/** 各占多少。改一个数，全 App 的档都要重算：改完跑 tools/build-grade.test.ts，跟先标好的那六十段对一对 */
export const W = { run: 0.2, word: 2.5, name: 0.5, more: 2.5, num: 1, polite: 2, short: 2, fast: 1.06, slow: 0.88, noisy: 1.04, old: 3, oldAsk: 3.5, worst: 0.8, many: 0.6, long: 6 };
/** 套话、刚说过一遍的，拍数只算这么多 */
const EASE = 0.3;
/** 几拍算几档：不到第一个数是 1，不到第二个是 2…… */
export const CUT = [16, 23.5, 34.5, 47.5];

const T = read(path.join(ROOT, 'tools/grade/words.json')), list = (s) => new Set(s.split(/\s+/));
const SAME = list(T.same), NAMES = list(T.names), EASY = new Set(T.easy);
const plain = (w) => w.replace(/（.*?）/g, '');
/** 会的词：2000 个的那张表有了就用它，没有就用课程的 1500 个 */
export function knownWords(dir = C) {
  const v = opt(path.join(dir, 'vocab.json')) ?? opt(path.join(dir, 'course.json')); if (!v) throw new Error('没有词表：content/vocab.json 和 course.json 都不在');
  return new Set(Object.entries(v.words).flatMap(([k, w]) => [k, w.id ?? k, w.ja ?? k]).flatMap((w) => [w, plain(w)]));
}
const E_U = Object.fromEntries([...'えけげせぜてでねべぺめれ'].map((e, i) => [e, 'うくぐすずつづぬぶぷむる'[i]]));
const I_U = Object.fromEntries([...'いきぎしちにびみり'].map((e, i) => [e, 'うくぐすつぬぶむる'[i]]));
/** 数字：写成阿拉伯数字的才是要听准的（几号、几点、多少钱）；「一つ」「一度」这些是会的词 */
const NUM = /^[0-9０-９]/, FEW = /^[一二三四五六七八九十]+(つ|人|枚|個|回|本|日|番|円|時|分|杯|通|度)/;
/** 这个词换个样子是不是会的：お〜、〜様、〜する、能〜（使える → 使う）、名词样子的动词（受け取り → 受け取る） */
function isKnown(w, known) {
  if (SAME.has(w) || FEW.test(w)) return true;
  const out = new Set([w, plain(w)]);
  for (const x of [...out]) { if (/^[おご]/.test(x) && x.length > 2) out.add(x.slice(1)); out.add('お' + x); out.add('ご' + x); const m = /^(.+?)(様|さん|さま)$/.exec(x); if (m) out.add(m[1]); }
  for (const x of [...out]) { if (x.length > 2 && x.endsWith('る') && E_U[x.at(-2)]) out.add(x.slice(0, -2) + E_U[x.at(-2)]); if (x.endsWith('する')) out.add(x.slice(0, -2)); else out.add(x + 'する'); if (x.length > 1 && I_U[x.at(-1)]) out.add(x.slice(0, -1) + I_U[x.at(-1)]); out.add(x + 'る'); }
  return [...out].some((x) => known.has(x) || SAME.has(x));
}
/** 几拍：小的 ゃゅょぁぃ… 跟前一个字算一拍，ー、っ、ん 各算一拍 */
export const beats = (kana) => [...(kana ?? '').replace(/[^ぁ-ゖァ-ヺー]/g, '')].filter((c) => !/[ゃゅょゎぁぃぅぇぉャュョヮァィゥェォ]/.test(c)).length;
const POLITE = /いただ|ございま|おりま|いたしま|くださいませ|でしょうか|なさいま|いらっしゃいま|申し上げ|伺|承り|恐れ入|召し上が|ご覧|お[^、。？]{1,7}になり/;
const SHORT = /[はがもで]？|ちゃっ[てた]|とい?て$|とこっか|なきゃ|っけ|ってか|んだって|って？/g;
const pieces = (s, re) => (s ?? '').split(re).map((x) => x.trim()).filter(Boolean);
const bare = (s) => s.replace(/[\s\u200bー〜。、？?！!…・「」]+$/g, '').replace(/^[\s\u200b…、]+/, '');

/** 一句的分量。heard：他自己在这段里说过的词，对方再说，不算生词 */
export function lineLoad(p, known, heard = new Set()) {
  // 日文和假名按同样的标点切开，一截对一截；对不上的（很少），整句当一截
  const cut = /[。？?！!…]+/, ja = pieces(p.ja, cut); let ka = pieces(p.kana, cut); if (ka.length !== ja.length) { ja.splice(0, ja.length, p.ja); ka = [p.kana]; }
  let sum = 0, run = 0, more = 0; const said = new Set();
  ja.forEach((s, i) => {
    const xs = pieces(s, /、/), ks = pieces(ka[i], /、/), same = xs.length === ks.length; let here = 0, big = 0;
    (same ? xs : [s]).forEach((x, j) => { const w = bare(x), n = beats(same ? ks[j] : ka[i]), easy = EASY.has(w) || said.has(w); said.add(w); here += easy ? n * EASE : n; run = Math.max(run, easy ? n * EASE : n); if (!easy && n >= 7) big++; });
    sum += here; more += big;
  });
  let words = 0, names = 0, nums = 0; const seen = new Set();
  for (const [, , w] of p.w ?? []) { if (seen.has(w)) continue; seen.add(w); if (NUM.test(w)) nums++; else if (NAMES.has(w)) names++; else if (!heard.has(w) && !isKnown(w, known)) words++; }
  const things = Math.max(0, more - 1), polite = sum >= 18 && POLITE.test(p.ja) ? 1 : 0, short = Math.min(2, (p.ja.match(SHORT) ?? []).length);
  const all = sum * (1 - W.run) + run * W.run + words * W.word + names * W.name + things * W.more + nums * W.num + polite * W.polite + short * W.short;
  return { all, sum, run, words, names, things, nums, polite, short };
}
export const stepOf = (load) => 1 + CUT.filter((c) => load >= c).length;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** 一段的分量：只看对方说的 */
export function clipLoad(c, known) {
  const mine = new Set(c.lines.filter((l) => l.isMe).flatMap((l) => (l.w ?? []).map((w) => w[2])));
  const xs = c.lines.filter((l) => !l.isMe).map((l) => lineLoad(l, known, mine).all).sort((a, b) => b - a); if (!xs.length) return 0;
  const rate = (c.pace === 1 ? W.fast : c.pace === -1 ? W.slow : 1) * (c.noise ? W.noisy : 1);
  return (xs[0] * W.worst + mean(xs.slice(1).length ? xs.slice(1) : xs) * (1 - W.worst)) * rate + (Math.min(4, c.lv) - 2) * W.old + Math.max(0, xs.length - 3) * W.many + (xs.length > 8 ? W.long : 0);
}
export const askLoad = (v, known) => lineLoad(v, known).all + (v.lv - 2) * W.oldAsk;

/** 全部算一遍 */
export function gradeAll(dir = C) {
  const known = knownWords(dir), { units } = read(path.join(ROOT, 'src/data/catalog.json')), leads = read(path.join(ROOT, 'src/data/leads.json'));
  const U = Object.fromEntries(Object.keys(units).map((id) => [id, read(path.join(dir, `${id}.json`))])), long = read(path.join(dir, 'long.json'));
  const clips = {}, asks = {}, says = {}, load = {};
  for (const c of [...Object.values(U).flatMap((u) => u.clips), ...long]) { load[c.id] = clipLoad(c, known); clips[c.id] = stepOf(load[c.id]); }
  for (const a of Object.values(U).flatMap((u) => u.asks)) a.variants.forEach((v, i) => { const k = `${a.id}/${i}`; load[k] = askLoad(v, known); asks[k] = stepOf(load[k]); });
  // 「你要怎么说」前面对方先问的那句：是一问的某种问法，就照它；是对话里的一句，照那一句单算
  for (const [k, at] of Object.entries(leads)) { if (asks[at]) { says[k] = asks[at]; continue; } const [id, i] = at.split('/'), c = U[id.split('-')[0]].clips.find((x) => x.id === id); says[k] = stepOf(clipLoad({ ...c, lv: 2, lines: [c.lines[i]] }, known)); }
  return { clips, asks, says, load, U, long, known };
}

/** 「1.1-01/0」对话的第几句，「1.1-Q1/0」问法的第几种 */
function sentence(U, at) { const [id, i] = at.split('/'), u = U[id.split('-')[0]]; return id.includes('-Q') ? u.asks.find((a) => a.id === id).variants[i] : u.clips.find((c) => c.id === id).lines[i]; }
const cut = ({ ja, ruby, zh, kana, recording }) => ({ ja, ...(ruby ? { ruby } : {}), zh, kana, recording });
/** 每档的例子和找起点的题：字和录音从内容里取，意思是人写的（start.json） */
export function said(G) {
  const S = read(path.join(ROOT, 'tools/grade/start.json')), bad = [];
  const step = (at) => G.asks[at] ?? stepOf(clipLoad({ lines: [sentence(G.U, at)], lv: 2 }, G.known));
  const take = (at, want) => { const p = sentence(G.U, at); if (!p?.recording || p.isMe) bad.push(`${at} 没有录音，或者不是对方说的`); if (step(at) !== want) bad.push(`${at} 写的是 ${want} 档，算出来是 ${step(at)} 档`); return cut(p); };
  const five = (o) => Object.entries(o).map(([k, at]) => ({ step: Number(k), at, ...take(at, Number(k)) })), eg = five(S.eg), air = five(S.air);
  for (const { at } of air) if (G.U[at.split('-')[0]].type !== '只听') bad.push(`${at} 不是广播、机器说的`);
  // 对的那个放在第几个：四个位置轮着来，同一档的四道不重样
  const n = {}, quiz = S.start.map((q) => { const i = n[q.step] = (n[q.step] ?? -1) + 1, opts = q.ng.map((zh) => ({ zh })); opts.splice((i * 3 + q.step) % 4, 0, { zh: q.ok, right: true }); return { id: q.at, step: q.step, ...(q.first ? { first: true } : {}), where: q.where, hear: take(q.at, q.step), opts }; });
  return { eg, air, quiz, bad };
}

/** 一条一行，改了哪条看得出来 */
export const textOf = (xs) => `[\n${xs.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;

/** 打包进 App 的小表：一段一个数字，照编号排好，没有的写 0 */
export function tableOf(G) {
  const row = (xs) => { const out = []; for (const [n, s] of xs) out[n] = s; return Array.from(out, (x) => x ?? 0).join(''); }, by = {};
  const put = (k, unit, f) => { by[k] ??= {}; by[k][unit] = f; };
  for (const [id, u] of Object.entries(G.U)) {
    if (u.clips.length) put('CLIPS', id, row(u.clips.map((c) => [Number(c.id.split('-')[1]) - 1, G.clips[c.id]])));
    if (u.asks.length) { const qs = []; for (const a of u.asks) qs[Number(a.id.split('-Q')[1]) - 1] = row(a.variants.map((_, i) => [i, G.asks[`${a.id}/${i}`]])); put('ASKS', id, Array.from(qs, (x) => x ?? '0').join(' ')); }
    const says = Object.keys(G.says).filter((k) => k.startsWith(`${id}-say/`)); if (says.length) put('SAYS', id, row(says.map((k) => [Number(k.split('/')[1]), G.says[k]])));
  }
  const obj = (o) => `{\n${Object.entries(o).map(([k, v]) => `  '${k}': ${typeof v === 'number' ? v : `'${v}'`},`).join('\n')}\n}`;
  return `/* 由 tools/build-grade.mjs 生成，不要手改。每个数字是几档，0 是没有 */
/** 小节 → 每段对话，第一个字是 01 */
export const CLIPS: Record<string, string> = ${obj(by.CLIPS)};
/** 长对话 */
export const LONGS: Record<string, number> = ${obj(Object.fromEntries(G.long.map((c) => [c.id, G.clips[c.id]])))};
/** 小节 → 每一问（空格隔开，第一个是 Q1）的每种说法 */
export const ASKS: Record<string, string> = ${obj(by.ASKS)};
/** 小节 → 「你要怎么说」第几句前面，对方先问的那句（data/leads.json）。0 是他先开口的 */
export const SAYS: Record<string, string> = ${obj(by.SAYS)};
`;
}

/** 跟先标好的对一对：差一档的、差两档以上的 */
export function against(clips, labels) { const d = Object.entries(labels).map(([id, x]) => [id, x.step ?? x, clips[id]]).filter(([, a, b]) => a !== b); return { one: d.filter(([, a, b]) => Math.abs(a - b) === 1), more: d.filter(([, a, b]) => !(Math.abs(a - b) === 1)) }; }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const G = gradeAll(), args = process.argv.slice(2), n = (xs) => [1, 2, 3, 4, 5].map((k) => xs.filter((x) => x === k).length).join(' / ');
  if (args[0] === '-v') {
    const all = [...Object.values(G.U).flatMap((u) => u.clips), ...G.long];
    for (const id of args.slice(1)) {
      const c = all.find((x) => x.id === id); if (!c) { console.log(id, '没有这一段'); continue; }
      console.log(`${id}　${G.clips[id]} 档　分量 ${G.load[id].toFixed(1)}　老的 ${c.lv} 档　快慢 ${c.pace}　吵 ${c.noise}`);
      const mine = new Set(c.lines.filter((l) => l.isMe).flatMap((l) => (l.w ?? []).map((w) => w[2])));
      for (const l of c.lines) if (!l.isMe) { const x = lineLoad(l, G.known, mine); console.log(`　${x.all.toFixed(1).padStart(5)}　${l.ja}　${x.sum.toFixed(0)} 拍，最长一截 ${x.run.toFixed(0)}；生词 ${x.words}，名字 ${x.names}，多 ${x.things} 件事，数字 ${x.nums}${x.polite ? '，敬语长句' : ''}${x.short ? `，省略 ${x.short}` : ''}`); }
    }
    process.exit(0);
  }
  const R = read(path.join(ROOT, 'tools/grade/ruler.json')), r = against(G.clips, R.ruler), S = said(G);
  console.log(`短的长的一共 ${Object.keys(G.clips).length} 段，1 到 5 档：${n(Object.values(G.clips))}；问法 ${n(Object.values(G.asks))}；对方先问的 ${n(Object.values(G.says))}`);
  console.log(`标尺 ${Object.keys(R.ruler).length} 段：差一档 ${r.one.length}，差两档以上 ${r.more.length}${r.more.length ? `：${r.more.map((x) => x.join(' ')).join('、')}` : ''}`);
  if (S.bad.length) { console.error('例子和找起点的题对不上：\n' + S.bad.join('\n')); process.exitCode = 1; }
  if (args.includes('--count')) process.exit();
  fs.writeFileSync(path.join(ROOT, 'src/grade/table.ts'), tableOf(G));
  for (const f of ['eg', 'air', 'quiz']) fs.writeFileSync(path.join(ROOT, `tools/grade/${f}.json`), textOf(S[f]));
}
