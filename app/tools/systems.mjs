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
