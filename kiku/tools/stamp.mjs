// 改完 kiku/ 里的文件跑一遍：按内容算出版本号写进 sw.js。加 --check 只看对不对
// data/talk.json 不算在内：句数天天改，手机每次都拿新的，不用为它换一版
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { createHash } from 'node:crypto';
const dir = new URL('../', import.meta.url), at = (f) => new URL(f, dir);
const sw = read(at('sw.js'), 'utf8'), bare = sw.replace(/const VERSION = '.*?'/, "const VERSION = ''"), h = createHash('sha256').update(bare);
for (const f of ['index.html', 'app.js', 'core.js', 'store.js', 'sync.js', 'player.js', 'copy.js', 'board.js', 'style.css', 'board.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'data/pieces.json']) h.update(read(at(f)));
const want = bare.replace("const VERSION = ''", `const VERSION = '${h.digest('hex').slice(0, 10)}'`);
if (process.argv.includes('--check')) { if (want !== sw) { console.error('sw.js 的版本号没更新：node kiku/tools/stamp.mjs'); process.exit(1); } } else write(at('sw.js'), want);
