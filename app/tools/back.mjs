// 退回一个系统：把它的文件换回上一个版本标记的样子。规矩见 docs/系统.md。
//   node tools/back.mjs --list [v17.0]     从那一版到现在，动过哪些系统
//   node tools/back.mjs 画 [v17.0]         演练：在副本里退，跑检查，报告能不能单独退、要带着谁
//   node tools/back.mjs 画 --do [v17.0]    真的退：只改文件，不提交、不上线
// 版本写 v17.0 这样的名字；不写，就是最近上线的那一版（刚上线完、手上没改过，就是再前一版）。一个文件只归一个系统（tools/systems.json），测试跟着它测的系统走。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, TOP, PRE, map, homeOf, rel, git, releases } from './systems.mjs';
const args = process.argv.slice(2), DO = args.includes('--do'), LIST = args.includes('--list');
const all_ = releases(), named = args.find((a) => /^v\d/.test(a));
/** 退回到哪一版：说了名字就用它；没说，用最近的一版——它跟手上的一模一样（刚上线完），就用再前一版 */
const rel_ = named ? all_.find(([v]) => v === named) : all_.find(([, h]) => git(`diff --name-only ${h}`).length || git('ls-files -o --exclude-standard').length);
const name = rel_?.[0] ?? named ?? '', tag = rel_?.[1] ?? null;
if (!tag) { console.error(`没有可以退回去的版本${named ? `：不认识 ${named}` : ''}。上线过的：${all_.map(([v]) => v).join('、') || '还没有'}`); process.exit(2); }
const want = args.filter((a) => !a.startsWith('--') && a !== named).flatMap((a) => a.split(/[,，]/)).filter(Boolean);
const bad = want.filter((n) => !map.systems.some((s) => s.name === n));
if (bad.length) { console.error(`没有这个系统：${bad.join('、')}`); process.exit(2); }

/** 从标记到现在变了的文件：[状态, 仓库里的路径, 归谁] */
const changed = (top) => [...git(`diff --name-status --no-renames ${tag}`, top).map((l) => l.split('\t')), ...git('ls-files -o --exclude-standard', top).map((f) => ['A', f])]
  .map(([st, f]) => ({ st, f, sys: homeOf(rel(f))?.name ?? '没归属' }));
