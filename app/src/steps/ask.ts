/** 一件事的各种问法：怎么排、哪个词几乎都有、下一句抽哪一句。纯函数，测试在 ask.test.ts */
import { PLAIN } from '../data/plain-kanji';
import type { Ask, Learn, Level, Phrase, QuickItem, Unit, Variant } from '../types';
import { BREAK, plainOf, rubyParts } from '../ui/text';

/** 一句。key 是「1.1-Q1」「1.1-Q1/r」「1.4-say」，i 是第几句；id 是两个连起来，搜索点进来、记进手帐都用它 */
export interface Item<P extends Phrase = Phrase> { id: string; key: string; i: number; p: P }
const item = <P extends Phrase>(key: string, i: number, p: P): Item<P> => ({ id: `${key}/${i}`, key, i, p });

/** 问的是同一件事，可是有的答「はい」是要、有的是不要：最容易答反，分开排。本来就在说不同的事的不分，写在每句后面 */
export const splits = (ask: Ask) => !ask.kind && new Set(ask.variants.flatMap((v) => (v.yes && !v.off ? [v.yes] : []))).size > 1;
/**
 * 一件事的各种问法，容易的在前；会答反的，先按答「はい」等于什么分堆，说不上的在最后。
 * 播放页拼「对话」时也用它（play/virtual.ts），两边是同一个顺序，「从这句放」才对得上。
 */
export function waysOf(ask: Ask): Item<Variant>[] {
  const heaps = splits(ask) ? [...new Set(ask.variants.map((v) => v.yes).filter(Boolean))] : [], heap = (v: Variant) => { const i = heaps.indexOf(v.yes); return i < 0 ? heaps.length : i; };
  return ask.variants.map((v, i) => item(ask.id, i, v)).filter((x) => !x.p.off).sort((x, y) => heap(x.p) - heap(y.p) || x.p.lv - y.p.lv);
}
export const sayOf = (unit: Unit): Item[] => unit.say.map((p, i) => item(`${unit.id}-say`, i, p));

/** 问法自带的答法从这个号往后排，跟 replies 的号不会撞 */
const OWN = 100;
const bare = (s: string) => s.replace(/[\s\u200b、。？?！!・…ー〜～]/g, '');
/** 这件事可以怎么答：编辑写的几句，加上各种问法自带的，一样的只留一句 */
export function repliesOf(ask: Ask): Item[] {
  const out = ask.replies.map((p, i) => item(`${ask.id}/r`, i, p)), seen = new Set(out.map((x) => bare(x.p.ja)));
  for (const { i, p } of waysOf(ask)) if (p.reply && !seen.has(bare(p.reply.ja))) { seen.add(bare(p.reply.ja)); out.push(item(`${ask.id}/r`, OWN + i, p.reply)); }
  return out;
}
/** 不管哪种问法都说得通的几句。说的内容不一样的（多少钱、怎么走）、行和不行都有的，没有这样的话：只看每句自己的 */
export const usualReplies = (ask: Ask): Item[] => (ask.kind ? [] : repliesOf(ask).filter((x) => x.i < OWN));
/** 这一句可以怎么答：own 是配着这一句录的；more 是这件事通用的几句 */
export function answersTo(ask: Ask, variant: number): { own: Item | null; more: Item[] } {
  const reply = ask.variants[variant]?.reply, own = (reply && repliesOf(ask).find((x) => bare(x.p.ja) === bare(reply.ja))) || null;
  return { own, more: usualReplies(ask).filter((x) => x.id !== own?.id) };
}

