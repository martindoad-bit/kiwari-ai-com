// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 本子里有哪些、各是哪件事的；哪一问会了、哪件事熟了。纯函数，规则见 docs/产品设计.md 第 3、4 节 */
import { UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import type { Learn } from '../types';
import { idOf, noteOf, openOf, spotOf, zhOnly } from './cards';
import { isSmall } from './small';
import { mineAt } from './turns';

/** 听 ／ 说 ／ 词和说法 ／ 对话 */
export type How = 'ear' | 'say' | 'word' | 'talk';
const YOURS = /(-say|\/r)$/;
export function howOf(learn: Learn, key: string): How {
  if (key[0] === 'c') return 'talk';
  if (key[0] === 'q') return 'ear';
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined, at = n?.from ?? spotOf(key);
  if (n && n.kind !== 'line') return 'word';
  if (YOURS.test(at.clip)) return 'say';
  if (!(mineAt(at.clip, at.line) || (n?.own && !n.id.startsWith('o:')))) return 'ear';
  // 听的时候按了「没听懂」的，哪怕是他自己那句：先听懂了，再让他说
  return openOf(learn, key).some((x) => x.lane === 'ear') ? 'ear' : 'say';
}
/**
 * 一段对话、一问、一句答法是哪件事里的。长对话的编号（1.L1）里没有写是哪件事，照名册：串着几件的，算同一个地方里的头一件，跟播放页写的（play/list.ts 的 homeOf）一样。
 * 对话的编号一律从这儿问，别直接用 unitOf：它只认得 1.1-01，拿到 1.L1 还给你 1.L1。没有这件事、那段撤了的，是 null
 */
export function homeUnit(id: string): string | null {
  const h = headOf(id), u = h && 'units' in h ? h.units.find((x) => UNITS[x]?.scene === h.scene) ?? h.units[0] : unitOf(id); return UNITS[u] ? u : null;
}
/** 是哪件事里的（1.1）：在哪段对话里听到的，就是那件事。便利店也有人这么问，可他是在定食屋没听懂的，写定食屋。自己加的没有 */
export function unitIn(learn: Learn, key: string): string | null {
  const src = key[0] === 'q' ? learn.cards[key]?.src : undefined, id = src ? spotOf(`m:${src}`).clip : key[0] === 'n' ? noteOf(learn, key)?.from.clip : key[0] === 'm' ? spotOf(key).clip : idOf(key);
  return id ? homeUnit(id) : null;
}

/** 在不在：收藏的那条删了、那段对话撤了，就当没有。只有中文的也不算：放进来时就点了「不再复习」，可从旧版的记录搬过来的，没有那个记号 */
const real = (learn: Learn, key: string) => (key[0] === 'n' ? !zhOnly(idOf(key)) && !!noteOf(learn, key) : unitIn(learn, key) !== null);
/** 复习里全部的东西。点了「不再复习」的不算；「はい、わかりました」这样谁都会的短答也不算（small.ts），他自己收藏的、真没说出来过还没过来的除外 */
export const keysOf = (learn: Learn): string[] => Object.keys(learn.cards).filter((k) => !learn.cards[k].off && real(learn, k) && (learn.cards[k].from === 'keep' || !isSmall(k) || openOf(learn, k).length > 0));

/* ---------- 会了、熟了 ---------- */
const NEED = 0.6, REST = 7;
/** 这一问会了没有。什么时候算会，看 cards.ts 的 bloom */
export const askKnown = (learn: Learn, ask: string): boolean => learn.blooms[ask] !== undefined;
/** 开了花的每一问：在哪个地方、哪件事、第几天开的，最近开的在前。「会了的」那页用 */
export const bloomed = (learn: Pick<Learn, 'blooms'>): { scene: number; unit: string; ask: string; at: number }[] =>
  Object.entries(learn.blooms).flatMap(([ask, at]) => { const unit = unitOf(ask), u = UNITS[unit]; return u ? [{ scene: u.scene, unit, ask, at }] : []; }).sort((a, b) => b.at - a.at || (a.ask < b.ask ? -1 : 1));
/** 没有人问话的几件事（价格、广播）：听过的、题库里答对的，攒够这么多，最早的过了七天，就可以试 */
const ENOUGH = 8;
/** 一件事到哪了。tryNow：六成的问开了花，就可以试没听过的（花本身已经隔了几天）；没有人问话的事，还是要过七天。试过没过的，七天以后再来。done：熟了 */
export function unitState(learn: Learn, unit: string, now = Date.now()): { asks: number; known: number; tryNow: boolean; done: boolean } {
  const u = UNITS[unit], asks = u?.asks ?? 0, done = !!learn.done[unit], tried = learn.tries[unit], today = dayNo(now);
  if (!u) return { asks, known: 0, tryNow: false, done };
  const days = asks ? Array.from({ length: asks }, (_, i) => learn.blooms[`${unit}-Q${i + 1}`]).filter((d) => d !== undefined).sort((a, b) => a - b)
    : [...u.clips.filter((c) => learn.clips[c.id]?.heard).map((c) => learn.clips[c.id].at), ...Object.keys(learn.bank).filter((k) => unitOf(k) === unit && learn.bank[k].last).map((k) => learn.bank[k].at)].map(dayNo).sort((a, b) => a - b);
  const need = asks ? Math.ceil(asks * NEED) : Math.max(1, Math.min(ENOUGH, Math.ceil((u.clips.length + u.bank) * NEED))), at = days[asks ? need - 1 : 0];
  return { asks, known: asks ? days.length : 0, tryNow: !done && days.length >= need && (asks > 0 || today - at >= REST) && !(tried !== undefined && today - dayNo(tried) < REST), done };
}
/** 「没听过的，试 5 句」过了 */
export const pass = (learn: Learn, unit: string, now: number): Learn => ({ ...learn, done: { ...learn.done, [unit]: learn.done[unit] ?? now } });
