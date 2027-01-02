// 【系统：说明】推之前跑：node kiku/tools/check.mjs。先跑测试，再看还没推的提交合不合 AGENTS.md：标题、纪律版本、有没有混进别的文件夹
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
const at = new URL('..', import.meta.url).pathname, note = readFileSync(at + 'AGENTS.md', 'utf8'), rule = /^每日日语纪律版本：(第 \d+ 版 · \S+)$/m.exec(note)[1];
const names = [...note.split('## 地图')[1].matchAll(/^\| ([^|`]+?) \|/gm)].map((m) => m[1]).filter((x) => x !== '系统' && !/^-/.test(x)), git = (...a) => execFileSync('git', a, { cwd: at, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
if (!process.argv.includes('--commits')) { const r = spawnSync('node', ['--test', '--test-reporter=dot', ...readdirSync(at + 'test').filter((f) => f.endsWith('.test.mjs')).map((f) => at + 'test/' + f)], { stdio: 'inherit' }); if (r.status) { console.error('\n测试没过，先修好'); process.exit(1); } }
let bad = 0, n = 0; const say = (c, t, why) => { bad++; console.log(`✗ ${c.slice(0, 8)} ${t}　← ${why}`); };
for (const c of git('log', '--reverse', '--format=%H', process.argv.find((x) => /^[\w/.-]+$/.test(x) && x.includes('..')) ?? 'origin/main..HEAD').split('\n').filter(Boolean)) {
  const files = git('-c', 'core.quotepath=off', 'show', '--no-renames', '--name-only', '--format=', c).split('\n').filter(Boolean), mine = files.filter((f) => f.startsWith('kiku/')); if (!mine.length) continue; n++;
  const title = git('log', '-1', '--format=%s', c), name = /^【每日日语】(.+?)：/.exec(title)?.[1], body = git('log', '-1', '--format=%B', c);
  if (mine.length < files.length) say(c, title, '混进了 kiku/ 外面的文件：' + files.find((f) => !f.startsWith('kiku/')));
  else if (!names.includes(name)) say(c, title, '标题写「【每日日语】<系统>：做了什么」，系统是：' + names.join('、'));
  else if (!body.split('\n').includes(`纪律：每日日语 ${rule}`)) say(c, title, '没报到：说明里要有一行「纪律：每日日语 第 N 版 · 暗号」');
}
if (git('status', '--porcelain', '--', '.')) console.log('还有没提交的改动');
console.log(bad ? `${bad} 个提交不合规矩` : n ? `${n} 个提交都合规矩` : '没有要看的提交'); process.exit(bad ? 1 : 0);
