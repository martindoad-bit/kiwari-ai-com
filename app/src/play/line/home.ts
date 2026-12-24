/** 临时拼起来的句子（手帐里的、各种问法、你要说的）本来在哪：记、问、查词都算在那里，日后找得回去 */
import { useEffect, useState } from 'react';
import { getClip, getUnit, unitOf } from '../../content';
import type { Clip, Line, Phrase } from '../../types';
import { isMade } from '../virtual';

export interface Home { clip: Clip; line: number }
const linesOf = (ps: Phrase[], isMe: boolean): Line[] => ps.map((p) => ({ speaker: '', isMe, ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby?.includes('{') ? { ruby: p.ruby } : {}), recording: p.recording ?? '' }));
const page = (id: string, scene: string, lines: Line[]): Clip => ({ id, title: '', use: 'main', scene, note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' });

async function find(clip: Clip): Promise<(Home | null)[]> {
  const [kind, arg = ''] = clip.id.split('/'), at = (h: Clip, l: Line): Home | null => { const i = h.lines.findIndex((x) => x.recording === l.recording && x.ja === l.ja); return i < 0 ? null : { clip: h, line: i }; };
  if (kind === 'book') return Promise.all(clip.lines.map(async (l) => { const c = l.origin && await getClip(l.origin.clip).catch(() => null); return c ? { clip: c, line: l.origin!.line } : null; }));
  const u = await getUnit(unitOf(arg)), asks = new Map(u.asks.map((a) => [a.id, page(a.id, `${u.name}：${a.intent}`, linesOf(a.variants, false))])), say = page(`${u.id}-say`, u.name, linesOf(u.say, true));
  return clip.lines.map((l) => { const h = kind === 'say' ? say : asks.get([l.q].flat()[0] ?? arg); return h ? at(h, l) : null; });
}
/** 第 i 句本来在哪段对话的第几句。真的对话就是它自己；还没读到、找不到的，先当它就在这里 */
export function useHome(clip: Clip): (i: number) => Home {
  const [xs, set] = useState<(Home | null)[]>([]);
  useEffect(() => { if (!isMade(clip.id)) return; let on = true; find(clip).then((x) => on && set(x), () => {}); return () => { on = false; }; }, [clip]);
  return (i) => xs[i] ?? { clip, line: i };
}
