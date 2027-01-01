// 改完 kiku/ 里的文件跑一遍：按内容算出版本号，写进 sw.js 和 version.js。加 --check 只看对不对
// data/talk.json 不算在内：句数天天改，手机每次都拿新的，不用为它换一版
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { createHash } from 'node:crypto';
const dir = new URL('../', import.meta.url), at = (f) => new URL(f, dir);
const sw = read(at('sw.js'), 'utf8'), ver = read(at('version.js'), 'utf8'), h = createHash('sha256').update(sw.replace(/const VERSION = '.*?'/, "const VERSION = ''"));
for (const f of ['index.html', 'app.js', 'core.js', 'store.js', 'sync.js', 'player.js', 'copy.js', 'board.js', 'update.js', 'read.js', 'style.css', 'board.css', 'read.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'data/pieces.json', 'data/read.json']) h.update(read(at(f)));
const id = h.digest('hex').slice(0, 10), ok = [sw, ver].every((s) => s.includes(`const VERSION = '${id}'`));
if (process.argv.includes('--check')) { if (!ok) { console.error('版本号没更新：node kiku/tools/stamp.mjs'); process.exit(1); } } else if (!ok) {
  const t = new Date(Date.now() + 9 * 3600000), built = `${t.getUTCMonth() + 1} 月 ${t.getUTCDate()} 日 ${t.getUTCHours()}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
  write(at('sw.js'), sw.replace(/const VERSION = '.*?'/, `const VERSION = '${id}'`)); write(at('version.js'), ver.replace(/const VERSION = '.*?', BUILT = '.*?'/, `const VERSION = '${id}', BUILT = '${built}'`));
}
