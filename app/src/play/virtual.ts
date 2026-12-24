/** 临时拼起来的「对话」：复习的连着放。没有整段录音，一句一个录音，播放页照样能放、能循环、锁屏接着响 */
import { factorOf } from '../audio/timing';
import { canSay } from '../audio/voice';
import { getClip } from '../content';
import { lineOf as placeOf, show } from '../review/show';
import type { Clip, Line } from '../types';
import { isMade } from './list';

/** 复习里的一样，变成一句。对话不进来，它自己就是一段 */
async function lineOf(key: string): Promise<Line[]> {
  const x = await show(key).catch(() => null); if (!x || x.how === 'talk' || !x.said) return [];
  const id = key.slice(2), cut = id.lastIndexOf('/'), from = typeof x.to === 'object' && x.to ? x.to : key[0] === 'm' ? { clip: id.slice(0, cut), line: Number(id.slice(cut + 1)) || 0 } : null;
  const home = from && await getClip(from.clip).catch(() => null), l = home?.lines[from!.line];
  return [{ speaker: '', isMe: x.how === 'say', ...x.said, ...(l ? { rate: factorOf(home, l.isMe) } : {}), ...(from ? { origin: { ...from, at: placeOf(x) } } : {}), ...(key[0] === 'q' ? { q: id } : key[0] === 'n' ? { note: id } : {}) }];
}
/** hands/键,键：照写的先后。没有录音的（自己加的）手机念；手机没有日语声音就不放进来 */
async function makeClip(id: string): Promise<Clip | null> {
  // 同一句既收藏了又按过没听懂，只放一回
  const got = (await Promise.all(id.slice(6).split(',').map((k) => lineOf(decodeURIComponent(k))))).flat(), all = got.filter((l, i) => got.findIndex((x) => x.ja === l.ja && x.recording === l.recording) === i), lines = all.every((l) => l.recording) || await canSay() ? all : all.filter((l) => l.recording);
  return lines.length ? { id, title: '', use: 'main', scene: '', note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' } : null;
}
/** 一段对话，真的、临时拼的都行 */
export const loadClip = (id: string): Promise<Clip | null> => (isMade(id) ? makeClip(id) : getClip(id));
