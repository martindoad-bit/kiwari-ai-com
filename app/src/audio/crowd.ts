/** 嘈杂段落的人声背景：第二个 <audio>，循环放。放不出来就算了，不影响对话 */
import type { Level } from '../types';
import crowd6 from './crowd-6.mp3';
import crowd9 from './crowd-9.mp3';

const FADE = 200;
let el: HTMLAudioElement | null = null;
let src = '';
/** iPhone 上改不了 volume，那就直接开始、直接停；响度做在文件里，所以有两份 */
let fades = true;
let on = false, timer = 0;

function audio() {
  if (el) return el;
  el = new Audio();
  el.loop = true;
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
/** 实战比对话轻 6 dB，其余轻 9 dB。第一次要在点击处理函数里直接调用 */
export function crowdOn(lv: Level) {
  const want = lv === 4 ? crowd6 : crowd9;
  if (on && src === want) return;
  on = true;
  const a = audio();
  if (src !== want) { a.src = src = want; if (fades) a.volume = 0; }
  try { a.play()?.catch(() => {}); } catch { /* 没有背景也照常放对话 */ }
  fade(1);
}
export function crowdOff() {
  if (!on) return;
  on = false;
  fade(0, () => el?.pause());
}
