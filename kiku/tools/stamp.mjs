// 改完 kiku/ 里的文件跑一遍：按内容算出是哪一版，写进 version.js 和 files.json。加 --check 只看对不对。不跑，手机上拿不到新的
// files.json 是手机换新版时照着核对的单子：files 每个文件的内容，差一个字都不收；data 内容随时换，不核对；art 图。App 多用一个文件，加在这里
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { createHash } from 'node:crypto';
const FILES = ['index.html', 'app.js', 'core.js', 'store.js', 'session.js', 'sync.js', 'player.js', 'copy.js', 'board.js', 'update.js', 'stock.js', 'read.js', 'talk.js', 'words.js', 'deck.js', 'style.css', 'board.css', 'read.css', 'talk.css', 'words.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
/** 对话句数天天改，手机每次都拿新的，不用为它换一版 */
const DATA = ['data/pieces.json', 'data/books.json', 'data/dict.json'], LOOSE = ['data/talk.json'];
const ART = ['town', 'i-wen-speak', 'i-ting-listen', 'i-ting-done', 'i-stamp', 'i-flower', 'm-agency', 'm-station', 'm-home', 'i-tower', 'i-dango', 'i-taiyaki', 'i-ramen', 'i-phone', 'i-huahua-speak', 'i-huahua', 'i-huahua-joy', 'i-key', 'i-wen-done', 'i-toast', 'i-milk', 'i-sandwich', 'm-cafe', 'm-florist'];
const dir = new URL('../', import.meta.url), at = (f) => new URL(f, dir), sum = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16), load = (f) => { try { return read(at(f), 'utf8'); } catch { return ''; } };
const hash = (fs) => Object.fromEntries(fs.map((f) => [f, sum(read(at(f)))])), files = hash(FILES), data = hash(DATA), version = sum(JSON.stringify([files, data, ART])).slice(0, 10);
const old = load('files.json') ? JSON.parse(load('files.json')) : {}, was = load('version.js');
const list = (built, t) => JSON.stringify({ version, built, at: t, files: { ...files, 'version.js': sum(load('version.js')) }, data: { ...data, ...Object.fromEntries(LOOSE.map((f) => [f, null])) }, art: ART }, null, 1) + '\n';
const ok = was.includes(`VERSION = '${version}'`) && load('files.json') === list(old.built, old.at);
if (process.argv.includes('--check')) { if (!ok) { console.error('版本号没更新：node kiku/tools/stamp.mjs'); process.exit(1); } } else if (!ok) {
  const now = Date.now(), t = new Date(now + 9 * 3600000), built = `${t.getUTCMonth() + 1} 月 ${t.getUTCDate()} 日 ${t.getUTCHours()}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
  write(at('version.js'), was.replace(/VERSION = '.*?', BUILT = '.*?'/, `VERSION = '${version}', BUILT = '${built}'`)); write(at('files.json'), list(built, now));
}
