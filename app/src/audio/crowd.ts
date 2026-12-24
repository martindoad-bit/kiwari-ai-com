/** 嘈杂段落的人声背景：第二个 <audio>，循环放。放不出来就算了，不影响对话 */
import type { Level } from '../types';
import crowd6 from './crowd-6.mp3';
import crowd9 from './crowd-9.mp3';
import { soon } from '../quiet';
import { HUSH } from './engine';

const FADE = 200;
let el: HTMLAudioElement | null = null;
let src = '', next = '';
/** iPhone 上改不了 volume，那就直接开始、直接停；响度做在文件里，所以有两份 */
let fades = true;
let on = false, timer = 0;

function audio() {
  if (el) return el;
  el = new Audio();
  el.volume = 0;
  fades = el.volume === 0;
  return el;
}
function fade(to: 0 | 1, then?: () => void) {
  clearInterval(timer);
  const a = audio();
  if (!fades) { then?.(); return; }
  const from = a.volume, began = performance.now();
  timer = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - began) / FADE);
    a.volume = from + (to - from) * k;
    if (k === 1) { clearInterval(timer); then?.(); }
  }, 16);
}
/** 用哪一份。存到手机时也要带上（src/offline.ts） */
export const crowdFor = (lv: Level) => (lv === 4 ? crowd6 : crowd9);
/** 实战比对话轻 6 dB，其余轻 9 dB。第一次要在点击处理函数里直接调用 */
export function crowdOn(lv: Level) {
  const want = next = crowdFor(lv);
  if (on && src === want) return;
  on = true;
  const a = audio(), play = () => { try { a.play()?.catch(() => {}); } catch { /* 没有背景也照常放对话 */ } };
  // 第一次：在这次点击里先放一下无声，iPhone 才许它等会儿自己响
  if (!src) { a.src = src = HUSH; play(); }
  // 一份 180 KB，对话出了声再读，别抢对话的
  soon(() => {
    if (!on || next !== want) return;
    if (src !== want) { a.src = src = want; a.loop = true; if (fades) a.volume = 0; }
    play(); fade(1);
  });
}
export function crowdOff() {
  if (!on) return;
  on = false;
  fade(0, () => el?.pause());
}
