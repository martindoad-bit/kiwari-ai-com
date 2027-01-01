// 全 App 一个声音：iPhone 只让「点过的那个元素」接着自己放，所以一直用同一个 <audio> 换录音
const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); el.preservesPitch = true; el.webkitPreservesPitch = true;
// 第一次点屏幕时先放一小段无声，把这个元素解开。之后从存储里取录音要等一下，也照样放得出来。换成无声了，src 要清掉：不清，下一次放同一篇会以为录音还在，放的是这段无声，一开口就「放完」
const HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let open = false;
addEventListener('click', () => { if (open) return; open = true; if (!job) { src = ''; el.src = HUSH; el.play()?.catch(() => { open = !!job; }); } }, true);
let job = null, raf = 0, edge = 0, src = '', want = null;
const settle = () => { if (want === null || el.readyState < 1) return; if (Math.abs(el.currentTime - want) > .08 && !el.seeking) el.currentTime = want; else if (!el.seeking) want = null; };
for (const e of ['loadedmetadata', 'canplay', 'seeked']) el.addEventListener(e, settle);
function check() {
  if (!job || want !== null) return;
  const t = el.currentTime; job.tick?.(t);
  if (job && job.to != null && t >= job.to - .02) return finish();
  clearTimeout(edge); if (job?.to != null && !el.paused) edge = setTimeout(check, Math.max(8, (job.to - t) / el.playbackRate * 1000));
}
function frame() { check(); if (job && !el.paused) raf = requestAnimationFrame(frame); }
function finish() { const j = job; job = null; cancelAnimationFrame(raf); clearTimeout(edge); if (!el.ended) el.pause(); j?.done?.(true); }
el.addEventListener('timeupdate', () => { settle(); check(); });
el.addEventListener('playing', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); job?.state?.(true); });
el.addEventListener('ended', () => { if (job) finish(); });
el.addEventListener('pause', () => { if (job && !el.ended) job.state?.(false); });
el.addEventListener('error', () => { if (job) { const j = job; job = null; src = ''; j.fail?.(); } });
/** 放 url 的 from 到 to 秒。返回一个 Promise：放完 true，被别的打断 false */
export function play(url, { from = 0, to = null, rate = 1, tick, state } = {}) {
  stop();
  return new Promise((ok) => {
    job = { to, tick, state, done: ok, fail: () => ok(false) };
    if (src !== url) { el.src = src = url; }
    want = from; if (el.readyState >= 1) el.currentTime = from;
    el.defaultPlaybackRate = el.playbackRate = rate;
    const mine = job;
    el.play()?.catch((e) => { if (job === mine && e?.name !== 'AbortError') { job = null; ok(false); } });
  });
}
export function stop() { const j = job; job = null; cancelAnimationFrame(raf); clearTimeout(edge); if (!el.paused) el.pause(); j?.done?.(false); }
export const pause = () => el.pause();
export const resume = () => { if (job) el.play()?.catch(() => {}); };
export const active = () => !!job;
export const playing = () => !!job && !el.paused;
export const time = () => want ?? el.currentTime;
export const seek = (t) => { if (job) { el.currentTime = t; job.tick?.(t); } };
export const setRate = (r) => { el.defaultPlaybackRate = el.playbackRate = r; };

/** 录自己的声音。录完马上放开麦克风：不放开，iPhone 的声音会一直从听筒出来 */
let stream = null, rec = null, ask = 0;
export const canRecord = () => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
function mime() { const a = document.createElement('audio'), xs = /Apple/.test(navigator.vendor) ? ['audio/mp4', 'audio/webm;codecs=opus'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']; return xs.find((t) => MediaRecorder.isTypeSupported(t) && a.canPlayType(t)); }
const hang = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; rec = null; };
/** 开始录，回一个 { stop(): Promise<Blob|null> }。等麦克风打开的时候被 hangUp 叫停了，就当场放开，回 null */
export async function record() {
  hang(); const me = ++ask, got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  if (me !== ask) { got.getTracks().forEach((t) => t.stop()); return null; } stream = got;
  const type = mime(), parts = [], r = rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  r.start();
  return { stop: () => new Promise((ok) => { const out = () => { if (rec === r) hang(); ok(parts.length ? new Blob(parts, { type: r.mimeType || type }) : null); }; if (r.state === 'inactive') out(); else { r.onstop = out; r.stop(); } }) };
}
export const hangUp = () => { ask++; if (rec && rec.state !== 'inactive') { rec.onstop = null; try { rec.stop(); } catch { /* 已经停了 */ } } hang(); };
