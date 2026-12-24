/** 这一句有没有别的说法。只认同一问、意思一样的：「多少钱」「往哪走」那种一句一个样的，行和不行都有的，都不算换个说法 */
import { useEffect, useState } from 'react';
import { getUnit, unitOf } from '../../content';
import { calm } from '../../quiet';
import { isOpen, othersOf, splits, type Heap } from '../../steps/ask';
import type { Ask, Clip, Line, Variant } from '../../types';
import { rubyParts } from '../../ui/text';
import { plainKana } from './match';

type Said = Pick<Line, 'ja' | 'kana' | 'ruby'>;
const sound = (kana: string) => plainKana({ ja: '', kana }).replaceAll('は', '');
/** 怎么念。は 说不说都行，两边一起去掉（お箸 的 は 也去掉了，两边都去就不碍事） */
const reading = (l: Said) => (l.ruby?.includes('{') ? rubyParts(l.ruby).map((x) => (typeof x === 'string' ? x : x[1])).join('') : l.kana || l.ja).replaceAll('\u200b', '');
/** 一行里常有好几句：「いらっしゃいませー。袋ご利用ですかー？」。有问句的只要问句，一句问句都没有的都要 */
const cut = (s: string) => { const xs = s.match(/[^。？?！!…]+[。？?！!…]*/g) ?? [], q = xs.filter((x) => /[？?]/.test(x)); return q.length ? q : xs; };
/** 换几个字，答法还是一边的 */
const plain = (s: string) => s.replace(/とか、?/g, '').replace(/だいじょうぶ|よろしかった/g, 'よろしい').replace(/でしょうか|でいらっしゃいますか/g, 'ですか');
/** 光这几个字一样不算数：「お一つでよろしいですか」是要，「お箸はよろしいですか」是不要 */
const TAIL = new RegExp(`(?:${['よろしいですか', 'になりますか', 'しますか', 'ですか', 'ますか'].map(sound).join('|')})$`);
const same = (a: string, b: string) => { let n = 0; while (n < a.length && n < b.length && a.at(-1 - n) === b.at(-1 - n)) n++; return n; };
const sideOf = (v: Pick<Variant, 'ja' | 'yes'>) => v.yes ?? (isOpen(v) ? 'open' : 'rest');
/**
 * 对话里的一句，常常跟各种说法都差几个字，可是答「はい」等于什么要认得出：「レジ袋は大丈夫ですか」跟「袋よろしいですか」是一边的。
 * 看最后几个音跟哪一句一样得最多。拿不准的、两边都问了的（店内ですか？お持ち帰りですか？），给 null。
 */
export function sideFor(l: Said & Pick<Line, 'q'>, ask: Ask): string | null {
  const known = ask.variants.filter((v) => !v.off).map((v) => ({ side: sideOf(v), k: sound(plain(reading(v))) })), all = sound(plain(reading(l))), whole = known.find((x) => x.k === all); if (whole) return whole.side;
  const said = cut(reading(l)), sides = new Set<string>(); if (said.filter((s) => /[？?]/.test(s)).length > [l.q ?? []].flat().length) return null;
  for (const s of said.map((x) => sound(plain(x)))) {
    const need = Math.max(5, (TAIL.exec(s)?.[0].length ?? 0) + 1), fit = known.map((x) => ({ side: x.side, n: s === x.k ? Infinity : same(s, x.k) })), best = Math.max(...fit.map((x) => x.n));
    if (best >= need) for (const x of fit) if (x.n === best) sides.add(x.side);
  }
  if (!sides.size && isOpen({ ja: cut(l.ja).at(-1)!.replace(/どうぞ|どちらも|どっちも/g, '') })) return 'open';
  return sides.size === 1 ? [...sides][0] : null;
}
const isSide = (h: Heap, side: string | null) => side !== null && side === (h.yes ?? (h.open ? 'open' : h.rest ? 'rest' : null));

export interface Ways { ask: Ask; heaps: Heap[] }
/** 一句 → 它在问的那几问，各有哪些别的说法，跟它答法一边的在前。没有就是空的 */
export function waysFor(l: Said & Pick<Line, 'isMe' | 'q'>, asks: ReadonlyMap<string, Ask>): Ways[] {
  if (l.isMe) return [];
  return [l.q ?? []].flat().flatMap((id) => {
    const ask = asks.get(id); if (!ask || ask.kind) return [];
    const me = reading(l), said = new Set([me, ...cut(me)].map(sound)), all = othersOf(ask, (p) => said.has(sound(reading(p)))), side = splits(ask) ? sideFor(l, ask) : null;
    return all.length ? [{ ask, heaps: [...all.filter((h) => isSide(h, side)), ...all.filter((h) => !isSide(h, side))] }] : [];
  });
}
const NONE: ReadonlyMap<string, Ask> = new Map();
/** 这一段里问到的几问。短对话的内容本来就读好了，当场就有；长对话要去别的几件事里找，等空下来再读 */
export function useAsks(clip: Clip): ReadonlyMap<string, Ask> {
  const [x, set] = useState(NONE);
  useEffect(() => {
    let on = true; const units = [...new Set(clip.lines.flatMap((l) => [l.q ?? []].flat()).map(unitOf))]; if (!units.length) return;
    const get = () => Promise.all(units.map((u) => getUnit(u))).then((us) => new Map(us.flatMap((u) => u.asks.map((a) => [a.id, a] as const))));
    (units.length === 1 && clip.id.startsWith(`${units[0]}-`) ? get() : calm(get)).then((m) => { if (on) set(m); }, () => {});
    return () => { on = false; };
  }, [clip]);
  return x;
}
