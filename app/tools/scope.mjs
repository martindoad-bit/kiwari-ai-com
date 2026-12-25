// 这次改动碰了哪几个系统。规矩见 docs/系统.md。
//   node tools/scope.mjs                 还没提交的改动
//   node tools/scope.mjs --only 记忆     只许碰这几个系统（逗号隔开），碰了别的就报错
//   node tools/scope.mjs <提交>          从那个提交到现在
//   node tools/scope.mjs --list          列出所有系统
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/systems.json'), 'utf8'));
const rules = map.systems.map((s) => ({ ...s, re: new RegExp(s.paths) })), sysOf = (p) => rules.find((r) => r.re.test(p));
const args = process.argv.slice(2), at = args.indexOf('--only'), only = at < 0 ? null : (args[at + 1] ?? '').split(/[,，]/).filter(Boolean);
const base = args.find((a, i) => !a.startsWith('--') && i !== at + 1) ?? 'HEAD';
if (args.includes('--list')) {
  for (const g of ['素材', '记录', '规则', '能力', '界面', '守门']) console.log(`${g}　${[...map.systems, ...map.planned.map((s) => ({ ...s, name: `${s.name}（新）` }))].filter((s) => s.group === g).map((s) => s.name).join('、')}`);
  process.exit(0);
}
const bad = (only ?? []).filter((n) => !map.systems.some((s) => s.name === n));
if (bad.length) { console.error(`没有这个系统：${bad.join('、')}。用 --list 看有哪些`); process.exit(2); }
const git = (a) => execSync(`git -c core.quotepath=off ${a}`, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const files = [...new Set([...git(`diff --name-only --relative ${base}`), ...git('ls-files -o --exclude-standard')])];
const by = new Map();
for (const f of files) { const s = sysOf(f); if (!s && !fs.existsSync(path.join(ROOT, f))) continue; const k = s?.name ?? '没归属'; by.set(k, [...(by.get(k) ?? []), f]); }
const real = [...by.keys()].filter((k) => k !== '检查发布');
if (!files.length) { console.log('没有改动'); process.exit(0); }
console.log(`这次改动碰了 ${real.length} 个系统${real.length > 1 ? '（一次一个：要动两个，拆成两次）' : ''}`);
for (const [k, fs_] of [...by].sort((a, b) => b[1].length - a[1].length)) {
  const s = map.systems.find((x) => x.name === k);
  console.log(`\n${k === '检查发布' ? '说明和检查（不算）' : k}　${fs_.length} 个文件${s?.ask ? `　【${s.ask}】` : ''}`);
  for (const f of fs_.slice(0, 8)) console.log(`  ${f}`);
  if (fs_.length > 8) console.log(`  ……还有 ${fs_.length - 8} 个`);
}
if (by.has('没归属')) { console.error('\n有文件没归属：先在 tools/systems.json 里写清它归哪个系统'); process.exit(1); }
if (only) {
  const out = real.filter((k) => !only.includes(k));
  if (out.length) { console.error(`\n说好只动「${only.join('、')}」，可是碰到了：${out.join('、')}。改回去，或者拆成另一次`); process.exit(1); }
  console.log(`\n没出「${only.join('、')}」的范围`);
}
