// 【系统：检查发布】查过就能上线，不用先问用户。只同步说明用 --source；只出一份给人试用、不碰仓库的包用 --try 目录。先读 docs/系统.md。
// 构建并放进仓库：node tools/release.mjs <仓库目录>　　只同步说明和工具、不出新包：加 --source
// 只写 old/ 里的 index.html、assets/、sw.js（2027-01-02 起主网页是每日日语，这个 App 在 /old/），内容、录音、图在仓库根目录原地不动。源码放进 app/。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
const ARGS = process.argv.slice(2), SOURCE = ARGS.includes('--source');
const ROOT = path.resolve(import.meta.dirname, '..'), REPO = path.resolve(ARGS.find((x, i) => !x.startsWith('--') && ARGS[i - 1] !== '--try') ?? '');
if (!fs.existsSync(path.join(REPO, 'audio'))) throw new Error('仓库目录不对：' + REPO);
// 把源码、说明、工具抄进仓库的 app/。源码本来就在那里时，不用抄，更不能删
function source() {
  const APP = path.join(REPO, 'app');
  if (fs.realpathSync(ROOT) !== (fs.existsSync(APP) ? fs.realpathSync(APP) : '')) fs.rmSync(APP, { recursive: true, force: true });
  if (!fs.existsSync(APP)) for (const x of ['src', 'docs', 'tools', 'levels', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'README.md', 'AGENTS.md', '.gitignore']) {
    const p = path.join(ROOT, x); if (fs.existsSync(p)) fs.cpSync(p, path.join(APP, x), { recursive: true, filter: (f) => !/__pycache__|\.pyc$/.test(f) });
  }
}
// --source：只同步说明、检查和工具，不出新包。用户手机上的 App 不变
if (SOURCE) { source(); console.log('只同步了 app/，没有出新包'); process.exit(0); }
// --try 目录：出一份完整的包给人试用、给文案签字，不查、不碰仓库
if (ARGS.includes('--try')) {
  const out = path.resolve(ARGS[ARGS.indexOf('--try') + 1]); fs.rmSync(out, { recursive: true, force: true });
  execSync(`npx vite build --outDir ${JSON.stringify(path.join(out, 'old'))} --emptyOutDir`, { cwd: ROOT, stdio: 'inherit' });
  const link = (from, to, not) => { for (const x of fs.readdirSync(from)) if (!not.includes(x) && !fs.existsSync(path.join(to, x))) fs.symlinkSync(path.join(from, x), path.join(to, x)); };
  link(REPO, out, ['app', 'docs', 'scripts', '.git', 'old']); link(path.join(REPO, 'old'), path.join(out, 'old'), ['assets', 'index.html', 'sw.js']);
  console.log('试用的包在', out, '，打开 /old/ ，没有离线那一份（sw.js）'); process.exit(0);
}
// 出包之前先过检查：不过就不出。--no-check 只给救急用，用了要在交账里写明
if (!ARGS.includes('--no-check')) {
  const step = (name, cmd) => { console.log(`检查：${name}`); try { execSync(cmd, { cwd: ROOT, stdio: 'inherit' }); } catch { console.error(`\n没过：${name}。先修好再出包。`); process.exit(1); } };
  step('类型', 'npx tsc --noEmit');
  step('测试', 'npx vitest run --testTimeout=30000');
  step('文案', 'node tools/lint-copy.mjs');
  if (fs.existsSync(path.join(REPO, '.git'))) {
    // 生成的内容要和稿对得上：重新生成一遍，不许有变化（有人手改了内容，或者改了稿没重新生成）
    step('重新生成内容', 'npm run data --silent');
    const top = execSync('git rev-parse --show-toplevel', { cwd: ROOT, encoding: 'utf8' }).trim();
    const drift = execSync('git status --porcelain -- content', { cwd: top, encoding: 'utf8' }).trim() + execSync('git status --porcelain -- src/data', { cwd: ROOT, encoding: 'utf8' }).trim();
    if (drift) { console.error(`\n没过：生成的内容和稿对不上。看一眼是不是该有的变化，提交了（标题【生成】……）再出包：\n${drift.split('\n').slice(0, 8).join('\n')}`); process.exit(1); }
    const { releases } = await import('./systems.mjs'), last = releases()[0];
    if (last) step(`从 ${last[0]} 起，每个提交只属于一个系统、报过到、规矩问过用户`, `node tools/scope.mjs --commits ${last[1]}`);
    step('交账', 'node tools/handoff.mjs');
  }
}
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
// 从已经上线的那一版出发：没提交的旧包先还原，不然「上一版」会认成自己刚打的那一包，线上那版的脚本被删掉，手里还是旧首页的人就是白屏
const git = (a) => execSync(`git ${a}`, { cwd: REPO, stdio: 'pipe' });
if (fs.existsSync(path.join(REPO, '.git'))) { git('checkout -q HEAD -- old/sw.js old/index.html old/assets'); git('clean -fdq old/assets'); }
const D = path.join(ROOT, 'dist');
const assets = fs.readdirSync(path.join(D, 'assets'));
// 背景人声一份 180 KB，装的时候不下，用到再下
const isLater = (a) => a.endsWith('.mp3'), files = ['./index.html', './mark.svg', './manifest.webmanifest', ...assets.filter((a) => !isLater(a)).map((a) => './assets/' + a)], later = assets.filter(isLater).map((a) => './assets/' + a);
const content = /export const V = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/version.ts'), 'utf8'))[1];
const version = crypto.createHash('sha1').update(assets.join() + fs.readFileSync(path.join(D, 'index.html'))).digest('hex').slice(0, 10);
// 上一版的 assets 留着：正开着旧页面的人还要用。再往前的删掉。哪些是上一版的，看仓库里现在的 sw.js
const HOME = path.join(REPO, 'old'), OUT = path.join(HOME, 'assets'), SW = path.join(HOME, 'sw.js'), old = fs.existsSync(SW) ? fs.readFileSync(SW, 'utf8') : '';
const last = /const FILES = (\[.*\]);/.exec(old), lastLater = /const LATER = (\[.*\]);/.exec(old);
if (last && !old.includes(`'${version}'`)) {
  const keep = [...JSON.parse(last[1]), ...JSON.parse(lastLater?.[1] ?? '[]')].map((f) => path.basename(f));
  for (const f of fs.readdirSync(OUT)) if (!keep.includes(f)) fs.rmSync(path.join(OUT, f), { recursive: true });
}
fs.cpSync(path.join(D, 'assets'), OUT, { recursive: true });
const html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
fs.writeFileSync(path.join(HOME, 'index.html'), html);
// 内容在根目录，不在 old/ 里：网址跟 vite.config.ts 的 from-old 换成一样的
fs.writeFileSync(SW, fs.readFileSync(path.join(ROOT, 'tools/sw.template.js'), 'utf8').replaceAll('`./content/', '`../content/').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)).replace('__LATER__', JSON.stringify(later)).replace('__CONTENT__', content));
source();
console.log('版本', version, '文件', files.length);
console.log('提交的标题写「【检查发布】出包 V17.x」，比上一版大一号（工具靠这个标题认版本，退回的时候用）');