const all = changed(TOP), touched = [...new Set(all.map((c) => c.sys))].filter((s) => s !== '生成的');
if (LIST || !want.length) {
  console.log(`从 ${name} 到现在，动过 ${touched.length} 个系统：`);
  for (const s of touched) console.log(`  ${s}　${all.filter((c) => c.sys === s).length} 个文件`);
  console.log(`  （生成的：${all.filter((c) => c.sys === '生成的').length} 个文件，不算。退了素材要重新生成：npm run data）`);
  process.exit(0);
}
/** 在 top 这份里，把这几个系统的文件换回标记的样子 */
function revert(top, systems) {
  const mine = changed(top).filter((c) => systems.has(c.sys)); let n = 0;
  for (const { st, f } of mine) {
    if (st === 'A') fs.rmSync(path.join(top, f), { force: true }); else spawnSync('git', ['checkout', tag, '--', f], { cwd: top });
    n++;
  }
  return n;
}
if (DO) {
  const dirty = [...git('diff --name-only HEAD'), ...git('ls-files -o --exclude-standard')];
  if (dirty.length) { console.error(`手上还有没提交的改动（${dirty.length} 个文件），先提交或者收起来再退，不然会一起被换掉：\n  ${dirty.slice(0, 6).join('\n  ')}`); process.exit(1); }
  const set = new Set(want), n = revert(TOP, set);
  console.log(`退了 ${[...set].join('、')}：${n} 个文件回到 ${name}。还没提交。\n接下来：npm run data（动了素材的话）→ npm run check → 出包 → 提交，标题【${[...set][0]}】退回 ${name}`);
  process.exit(0);
}
// ---------- 演练：另开一份，不碰手上的 ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'back-')), app = path.join(tmp, PRE);
const run = (cmd, a, cwd) => spawnSync(cmd, a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });
try {
  run('git', ['worktree', 'add', '--detach', '--no-checkout', tmp, 'HEAD'], TOP);
  run('git', ['sparse-checkout', 'set', '--no-cone', '/*', '!/audio/'], tmp); run('git', ['checkout', '-q', 'HEAD'], tmp);
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(app, 'node_modules'));
  fs.mkdirSync(path.join(app, 'site'), { recursive: true });
  for (const d of ['content', 'audio', 'art', 'old/mark.svg', 'old/apple-touch-icon.png', 'old/manifest.webmanifest', 'old/pwa-192.png', 'old/pwa-512.png']) fs.symlinkSync(d === 'audio' ? path.join(TOP, d) : path.join(tmp, d), path.join(app, 'site', path.basename(d)));
  const set = new Set(want), why = new Map(); let verdict = '', note = '', keep = [];
  for (let round = 0; round < 12; round++) {
    revert(tmp, set);
    // 退了素材，生成的内容要照着重新生成，不然退回去的稿和手上的内容对不上
    if ([...set].some((n) => ['台词', '词和说法', '题库', '话题', '词库', '句库', '变形库', '难度', '录音', '离线'].includes(n))) { const d = run('npm', ['run', 'data', '--silent'], app); if (d.status !== 0) note = '（npm run data 没跑起来，生成的内容没跟着退，下面的结果可能不准）'; }
    const more = new Set();
    const tsc = run('npx', ['tsc', '--noEmit'], app);
    for (const m of (tsc.stdout + tsc.stderr).matchAll(/^(src\/[^\s(]+)\(\d+,\d+\): error [^\n]*/gm)) { const s = homeOf(m[1])?.name; if (s && !set.has(s)) { more.add(s); if (!why.has(s)) why.set(s, m[0].slice(0, 150)); } }
    if (!more.size && tsc.status === 0) {
      const out = path.join(tmp, 'vitest.json'); run('npx', ['vitest', 'run', '--exclude', 'src/systems.test.ts', '--testTimeout=30000', '--reporter=json', `--outputFile=${out}`], app);
      const res = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : { testResults: [], success: false }, stuck = [];
      for (const t of res.testResults.filter((t) => t.status !== 'passed')) { const f = path.relative(app, t.name).replace(/\\/g, '/'), s = homeOf(f)?.name; if (s && !set.has(s) && s !== '生成的') { more.add(s); if (!why.has(s)) why.set(s, `${f} 不过`); } else stuck.push(f); }
      // 不过的只是一起退回去的老测试，里头写死了当时的数（内容后来多了）：换成现在这份测试再跑，过了就算能退，记下要留哪几条
      if (!more.size && stuck.length && stuck.every((f) => /\.test\.tsx?$/.test(f)) && !keep.length) { const again = stuck.filter((f) => run('git', ['checkout', 'HEAD', '--', PRE + '/' + f], tmp).status === 0); if (again.length === stuck.length && run('npx', ['vitest', 'run', '--testTimeout=60000', ...stuck], app).status === 0) { keep = stuck; verdict = 'ok'; break; } }
      if (!more.size) { verdict = stuck.length || !res.success ? `退不了：退完以后这些检查不过 ${stuck.join('、') || '（测试没跑起来）'}` : 'ok'; break; }
    } else if (!more.size) { verdict = `退不了：退完以后类型检查不过\n${(tsc.stdout + tsc.stderr).split('\n').slice(0, 6).join('\n')}`; break; }
    for (const s of more) set.add(s);
  }
  const extra = [...set].filter((s) => !want.includes(s));
  if (note) console.log(note);
  if (keep.length) console.log(`（退的时候，这几条测试留现在的，别退：git checkout HEAD -- ${keep.join(' ')}。老的那份写死了当时的数）`);
  if (verdict === 'ok' && !extra.length) console.log(`【${want.join('、')}】能单独退回 ${name}：退完类型和测试都过。真的退：node tools/back.mjs ${want.join(',')} --do`);
  else if (verdict === 'ok') { console.log(`【${want.join('、')}】不能单独退，要带着：${extra.join('、')}`); for (const s of extra) console.log(`  ${s}：${why.get(s)}`); console.log(`一起退：node tools/back.mjs ${[...set].join(',')} --do`); }
  else { console.log(`【${want.join('、')}】${verdict || '退不了：试了 12 轮还在牵连别的系统'}`); process.exitCode = 1; }
} finally {
  run('git', ['worktree', 'remove', '--force', tmp], TOP); fs.rmSync(tmp, { recursive: true, force: true });
}
