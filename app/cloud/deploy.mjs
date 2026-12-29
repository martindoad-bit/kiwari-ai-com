// 把云放到 Cloudflare 上。GitHub 的「部署云」点一下跑的就是它（deploy.yml.txt），自己电脑上也能跑：
//   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… npm run deploy
// 一遍做完：找库，没有就建 → 建表（建过的跳过）→ 换一把新的 SECRET → 放上去 → 打开看一眼活着没有。跑几遍都行。
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = import.meta.dirname, NOW = path.join(HERE, 'wrangler.now.json'), bin = path.join(HERE, 'node_modules/.bin/wrangler');
const conf = JSON.parse(fs.readFileSync(path.join(HERE, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')), [db] = conf.d1_databases;
const say = (s) => { console.log(`\n${s}`); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n\n`); };
const stop = (s) => { say(`✗ ${s}`); process.exit(1); };
/** 认得出的毛病，说清楚怎么办 */
const HELP = [
  [/Authentication error|Invalid access token|\b(10000|10001|9109|9106|6003)\b/, '钥匙不对，或者少勾了权限。照「部署.md」第 4、5 步重新做一把，贴到 CLOUDFLARE_API_TOKEN 里（同名的直接盖掉）。'],
  [/Could not route to|\b7003\b/, '账号的编号不对。照「部署.md」第 6 步重新贴一遍 CLOUDFLARE_ACCOUNT_ID。'],
  [/workers\.dev subdomain/, 'Cloudflare 上还没起过 workers.dev 的名字：打开 Workers & Pages 那一页，照提示起一个，再来。'],
];
function wrangler(args, what) {
  const r = spawnSync(bin, args, { cwd: HERE, encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } }), out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status !== 0) { console.log(out); stop(`${what}没成。${HELP.find(([re]) => re.test(out))?.[1] ?? '把上面红的那几行贴给 AI 看。'}`); }
  return r.stdout;
}
for (const k of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) if (!process.env[k]?.trim()) stop(`还没有 ${k}：照「部署.md」贴到 GitHub 的 Secrets 里。`);

/** 列出来的 JSON 前面可能夹着别的话 */
const find = () => { const s = wrangler(['d1', 'list', '--json'], '看有没有库'); return JSON.parse(s.slice(s.search(/^\[/m))).find((x) => x.name === db.database_name)?.uuid; };
let id = find();
if (!id) { wrangler(['d1', 'create', db.database_name, '--location', 'apac'], '建库'); id = find(); if (!id) stop('库建了，可是找不到它。再跑一遍试试。'); say(`✓ 建了一个库：${db.database_name}`); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kiwari-')), secret = path.join(dir, 'secret.json');
// 半路停下也要收拾干净：钥匙不留在盘上
process.on('exit', () => { fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(NOW, { force: true }); });
fs.writeFileSync(NOW, JSON.stringify({ ...conf, d1_databases: [{ ...db, database_id: id }] }, null, 2));
wrangler(['d1', 'migrations', 'apply', db.database_name, '--remote', '-c', NOW], '建表'); say('✓ 表建好了');
// 每次换一把新的，谁都不用记：只管没用掉的验证码，登录着的不受影响
fs.writeFileSync(secret, JSON.stringify({ SECRET: randomBytes(32).toString('hex') }), { mode: 0o600 });
const out = wrangler(['deploy', '-c', NOW, '--secrets-file', secret], '放上去');
const url = /https:\/\/[^\s]+\.workers\.dev/.exec(out)?.[0]; if (!url) { console.log(out); stop('放上去了，可是没看到网址。把上面的贴给 AI 看。'); }
say(`✓ 放上去了：${url}`);

// 头一回的网址要等一会儿才通
let last = '';
for (let n = 0; n < 12; n++) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(10_000) }); last = (await r.text()).slice(0, 200); if (r.ok && last === '云开着') break; } catch (e) { last = String(e.cause?.code ?? e.message); }
  await new Promise((ok) => setTimeout(ok, 5000));
}
if (last !== '云开着') stop(`打开看了一眼，不对：${last}`);
say('✓ 打开看过了：云开着');
const home = /const HOME = '([^']*)'/.exec(fs.readFileSync(path.join(HERE, '../src/cloud/where.ts'), 'utf8'))?.[1];
if (home !== url) say(`App 里写的地址是 ${home || '空的'}，跟这个不一样：把 app/src/cloud/where.ts 里的 HOME 改成 ${url}`);
say('接下来：跟 AI 说「云开着了，把开关打开」。');
