import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import App from './App';
import { getUnit } from './content';
import { getLearn } from './store';
import { wake } from './audio';

addEventListener('click', wake, { once: true, capture: true });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// 离线能用：外壳、练过的内容和录音留在本机（tools/sw.template.js）。开发时不开
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // 第一次打开时，内容多半是它接管之前读的，没留下来：等当前小节读完，照原来的地址再要一次
  sw.addEventListener('controllerchange', () => {
    const id = getLearn().unit;
    if (id) void getUnit(id).then(() => {
      const e = performance.getEntriesByType('resource').find((x) => x.name.includes(`/content/${id}.json`));
      return e && fetch(e.name);
    }).catch(() => {});
  });
  addEventListener('load', () => { sw.register('./sw.js').catch(() => {}); });
}
