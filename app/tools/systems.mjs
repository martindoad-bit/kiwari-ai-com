// 系统归属表（tools/systems.json）的读法。scope.mjs、back.mjs 共用。
// 路径都相对源码目录（app/）写；仓库根目录的东西写成 ../art/…
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/systems.json'), 'utf8'));
const rules = map.systems.map((s) => ({ ...s, re: new RegExp(s.paths) }));
/** 这个文件归哪个系统 */
export const sysOf = (p) => rules.find((r) => r.re.test(p));
/** 测试跟着它测的那个系统走：deck.test.ts 是「播放」的。按系统查范围、按系统退回，都用这个 */
export const homeOf = (p) => sysOf(p.replace(/\.(test|fixture)(\.tsx?)$/, '$2'));
export const sh = (cmd, cwd) => execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
export const TOP = sh('git rev-parse --show-toplevel', ROOT).trim();
/** 源码目录在仓库里叫什么：'app'；源码自己就是仓库时是空的 */
export const PRE = path.relative(fs.realpathSync(TOP), fs.realpathSync(ROOT)).replace(/\\/g, '/');
/** 仓库里的路径 → 相对源码目录的路径 */
export const rel = (f) => (!PRE ? f : f.startsWith(PRE + '/') ? f.slice(PRE.length + 1) : '../' + f);
/** 反过来 */
export const abs = (p) => (!PRE ? p : p.startsWith('../') ? p.slice(3) : PRE + '/' + p);
export const git = (a, cwd = TOP) => sh(`git -c core.quotepath=off ${a}`, cwd).split('\n').filter(Boolean);
/**
 * 上线过的版本：[名字, 提交]，新的在前。认两样：提交标题「【检查发布】出包 V17.1」，和 tools/releases.json 里记的老版本。
 * 不靠 git 标记：有的环境推不了标记，别人的副本里也不一定有。
 */
export const releases = () => {
  const out = [];
  for (const l of git('log --format=%H%x09%s --grep="^【检查发布】出包"')) { const [h, t] = l.split('\t'), m = /出包\s*[Vv]([\d.]+)/.exec(t ?? ''); if (m && !out.some((x) => x[0] === 'v' + m[1])) out.push(['v' + m[1], h]); }
  const old = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/releases.json'), 'utf8'));
  for (const [v, h] of Object.entries(old)) if (/^v\d/.test(v) && !out.some((x) => x[0] === v)) out.push([v, h]);
  return out;
};
/** 纪律的版本（docs/系统.md「七条」末尾那一行）：「第 N 版 · 暗号」。给提交号，就看那个提交里写的；没有这一行就是 null */
export const ruleOf = (commit) => {
  let doc = ''; try { doc = commit ? git(`show ${commit}:${abs('docs/系统.md')}`).join('\n') : fs.readFileSync(path.join(ROOT, 'docs/系统.md'), 'utf8'); } catch { return null; }
  return /^纪律版本：(第 \d+ 版 · \S+)$/m.exec(doc)?.[1] ?? null;
};
