/** 一问的各种说法：怎么排、怎么分堆、怎么答。纯函数，测试在 ask.test.ts */
import { tiny } from '../engine';
import type { Ask, Phrase, Unit, Variant } from '../types';

/** 一句。key 是「1.1-Q1」「1.1-Q1/r」「1.4-say」，i 是第几句；id 是两个连起来，搜索点进来、收藏都用它 */
export interface Item<P extends Phrase = Phrase> { id: string; key: string; i: number; p: P }
const item = <P extends Phrase>(key: string, i: number, p: P): Item<P> => ({ id: `${key}/${i}`, key, i, p });

/** 问的是同一件事，可是有的答「はい」是要、有的是不要：最容易答反，分开排。本来就在说不同的事的不分，写在每句后面 */
export const splits = (ask: Ask) => !ask.kind && new Set(ask.variants.flatMap((v) => (v.yes && !v.off ? [v.yes] : []))).size > 1;
/** 光答「はい」不行的：哪个、几个、要怎么样，「袋は？」这种只说半句的。「袋は？どうしますか？」答はい，人家还得再问一遍 */
const OPEN = /どちら|どっち|どんな|どう(?![？?])|いかがなさ|何(?!か)|いつ(?!も)|どこ|どなた|どのくらい|教えて|聞かせ|は？$|ですか、[^、]+ですか？$/;
export const isOpen = (v: Pick<Variant, 'ja' | 'yes'>) => !v.yes && OPEN.test(v.ja);
/**
 * 一件事的各种问法，容易的在前；会答反的，先按答「はい」等于什么分堆，光答「はい」不行的一堆，说不上的在最后。
 * 播放页拼「对话」时也用它（play/virtual.ts），两边是同一个顺序，「从这句放」才对得上。
 */
export function waysOf(ask: Ask): Item<Variant>[] {
  const split = splits(ask), heaps = [...new Set(ask.variants.map((v) => v.yes).filter(Boolean))], heap = (v: Variant) => (!split ? 0 : v.yes ? heaps.indexOf(v.yes) : heaps.length + Number(!isOpen(v)));
  return ask.variants.map((v, i) => item(ask.id, i, v)).filter((x) => !x.p.off).sort((x, y) => heap(x.p) - heap(y.p) || x.p.lv - y.p.lv);
}
/** 「你要怎么说」。自己付运费的，排在到付前面：before 说列在第几句前面，存着的序号不动 */
export const sayOf = (unit: Unit): Item[] => unit.say.map((p, i) => item(`${unit.id}-say`, i, p)).sort((x, y) => (unit.say[x.i].before ?? x.i + 0.5) - (unit.say[y.i].before ?? y.i + 0.5));

/** 问法自带的答法从这个号往后排，跟 replies 的号不会撞 */
const OWN = 100;
const bare = (s: string) => s.replace(/[\s\u200b、。？?！!・…ー〜～]/g, '');
/** 这件事可以怎么答：编辑写的几句，加上各种问法自带的，一样的只留一句 */
export function repliesOf(ask: Ask): Item[] {
  const out = ask.replies.map((p, i) => item(`${ask.id}/r`, i, p)).filter((x) => !x.p.off), seen = new Set(out.map((x) => bare(x.p.ja)));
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

/** 一堆说法。yes：这一堆答「はい」等于什么；open：光答「はい」不行；都没有，又不止一堆的（rest），是剩下的 */
export interface Heap { yes?: string; open?: true; rest?: true; ways: Item<Variant>[] }
/** 会答反的分堆放，一堆一个小标题；不会答反的就是一堆，等于什么写在每句后面 */
export function heapsOf(ask: Ask): Heap[] {
  const ways = waysOf(ask); if (!splits(ask)) return [{ ways }];
  const out: Heap[] = [];
  for (const w of ways) { const kind = w.p.yes ? { yes: w.p.yes } : isOpen(w.p) ? { open: true as const } : { rest: true as const }, last = out.at(-1); if (last && last.yes === kind.yes && last.open === kind.open) last.ways.push(w); else out.push({ ...kind, ways: [w] }); }
  return out;
}
/**
 * 「别的说法」：听到的是一句，换个人还会怎么问。is 认得出哪句是刚才那句，它自己不放。
 * 跟刚才那句答法一边的，在最前面；答「はい」正好反过来的、光答「はい」不行的，各是一堆，别混在一起：混着看，会以为都能照那句答。小标题用 Bits.tsx 的 heapName
 */
export function othersOf(ask: Ask, is: (p: Variant) => boolean): Heap[] {
  const mine = (h: Heap) => h.ways.some((w) => is(w.p)), all = heapsOf(ask);
  return [...all.filter(mine), ...all.filter((h) => !mine(h))].map((h) => ({ ...h, ways: h.ways.filter((w) => w.p.recording && !is(w.p)) })).filter((h) => h.ways.length);
}

/** 最后的「怎么答」：编辑写了通用的几句就用它；没写的，把各句自带的答法收在一起。说的事各不一样的不给：答哪句要看问的是哪句 */
export const repliesFor = (ask: Ask): Item[] => { const usual = usualReplies(ask); return usual.length || ask.kind ? usual : repliesOf(ask).slice(0, 5); };
/** 「你要怎么说」里，一问可以怎么答。说的事各不一样的，拿各句自己配的那句；「はい」这种一两个音的不列 */
export function minesFor(ask: Ask): Item[] {
  if (!ask.kind) return repliesFor(ask);
  const seen = new Set<string>(); return waysOf(ask).flatMap((w) => { const { own } = answersTo(ask, w.i); return own && !tiny(own.p.ja) && !seen.has(own.id) && seen.add(own.id) ? [own] : []; }).slice(0, 4);
}
