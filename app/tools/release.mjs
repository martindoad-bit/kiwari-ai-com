// 【系统：出包】出包就是准备上线，要用户同意。只同步说明用 --source。先读 docs/系统.md。
// 构建并放进仓库：node tools/release.mjs <仓库目录>　　只同步说明和工具、不出新包：加 --source
// 只写 index.html、404.html、assets/、sw.js，内容和录音在仓库里原地不动。源码放进 app/。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
const ARGS = process.argv.slice(2), SOURCE = ARGS.includes('--source');
const ROOT = path.resolve(import.meta.dirname, '..'), REPO = path.resolve(ARGS.find((x) => !x.startsWith('--')) ?? '');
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
    let tag = ''; try { tag = execSync('git describe --tags --abbrev=0 --match "v*"', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* 还没有标记 */ }
    if (tag) step(`从 ${tag} 起，一个提交只属于一个系统`, `node tools/scope.mjs --commits ${tag}`);
  }
}
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
// 从已经上线的那一版出发：没提交的旧包先还原，不然「上一版」会认成自己刚打的那一包，线上那版的脚本被删掉，手里还是旧首页的人就是白屏
const git = (a) => execSync(`git ${a}`, { cwd: REPO, stdio: 'pipe' });
if (fs.existsSync(path.join(REPO, '.git'))) { git('checkout -q HEAD -- sw.js index.html 404.html assets'); git('clean -fdq assets'); }
const D = path.join(ROOT, 'dist');
const assets = fs.readdirSync(path.join(D, 'assets'));
// 背景人声一份 180 KB，装的时候不下，用到再下
const isLater = (a) => a.endsWith('.mp3'), files = ['./index.html', './mark.svg', './manifest.webmanifest', ...assets.filter((a) => !isLater(a)).map((a) => './assets/' + a)], later = assets.filter(isLater).map((a) => './assets/' + a);
const content = /export const V = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/content.ts'), 'utf8'))[1];
const version = crypto.createHash('sha1').update(assets.join() + fs.readFileSync(path.join(D, 'index.html'))).digest('hex').slice(0, 10);
// 上一版的 assets 留着：正开着旧页面的人还要用。再往前的删掉。哪些是上一版的，看仓库里现在的 sw.js
const OUT = path.join(REPO, 'assets'), SW = path.join(REPO, 'sw.js'), old = fs.existsSync(SW) ? fs.readFileSync(SW, 'utf8') : '';
const last = /const FILES = (\[.*\]);/.exec(old), lastLater = /const LATER = (\[.*\]);/.exec(old);
if (last && !old.includes(`'${version}'`)) {
  const keep = [...JSON.parse(last[1]), ...JSON.parse(lastLater?.[1] ?? '[]')].map((f) => path.basename(f));
  for (const f of fs.readdirSync(OUT)) if (!keep.includes(f)) fs.rmSync(path.join(OUT, f), { recursive: true });
}
fs.cpSync(path.join(D, 'assets'), OUT, { recursive: true });
const html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
fs.writeFileSync(path.join(REPO, 'index.html'), html);
fs.writeFileSync(path.join(REPO, '404.html'), html);
fs.writeFileSync(path.join(REPO, 'sw.js'), fs.readFileSync(path.join(ROOT, 'tools/sw.template.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)).replace('__LATER__', JSON.stringify(later)).replace('__CONTENT__', content));
for (const f of ['registerSW.js', ...fs.readdirSync(REPO).filter((x) => x.startsWith('workbox-'))]) fs.rmSync(path.join(REPO, f), { force: true });
source();
console.log('版本', version, '文件', files.length);
