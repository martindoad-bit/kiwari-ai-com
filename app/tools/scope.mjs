// 这次改动碰了哪几个系统。规矩见 docs/系统.md。
//   node tools/scope.mjs                 这条分支上的改动（从 main 分出来以后的，加上还没提交的）
//   node tools/scope.mjs --only 记忆     只许碰这一个系统（领头的可以写几个，逗号隔开），碰了别的就报错
//   node tools/scope.mjs <提交或版本>     从那个提交（或 v17.0 这样的版本）到现在
//   node tools/scope.mjs --commits [提交] 逐个提交核对：一个提交只属于一个系统，标题是【系统名】……，说明里带着纪律版本
//   node tools/scope.mjs --who 路径      这个文件归哪个系统
//   node tools/scope.mjs --list          列出所有系统
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, map, homeOf, rel, git, releases, ruleOf } from './systems.mjs';
const args = process.argv.slice(2), at = args.indexOf('--only'), who = args.indexOf('--who');
const only = at < 0 ? null : (args[at + 1] ?? '').split(/[,，]/).filter(Boolean);
/** 用户点过头的裁决：那一条里写着「点头：哪天「原话」」 */
const nodded = () => new Set(fs.readFileSync(path.join(ROOT, 'docs/裁决.md'), 'utf8').split('\n').filter((l) => /点头：\s*20\d\d-\d\d-\d\d「.+?」/.test(l)).map((l) => /^\|\s*(\d+)/.exec(l)?.[1]).filter(Boolean));
const core = (k) => /核心循环/.test(map.systems.find((s) => s.name === k)?.ask ?? '');
const FREE = '生成的', name = (f) => homeOf(f)?.name ?? '没归属';
if (args.includes('--list')) {
  for (const g of ['素材', '记录', '规则', '能力', '界面', '守门']) console.log(`${g}　${[...map.systems, ...map.planned.map((s) => ({ ...s, name: `${s.name}（还没有）` }))].filter((s) => s.group === g && s.name !== FREE).map((s) => s.name).join('、')}`);
  process.exit(0);
}
if (who >= 0) { for (const f of args.slice(who + 1)) console.log(`${f}　${name(f.replace(/^\.\//, ''))}`); process.exit(0); }
const bad = (only ?? []).filter((n) => !map.systems.some((s) => s.name === n));
if (bad.length) { console.error(`没有这个系统：${bad.join('、')}。用 --list 看有哪些`); process.exit(2); }
const given = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1) && (who < 0 || i < who));
/** 没说从哪儿比：从 main 分出来的地方。就在 main 上，比上一次提交 */
const base = releases().find(([v]) => v === given)?.[1] ?? given ?? (() => { try { const b = git('merge-base HEAD main')[0], h = git('rev-parse HEAD')[0]; return b !== h ? b : args.includes('--commits') ? git('merge-base HEAD origin/main')[0] : 'HEAD'; } catch { return 'HEAD'; } })();
const group = (files) => { const by = new Map(); for (const f of files) { const k = name(f); if (k === '没归属' && !fs.existsSync(path.resolve(ROOT, f))) continue; by.set(k, [...(by.get(k) ?? []), f]); } return by; };

