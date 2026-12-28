// 【系统：题库】长对话的细节题（tools/details.json）查一遍。用法：node tools/details-check.mjs   有错退出码是 1
// 题：{ "1.L1": [{ q, opts: [三个], ok: 正解是第几个, line: 答案在第几句，从 0 数 }] }，每段三道。
// 查得出：编号、三道、三个选项不同、line 不越界、正解的位置和长短有没有规律。查不出：不听能不能猜对，那要人看。
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p, or) => (fs.existsSync(path.join(ROOT, p)) ? JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) : or);
const D = read('tools/details.json'), bad = [], warn = [];
// 早写好、还没录音的在 long-new.json；同一段两边都有的，以已经生成的为准：line 数的是它
const L = Object.fromEntries([...read('tools/long-new.json', []), ...read('site/content/long.json', [])].map((x) => [x.id, x]));
const width = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.5), 0);
const at = [0, 0, 0], tally = { long: 0, short: 0 }, seen = {}; let n = 0;
for (const [id, xs] of Object.entries(D)) {
  const lines = L[id]?.lines;
  if (!lines) { bad.push(`${id}：没有这一段`); continue; }
  if (xs.length !== 3) bad.push(`${id}：要三道，现在 ${xs.length} 道`);
  if (new Set(xs.map((x) => x.q)).size !== xs.length) bad.push(`${id}：两道题问的一样`);
  if (!xs.some((x) => /最后|为什么/.test(x.q))) warn.push(`${id}：没有一道问「最后怎么定的」或者「为什么」`);
  xs.forEach((x, i) => {
    const me = `${id} 第 ${i + 1} 道「${x.q}」`; n++;
    const extra = Object.keys(x).filter((k) => !['q', 'opts', 'ok', 'line'].includes(k));
    if (extra.length) bad.push(`${me}：多了 ${extra.join('、')}`);
    if (!x.q?.trim() || !/？$/.test(x.q)) bad.push(`${me}：题要用问号收尾`);
    if (!Array.isArray(x.opts) || x.opts.length !== 3 || x.opts.some((o) => !o?.trim())) { bad.push(`${me}：要三个选项`); return; }
    if (new Set(x.opts.map((o) => o.replace(/[\s，。、]/g, ''))).size !== 3) bad.push(`${me}：选项有一样的`);
    if (![0, 1, 2].includes(x.ok)) { bad.push(`${me}：ok 是 ${x.ok}`); return; }
    if (!Number.isInteger(x.line) || x.line < 0 || x.line >= lines.length) bad.push(`${me}：line ${x.line} 越界，这段只有 0–${lines.length - 1}`);
    if (/[ぁ-んァ-ヶ]/.test([x.q, ...x.opts].join('').replace(/「[^」]*」/g, ''))) bad.push(`${me}：题和选项写中文`);
    at[x.ok]++;
    const w = x.opts.map(width), rest = w.filter((_, k) => k !== x.ok);
    if (w[x.ok] > Math.max(...rest)) tally.long++; if (w[x.ok] < Math.min(...rest)) tally.short++;
    if (w[x.ok] > Math.max(...rest) + 3) warn.push(`${me}：正解比另外两个长一截，一眼看得出`);
    (seen[id] ??= []).push(x.ok);
  });
}
// 不听也猜得中的规律：总是选中间、总是选最长的
if (n && at.some((k) => k / n > 0.4 || k / n < 0.26)) bad.push(`正解的位置偏了：${at.join('、')}`);
if (n && tally.long / n > 0.4) bad.push(`正解常常最长：${tally.long} / ${n}`);
const none = Object.keys(L).filter((id) => !D[id]);
if (warn.length) console.log('看一眼：\n  ' + warn.join('\n  '));
if (none.length) console.log('还没写题的：', none.join(' '));
console.log('细节题', Object.keys(D).length, '段', n, '道；正解在第一、二、三个：', at.join('、'), '；正解最长', tally.long, '，最短', tally.short);
if (bad.length) { console.error('不对：\n  ' + bad.join('\n  ')); process.exit(1); }
