// 【系统：变形】题：一道题里有什么，点了以后对不对、错在哪。先读 docs/系统.md、docs/寺子屋.md。
/** 纯函数。给出去的是代码和参数，一个中文字都不写：字是【文案】的 */
import type { Line, Rule, Word } from './data';
import { keyOf, type Row } from './book';
import { ADJ, keysOf, LINE, looksTwo, masuStem, one, regular, stemOf, SURU, tailOf, TWO } from './tails';

/** 一个样子，念得出来的。ruby 是 {読|よ}む */
export interface Look { ja: string; kana: string; ruby?: string; recording: string }
interface Base { /** 読む/te，学习记录里的编号 */ id: string; form: string; rule: Rule; word: Word; /** 变好的样子。揭晓、念，都用它 */ right: Look; /** 头一回碰到这种形：先让他看讲解，再出这一题 */ teach?: true; /** 刚才答错了，又来一回 */ re?: true; /** 只练一条规则，掺进来的题才有：按了正在练的那条的键（keys，头一个是它按得最多的），给 id 也记一笔错。别露出来 */ trap?: { keys: string[]; id: string } }
/** 点词尾 */
export interface TailQ extends Base { k: 'tail'; /** 题面上那个样子：読む；变回辞书形的是 読みます */ from: Look; /** 空前面留着的：読。是空的，就整个词都空着：留着会露答案的，和 stem + 键 拼不出对的样子的（ある → ない，留着「あ」就填成了あない）。带注音的：from.ruby 去掉后面 from.ja.length - stem.length 个字 */ stem: string; /** 固定的键，一行一行的。type 的键是 1、2、3，写什么由文案定 */ keys: string[][]; /** 对的键，别露出来 */ key: string }
/** 放进句子。键是这个词的几种形，key 是形的编号。group、again 给出来的，次序一题一个样，题定了就不变 */
export interface LineQ extends Base { k: 'line'; line: Line; keys: { key: string; ja: string; kana: string; ruby?: string }[][]; key: string }
export type Ask = TailQ | LineQ;
/** 看中文，一口气说 */
export interface SayQ { k: 'say'; word: Word; shapes: (Look & { /** 読む/masu */ id: string; form: string })[] }

/**
 * 错在哪。ends、to 是那条规则的，都是假名：む、ぶ、ぬ → んで。一个对一个的规则（ます形：う → います，む → みます…），只给他这个词的那一对。な形容词的 ends 是 ['']：直接加。
 * rule、voice 以外的，ends、to 只给这个词自己的那一对：急ぐ 是 ぐ → いで，帰る 是 る → って（不带 う、つ）。说完错在哪，还得说该变什么。
 *   rule   这个词尾该变什么（别的都说不上的时候）。any：る结尾的，哪一类都这么变（ば形、被动形），不用提它是几类
 *   voice  就差那两点。more：多点了（書いで），不然是漏点了（読んて、泳いて）
 *   suru   自己就是动词，不加する：読む + して，行く + して
 *   as2    一类当成了二类：帰て。like：看着像二类的那几个
 *   as1    二类当成了一类：食べって。变回辞书形的不说这两样，给 rule：题面是 飲みます，说「飲む结尾不是る」等于拿答案解释答案
 *   odd    自己一套的。base 是哪一个，写假名：する、くる、いく、ある、いい（勉強する 的是 する）
 *   asI    な的当成了い的：きれくない
 *   asNa   い的当成了な的：高いじゃない
 *   no     不用加の：高いの本
 *   type   分三类分错了。type 是它真的哪一类，got 是他点的
 *   use    变得对，用错了形：该用 want，点了 got（都是形的编号）
 */
export type Why =
  | { code: 'rule'; ends: string[]; to: string[]; any?: true } | { code: 'voice'; ends: string[]; to: string[]; more: boolean }
  | { code: 'suru'; word: string; ends: string[]; to: string[] } | { code: 'as2'; word: string; like: boolean; ends: string[]; to: string[] } | { code: 'as1'; word: string; ends: string[]; to: string[] }
  | { code: 'odd'; word: string; base: string; ends: string[]; to: string[] } | { code: 'asI'; word: string; ends: string[]; to: string[] } | { code: 'asNa'; word: string; ends: string[]; to: string[] } | { code: 'no'; word: string }
  | { code: 'type'; word: string; type: 1 | 2 | 3; got: number; like: boolean } | { code: 'use'; want: string; got: string };
