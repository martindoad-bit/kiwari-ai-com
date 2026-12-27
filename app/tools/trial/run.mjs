// 【系统：试用】派几种人把成品用一遍，记成时间线。守则在 docs/试用.md。
// node tools/trial/run.mjs [网址或出包目录] [--who 名字,名字] [--out 目录] [--secs 秒] [--list]
// node tools/trial/run.mjs [网址或出包目录] --guess [--out 目录]    猜一遍：把要猜的屏幕截下来，写成一份空表
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { guess } from './guess.mjs';
import { findPlaywright, Person, report, ROOT, serve } from './kit.mjs';
import { PEOPLE } from './people.mjs';

const opt = { who: '', out: '', secs: '' }, flags = { guess: false }, rest = [], args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) { const k = args[i].replace(/^--/, ''); if (args[i] === '--list') { for (const [n, p] of Object.entries(PEOPLE)) console.log(`${n}　${p.who}`); process.exit(0); } else if (args[i].startsWith('--') && k in flags) flags[k] = true; else if (args[i].startsWith('--') && k in opt) opt[k] = args[++i] ?? ''; else if (args[i].startsWith('--')) stop(`不认识 ${args[i]}`); else rest.push(args[i]); }
function stop(x) { console.error(x); process.exit(1); }

const names = opt.who ? opt.who.split(/[,，、]/).filter(Boolean) : Object.keys(PEOPLE), odd = names.filter((n) => !Object.hasOwn(PEOPLE, n));
if (odd.length) stop(`没有这个人：${odd.join('、')}。有：${Object.keys(PEOPLE).join('、')}`);
if (opt.secs && !(Number(opt.secs) > 0)) stop('--secs 后面写秒数');
const target = rest[0] ?? ROOT, web = /^https?:/.test(target);
if (!web && !fs.existsSync(path.join(target, 'index.html'))) stop(`${path.resolve(target)} 里没有 index.html，不是出好的包`);
const d = new Date(), out = path.resolve(opt.out || path.join(os.tmpdir(), `${flags.guess ? '猜' : '试用'}-${d.getMonth() + 1}-${d.getDate()}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`));

let chromium; try { chromium = findPlaywright(); } catch (e) { stop(e.message); }
const server = web ? null : await serve(path.resolve(target)), url = server?.url ?? target;
// 一次只开一个浏览器，一个人用完再换下一个
const browser = await chromium.launch({ args: ['--mute-audio'] }).catch((e) => { server?.close(); stop(`浏览器打不开。装一个：npx playwright install chromium\n${e.message.split('\n')[0]}`); });
console.log(`试的是：${web ? url : path.resolve(target)}\n记在：${out}\n`);
if (flags.guess) { const ok = await guess({ browser, url, server, out }); await browser.close(); server?.close(); process.exit(ok ? 0 : 1); }
let bad = 0;
for (const name of names) {
  const { who, secs, run } = PEOPLE[name], me = new Person({ browser, url, name, out: path.join(out, name), server, secs: Number(opt.secs) || secs });
  try { await me.start(); await me.open(); await run(me); } catch (e) { bad++; me.put(`！试用脚本断在这儿：${e.message.split('\n')[0]}`); }
  await me.finish().catch(() => {});
  const text = report(me, who); fs.writeFileSync(path.join(me.out, '时间线.md'), text); console.log(`${text}\n${'='.repeat(40)}\n`);
}
await browser.close(); server?.close(); process.exit(bad ? 1 : 0);
