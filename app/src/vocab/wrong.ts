// 【系统：单词】三个错的选哪几个词。先读 docs/系统.md。
/**
 * 要骗得过没真听懂的人：两个读音像的，一个同一张里的。不够的互相补。
 * 绝不能两个都对：意思挨着的（near.ts）、听着一样的，哪一步都不要；两个错的彼此也不能是这样。
 * 四个得是一路的：招呼话跟招呼话摆，片假名跟片假名摆，星期几、几号、几个跟自己那一套摆（suit.ts），长短、词尾、开头的 お 差不多。
 */
import type { Vocab, Word } from './data';
import { isKata, yomi } from './look';
import { mix } from './mix';
import { bends, near, senses, TALK } from './near';
import { beatsOf, keyOf, LIKE, sounds } from './sound';
import { SPARE, suitOf, unitOf } from './suit';

/** 一个词怎么念、中文能写成哪几种长短，算一次留着 */
const kept = new WeakMap<Word, { beats: ReturnType<typeof beatsOf>; key: string; forms: string[]; kana: string }>();
const about = (w: Word) => { let x = kept.get(w); if (!x) { const beats = beatsOf(w.kana); kept.set(w, x = { beats, key: keyOf(beats), forms: formsOf(w.zh), kana: yomi(w) }); } return x; };
/** 一个选项最多几个字：一眼看得完 */
const WIDE = 7;
/** 「带着」「带着；拿着」：头一个意思再长也得写全 */
function formsOf(zh: string): string[] { const out: string[] = []; for (const p of senses(zh)) { const s = out.length ? `${out.at(-1)}；${p}` : p; if (out.length && s.length > WIDE) break; out.push(s); } return out; }
/** 选项里的中文，括号里的说明不写 */
export const brief = (w: Word) => about(w).forms.at(-1)!;
/** 跟对的那个长短最接近的写法 */
const fit = (w: Word, n: number) => about(w).forms.reduce((a, b) => (Math.abs(b.length - n) < Math.abs(a.length - n) ? b : a));

/** 听着一样：橋、箸 */
export const same = (a: Word, b: Word) => about(a).key === about(b).key;
const sets = new WeakMap<Vocab, Map<string, string>>();
/** 在哪一张 */
const setOf = (all: Vocab, id: string) => { let m = sets.get(all); if (!m) sets.set(all, m = new Map(all.books.flatMap((b) => b.sets.flatMap((s) => s.words.map((w): [string, string] => [w, s.name]))))); return m.get(id); };
/** 照分数排，要得的头 n 个。挨不挨着算起来慢，排好了再一个一个看 */
function best(xs: Word[], score: (w: Word) => number, ok: (w: Word) => boolean, n: number): Word[] {
  const out: Word[] = []; for (const { w } of xs.map((w) => ({ w, s: score(w) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)) { if (out.length === n) break; if (ok(w)) out.push(w); }
  return out;
}

/** 选项写成什么：中文，或者日文。日文一律写假名：中文母语的人看见汉字就猜中了（公司→会社、医院→病院），等于没考 */
export type Show = 'zh' | 'kana';
export const written = (w: Word, show: Show, n = 0) => (show === 'zh' ? fit(w, n) : about(w).kana);
/** 开头的 お、ご：四个里只有它带，也看得出来 */
const polite = (s: string) => /^[おご]/.test(s);

/** line：填进句子里的题，给一个「这个词能不能用」。同一张里的先来两个：都是「如果、所以、但是」，光看语法排除不掉 */
export function wrongs(all: Vocab, me: Word, seed: string, show: Show, line?: (w: Word) => boolean): Word[] {
  const zh = show === 'zh', right = zh ? brief(me) : written(me, show), n = right.length, off = (w: Word) => Math.abs(written(w, show, n).length - n), mine = setOf(all, me.id), end = bends(me.ja), { beats } = about(me);
  const words = Object.values(all.words).filter((w) => !same(w, me) && (!line || line(w)) && (zh || isKata(w) === isKata(me)));
  // 招呼话只跟招呼话摆；凑不够的（オッケー）才不管
  const kin = words.filter((w) => TALK.has(w.id) === TALK.has(me.id)), heard = zh ? Object.values(all.words).filter((w) => same(w, me)) : [me];
  // 听音的题，同音的词意思也算对：はやい 是早，也是快
  const ok = (w: Word) => !heard.some((h) => near(h, w)), like = new Map(words.map((w) => [w, sounds(beats, about(w).beats)]));
  const bonus = (w: Word) => (bends(w.ja) === end ? 0.15 : 0) + (setOf(all, w.id) === mine ? 0.1 : 0) + (!zh && polite(about(w).kana) === polite(right) ? 0.1 : 0) - off(w) * (zh ? 0.04 : 0.15);
  const close = best(kin, (w) => (like.get(w)! < LIKE - (zh ? 0 : 0.1) ? 0 : like.get(w)! + bonus(w)), ok, 6), mates = best(kin.filter((w) => setOf(all, w.id) === mine), (w) => 2 + bonus(w) * 2 + like.get(w)! * 0.3, ok, 6);
  const out: Word[] = [], add = (xs: Word[], most: number) => { for (const w of xs) { if (out.length >= most) return; const t = written(w, show, n); if (t !== right && !out.some((x) => x === w || near(x, w) || same(x, w) || written(x, show, n) === t)) out.push(w); } };
  // 成套的：一个读音像的，别的从自己那一套里随便拿。几个（一つ、二つ）够挑的，不拿「一枚、一本」
  const suit = suitOf(me); if (suit) {
    const set = [...Object.values(all.words), ...SPARE].filter((w) => suitOf(w) === suit && !same(w, me) && (!line || line(w)) && ok(w)), unit = suit === 'count' ? set.filter((w) => unitOf(w) === unitOf(me)) : [], from = unit.length > 2 ? unit : set;
    add(mix(best(from, (w) => 1 + sounds(beats, about(w).beats), () => true, 3), `${seed}?${me.id}`), 1); add(mix(unit, `${seed}!${me.id}`), 3); add(mix(from, `${seed}!${me.id}`), 3); if (out.length === 3) return out;
  }
  if (line) add(mix(mates, `${seed}!${me.id}`), 2);
  // 像到这个份上的（びょういん／びよういん），一定拿一个出来考
  if (close[0] && like.get(close[0])! >= 0.85) add([close[0]], out.length + 1);
  if (zh) add(mix(close, `${seed}?${me.id}`), 2);
  else {
    // 看得见假名的题，三个都像对的那个，对的就在正中间，不会也猜得出：再来一个跟头一个错的像的
    if (!line) add(mix(close, `${seed}?${me.id}`), 1);
    const b = out[0] && about(out[0]).beats, chain = b ? best(kin, (w) => { const l = sounds(b, about(w).beats); return l < LIKE - 0.1 ? 0 : l * 1.5 - like.get(w)! * 0.5 + bonus(w) + 0.5; }, ok, 5) : [];
    add(mix(line ? [...close.slice(0, 2), ...chain] : chain, `${seed}+${me.id}`), line ? 3 : 2);
  }
  add(mix(mates, `${seed}!${me.id}`), 3); add(mix(close, `${seed}?${me.id}`), 3);
  for (const xs of [kin, words]) if (out.length < 3) { const more = best(xs, (w) => 2 + like.get(w)! + bonus(w), ok, 12); add(line ? mix(more, `${seed}~${me.id}`) : more, 3); }
  return out;
}
