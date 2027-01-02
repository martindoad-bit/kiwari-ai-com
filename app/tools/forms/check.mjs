// 【系统：变形库】查 tools/forms/ 的稿里机器判不了、要人看的两样。稿写错的，build-forms.mjs 自己会报。
// 用法：node tools/forms/check.mjs [形，比如 te]
//   1. 空里填别的形，接得上、又没写进 also 的，一句一句列出来：意思跟中文对得上的，就是漏了，要补进 also
//   2. 每种形，每个别的形在 also 里占几成：超过两成，每句都选它也能混过去，改中文把它排除掉
//   3. 中文跟词库里同一个词不一样的；中文有一个意思一样的
import fs from 'node:fs';
import path from 'node:path';
import { GAP, build, load } from '../build-forms.mjs';

const ALL = ['masu', 'te', 'ta', 'nai', 'dic', 'can', 'yo', 'ba', 'do', 'pass', 'make'], PLAIN = ['dic', 'ta', 'nai', 'can', 'pass', 'make'];
/** 空后面是什么，哪几种形接得上。从上往下，头一条对得上的算。宁可多列，不可漏 */
const AFTER = [
  [/^(ください|います|みます|もらえますか|行きます|も|は(?!$)|すみません)/, ['te']], [/^で/, ['nai']], [/^(ら|り|あとで)/, ['ta']], [/^ばかり/, ['ta', 'dic']],
  [/^から/, ['te', 'masu', ...PLAIN]], [/^(前に|まで)/, ['dic', 'can', 'pass', 'make']], [/^とした/, ['yo']], [/^と(思|聞|、|困|危)/, ['masu', 'yo', 'do', 'ba', 'te', ...PLAIN]], [/^」/, ALL],
  [/^(ほうが|ことが|ことです|つもり|ところ|時|の|んです)/, PLAIN], [/^な。/, ['dic', 'can', 'pass', 'make']], [/^(いい|よかった)/, ['ba', 'te']], [/^、/, ['te', 'ba', 'ta', 'masu']], [/^(か。|よ|ね|。|？|！)/, ALL],
];
const AFTER_ADJ = [[/^(です|ですね|ですよ|から|けど|んです|よ|ね|。|？)/, ['a-nai', 'a-ta', 'a-na', 'a-te', 'a-ku']], [/^、/, ['a-te', 'a-ku', 'a-nai']], [/^(なり|なって|し)/, ['a-ku', 'a-te']], [/^/, ['a-te', 'a-ku', 'a-na', 'a-nai', 'a-ta']]];

const src = load(), { data, bad } = build(src), only = process.argv[2], byId = new Map(data.words.map((w) => [w.id, w]));
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
let n = 0;
for (const l of [...data.forms.flatMap((f) => f.use), ...data.lines]) {
  if (only && l.form !== only) continue;
  const w = byId.get(l.word), after = l.ja.slice(l.ja.indexOf(GAP) + GAP.length), can = (w.of === 'adj' ? AFTER_ADJ : AFTER).find(([re]) => re.test(after))?.[1];
  if (!can) { console.log(`？　${l.id}　${l.ja}　后面接什么没写`); continue; }
  const miss = can.filter((f) => f !== l.form && w.shapes[f] && !l.also?.includes(f));
  console.log(`${l.id}　${l.zh}　${l.full.ja}${l.also ? `　也对：${l.also.map((f) => w.shapes[f].ja).join('、')}` : ''}`); if (miss.length) { n += miss.length; console.log(`        算错的：${miss.map((f) => l.ja.replace(GAP, `【${w.shapes[f].ja}】`)).join('　')}`); }
}
const known = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../site/content/vocab.json'), 'utf8')).words, senses = new Map();
for (const w of data.words) {
  const v = known[w.id]; if (v && v.kana === w.kana && v.zh !== w.zh) console.log(`中文跟词库不一样　${w.id}：${w.zh}／${v.zh}`);
  if (!v) console.log(`词库里没有　${w.id}：${w.zh}`);
  for (const s of new Set(w.zh.split('；').map((x) => x.replace(/（[^）]*）/g, '').trim()))) senses.set(`${w.of}${s}`, [...(senses.get(`${w.of}${s}`) ?? []), `${w.id}〔${w.zh}〕`]);
}
for (const [, x] of senses) if (x.length > 1) console.log(`有一个意思一样　${x.join('　')}`);
for (const f of data.forms) {
  const mine = data.lines.filter((l) => l.form === f.id), count = data.forms.map((g) => [g.name, mine.filter((l) => l.also?.includes(g.id)).length / mine.length]).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]);
  if (mine.length && (!only || only === f.id)) console.log(`${f.name} ${mine.length} 句　也对的：${count.map(([g, x]) => `${g} ${Math.round(x * 100)}%${x > 0.2 ? '（超了）' : ''}`).join('、') || '没有'}`);
}
console.log(`一共列出 ${n} 处接得上、没写进 also 的`);