export interface Answer { ok: boolean; /** 照他点的拼出来的：読して。不一定真有这个词 */ made: string; /** 它的注音：{運|はこ}して。变形库没给注音的，没有 */ madeRuby?: string; why?: Why; /** 放进去也说得通，可原句用的不是它：原句用的是 want。算对，可是不记：他没选出这种形，说不上会用，也不算错 */ also?: { want: string; got: string }; /** 错的时候，还要给它也记一笔错：addForm(blame, false, q.k, day)，写法跟 q.id 一样。会用一种形、会一条规则，也得知道什么时候不用它：该用た形点了て形，て形也错一回。老按一个键的，就攒不齐 */ blame?: string }

/* ---------- 出题 ---------- */
export const look = ({ ja, kana, ruby, recording }: Look): Look => ({ ja, kana, ...(ruby ? { ruby } : {}), recording });
/** 变好的样子。分三类的，就是词自己；变回辞书形的，也是 */
const shapeOf = (w: Word, form: string): Look => look((form === 'type' ? undefined : w.shapes[form]) ?? w);
export const tail = (row: Row, w: Word): TailQ => {
  const f = row.form, back = f.from === 'masu' && w.shapes.masu, right = shapeOf(w, f.id), key = tailOf(w, f.id)!, stem = back || w.of === 'adj' || f.id === 'type' ? '' : stemOf(w);
  return { k: 'tail', id: keyOf(w.id, f.id), form: f.id, rule: row.rule, word: w, right, from: look(back || w), stem: stem + key === right.ja ? stem : '', keys: keysOf(f.id), key };
};
/** 一样的字只留一个键（食べられる 又是能吃又是被吃）。再往上的形，这个词只有一两种的（ある 只有 あれば），连基本的一起摆 */
function lineKeys(w: Word, form: string): LineQ['keys'] {
  const sets = LINE[w.of], own = sets.find((s) => s.some((r) => r.includes(form))) ?? [], has = (key: string): Look | undefined => (key === 'dic' ? shapeOf(w, 'dic') : w.shapes[key]), had = new Set<string>();
  const rows = own.flat().filter(has).length > 2 ? own : sets.flat();
  return rows.map((r) => r.flatMap((key) => { const s = has(key); if (!s || had.has(s.ja)) return []; had.add(s.ja); return [{ key, ja: s.ja, kana: s.kana, ...(s.ruby ? { ruby: s.ruby } : {}) }]; })).filter((r) => r.length);
}
export const line = (row: Row, l: Line, w: Word): LineQ => { const right = shapeOf(w, l.form), keys = lineKeys(w, l.form); return { k: 'line', id: keyOf(w.id, l.form), form: l.form, rule: row.rule, word: w, right, line: l, keys, key: keys.flat().find((x) => x.ja === right.ja)?.key ?? l.form }; };
/** 键少于三个的不出：等于告诉他了 */
export const canLine = (w: Word, l: Line): boolean => lineKeys(w, l.form).flat().length > 2;

