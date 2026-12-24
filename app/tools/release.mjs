// 构建并放进仓库：node tools/release.mjs <仓库目录>
// 只写 index.html、404.html、assets/、sw.js，内容和录音在仓库里原地不动。源码放进 app/。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), REPO = path.resolve(process.argv[2] ?? '');
if (!fs.existsSync(path.join(REPO, 'audio'))) throw new Error('仓库目录不对：' + REPO);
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
const APP = path.join(REPO, 'app');
// 源码本来就在仓库的 app/ 里时，不用抄，更不能删
if (fs.realpathSync(ROOT) !== (fs.existsSync(APP) ? fs.realpathSync(APP) : '')) fs.rmSync(APP, { recursive: true, force: true });
if (!fs.existsSync(APP)) for (const x of ['src', 'docs', 'tools', 'levels', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'README.md', 'AGENTS.md', '.gitignore']) {
  const p = path.join(ROOT, x); if (fs.existsSync(p)) fs.cpSync(p, path.join(APP, x), { recursive: true, filter: (f) => !/__pycache__|\.pyc$/.test(f) });
}
console.log('版本', version, '文件', files.length);