if (args.includes('--commits')) {
  let wrong = 0;
  const list = git(`log --reverse --format=%H ${base}..HEAD`);
  /** 领头的看过、补认的：别人推上来已经改不了的提交 */
  const vouched = list.flatMap((c) => git(`log -1 --format=%B ${c}`).flatMap((l) => /^核过：(.+)$/.exec(l)?.[1].split(/[、,，\s]+/) ?? [])).filter((x) => /^[0-9a-f]{8,40}$/.test(x));
  /** 从起点到这个提交，纪律出过的版本：干活的时候纪律刚好升了一版，带旧的那版也算 */
  const seen = new Set([ruleOf(base)].filter(Boolean));
  for (const c of list) {
    const title = git(`log -1 --format=%s ${c}`)[0] ?? '', said = /^【(.+?)】/.exec(title)?.[1];
    const real = [...group(git(`show --no-renames --name-only --format= ${c}`).map(rel)).keys()].filter((k) => k !== FREE);
    // 每日日语是另一个 App，有自己的纪律和检查（kiku/tools/check.mjs），这里不管。两边混在一个提交里的，还是不行
    if (real.length === 1 && real[0] === '每日日语') { console.log(`　 ${c.slice(0, 8)} ${title.slice(0, 50)}　（每日日语，自己查）`); continue; }
    const now = ruleOf(c); if (now) seen.add(now);
    const rule = git(`log -1 --format=%B ${c}`).map((l) => /^纪律：\s*(.+?)\s*$/.exec(l)?.[1]).find(Boolean);
    const why = [];
    if (!(real.length <= 1 && !!said && (real[0] ?? said) === said)) why.push(`实际碰了：${real.join('、') || '只有生成的'}`);   // 只有生成的内容：标题有【】就行
    if (seen.size && !seen.has(rule)) why.push(rule ? `带的纪律版本不对：${rule}` : '没报到：说明里没有「纪律：第 N 版 · 暗号」');
    // 第 9 版起：动核心循环的，说清规矩变没变；变了的要有用户点头
    if (core(real[0]) && Number(/第 (\d+) 版/.exec(ruleOf(c) ?? '')?.[1] ?? 0) >= 9 && git(`show --no-renames --name-only --format= ${c}`).some((f) => !/\.(test|fixture)\.tsx?$/.test(f))) {
      const law = git(`log -1 --format=%B ${c}`).map((l) => /^规矩：\s*(.+?)\s*$/.exec(l)?.[1]).find(Boolean), ns = law?.match(/\d+/g) ?? [], yes = nodded();
      if (!law) why.push('没说规矩变没变：加一行「规矩：不变」或者「规矩：裁决 110」');
      else if (law !== '不变' && (!ns.length || ns.some((n) => !yes.has(n)))) why.push(`裁决 ${ns.filter((n) => !yes.has(n)).join('、') || '？'} 里没有用户的点头`);
    }
    const ok = !why.length || vouched.some((v) => c.startsWith(v));
    if (!ok) wrong++;
    console.log(`${ok ? '　' : '✗'} ${c.slice(0, 8)} ${title.slice(0, 50)}${why.length ? `　← ${why.join('；')}${ok ? '（领头的核过）' : ''}` : ''}`);
  }
  if (wrong) { console.error(`\n${wrong} 个提交不合规矩：一个提交只属于一个系统，标题写【系统名】做了什么，说明里带一行纪律版本（在 docs/系统.md「九条」末尾）`); process.exit(1); }
  console.log(list.length ? '\n每个提交都只属于一个系统，都报过到' : '没有要核对的提交'); process.exit(0);
}
const files = [...new Set([...git(`diff --no-renames --name-only ${base}`), ...git('ls-files -o --exclude-standard')])].map(rel);
const by = group(files), real = [...by.keys()].filter((k) => k !== FREE);
if (!files.length) { console.log('没有改动'); process.exit(0); }
console.log(`这次改动碰了 ${real.length} 个系统${real.length > 1 ? '（一个 agent 只改一个系统：要动两个，就要两个 agent）' : ''}`);
for (const [k, fs_] of [...by].sort((a, b) => b[1].length - a[1].length)) {
  const s = map.systems.find((x) => x.name === k);
  console.log(`\n${k === FREE ? '生成的（不算）' : k}　${fs_.length} 个文件${s?.ask ? `　【${s.ask}】` : ''}`);
  for (const f of fs_.slice(0, 8)) console.log(`  ${f}`);
  if (fs_.length > 8) console.log(`  ……还有 ${fs_.length - 8} 个`);
}
if (by.has('没归属')) { console.error('\n有文件没归属：报给领头的，在 tools/systems.json 里写清它归哪个系统'); process.exit(1); }
if (only) {
  const out = real.filter((k) => !only.includes(k));
  if (out.length) { console.error(`\n说好只动「${only.join('、')}」，可是碰到了：${out.join('、')}。改回去，或者报给领头的另派一个 agent`); process.exit(1); }
  console.log(`\n没出「${only.join('、')}」的范围`);
}
