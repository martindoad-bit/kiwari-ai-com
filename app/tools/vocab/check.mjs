// 【系统：词库】查 tools/vocab/ 的稿。错的退 1；提醒只列出来，人来看。
// 用法：node tools/vocab/check.mjs [--same 同音的词] [--near 中文有一个意思一样的词：看中文选日文的时候，不能放在一道题里]
import fs from 'node:fs';
import path from 'node:path';
import { build, formOf, hira, lines, load, parse, refOf } from '../build-vocab.mjs';

/** 一句几个字，标点不算 */
const size = (ja) => ja.replace(/[、。？！「」…\s]/g, '').length;
/** 中文拆成几个意思，括号里的话不算 */
export const senses = (zh) => zh.split('；').map((s) => s.replace(/（[^）]*）/g, '').replace(/[…\s]/g, '')).filter(Boolean);
/** 读音跟词典（tools/words.json，对话里点词看的那份）不一样，人查过、这里对的：对话里碰巧只出现过另一个词 */
const KNOWN = {
  空: '词典是「から」（空的）；这里教「そら」（天空）',
  木: '词典是「もく」（木曜日的木）；这里教「き」（树）',
};
/** 谁都会的，和单看一个想不出用处的。不排在一本的头十个里：打开第一个就是「是、不是」，会问「这有什么用」（用户 2026-12-29） */
const LATER = new Set('はい いえ いいえ うん ううん はーい ああ ええ いや うーん わあ うわ あら へえ まあ これ それ あれ どれ ここ そこ あそこ どこ この その あの どの どう 何 する ある いる できる なる やる いい だめ 私 人 中国 日本 今 もう まだ でも だから こと もの ところ とき こんにちは こんばんは おはようございます おはよう ありがとうございます ありがとうございました ありがとう すみません お願いします 大丈夫 そうです そうですか'.split(' '));
const ROW = 'うわいえおっ くかきけこい すさしせそ つたちてとっ ぬなにねのん むまみめもん るらりれろっ ぐがぎげごい ぶばびべぼん'.split(' ');
/** 句子里写成数字的：300円 里有「百」，3000円 里有「千」 */
const DIGIT = { 百: /[1-9]\d\d(?!\d)/, 千: /[1-9]\d{3}(?!\d)/ };
/** 句子里有没有这个词：写法、变了词尾的写法。kana 是句子的读音 */
export function hasWord(ja, id) {
  const f = formOf(id), s = hira(ja), h = hira(f);
  if (s.includes(h) || DIGIT[f]?.test(ja)) return true;
  if (f === 'する') return /[しす]/.test(ja); if (f === '来る') return /来/.test(ja);
  const tail = h.at(-1), stem = h.slice(0, -1);
  if (tail === 'い') return stem.length > 0 && new RegExp(`${stem}(く|か|け|さ|そ|$)`).test(s);
  const row = ROW.find((x) => x[0] === tail); if (!row || !stem) return false;
  return new RegExp(`${stem}[${row}]`).test(s) || (tail === 'る' && /[いきしちにひみりぎじびえけせてねへめれげぜでべ一-鿿]$/.test(stem) && s.includes(stem));
}

