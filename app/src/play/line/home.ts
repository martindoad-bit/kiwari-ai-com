/** 连着放的那几句本来在哪：收藏、问、查词都算在那里，日后找得回去 */
import { useEffect, useState } from 'react';
import { getClip, getUnit, unitOf } from '../../content';
import type { Clip, Line, Phrase } from '../../types';
import { isMade } from '../list';

export interface Home { clip: Clip; line: number }
const linesOf = (ps: Phrase[], isMe: boolean): Line[] => ps.map((p) => ({ speaker: '', isMe, ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby?.includes('{') ? { ruby: p.ruby } : {}), recording: p.recording ?? '' }));
const page = (id: string, scene: string, lines: Line[]): Clip => ({ id, title: '', use: 'main', scene, note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' });

/** 一段对话；一问的各种说法（1.1-Q1）、怎么答（1.1-Q1/r）、你要怎么说（1.4-say），当成一段来找 */
async function pageOf(id: string): Promise<Clip | null> {
  if (!/-(Q\d+(\/r)?|say)$/.test(id)) return getClip(id);
  const u = await getUnit(unitOf(id)); if (id.endsWith('-say')) return page(id, u.name, linesOf(u.say, true));
  const mine = id.endsWith('/r'), a = u.asks.find((x) => x.id === id.replace(/\/r$/, '')); return a ? page(id, `${u.name}：${a.intent}`, linesOf(mine ? a.replies : a.variants, mine)) : null;
}
async function find(l: Line): Promise<Home | null> {
  const id = l.origin?.clip ?? [l.q].flat()[0], c = id ? await pageOf(id).catch(() => null) : null; if (!c) return null;
  const at = l.origin && c.lines[l.origin.line]?.ja === l.ja ? l.origin.line : c.lines.findIndex((x) => x.ja === l.ja); return at < 0 ? null : { clip: c, line: at };
}
/** 第 i 句本来在哪段对话的第几句。真的对话就是它自己；还没读到、找不到的，先当它就在这里 */
export function useHome(clip: Clip): (i: number) => Home {
  const [xs, set] = useState<(Home | null)[]>([]);
  useEffect(() => { if (!isMade(clip.id)) return; let on = true; Promise.all(clip.lines.map(find)).then((x) => on && set(x), () => {}); return () => { on = false; }; }, [clip]);
  return (i) => xs[i] ?? { clip, line: i };
}
