// 这一版的交账写齐了没有（docs/交账/V17.x.md）。出包前 release.mjs 会叫它；平时：node tools/handoff.mjs
// 查四样：谁试用的、文案谁签的（这两样之后不许再改过产品）、动过的每个系统写没写退回、什么没试过。写得真不真，机器查不出，用户看
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, homeOf, map, rel, git, releases } from './systems.mjs';
const no = (v) => v.replace(/^v/i, '').split('.').map(Number), after = (a, b) => { const x = no(a), y = no(b); return (x[0] - y[0] || (x[1] ?? 0) - (y[1] ?? 0)) > 0; };
const [last, base] = releases()[0] ?? ['v0', ''], dir = path.join(ROOT, 'docs/交账');
const file = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => /^V[\d.]+\.md$/.test(f)).map((f) => f.slice(0, -3)).filter((v) => after(v, last)).sort((a, b) => (after(a, b) ? -1 : 1))[0];
if (!file) { console.error(`没有交账：上一版是 ${last}，在 docs/交账/ 里写一份下一版的（照 docs/交账/样子.md）`); process.exit(1); }
const text = fs.readFileSync(path.join(dir, `${file}.md`), 'utf8'), row = (k) => new RegExp(`^- ${k}：(.+)$`, 'm').exec(text)?.[1].trim() ?? '', bad = [];
const guard = new Set(map.systems.filter((s) => s.group === '守门').map((s) => s.name));
/** 产品的文件：不是说明、检查、试用，也不是测试 */
const product = (from) => [...new Set(git(`log --no-renames --name-only --format= ${from}..HEAD`).map(rel))].filter((f) => !/\.(test|fixture)\.tsx?$/.test(f)).map((f) => ({ f, s: homeOf(f)?.name })).filter((x) => x.s && !guard.has(x.s));
for (const k of ['试用', '文案签字']) {
  const h = /^([0-9a-f]{7,40})\b/.exec(row(k))?.[1]; if (!h) { bad.push(`「${k}」要以试的、签的那个提交号开头`); continue; }
  let left; try { left = product(h); } catch { bad.push(`「${k}」的提交号找不到：${h}`); continue; }
  if (left.length) bad.push(`「${k}」之后又改过产品，要再来一遍：${[...new Set(left.map((x) => x.s))].join('、')}（${left[0].f}）`);
}
const back = row('退回'), moved = [...new Set(product(base).map((x) => x.s))], lost = moved.filter((s) => !back.includes(s)); if (lost.length) bad.push(`「退回」里没写：${lost.join('、')}`);
if (!row('没试过')) bad.push('「没试过」没写。都试过了，也写一句');
if (bad.length) { console.error(`${file} 的交账没写齐：\n　${bad.join('\n　')}`); process.exit(1); }
console.log(`${file} 的交账写齐了。动过：${moved.join('、')}`);
