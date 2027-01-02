import { brokenRecord } from './broken'; // 要在第一行：赶在 store 读记录之前
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import App, { formPages, lines, speaking, start, words } from './App';
import { wake } from './audio';
import { getHas, getSays, getWords } from './content';
import { FLAGS } from './flags';
import { loadForms } from './forms/data';
import { moveOnce } from './memory/move';
import { getLines } from './phrases';
import { deck } from './play/deck';
import { playClip, playMix, playUnit } from './play/open';
import { tabs, work } from './pages/packs';
import { boot, later, soon } from './quiet';
import { getLearn, setPrefs } from './store';
import { getVocab } from './vocab';

addEventListener('click', wake, { once: true, capture: true });

boot(); deck.boot();
// 老课程学过的词先搬进单词，再画页面：不会先看见 0，再跳成几百
moveOnce();
// 开发时能在控制台里、测试脚本里直接叫
if (import.meta.env.DEV) Object.assign(window, { brokenRecord, deck, playUnit, playMix, playClip, getLearn, setPrefs });
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// 离线能用：外壳、练过的内容和录音留在本机（tools/sw.template.js）。开发时不开
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // 第一次打开时，内容、画和头几段录音是它接管之前读的，没留下来：照原来的地址再要一次。浏览器自己那儿还有，不用重下
  sw.addEventListener('controllerchange', () => {
    const seen = new Set(performance.getEntriesByType('resource').map((x) => x.name).filter((x) => /\/content\/|\/audio\/|\/art\//.test(x)));
    for (const url of seen) fetch(url).catch(() => {});
  });
  // 装的时候会把整个外壳下一遍（晚读的那几页也在里面），所以也等第一段录音出了声
  later(() => sw.register('./sw.js'));
}
// 常点的几页（单词、句子、口语、复习和我的）：眼前这页画出来以后就读，不过正等着录音的时候让一让。没定过难度的，首页的绿键是「先听几句」，它最先
const begin = FLAGS.start ? [start.get] : [], near = [...(getLearn().prefs.grade ? [] : begin), ...(FLAGS.words ? [words.get] : []), ...(FLAGS.lines ? [lines.get] : []), speaking.get, tabs.get];
setTimeout(() => soon(async () => { for (const f of near) await f().catch(() => {}); }), 1_200);
// 晚读的那几页，还有句库、词库、变形库、词典、说法表、反查表：先读好，点了马上有，没网时也有。什么时候算「有空」看 quiet.ts。变形不在首页上，要多点一下，不跟上面的抢，只在这里读
for (const f of [...near, ...begin, ...(FLAGS.forms ? [formPages.get] : []), work.get, ...(FLAGS.lines ? [getLines] : []), ...(FLAGS.words ? [getVocab] : []), ...(FLAGS.forms ? [loadForms] : []), getWords, getSays, getHas]) later(f);