/* ---------- 对不对，错在哪 ---------- */
const ODD = ['する', 'くる', 'いく', 'ある', 'いい'], oddBase = (w: Word) => ODD.find((x) => w.kana.endsWith(x)) ?? w.kana;
/** 去掉浊点：んで → んて */
const plain = (s: string) => s.normalize('NFD').replace(/\u3099/g, '');
/** 后面去掉 n 个字，接上他点的。去掉的都是假名，在注音的花括号外面 */
const join = (x: { ja: string; ruby?: string }, n: number, key: string) => ({ made: x.ja.slice(0, x.ja.length - n) + key, ...(x.ruby ? { madeRuby: x.ruby.slice(0, x.ruby.length - n) + key } : {}) });
function madeOf(q: TailQ, key: string): { made: string; madeRuby?: string } {
  const w = q.word, rest = w.ja.length - stemOf(w).length;
  if (key === q.key) return join(q.right, 0, '');
  if (q.form === 'type') return join(w, 0, '');
  if (w.of === 'adj') return join(w, Object.values(ADJ[2]).includes(key) || key === 'の' || (w.type === 2 && !w.ja.endsWith('い')) ? 0 : 1, key);
  // 从ます形变回来：読み + る，起き → 起く，寝 → 寝う（只剩汉字的，不能再去掉）
  if (q.form === 'dic' && key === 'る') return join(q.from, 2, key);
  if (q.form === 'dic' && w.type === 2 && key !== SURU.dic) return join(q.from, /.[ぁ-ゖ]$/.test(masuStem(w)) ? 3 : 2, key);
  // 来る 的读音跟着形变：来 + って 念きって，照对的那个样子的读音
  return stemOf(w) + q.key === q.right.ja ? join(q.right, q.key.length, key) : join(w, rest, key);
}
function pairOf({ rule: { ends, to }, from, word: w, form, key }: TailQ): { ends: string[]; to: string[] } {
  // 空是从する前面切的，键上是すれば：说「る → れば」，他点的正是れば
  if (form === 'ba' && w.kana.endsWith('する')) return { ends: [SURU.dic], to: [key] };
  const own = ends.map((e, i) => ({ e, i })).filter((x) => from.kana.endsWith(x.e)).sort((a, b) => b.e.length - a.e.length)[0];
  return own && ends.length > 1 && ends.length === to.length ? { ends: [own.e], to: [to[own.i]] } : { ends, to };
}
/** 这个词自己的那一对：帰る 是 る → って */
function ownOf(q: TailQ): { ends: string[]; to: string[] } {
  const { ends, to } = pairOf(q), e = ends.filter((x) => q.from.kana.endsWith(x)).sort((a, b) => b.length - a.length)[0]; return e === undefined ? { ends, to } : { ends: [e], to: to.length > 1 ? [to[ends.indexOf(e)]] : to };
}
function whyOf(q: TailQ, key: string): Why {
  const w = q.word, word = w.ja, f = q.form, { ends, to } = pairOf(q), own = ownOf(q), rule: Why = { code: 'rule', ends, to, ...(w.of === 'verb' && w.kana.endsWith('る') && one('る', f) === TWO[f] && f !== 'dic' ? { any: true as const } : {}) };
  if (f === 'type') return { code: 'type', word, type: w.type, got: Number(key), like: looksTwo(w) };
  // できる、させる 看着不像する变的（させる 还是二类的词尾），说「不加する」对不上他点的，照规则说
  if (w.of === 'verb' && key === SURU[f] && !w.kana.endsWith('する') && f !== 'can' && f !== 'make') return { code: 'suru', word, ...own };
  // 例外先说：行く 点了 いて，是照规矩变的，不能怪他规矩不对
  if (regular(w, f) !== q.key) return { code: 'odd', word, base: oddBase(w), ...own };
  if (w.of === 'adj') return key === 'の' ? { code: 'no', word } : w.type === 2 && key === ADJ[1][f] ? { code: 'asI', word, ...own } : w.type === 1 && key === ADJ[2][f] ? { code: 'asNa', word, ...own } : rule;
  if (f === 'dic') return plain(key) === plain(q.key) ? { code: 'voice', ends, to, more: key !== plain(key) } : rule;
  if (w.type === 1 && key === TWO[f] && w.kana.endsWith('る')) return { code: 'as2', word, like: looksTwo(w), ...own };
  if (w.type === 2 && key === one('る', f)) return { code: 'as1', word, ...own };
  if (plain(key) === plain(q.key)) return { code: 'voice', ends, to, more: key !== plain(key) };
  return rule;
}
/** 他点了这个键 */
export function judge(q: Ask, key: string): Answer {
  if (q.k === 'tail') return key === q.key ? { ok: true, ...madeOf(q, key) } : { ok: false, ...madeOf(q, key), why: whyOf(q, key), ...(q.trap?.keys.includes(key) ? { blame: q.trap.id } : {}) };
  const hit = q.keys.flat().find((x) => x.key === key), made = hit?.ja ?? '', out = { made, ...(hit?.ruby ? { madeRuby: hit.ruby } : {}) }, x = { want: q.form, got: key };
  if (key === q.key || made === q.right.ja) return { ok: true, ...out };
  return q.line.also?.some((f) => f === key || q.word.shapes[f]?.ja === made) ? { ok: true, ...out, also: x } : { ok: false, ...out, why: { code: 'use', ...x }, ...(hit ? { blame: keyOf(q.word.id, key) } : {}) };
}
