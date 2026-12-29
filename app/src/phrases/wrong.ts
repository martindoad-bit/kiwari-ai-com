// 【系统：句子】他自己收来的句子，没有人写过错的选项：错的意思、错的词，照这里的规矩从现成的里头挑。纯函数。先读 docs/系统.md。
/**
 * 宁可不考，不出两个都对的：拿不准意思近不近的，当近的，不要。
 * 意思：从同一件事里别的句子拿，离得够远（实在的字一个都不重），长短、问还是答、几句话都差不多。
 * 词：从词典里拿，读音像的，或者同一类的（昨天、明天），填进去才都像真话；长得也得像（都是汉字、都是片假名、都是数）。
 */
import type { Word } from '../types';
import type { Vocab } from '../vocab/data';
import type { Saying } from './data';
import { ALIAS, COMMON, DULL, KINDS, LIGHT, NAME, POLITE, SAYS, SWAP, WHOLE } from './tables';
import { apart, bare, beats, dice, hira, readAt } from './text';

/** 内容里的一句 */
export interface Told extends Saying { /** 哪段对话 */ clip?: string; /** 他说的那一方 */ me?: boolean; /** 有哪些词：[起, 止, 词]，词是 words.json 的键 */ w?: [number, number, string][]; /** 在问哪件事、在答哪件事 */ q?: string[] }

