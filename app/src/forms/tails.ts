// 【系统：变形】词尾：有哪些形、每种形有哪些键、一个词该按哪个。先读 docs/系统.md、docs/寺子屋.md。
/**
 * 对的那个样子永远听变形库的（Word.shapes）。这里另有一张「照规矩该变什么」的小表，只拿来说错在哪：
 * 跟规矩对不上的，就是例外（行く、ある、いい）；按了别的类的词尾，就是认错了类。
 */
import type { Of, Word } from './data';

/** 学的先后。「接着练」照它往下走 */
export const ORDER: Record<Of, readonly string[]> = { verb: ['type', 'masu', 'te', 'ta', 'nai', 'dic', 'can', 'yo', 'ba', 'do', 'pass', 'make'], adj: ['a-nai', 'a-ta', 'a-te', 'a-ku', 'a-na'] };
/** 基本的五种，也是「一口气说」说的那五种，照说的先后 */
export const BASE: Record<Of, readonly string[]> = { verb: ['masu', 'te', 'ta', 'nai', 'dic'], adj: ORDER.adj };
/** 放进句子的键有哪几种形，照这个先后写下来；出成一组题的时候，一题一个次序（group.ts 的 deal）。练到「再往上」的，六种一起摆 */
export const LINE: Record<Of, readonly (readonly (readonly string[])[])[]> = { verb: [[['dic', 'masu', 'te'], ['ta', 'nai']], [['can', 'yo', 'ba'], ['do', 'pass', 'make']]], adj: [[['a-nai', 'a-ta', 'a-te'], ['a-ku', 'a-na']]] };
/** 放进句子容易混的，同一排键里的，最像的在前：只练一种形的时候，掺的就是它们。不在一排键里的掺了没用，看键就知道不是它 */
export const ALIKE: Record<string, readonly string[]> = { masu: ['dic', 'ta'], te: ['ta', 'dic'], ta: ['te', 'dic'], nai: ['te', 'dic'], dic: ['masu', 'nai'], can: ['pass', 'yo'], yo: ['do', 'can'], ba: ['do', 'can'], do: ['yo', 'ba'], pass: ['can', 'make'], make: ['pass', 'can'], 'a-nai': ['a-ta', 'a-te'], 'a-ta': ['a-nai', 'a-te'], 'a-te': ['a-ku', 'a-ta'], 'a-ku': ['a-te', 'a-na'], 'a-na': ['a-ku', 'a-te'] };

/**
 * 每种形一套键，一行三到五个。照五十音排，二类那个（直接加上去的）放最后一个；两类共用一个键的，留在五十音的位置。
 * 里头有几个是专给人按错的，按了才知道错在哪：するの那个（して）、没浊的（んて）、あない、の。
 */
const KEYS: Record<string, string> = {
  type: '1 2 3',
  masu: 'います きます ぎます します ちます|にます びます みます ります ます',
  te: 'いて いで して って|んて んで て',
  ta: 'いた いだ した った|んた んだ た',
  nai: 'あない かない がない さない|しない たない なない ばない|まない らない わない ない',
  dic: 'う く ぐ す つ|ぬ ぶ む る する',
  can: 'える ける げる せる|てる できる ねる べる|める れる られる',
  yo: 'おう こう ごう しよう|そう とう のう ぼう|もう ろう よう',
  ba: 'えば けば げば すれば せば|てば ねば べば めば れば',
  do: 'い え け げ|しろ せ て ね|べ め れ ろ',
  pass: 'あれる かれる がれる される たれる|なれる ばれる まれる られる われる',
  make: 'あせる かせる がせる させる たせる|なせる ばせる ませる らせる わせる',
  'a-nai': 'くない じゃない よくない',
  'a-ta': 'かった だった よかった',
  'a-te': 'くて で よくて',
  'a-ku': 'く に よく',
  'a-na': 'い な の',
};
const rows = Object.fromEntries(Object.entries(KEYS).map(([f, s]) => [f, s.split('|').map((r) => r.split(' '))]));
/** 一种形的键，一行一行的。没有这种形给空的 */
export const keysOf = (form: string): string[][] => (Object.hasOwn(rows, form) ? rows[form] : []);

