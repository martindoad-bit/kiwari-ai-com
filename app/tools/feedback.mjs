/** 用户对每个系统说过什么（docs/反馈.md）。node tools/feedback.mjs 页·复习：念那一栏；不写名字：全部没结的 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const text = readFileSync(fileURLToPath(new URL('../docs/反馈.md', import.meta.url)), 'utf8');
export const OPEN = ['不同意', '要谈', '等他'];
/** 系统名 → 每一行 [哪天, 他说的, 现在, 状态] */
export const feedback = Object.fromEntries(text.split(/^## /m).slice(1).map((s) => [s.split('\n')[0].trim(), s.split('\n').filter((l) => /^\| 20/.test(l)).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()))]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const name = process.argv[2], show = (k, rows) => { if (rows.length) console.log(`【${k}】\n${rows.map(([day, said, now, state]) => `　${state}｜${day}｜${said}　→ ${now}`).join('\n')}`); };
  if (name) { show('全部系统', feedback['全部系统']); if (feedback[name]) show(name, feedback[name]); else console.log(`【${name}】他还没说过什么`); }
  else { for (const [k, rows] of Object.entries(feedback)) show(k, rows.filter((r) => OPEN.includes(r[3]))); }
}
