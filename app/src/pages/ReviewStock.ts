/**
 * 今天要复习的：单词、200 句、他自己收来的（没听懂的、收藏的、手动添加的）。今天轮到哪些是【进度】的 todays，怎么问是【单词】【句子】的事，这里只把三样放到一起、数一数、排一组。
 * 排、数是纯函数，测试在 ReviewStock.test.ts；读内容的是 stockOf。
 */
import type { Saying as Said } from '../quiz';
import { GROUP, type Q } from '../quiz';
import { todays, type Todays } from '../progress';
import { ask as askLine, dues as duesOfLines, getLines, getOwn, again as againLine, type All, type Own } from '../phrases';
import { FLAGS } from '../flags';
import { bare } from '../review/cards';
import type { MemBox } from '../store';
import type { Learn } from '../types';
import { again as againWord, ask as askWord, getVocab, idOf, type Vocab } from '../vocab';
import { sideOf, type Side, type Twins } from './ReviewList';

type Mine = Pick<Learn, 'cards' | 'book'>;
export type Lines = All & { own: Own };
/** 读到的内容。没网、没读到的那一样是 null */
export interface Stock { vocab: Vocab | null; lines: Lines | null }
export async function stockOf(learn: Mine, mem: MemBox, day: number): Promise<Stock> {
  const [vocab, lines] = await Promise.all([getVocab().catch(() => null), getLines().then(async (base): Promise<Lines> => ({ ...base, own: await getOwn(learn, mem, day, base) })).catch(() => null)]);
  return { vocab, lines };
}

const isWord = (id: string) => id.startsWith('w:');
/** 他自己收来的，今天来的那几句，照先后 */
export const ownOf = (lines: Lines, mem: MemBox, day: number, n: number): string[] => duesOfLines(mem, lines, day).filter((id) => !id.startsWith('s:')).slice(0, n);
/** 200 句里已经在学的，是哪句话：他收来的跟它一字不差，就不另外考（phrases/own.ts 的 TWIN），单子上写它哪天来 */
export const twinsOf = (lines: Lines | null, mem: MemBox): Twins => new Map(lines && FLAGS.lines ? Object.values(lines.lines).filter((l) => Object.hasOwn(mem.items, l.id)).map((l) => [bare(l.ja), { id: l.id, side: l.side === 'me' ? 'say' as const : 'ear' as const }]) : []);
/** 今天考听还是考说：单子上盖住哪一头照它。还没读到的、出不了题的不知道 */
export const askedOf = (id: string, lines: Lines | null, mem: MemBox): Side | undefined => { const q = lines && askLine(id, lines, mem, ''); return q ? sideOf(q.k) : undefined; };
/** 轮到的里头，内容里真有的。没读到的那一样是空的 */
const inside = ({ vocab, lines }: Stock, t: Todays, mem: MemBox, day: number) => ({ words: vocab ? t.words.filter((id) => Object.hasOwn(vocab.words, idOf(id))) : [], lines: lines ? t.lines.filter((id) => Object.hasOwn(lines.lines, id)) : [], own: lines ? ownOf(lines, mem, day, t.own) : [] });

export interface Count { words: number; lines: number; /** lines 里头，他自己收来的几句 */ own: number }
/** 今天几个单词、几句话。没网取不到的句子也算：今天真该复习它。内容还没读到的那一样照记录数 */
export function countOf(s: Stock | null, t: Todays, mem: MemBox, day: number): Count {
  const got = s && inside(s, t, mem, day), own = got && s.lines ? Math.min(t.own, got.own.length + s.lines.own.away.length) : t.own;
  return { words: got && s.vocab ? got.words.length : t.words.length, lines: (got && s.lines ? got.lines.length : t.lines.length) + own, own };
}

/** 几样匀着混：各自的先后不动（最可能忘了的在前），哪样多，哪样就多出几个 */
export const mixed = <T>(...piles: (readonly T[])[]): T[] => piles.flatMap((xs) => xs.map((x, i) => ({ x, at: (i + 0.5) / xs.length }))).sort((x, y) => x.at - y.at).map((x) => x.x);
export interface Round { qs: Q[]; /** 这一组以外，今天还剩几个 */ left: number; /** 今天的都做完了，还有几个排在后面几天 */ later: number; /** 今天已经复习了几个 */ did: number }
export interface Deal { mem: MemBox; learn: Mine; day: number; seed: string; /** 这台手机放不放得出它 */ can(p: Pick<Said, 'recording'>): boolean; /** 不方便出声 */ quiet?: boolean; /** 今天的做完了，再多拿几个 */ more?: number }
/** 排一组。出不了题的跳过去，不占位子，也不算在「还剩」里 */
export function roundOf(s: Stock, { mem, learn, day, seed, can, quiet, more }: Deal): Round {
  // 他自己收来的单算一样：单词多的那天，头一组里也有昨天没听懂的那几句
  const t = todays(learn, mem, day, more), got = inside(s, t, mem, day), ids = mixed(got.words, got.lines, got.own), all = countOf(s, t, mem, day), qs: Q[] = [], loud: Q[] = []; let i = 0;
  for (; i < ids.length && qs.length < GROUP; i++) {
    const id = ids[i], q = isWord(id) ? askWord(id, s.vocab!, mem, seed, { can }) : askLine(id, s.lines!, mem, seed, { quiet }); if (q) { qs.push(q); continue; }
    // 不方便出声的时候只能选，可是凑不出错的几句，这回问不了：还算在「还剩」里
    const aloud = quiet && !isWord(id) && askLine(id, s.lines!, mem, seed); if (aloud) loud.push(aloud);
  }
  // 剩下的全是要开口说的：照样给【答题】，它说清「这一组都要开口说」，不写成「今天不用复习」
  if (!qs.length) return { qs: loud.slice(0, GROUP), left: all.words + all.lines - i + Math.max(0, loud.length - GROUP), later: t.later, did: t.did };
  return { qs, left: all.words + all.lines - i + loud.length, later: t.later, did: t.did };
}
/** 答错了，换个问法。没有别的问法的，还是它 */
export const againOf = (s: Stock, q: Q, { seed, can }: Pick<Deal, 'seed' | 'can'>): Q => (isWord(q.id) ? s.vocab && againWord(q, s.vocab, `${seed}/${q.k}`, { can }) : s.lines && againLine(q, s.lines, `${seed}/${q.k}`)) || q;