export function check(data) {
  const { books, words, dict = {} } = data, bad = [], warn = [], err = (at, why) => bad.push(`${at}　${why}`), tip = (at, why) => warn.push(`${at}　${why}`);
  // 分本：核心五本，一本 100 个、分 4 张；别的 10 到 15 本，一本 100 到 150 个；一张 20 到 25 个
  const count = (b) => b.sets.reduce((n, s) => n + s.words.length, 0), core = books.filter((b) => b.core), rest = books.filter((b) => !b.core);
  if (core.length !== 5 || books.slice(0, 5).some((b) => !b.core)) err('分本', '核心的五本要排在最前面');
  for (const b of core) if (b.sets.length !== 4 || count(b) !== 100) err(b.name, `核心的一本要 4 张 100 个，现在 ${b.sets.length} 张 ${count(b)} 个`);
  if (rest.length < 10 || rest.length > 15) err('分本', `核心以外有 ${rest.length} 本，要 10 到 15 本`);
  for (const b of rest) if (count(b) < 100 || count(b) > 150) err(b.name, `有 ${count(b)} 个词，要 100 到 150 个`);
  const total = books.reduce((n, b) => n + count(b), 0); if (total !== 2000) err('分本', `一共 ${total} 个词，要 2000 个`);
  for (const [what, xs] of [['编号', books.map((b) => b.id)], ['名字', books.map((b) => b.name)], ['一张的名字', books.flatMap((b) => b.sets.map((s) => s.name))]]) for (const x of xs.filter((x, i) => !x || xs.indexOf(x) !== i)) err('分本', `${what}空着，或者有两个一样的：${x}`);
  const where = new Map();
  for (const b of books) for (const s of b.sets) {
    if (s.words.length < 20 || s.words.length > 25) err(`${b.name}／${s.name}`, `有 ${s.words.length} 个词，要 20 到 25 个`);
    for (const w of s.words) { if (where.has(w)) err(w, `${where.get(w)} 和 ${s.name} 都有`); where.set(w, s.name); }
  }
  for (const w of Object.keys(words)) if (!where.has(w)) err(w, '没分到哪一张');
  for (const b of books) for (const w of b.sets.flatMap((s) => s.words).slice(0, 10)) if (LATER.has(w)) err(b.name, `头十个里有「${w}」：谁都会的、单看没用处的往后放`);
  // 词
  const r = build(data), out = r.vocab.words, { at } = lines(data.units), sound = new Map(), zh = new Map(), near = new Map(), said = new Map(), put = (m, k, v) => m.set(k, [...(m.get(k) ?? []), v]);
  for (const x of r.bad) err('稿', x);
  for (const [id, w] of Object.entries(out)) {
    if (w.ja !== formOf(id)) err(id, `编号跟写法不一样：${w.ja}`);
    if (!/^[ぁ-ゖー、。！？]+$/.test(w.kana)) err(id, `读音不是一个：${w.kana}`);
    const read = dict[id]?.read; if (read && !read.split('・').some((x) => hira(x) === w.kana) && !KNOWN[id]) err(id, `读音跟词典不一样：这里 ${w.kana}，词典 ${read}`);
    if (/[ぁ-ゖァ-ヶ]/.test(w.zh)) err(id, `中文里有日文：${w.zh}`); if (/[;,?!()]/.test(w.zh)) err(id, `中文里有半角标点：${w.zh}`);
    if (w.zh.replace(/（[^）]*）/g, '').length > 14) tip(id, `中文长：${w.zh}`);
    put(sound, w.kana, id); put(zh, w.zh, id); for (const s of new Set(senses(w.zh))) put(near, s, id);
    // 例句
    const ref = refOf(words[id].ex), line = ref && at.get(ref);
    if (!hasWord(w.ex.ja, id) && !line?.w?.some((t) => t[2] === id)) err(id, `例句里没有它：${w.ex.ja}`);
    if (line?.use === 'exam') err(id, `例句是自测用的对话里的，会漏题：${ref}`);
    if (!w.ex.zh) err(id, '例句没有中文'); else if (/[ぁ-ゖァ-ヶ]/.test(w.ex.zh) && !/「/.test(w.ex.zh)) tip(id, `例句的中文里有日文：${w.ex.zh}`);
    if (!ref && size(w.ex.ja) > 20) err(id, `自己写的例句最多 20 个字：${w.ex.ja}`); if (ref && size(w.ex.ja) > 30) tip(id, `例句长：${w.ex.ja}`);
    if (!ref) put(said, w.ex.ja, id);
  }
  for (const [s, ids] of zh) if (ids.length > 1) err(ids.join('、'), `中文一样，看中文想不出是哪个：${s}`);
  for (const [s, ids] of said) if (ids.length > 1 && new Set(ids.map((i) => out[i].ex.zh)).size > 1) err(ids.join('、'), `同一句例句，中文写得不一样：${s}`);
  return { bad, warn, need: r.need, same: [...sound.values()].filter((x) => x.length > 1), near: [...near].filter(([, x]) => x.length > 1).map(([s, ids]) => ({ s, ids: ids.map((i) => `${i}〔${out[i].zh}〕`) })) };
}
/** 词典只用来对读音 */
export const loadAll = () => { const read = (f) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', f), 'utf8')); return { ...load(), dict: { ...read('words.json'), ...read('words-fix.json').words } }; };

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), r = check(loadAll());
  if (arg.includes('--same')) for (const x of r.same) console.log(x.join('　'));
  if (arg.includes('--near')) for (const x of r.near) console.log(`${x.s}：${x.ids.join('　')}`);
  for (const x of r.warn) console.log('提醒　' + x); for (const x of r.bad) console.log('错　' + x);
  console.log(`词库的稿：错 ${r.bad.length}，提醒 ${r.warn.length}。同音的 ${r.same.length} 组，中文有一个意思一样的 ${r.near.length} 组，还要配录音的 ${r.need.length} 条`);
  process.exit(r.bad.length ? 1 : 0);
}