/* ---------- 意思 ---------- */
const clauses = (zh: string) => zh.split(/[，。？！、…—,.?!；：\s「」（）()]+/u).filter(Boolean);
const kindsOf = (zh: string) => new Set(clauses(zh).flatMap((c) => { const s = c.replace(/^(我|那|还|就|都|也|啊|嗯)(?=.)/, ''); return KINDS.flatMap(([k, r]) => (r.test(c) || r.test(s) ? [k] : [])); }));
const saysOf = (ja: string) => ja.split(/[、。？！!?…\s]+/u).filter(Boolean).flatMap((c) => SAYS.flatMap(([r, ks]) => (r.test(c.replace(/ー+/g, '')) || r.test(c) ? ks : [])));
/** 实在的字 */
export function core(zh: string): Set<string> { let s = zh.replace(POLITE, ' '); for (const [r, to] of ALIAS) s = s.replace(r, to); return new Set([...bare(s)].filter((c) => !LIGHT.has(c))); }
const shared = <T>(a: ReadonlySet<T>, b: ReadonlySet<T>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };
interface Sense { core: Set<string>; kinds: Set<string>; words: Set<string>; key: string }
const senses = new WeakMap<Told, Sense>();
const sense = (t: Told): Sense => { let s = senses.get(t); if (!s) senses.set(t, s = { core: core(t.zh), kinds: new Set([...kindsOf(t.zh), ...saysOf(t.ja)]), words: new Set((t.w ?? []).flatMap(([, , w]) => (COMMON.has(w) ? [] : [w]))), key: bare(t.zh) }); return s; };
/** 这么长的两句，才准有一个字、一个词碰巧重了 */
const LONG = 10;
/** 意思够不够远：放在一起选，不会两个都对 */
export function far(a: Told, b: Told): boolean {
  const x = sense(a), y = sense(b); if (x.key === y.key || (!!a.ja && bare(a.ja) === bare(b.ja)) || a.q?.some((q) => b.q?.includes(q))) return false;
  const slack = Math.min(x.core.size, y.core.size) >= LONG ? 1 : 0; if (shared(x.core, y.core) > slack || shared(x.words, y.words) > slack) return false;
  // 有半句一模一样：「好的。这样呢？」「抱歉。这样呢？」
  const half = new Set(clauses(a.zh).filter((c) => c.length > 2 && !c.replace(POLITE, '').match(/^.{0,1}$/))); if (clauses(b.zh).some((c) => half.has(c))) return false;
  // 有一句几乎全是客气话、应声的：看是不是同一类
  return (x.core.size > 1 && y.core.size > 1) || !(shared(x.kinds, y.kinds) || !(x.core.size + x.kinds.size) || !(y.core.size + y.kinds.size));
}
const asks = (zh: string) => /[？?][」”]?$/.test(zh.trim()), size = (t: Told) => [...sense(t).key].length, spans = (zh: string) => Math.min(4, clauses(zh).length), num = (zh: string) => /\d/.test(zh);
/** 摆在一起一样不一样：长短、几句话、带不带数、谁说的。越小越像 */
function odd(a: Told, b: Told): number {
  const m = size(a), n = size(b);
  return (Math.abs(m - n) / Math.max(m, n, 4)) * 2 + Math.abs(spans(a.zh) - spans(b.zh)) * 0.35 + (num(a.zh) !== num(b.zh) ? 0.4 : 0) + (!a.me !== !b.me ? 0.3 : 0) + (!kindsOf(a.zh).size !== !kindsOf(b.zh).size ? 0.15 : 0) - (a.clip && a.clip === b.clip ? 0.6 : 0);
}
/** 给人选的时候，开头结尾的省略号、「（叫店员）」这种说明都不要：一眼就认得出是哪一句 */
export const tidy = (zh: string) => { const s = zh.replace(/[（(][^（）()]{1,8}[）)]/g, '').replace(/^[…—\s]+/, '').replace(/^(.+?)…+$/, '$1').trim(); return s || zh; };
/** 照先后挑三个，两两都行的；挑不满两个，换个打头的再挑：凑不凑得出，不看这一回怎么洗的。两个都凑不出是空的 */
function three<T>(xs: readonly T[], ok: (a: T, b: T) => boolean): T[] {
  for (let i = 0; i < xs.length - 1; i++) { const out = [xs[i]]; for (let j = i + 1; j < xs.length && out.length < 3; j++) if (out.every((o) => ok(o, xs[j]))) out.push(xs[j]); if (out.length > 1) return out; }
  return [];
}
/** 像样的几句：问的配问的，长短差不多，离得够远，最像的在前 */
function fits(t: Told, from: readonly Told[], r: () => number, seen: Set<string>): { c: Told; s: number }[] {
  const len = size(t);
  return from.filter((c) => { const n = size(c), key = sense(c).key; if (!n || seen.has(key) || asks(c.zh) !== asks(t.zh) || (Math.abs(n - len) > 3 && (n > len * 1.6 || n < len * 0.6)) || !far(t, c)) return false; seen.add(key); return true; })
    .map((c) => ({ c, s: odd(t, c) + r() * 0.35 })).sort((a, b) => a.s - b.s);
}
/** 错的意思，三个；凑不齐给两个；两个都没有，是空的。pool 同一件事里的；more 不够的时候再从这里补 */
export function meanings(t: Told, pool: readonly Told[], seed: string, more: readonly Told[] = []): string[] {
  const r = dice(seed), seen = new Set<string>(), s = sense(t); if (!(s.core.size + s.kinds.size)) return [];
  const mine = fits(t, pool, r, seen), ok = (x: { c: Told }, y: { c: Told }) => far(x.c, y.c), out = three(mine, ok); return (out.length > 2 ? out : three([...mine, ...fits(t, more, r, seen)], ok)).map((x) => tidy(x.c.zh));
}
/** 看中文选日文，错的几句：他说的话里挑，规矩跟上面一样。日文谁也不套着谁：「お願いします」「はい、お願いします」只差一声はい。两个都凑不出的，才从 any 里拿 */
export function sayings(t: Told, pool: readonly Told[], seed: string, more: readonly Told[] = [], any: readonly Told[] = []): Told[] {
  const r = dice(seed), seen = new Set<string>(), s = sense(t), me = bare(t.ja); if (!(s.core.size + s.kinds.size)) return [];
  const apartIn = (a: string, b: string) => !a.includes(b) && !b.includes(a), of = (from: readonly Told[]) => fits(t, from.filter((c) => c.ja && apartIn(bare(c.ja), me)), r, seen), ok = (x: { c: Told }, y: { c: Told }) => far(x.c, y.c) && apartIn(bare(x.c.ja), bare(y.c.ja));
  let xs = of(pool), out = three(xs, ok); if (out.length < 3) out = three(xs = [...xs, ...of(more)], ok); if (!out.length) out = three([...xs, ...of(any)], ok); return out.map((x) => x.c);
}
/** 挨着的两个实在字（邮局、发烧），和两位以上的整个的数（201） */
function pairs(zh: string): Set<string> {
  const out = new Set<string>(); for (const run of zh.normalize('NFKC').replace(POLITE, ' ').split(/[\s\p{P}\p{S}]+/u)) for (const part of run.split(/(\d+)/)) {
    if (/^\d/.test(part)) { if (part.length > 1) out.add(part); continue; } const cs = [...part]; for (let i = 1; i < cs.length; i++) if (!LIGHT.has(cs[i - 1]) && !LIGHT.has(cs[i]) && !DULL.test(cs[i - 1] + cs[i])) out.add(cs[i - 1] + cs[i]);
  } return out;
}
/** 场合有没有把意思说出来：「你烧到 38 度」，问的正好是「我发烧了」。说出来了，就不给看。单个的字，要比错的几句都重得多；连着两个字的，错的里头没有就算 */
export function spills(where: string, zh: string, not: readonly string[]): boolean {
  const w = core(where), x = core(zh), hit = shared(w, x), most = Math.max(0, ...not.map((n) => shared(w, core(n)))); if (hit > most && (hit > 1 || hit * 3 >= x.size)) return true;
  const said = pairs(where), mine = pairs(zh), others = not.map(pairs), only = [...mine].filter((p) => said.has(p) && !others.some((o) => o.has(p))).length;
  return only > 0 && others.every((o) => [...o].filter((p) => said.has(p) && !mine.has(p)).length <= only);
}