/* ---------- 照规矩该变什么 ---------- */
const KANA: Record<string, string> = { う: 'わいうえお', く: 'かきくけこ', ぐ: 'がぎぐげご', す: 'さしすせそ', つ: 'たちつてと', ぬ: 'なにぬねの', ぶ: 'ばびぶべぼ', む: 'まみむめも', る: 'らりるれろ' };
const TE: Record<string, string> = { う: 'って', つ: 'って', る: 'って', む: 'んで', ぶ: 'んで', ぬ: 'んで', く: 'いて', ぐ: 'いで', す: 'して' };
/** 一类：这个词尾变成什么 */
export function one(end: string, form: string): string | undefined {
  const r = KANA[end]; if (!r) return undefined;
  switch (form) {
    case 'masu': return `${r[1]}ます`; case 'te': return TE[end]; case 'ta': return TE[end].replace('て', 'た').replace('で', 'だ'); case 'nai': return `${r[0]}ない`; case 'dic': return end;
    case 'can': return `${r[3]}る`; case 'yo': return `${r[4]}う`; case 'ba': return `${r[3]}ば`; case 'do': return r[3]; case 'pass': return `${r[0]}れる`; case 'make': return `${r[0]}せる`;
  }
  return undefined;
}
/** 二类：直接加上去的 */
export const TWO: Record<string, string> = { masu: 'ます', te: 'て', ta: 'た', nai: 'ない', dic: 'る', can: 'られる', yo: 'よう', ba: 'れば', do: 'ろ', pass: 'られる', make: 'させる' };
/** する变成的。粘在别的动词后面，就是他的老毛病 */
export const SURU: Record<string, string> = { masu: 'します', te: 'して', ta: 'した', nai: 'しない', dic: 'する', can: 'できる', yo: 'しよう', ba: 'すれば', do: 'しろ', pass: 'される', make: 'させる' };
/** 形容词：い的、な的 */
export const ADJ: Record<1 | 2, Record<string, string>> = { 1: { 'a-nai': 'くない', 'a-ta': 'かった', 'a-te': 'くて', 'a-ku': 'く', 'a-na': 'い' }, 2: { 'a-nai': 'じゃない', 'a-ta': 'だった', 'a-te': 'で', 'a-ku': 'に', 'a-na': 'な' } };

/* ---------- 一个词 ---------- */
/** 去掉词尾剩下的：読む → 読，食べる → 食べ，勉強する → 勉強，高い → 高，静か 不动 */
export const stemOf = (w: Word, s: 'ja' | 'kana' = 'ja'): string => (w.of === 'adj' ? (w.type === 1 ? w[s].slice(0, -1) : w[s]) : w.type === 3 && w[s].endsWith('する') ? w[s].slice(0, -2) : w[s].slice(0, -1));
/** ます形去掉ます：読み、食べ、起き */
export const masuStem = (w: Word, s: 'ja' | 'kana' = 'ja'): string => (w.shapes.masu?.[s] ?? '').replace(/ます$/, '');
/** 一类，可是看着像二类的：帰る、入る、知る */
export const looksTwo = (w: Word): boolean => w.of === 'verb' && w.type === 1 && /[いきぎしじちにひびみりえけげせぜてでねへべめれ]る$/.test(w.kana);
/** 这个词变成这种形，该按哪个键。没有这种形的（没人这么说），没有。不直接用库里的 tail：它照规则切（勉強す + れば），键要照题面上空着的那一截切（勉強 + すれば） */
export function tailOf(w: Word, form: string): string | undefined {
  if (form === 'type') return w.of === 'verb' ? String(w.type) : undefined;
  if (form === 'dic') return w.shapes.masu ? w.ja.slice(stemOf(w).length) : undefined;
  const to = w.shapes[form]?.ja; if (to === undefined) return undefined;
  // 词干自己也变了的（ある → ない，いい → よくない，かっこいい → かっこよくない）：从不一样的地方起，都算词尾
  const stem = stemOf(w); let i = 0; while (i < stem.length && stem[i] === to[i]) i++;
  return to.slice(i);
}
/** 点词尾出不出得了：有这种形，而且键上有它 */
export const canTap = (w: Word, form: string): boolean => { const t = tailOf(w, form); return t !== undefined && keysOf(form).some((r) => r.includes(t)); };
/** 照规矩该按哪个。する、来る 每种形单独一条，没有规矩；只有ば形，る → れば，哪一类都一样 */
export const regular = (w: Word, form: string): string | undefined => (w.of === 'adj' ? ADJ[w.type === 2 ? 2 : 1][form] : w.type === 1 ? one(w.kana.slice(-1), form) : w.type === 2 ? TWO[form] : form === 'ba' ? (w.kana.endsWith('する') ? SURU.ba : TWO.ba) : undefined);
