import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import App from './App';
import { wake } from './audio';
import { getHas, getSays, getWords } from './content';

addEventListener('click', wake, { once: true, capture: true });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// 词典、说法表、反查表：等首页画完、没别的事了先读好，点词时马上有，没网时也有
setTimeout(() => { for (const f of [getWords, getSays, getHas]) f().catch(() => {}); }, 2500);

// 离线能用：外壳、练过的内容和录音留在本机（tools/sw.template.js）。开发时不开
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // 第一次打开时，内容多半是它接管之前读的，没留下来：把读过的内容照原来的地址再要一次
  sw.addEventListener('controllerchange', () => {
    const seen = new Set(performance.getEntriesByType('resource').map((x) => x.name).filter((x) => x.includes('/content/')));
    for (const url of seen) fetch(url).catch(() => {});
  });
  addEventListener('load', () => { sw.register('./sw.js').catch(() => {}); });
}
