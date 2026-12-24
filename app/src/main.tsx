import { brokenRecord } from './broken'; // 要在第一行：赶在 store 读记录之前
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import App from './App';
import { wake } from './audio';
import { getHas, getSays, getWords } from './content';
import { deck } from './play/deck';
import { playClip, playHands, playMix, playUnit } from './play/open';
import { tabs, work } from './pages/packs';
import { boot, later, soon } from './quiet';
import { getLearn, setPrefs } from './store';

addEventListener('click', wake, { once: true, capture: true });

boot(); deck.boot();
// 开发时能在控制台里、测试脚本里直接叫
if (import.meta.env.DEV) Object.assign(window, { brokenRecord, deck, playUnit, playMix, playClip, playHands, getLearn, setPrefs });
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
// 常点的几页（复习、我的）：眼前这页画出来以后就读，不过正等着录音的时候让一让
setTimeout(() => soon(() => { tabs.get().catch(() => {}); }), 1_200);
// 晚读的那几页，还有词典、说法表、反查表：先读好，点词时马上有，没网时也有。什么时候算「有空」看 quiet.ts
for (const f of [tabs.get, work.get, getWords, getSays, getHas]) later(f);
