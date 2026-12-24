/** 播放页底部：大按钮现在是什么、上面那一行写什么；顶上写在放哪张列表。纯函数，测试在 now.test.ts */
import { SCENES, unitOf, UNITS } from '../content';
import { askName, common, phrases, place, play } from '../copy';
import { headOf, sceneNoOf } from '../engine';
import type { Clip, Way } from '../types';
import type { Before, DeckView } from './deck';
import { wayName } from './steps';
import { isMade } from './virtual';

/** 大按钮现在点下去会怎样 */
export type Main = 'load' | 'pause' | 'play' | 'next' | 'said' | 'again' | 'retry';
export interface Now {
  main: Main; text: string;
  /** you 该他说了；bad 放不出来。停着等他点的，大按钮上写着「下一句」，这一行照旧写第几句 */
  tone: 'calm' | 'you' | 'bad';
  /** 留空的倒数，几秒。0 不画 */
  ring: number;
}
/** 比这还短的停顿只是换口气，不写也不倒数，免得一闪 */
const SHORT = 0.9;

export function nowOf(v: Pick<DeckView, 'clip' | 'lost' | 'line' | 'phase' | 'waiting' | 'hush' | 'playing' | 'loading' | 'solo' | 'ended' | 'error' | 'offline' | 'weak' | 'slept' | 'lap' | 'model'>, way: Pick<Way, 'gap' | 'laps' | 'mine'>): Now {
  const t = play.now, { clip } = v, l = clip?.lines[v.line], calm = (main: Main, text: string, ring = 0): Now => ({ main, text, tone: 'calm', ring });
  if (v.offline) return calm('pause', v.weak ? t.slow : t.offline);
  if (!clip || !l) return calm(v.lost === 'failed' ? 'retry' : v.playing ? 'load' : 'play', '');
  const n = clip.lines.length, by = l.isMe ? common.you : l.speaker;
  // 手帐里的叫「条」，跟顶上一样；是谁说的，气泡在左在右看得出来
  const spot = clip.id.startsWith('book') ? play.head.note(v.line + 1, n) : t.line(l.recording ? by : '', v.line + 1, n);
  const where = l.recording ? spot : `${t.spoken} · ${spot}`;
  if (v.waiting) return v.phase === 'turn' ? { main: 'said', text: t.turn, tone: 'you', ring: 0 } : { main: 'next', text: where, tone: 'calm', ring: 0 };
  if (v.playing) {
    if (v.loading) return calm('load', t.loading);
    if (v.phase === 'between') return v.hush < SHORT ? calm('pause', where) : calm('pause', v.lap > 1 ? t.lap(v.lap, way.laps) : t.between, v.hush);
    if (v.phase === 'turn') return { main: 'pause', text: t.turn, tone: 'you', ring: v.hush };
    if (v.phase === 'gap' && v.hush >= SHORT && way.mine === 'play' && typeof way.gap === 'number' && way.gap > 0) return { main: 'pause', text: t.echo, tone: 'you', ring: v.hush };
    return calm('pause', v.model ? t.model : v.solo?.loop ? t.solo : where);
  }
  if (v.error) return { main: 'retry', text: v.error, tone: 'bad', ring: 0 };
  if (v.slept) return calm(v.ended ? 'again' : 'play', t.slept);
  if (v.ended) return calm('again', t.ended);
  return calm('play', where);
}

/** 挑的这些在哪几处，写名牌。一处都没挑就是全部 */
const signsIn = (places: string[]) => { const on = new Set(places.map((p) => (p.includes('.') ? UNITS[p]?.scene : Number(p)))); return SCENES.filter((s) => !on.size || on.has(s.no)).map((s) => place.signs[s.no]); };
const signAt = (id: string) => (headOf(id) ? place.signs[sceneNoOf(id)] ?? '' : '');
/** 顶上两行：在放什么、放到哪。intents：一件事的编号 → 内容里写的那句「问你要不要袋子」 */
export function headingOf(v: Pick<DeckView, 'src' | 'ids' | 'at' | 'line'>, clip: Clip | null, intents: Record<string, string> = {}): { name: string; at: string } {
  const { src, ids, at, line } = v, id = ids[at], t = play.head;
  if (!id) return { name: '', at: '' };
  if (isMade(id)) {
    const n = clip?.lines.length ?? 0, [kind, arg = ''] = id.split('/'), spot = n ? t.line(line + 1, n) : '';
    if (kind === 'book') return { name: play.made.book, at: [arg === 'last' && play.made.lastBook, arg === 'scene' && place.signs[Number(id.split('/')[2])], n && t.note(line + 1, n)].filter(Boolean).join(' · ') };
    if (kind === 'ask') return { name: intents[arg] ? askName(intents[arg]) : play.made.asks, at: n ? phrases.ways(n, intents[arg] ?? '') : '' };
    // 好几件事连着放：写现在这一句在问哪件
    const q = clip?.lines[line]?.q, now = kind === 'asks' && typeof q === 'string' && intents[q] ? askName(intents[q]) : '';
    return { name: now || (kind === 'say' ? play.made.mine : play.made.asks), at: [place.signs[UNITS[unitOf(arg)]?.scene], spot].filter(Boolean).join(' · ') };
  }
  const name = src?.by === 'filter' ? t.places(signsIn(src.filter.places)) : src?.by === 'later' ? common.names.later : src?.by === 'heard' ? common.names.heard : signAt(id);
  return { name, at: t.clip(at + 1, ids.length) };
}
/** 插进来听别的时候，顶上那条「回到……」写哪里 */
export function beforeOf(b: Before): string {
  const { name } = headingOf(b, null), made = isMade(b.ids[b.at]);
  return play.goBack(name, made ? play.at(b.line + 1) : play.head.nth(b.at + 1));
}
/** 列表不止一处时，场合上面写这一段是在哪儿 */
export const severalPlaces = (v: Pick<DeckView, 'src'>) => { const { src } = v; return src?.by === 'filter' ? signsIn(src.filter.places).length > 1 : src?.by === 'later' || src?.by === 'heard' || src?.by === 'search'; };

/** 现在的放法写成一行，给「听这些」下面用：「一句一停 · 每段 2 遍」。平常的连着听返回空的 */
export function wayLine(way: Way): string {
  const t = play.wayLine, name = wayName(way), gaps = play.fine.gaps, out: string[] = [];
  if (name) { if (name !== 'flow') out.push(play.ways[name]); }
  else {
    // 自己拨出来的，四种里都不是：拨了什么写什么
    if (way.times > 1) out.push(t.times(way.times));
    if (way.gap === 'wait') out.push(t.wait); else if (way.gap) out.push(t.gap(gaps[way.gap]));
    if (way.mine !== 'play') out.push(way.mine === 'after' ? t.after : t.quiet);
  }
  if (way.laps > 1) out.push(t.laps(way.laps));
  // 一句一停这些，放完一段本来就停；连着听本来就接着放。跟平常不一样才写
  const flows = !name || name === 'flow'; if (flows !== way.next) out.push(flows ? t.stop : t.go);
  return out.join(' · ');
}
