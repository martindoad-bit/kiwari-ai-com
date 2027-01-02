// 只在自己的电脑上运行。本地生成五组独立的数字密码，标准输出只给 wrangler secret put。
import { randomBytes, randomInt, pbkdf2Sync } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
export function entry(user, password) {
  const salt = randomBytes(16).toString('hex');
  const hash = pbkdf2Sync(password, user + ':' + salt, 100000, 32, 'sha256').toString('hex');
  return { salt, hash, token: randomBytes(32).toString('hex') };
}
if (import.meta.main) {
  if (!process.argv[2] || process.stdout.isTTY) throw Error('指定仓库外的新文件，并用管道将输出交给 wrangler secret put');
  const file = resolve(process.argv[2]), root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  if (!relative(root, file).startsWith('../') || !isAbsolute(process.argv[2])) throw Error('请用仓库外的绝对路径');
  const entries = {}, used = new Set(), lines = ['每日日语  https://kiwari-ai.com/kiku/', '账号           密码', ''];
  for (let i = 1; i <= 5; i++) {
    const user = 'bobodao00' + i;
    let password;
    do { password = String(randomInt(100000000, 1000000000)); } while (used.has(password));
    used.add(password);
    entries[user] = entry(user, password);
    lines.push(user + '     ' + password);
  }
  lines.push('', '001 沿用原记录。请只给每个人自己的那一行。', '在「记录」页底部退出登录后，可换账号。');
  writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
  process.stdout.write(JSON.stringify(entries));
}
