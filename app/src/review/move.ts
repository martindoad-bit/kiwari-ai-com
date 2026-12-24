/** V16 的东西搬进复习；在旧版里收藏的、拿掉的，回来时对上。纯函数 */
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { keyOf } from '../play/list';
import type { Card, From, Learn } from '../types';
import { askKey, clipKey, noteKey, noteOf, put, take, topicOf, WAIT } from './cards';

/** 摊开在几天里；一天最多先来几样 */
const SPAN = 14, DAILY = 6;
/** 比较熟的从第几关算起 */
const KNOWN = 2;

interface Old { key: string; from: From; at: number; known: boolean }
/** V16 里答过的问，一问一样：各种说法里有一种上次没答对，就算没过 */
function askedIn(learn: Learn): Old[] {
  const by = new Map<string, Old>();
  for (const [k, a] of Object.entries(learn.asks)) {
    const id = /^(.+-Q\d+)(\/\d+)?$/.exec(k)?.[1]; if (!id) continue;
    const o = by.get(id); by.set(id, { key: askKey(id), from: 'drill', at: Math.max(a.at, o?.at ?? 0), known: a.streak > 0 && (o?.known ?? true) });
  }
  return [...by.values()];
}
/** 旧版只记着每段停在第几句，V17 记的是每件事停在哪：各取最近的一处；最近听完的那段也算，「接着听」才接得上。已经记着更近的不动 */
function staysIn(learn: Learn): Learn['stays'] {
  const stays = { ...learn.stays }, put = (clip: string, line: number, at: number) => { const u = keyOf(clip); if (at > (stays[u]?.at ?? 0)) stays[u] = { clip, line, at }; };
  const xs = Object.entries(learn.clips).filter(([id]) => headOf(id)); for (const [id, c] of xs) if (c.stop) put(id, c.stop, c.stopAt || c.at || 1);
  const last = xs.filter(([, c]) => c.heard && !c.stop).sort((a, b) => b[1].at - a[1].at)[0]; if (last) put(last[0], 0, last[1].at || 1);
  return stays;
}
/**
 * 第一次打开 V17：收藏的词、说法、句子、对话，一问一答里答过的，都放进复习。
 * 点过「记住了」「会了」的、上次答对的，算比较熟：从 7 天那一关起，摊在接下来两周里。别的一天几样，新的先来，今天就有。停在哪也接过来。
 */
export function moveIn(learn: Learn, now: number): Learn {
  const today = dayNo(now), olds: Old[] = [
    ...learn.book.map((n): Old => ({ key: noteKey(n.id), from: 'keep', at: n.at, known: !!n.known })),
    ...Object.entries(learn.clips).flatMap(([id, c]): Old[] => (c.later ? [{ key: clipKey(id), from: 'keep', at: c.later, known: false }] : [])),
    ...askedIn(learn),
  ].filter((x) => !learn.cards[x.key]).sort((a, b) => b.at - a.at);
  const cards: Record<string, Card> = {}, lay = (xs: Old[], step: number, day: (i: number) => number) => xs.forEach((x, i) => { cards[x.key] = { from: x.from, at: x.at || now, step, due: today + day(i), tried: [] }; });
  // 同一件事收藏过、也答过：一样的日子来，不来两回
  const seen = new Set<string>(), first = (x: Old) => { const t = topicOf(learn, x.key); return !seen.has(t) && !!seen.add(t); };
  const fresh = olds.filter((x) => !x.known && first(x)), known = olds.filter((x) => x.known && first(x)), rest = olds.filter((x) => !fresh.includes(x) && !known.includes(x));
  const per = Math.max(DAILY, Math.ceil(fresh.length / SPAN));
  lay(fresh, 0, (i) => Math.floor(i / per)); lay(known, KNOWN, (i) => 1 + Math.floor((i * (SPAN - 1)) / Math.max(1, known.length)));
  const by = new Map(Object.entries(cards).map(([k, c]) => [topicOf(learn, k), c]));
  for (const x of rest) { const c = by.get(topicOf(learn, x.key))!; cards[x.key] = { ...c, from: x.from, at: x.at || now }; }
  return { ...learn, stays: staysIn(learn), cards: { ...cards, ...learn.cards } };
}
/** 退回旧版用了几天再回来：那边新收藏的放进来，那边拿掉的一起拿掉；那边答过的问也接上 */
export function catchUp(learn: Learn, was: Learn, now: number): Learn {
  let l: Learn = { ...learn, stays: staysIn(learn) };
  for (const n of l.book) l = put0(l, noteKey(n.id), now);
  for (const [id, c] of Object.entries(l.clips)) if (c.later) l = put0(l, clipKey(id), now);
  // 对话：他收藏过、在那边拿掉的才拿掉。一组最后默认走的那段，从来就不在收藏里，走过了要记得
  for (const [k, c] of Object.entries(l.cards)) if ((k[0] === 'n' && !noteOf(l, k)) || (k[0] === 'c' && c.from !== 'drill' && !l.clips[k.slice(2)]?.later)) l = take(l, k);
  const news = Object.fromEntries(Object.entries(l.asks).filter(([k, a]) => a.at > (was.asks[k]?.at ?? 0)));
  for (const x of askedIn({ ...l, asks: news })) if (!l.cards[x.key]) { l = put(l, x.key, 'drill', now); if (x.known) l = { ...l, cards: { ...l.cards, [x.key]: { ...l.cards[x.key], step: 1, due: dayNo(now) + WAIT[1] } } }; }
  return l;
}
/** 没有的才放。点过「不用再问」的，还是不问 */
const put0 = (l: Learn, key: string, now: number) => (l.cards[key] ? l : put(l, key, 'keep', now));