/* ---------- 词 ---------- */
/** 一眼看上去是哪种字：四个要一样，不然不听也挑得出来。带假名尾巴的，尾巴也一样；「支払い」这种动词来的，跟「辛い」分开 */
function face(s: string, words: Readonly<Record<string, Word>>): string {
  if (/\d/.test(s)) return `1${s.replace(/[\d,，.]+/g, '')}`; if (/[A-Za-z]/.test(s)) return 'a'; if (!/[一-鿿々]/.test(s)) return /[ァ-ヶ]/.test(s) ? 'kata' : 'hira';
  const end = /[ぁ-ん]$/.exec(s)?.[0] ?? ''; return `kan${end}${(end === 'い' && Object.hasOwn(words, `${s.slice(0, -1)}う`)) || /^[近遠多全]く$/.test(s) ? '+' : ''}`;
}
/** 词典里能拿来用的一个词 */
interface Entry { id: string; read: string; beats: [string, string][]; /** 单词那 2000 个里的哪一张：同一张的差不多是一类 */ set?: string; /** SWAP 里的哪几行 */ rows: number[] }
interface Shelf { of: Map<string, Entry>; by: Map<string, Entry[]> }
const shelves = new WeakMap<object, Shelf>();
/** 词典先理一遍，照长相分好。只理一回 */
function shelf(words: Readonly<Record<string, Word>>, vocab: Vocab | null): Shelf {
  const had = shelves.get(words); if (had) return had;
  const sets = new Map(vocab?.books.flatMap((b) => b.sets.flatMap((s) => s.words.map((w) => [w, `${b.id}/${s.name}`] as const))) ?? []), out: Shelf = { of: new Map(), by: new Map() };
  for (const [id, w] of Object.entries(words)) {
    if (/[（(]/.test(id) || COMMON.has(id) || WHOLE.test(id) || NAME.test(w.zh) || !/^[ぁ-ゖー]+$/.test(w.read)) continue;
    const e: Entry = { id, read: w.read, beats: beats(w.read), set: sets.get(id), rows: SWAP.flatMap((r, i) => (r.includes(id) ? [i] : [])) }, f = face(id, words); out.of.set(id, e); const xs = out.by.get(f); if (xs) xs.push(e); else out.by.set(f, [e]);
  }
  shelves.set(words, out); return out;
}
/** 没切过词的（问法、答法、手动添加的），照词典切：左右都断得开、读音也对得上的才算 */
export function cutBy(t: Told, words: Readonly<Record<string, Word>>, vocab: Vocab | null): [number, number, string][] {
  const kind = (c: string | undefined) => (!c ? '' : /[一-鿿々]/.test(c) ? 'kan' : /[ァ-ヶー]/.test(c) ? 'kata' : /\d/.test(c) ? '1' : ''), out: [number, number, string][] = [];
  for (const e of shelf(words, vocab).of.values()) {
    if (!/[一-鿿々ァ-ヶ\d]/.test(e.id)) continue; const from = t.ja.indexOf(e.id), to = from + e.id.length; if (from < 0) continue;
    if ((kind(t.ja[from - 1]) && kind(t.ja[from - 1]) === kind(e.id[0])) || (kind(t.ja[to]) && kind(t.ja[to]) === kind(e.id.at(-1)))) continue;
    if (readAt(t, from, to) === e.read) out.push([from, to, e.id]);
  }
  return out;
}
export interface Hole { ja: string; opts: string[]; ruby: string[]; /** 四个换着填都通：不听就猜不中。没有这个记号的，看得懂前后文的人有时猜得出来 */ sure?: true }
/** 标上读音，词尾的假名留在外面：{行|い}く */
export function rubyOf(ja: string, read: string): string {
  if (!/[一-鿿々\d]/.test(ja)) return ja;
  let n = 0; while (n < ja.length - 1 && n < read.length - 1 && /[ぁ-ん]/.test(ja[ja.length - 1 - n]) && ja[ja.length - 1 - n] === read[read.length - 1 - n]) n++;
  return `{${ja.slice(0, ja.length - n)}|${read.slice(0, read.length - n)}}${ja.slice(ja.length - n)}`;
}
/** 至少像几成；差不到大半拍的听不出来，不要 */
const LIKE = 0.4, HEAR = 0.55;
/** 挖哪个词、错的是哪几个。四个（对的排第一），凑不齐三个也行；一个词都挖不了是 null。near：同一件事里有哪些词，优先用 */
export function hole(t: Told, words: Readonly<Record<string, Word>>, vocab: Vocab | null, near: ReadonlySet<string>, seed: string): Hole | null {
  const r = dice(seed), all = hira(bare(t.kana)), { of, by } = shelf(words, vocab); let best: { h: Hole; s: number } | null = null;
  for (const [a, to, id] of t.w ?? cutBy(t, words, vocab)) {
    // 「ご利用」只挖「利用」；变过形的（温め、来て）不挖：词典里没有别的词的那个形
    const seen = t.ja.slice(a, to), from = seen === id ? a : /^[おご]/.test(seen) && seen.slice(1) === id ? a + 1 : -1, e = of.get(id); if (from < 0 || !e) continue;
    const read = readAt(t, from, to), f = face(id, words); if (!read || t.ja.split(id).length !== 2) continue;
    const mine = beats(read), plain = f === 'hira', got: { e: Entry; s: number; swap: boolean }[] = [];
    for (const x of by.get(f) ?? []) {
      if (x.id === id || Math.abs(x.id.length - id.length) > 1 || x.id.includes(id) || id.includes(x.id) || t.ja.includes(x.id) || x.read.includes(read) || read.includes(x.read) || all.includes(x.read)) continue;
      const swap = f[0] === '1' || e.rows.some((n) => x.rows.includes(n)), kin = swap || (!!e.set && x.set === e.set), gap = apart(mine, x.beats), like = 1 - gap / Math.max(mine.length, x.beats.length); if (gap < HEAR || !(kin || (like >= LIKE && (!plain || (like >= 0.6 && !!x.set))))) continue;
      got.push({ e: x, swap, s: like + (swap ? 1 : kin ? 0.4 : 0) + (near.has(x.id) ? 0.15 : 0) + r() * 0.15 });
    }
    got.sort((x, y) => y.s - x.s);
    const out = three(got, (o, g) => apart(o.e.beats, g.e.beats) >= HEAR && !o.e.id.includes(g.e.id) && !g.e.id.includes(o.e.id)); if (!out.length) continue;
    // 挖最说明问题的那个：换着填都通的，再是有汉字、片假名的；四个比三个好；错的越像越好
    const sure = out.every((o) => o.swap), s = (sure ? 2 : 0) + (plain ? 0 : 1) + (out.length === 3 ? 0.6 : 0) + out.reduce((n, o) => n + o.s, 0) / out.length;
    if (!best || s > best.s) best = { s, h: { ...(sure ? { sure } : {}), ja: id, opts: [id, ...out.map((o) => o.e.id)], ruby: [rubyOf(id, read), ...out.map((o) => rubyOf(o.e.id, o.e.read))] } };
  }
  return best?.h ?? null;
}
