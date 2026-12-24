/**
 * 大字和中文说的是不是一回事：编辑挑的 5,005 条、说法表 245 条，一条条对。
 *   node tools/check-picks.mjs        硬的：有一条就退 1（测试里也查，见 src/review/face.test.ts）
 *   node tools/check-picks.mjs --看   再列出要人看一眼的：中文和整句的中文一个字都不搭、长短差太多、写法不在那一截里
 */
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(`site/content/${f}`, 'utf8')), says = read('grammar.json'), words = read('words.json');
const clips = [...fs.readdirSync('site/content').filter((f) => /^\d+\.\d+\.json$/.test(f)).flatMap((f) => read(f).clips ?? []), ...read('long.json')];
const bare = (s) => s.replace(/[〜~\s、。？?！!…・]/g, '');
const HAN = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
/** 里面的数：1386、「十五」、「三百」都算成一样的 */
const nums = (s) => [...s.replace(/,/g, '').matchAll(/\d+|[〇零一二两三四五六七八九十百千万]+/g)].map(([x]) => {
  if (/^\d/.test(x)) return Number(x); let all = 0, n = 0, had = false;
  for (const c of x) { if (c in HAN) n = HAN[c]; else { const u = { 十: 10, 百: 100, 千: 1000, 万: 10000 }[c]; had = true; if (u === 10000) all = (all + n) * u; else all += (n || 1) * u; n = 0; } } return had || x.length === 1 ? all + n : NaN;
});
const bad = [], look = []; let all = 0;
for (const c of clips) for (const p of c.picks ?? []) {
  all++; const l = c.lines[p.line], at = `${c.id}/${p.line} 「${p.ja}」${p.base} → ${p.zh}`;
  if (!l || l.ja.slice(p.s, p.s + p.ja.length) !== p.ja) { bad.push(`${at}　不是这句里的那一截`); continue; }
  if (/[〜~]/.test(p.ja)) bad.push(`${at}　大字是套路，不是这句里的话`);
  if (/〜/.test(p.zh)) bad.push(`${at}　中文是套路的意思，不是这一截的`); else if (/^…|…$/.test(p.zh)) look.push(`半　${at}`);
  if (p.g && !says[p.g]) bad.push(`${at}　说法表里没有 ${p.g}`); if (p.w && !words[p.w]) bad.push(`${at}　词典里没有 ${p.w}`);
  const a = nums(p.ja).filter((n) => n > 9), b = nums(p.zh); for (const n of a) if (Number.isFinite(n) && !b.some((y) => y === n || (n > 12 && n < 25 && y === n - 12))) look.push(`数　${at}`);
  const han = [...new Set(p.zh.match(/[\u4e00-\u9fff]/g) ?? [])], hit = han.filter((x) => l.zh.includes(x)).length;
  if (han.length && hit / han.length < 0.34) look.push(`搭　${at}　整句：${l.zh}`);
  const r = [...p.zh].length / [...bare(p.ja)].length; if (r > 1.6 || r < 0.22) look.push(`长　${at}`);
}
for (const [k, g] of Object.entries(says)) { all++; if (!g.zh || !g.ja) bad.push(`${k} 空的`); if (/〜/.test(g.ja) && !/…/.test(g.zh)) look.push(`套　${k} ${g.ja} → ${g.zh}`); if (!/〜/.test(g.ja) && /…/.test(g.zh)) look.push(`套　${k} ${g.ja} → ${g.zh}`); }
console.log(`${all} 条，对不上 ${bad.length}，要看一眼 ${look.length}`); for (const x of bad) console.log(x); if (process.argv.includes('--看')) for (const x of look) console.log(x);
process.exit(bad.length ? 1 : 0);
