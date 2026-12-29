/** 测试用：真样子的学习记录。不手写字段，都是照用户那样一下一下用出来的（听、收藏、按没听懂、答题……），用的是记这些事的那几个函数 */
import { UNITS } from '../content';
import { addNote, DAY, dropNote, hear, listenMore, pass, said, stopAt, toggleLater, unstop, visit } from '../engine';
import { answer, lost, mute } from '../review';
import { askKey, noteKey } from '../review/cards';
import { pass as passed } from '../review/group';
import type { Learn, Note } from '../types';
import { emptyLearn } from './shape';

/** 2026-12-01 中午 */
export const T0 = Date.UTC(2026, 11, 1, 4);
export const CLIPS = ['1.1', '1.2', '2.1', '5.3'].flatMap((u) => UNITS[u].clips.slice(0, 5).map((c) => c.id));
const ASKS = ['1.1-Q1', '1.1-Q2', '1.2-Q1', '2.1-Q1'], WORDS = ['袋', '箸', '温める', '会員証', '領収書', '改札'];
/** 固定的随机数：同一个种子，永远同一串 */
export const dice = (seed: number) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2 ** 32; }; };
export const wordNote = (ja: string, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id: `w:${ja}`, kind: 'word', ja, zh: `${ja}的意思`, from: { clip: CLIPS[0], line: 0, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' }, ...x });

/** 从 l 开始接着用：第 from 天起用 days 天，一天做十来件事 */
export function live(l: Learn, seed: number, from: number, days: number): Learn {
  const r = dice(seed), one = <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  for (let d = 0; d < days; d++) for (let i = 0, t = T0 + (from + d) * DAY + Math.floor(r() * 1e6); i < 12; i++, t += 60_000 + Math.floor(r() * 300_000)) {
    const c = one(CLIPS), w = one(WORDS), x = r();
    if (x < 0.25) l = hear(visit(unstop(l, c), { scene: UNITS[c.split('-')[0]].scene, unit: c.split('-')[0] }), c, 20 + r() * 30, t);
    else if (x < 0.33) l = { ...stopAt(l, c, 1 + Math.floor(r() * 4), t), stays: { ...l.stays, [c.split('-')[0]]: { clip: c, line: 2, at: t } } };
    else if (x < 0.38) l = pass(l, c, t);
    else if (x < 0.43) l = listenMore(l, 12, t);
    else if (x < 0.48) l = said(l, c, t);
    else if (x < 0.55) l = toggleLater(l, c, t);
    else if (x < 0.65) l = addNote(l, wordNote(w), t);
    else if (x < 0.67) l = dropNote(l, `w:${w}`, t);
    else if (x < 0.75) l = lost(l, c, Math.floor(r() * 3), t);
    else if (x < 0.93) l = answer(l, askKey(one(ASKS)), { ok: r() < 0.75, how: 'pick', kind: one(['intent', 'yes', 'reply'] as const), v: Math.floor(r() * 6), pace: 'normal' }, t);
    else if (x < 0.97) l = l.cards[noteKey(`w:${w}`)] ? answer(l, noteKey(`w:${w}`), { ok: r() < 0.7, how: 'self', kind: 'word', pace: 'slow' }, t) : l;
    else if (x < 0.985) l = passed(l, one(['1.1', '1.3', '2.1']), t);
    else l = l.cards[`q:${ASKS[0]}`] ? mute(l, `q:${ASKS[0]}`, t) : { ...l, tries: { ...l.tries, 1.2: t } };
  }
  return l;
}
/** 一起用了十天，然后两台各用各的四天 */
export function twoDevices(seed = 7): { was: Learn; phone: Learn; desk: Learn } {
  const was = live(emptyLearn(), seed, 0, 10); return { was, phone: live(was, seed + 1000, 10, 4), desk: live(was, seed + 2000, 10, 4) };
}