/* ---------- 几种问法里都有的词 ---------- */
/** 一个词：写出来的字、念出来的音。找的是耳朵抓得住的，念法不一样就不是同一个（朝＝あさ／ちょう） */
export interface Key { word: string; read: string }
export interface Shared extends Key { /** 给人看的念法，带着后面都有的那个假名：しはら → しはらい */ say: string; /** 几种里有它 */ n: number }
const KATA = /[ァ-ヶー]{2,}/g, HIRA = /^[ぁ-ん]/;
/** 接在别的词后面，头一个音变浊：ふくろ → レジぶくろ。听着还是它 */
const soft = (s: string) => (s[0] ?? '').normalize('NFD')[0] + s.slice(1);
/** 汉字后面这些多半是助词，不是这个词的一截 */
const PARTICLE = /[はがをにでとのもへやかよねさまだな、。？！]/;
const partsOf = (p: Phrase) => rubyParts((p.ruby ?? p.ja).replaceAll(BREAK, ''));
/** 这一句里有没有这个词，念法也要对 */
export const hasWord = (p: Phrase, w: Key): boolean => (w.word === w.read ? p.ja.includes(w.word) : partsOf(p).some((x) => typeof x !== 'string' && wordAt(x, w)));
const wordAt = ([base, read]: [string, string], w: Key) => base.includes(w.word) && soft(read).includes(soft(w.read));
/** 至少一半的问法里都有的词，最多两个。说不准的不给：少于 3 种、不到一半的，都不算 */
export function sharedIn(ps: Phrase[]): Shared[] {
  const need = Math.max(3, Math.ceil(ps.length / 2)), all = new Map<string, { word: string; read: string }>();
  for (const p of ps) {
    for (const x of partsOf(p)) if (typeof x !== 'string' && !/\d/.test(x[0]) && !PLAIN.has(x[0])) all.set(`${x[0]}/${soft(x[1])}`, all.get(`${x[0]}/${soft(x[1])}`) ?? { word: x[0], read: x[1] });
    for (const k of plainOf(p.ruby ?? p.ja).replaceAll(BREAK, '').match(KATA) ?? []) if (!PLAIN.has(k)) all.set(k, { word: k, read: k });
  }
  const hits = [...all.values()].flatMap((w): Shared[] => {
    const on = ps.filter((p) => hasWord(p, w)); if (on.length < need) return [];
    if (w.word === w.read) return [{ ...w, say: w.read, n: on.length }];
    // 「しはら」不是一个词：后面都接着「い」的，一起写成「しはらい」。先写不变浊的那种念法
    const read = on.flatMap((p) => partsOf(p).flatMap((x) => (typeof x !== 'string' && x[0] === w.word ? [x[1]] : []))).sort((a, b) => Number(a !== soft(a)) - Number(b !== soft(b)))[0] ?? w.read;
    const tails = on.map((p) => { const xs = partsOf(p), i = xs.findIndex((x) => typeof x !== 'string' && wordAt(x, w)), t = xs[i + 1]; return typeof t === 'string' ? t : ''; });
    let tail = ''; for (const c of tails[0].slice(0, 2)) if (HIRA.test(c) && !PARTICLE.test(c) && tails.every((t) => t.startsWith(tail + c))) tail += c; else break;
    // 只有一个音的（ま、き）听不出来是什么
    return read.length + tail.length > 1 ? [{ word: w.word, read, say: read + tail, n: on.length }] : [];
  });
  // 「カード」和「ポイントカード」只留出现得多的；一样多的留长的
  hits.sort((a, b) => b.n - a.n || b.word.length - a.word.length);
  return hits.filter((x, i) => !hits.slice(0, i).some((y) => y.word.includes(x.word) || x.word.includes(y.word))).slice(0, 2);
}
/** 这个词在这一句的第几个字到第几个字，画底色用。没有是 null */
export function spanOf(p: Phrase, w: Key): { s: number; e: number } | null {
  if (w.word === w.read) { const s = p.ja.indexOf(w.word); return s < 0 ? null : { s, e: s + w.word.length }; }
  let pos = 0;
  for (const x of partsOf(p)) {
    if (typeof x === 'string') { pos += x.length; continue; }
    if (wordAt(x, w)) { const s = pos + x[0].indexOf(w.word); return { s, e: s + w.word.length }; }
    pos += x[0].length;
  }
  return null;
}

/** 几件事合成一件来用：一起问、一起做。编号都带着自己是哪一处的，不会撞。名字由页面写 */
export const mergeUnits = (us: Unit[]): Unit => (us.length < 2 ? us[0] : {
  ...us[0], asks: us.flatMap((u) => u.asks), say: us.flatMap((u) => u.say), keywords: us.flatMap((u) => u.keywords), clips: us.flatMap((u) => u.clips), tests: us.flatMap((u) => u.tests), bank: us.flatMap((u) => u.bank),
  same: us.flatMap((u) => u.same ?? []), extra: us.flatMap((u) => u.extra ?? []),
});

/* ---------- 一问一答：下一句 ---------- */
/** 问哪几件事、哪几个难度；空 = 都要。missed：只要没听出来的 */
export interface Pick { asks: string[]; levels: Level[]; missed: boolean }
export const ALL: Pick = { asks: [], levels: [], missed: false };
export const keyOf = (q: QuickItem) => `${q.ask}/${q.variant}`;
const missedIn = (learn: Learn, q: QuickItem) => (learn.asks[keyOf(q)]?.streak ?? 0) < 0;
export const poolFor = (learn: Learn, unit: Unit, p: Pick): QuickItem[] => unit.asks.filter((a) => !p.asks.length || p.asks.includes(a.id))
  .flatMap((a) => waysOf(a).filter((x) => x.p.recording).map((x) => ({ ask: a.id, variant: x.i, lv: x.p.lv })))
  .filter((q) => (!p.levels.length || p.levels.includes(q.lv)) && (!p.missed || missedIn(learn, q)));
/** 随便抽一句：问得最少的先，所以全问过一轮才会重来；同一件事尽量不连着问。rand 是 0 到 1 */
export function nextItem(pool: QuickItem[], past: QuickItem[], rand: number): QuickItem | null {
  if (!pool.length) return null;
  const times = new Map<string, number>(); for (const q of past) times.set(keyOf(q), (times.get(keyOf(q)) ?? 0) + 1);
  const n = (q: QuickItem) => times.get(keyOf(q)) ?? 0, last = past.at(-1), other = pool.filter((q) => !last || q.ask !== last.ask), least = Math.min(...pool.map(n));
  const fresh = pool.filter((q) => n(q) === least), best = [fresh.filter((q) => other.includes(q)), other.length ? [] : fresh.filter((q) => !last || keyOf(q) !== keyOf(last)), fresh].find((x) => x.length)!;
  return best[Math.min(best.length - 1, Math.floor(rand * best.length))];
}
