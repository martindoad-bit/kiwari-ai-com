/**
 * 今天要复习的：单词、200 句、他自己收来的（没听懂的、收藏的、手动添加的）。哪些到日子、怎么问，都问【单词】【句子】【记忆曲线】，这里只把三样放到一起、数一数、排一组。
 * 排、数是纯函数，测试在 ReviewStock.test.ts；读内容的是 stockOf。
 */
import type { Saying as Said } from '../quiz';
import { GROUP, type Q } from '../quiz';
import { FLAGS } from '../flags';
import { due } from '../memory';
import { ask as askLine, dues as duesOfLines, getLines, getOwn, ownCount, again as againLine, type All, type Own } from '../phrases';
import type { MemBox } from '../store';
import type { Learn } from '../types';
import { again as againWord, ask as askWord, dues as duesOfWords, getVocab, keyOf, type Vocab } from '../vocab';

type Mine = Pick<Learn, 'cards' | 'book'>;
export type Lines = All & { own: Own };
/** 读到的内容。没网、没读到的那一样是 null */
export interface Stock { vocab: Vocab | null; lines: Lines | null }
export async function stockOf(learn: Mine, mem: MemBox, day: number): Promise<Stock> {
  const [vocab, lines] = await Promise.all([getVocab().catch(() => null), getLines().then(async (base): Promise<Lines> => ({ ...base, own: await getOwn(learn, mem, day, base) })).catch(() => null)]);
  return { vocab, lines };
}

const isWord = (id: string) => id.startsWith('w:');
/** 到日子的单词，带着 w:。关了的那一样（flags.ts）不来 */
const wordsIn = (vocab: Vocab | null, mem: MemBox, day: number): string[] => (!FLAGS.words ? [] : vocab ? duesOfWords(mem, vocab, day, due).map(keyOf) : due(mem, 'w:', day));
const linesIn = (lines: Lines, mem: MemBox, day: number): string[] => duesOfLines(mem, lines, day).filter((id) => FLAGS.lines || !id.startsWith('s:'));

export interface Count { words: number; lines: number }
/** 今天几个单词、几句话。没网取不到的句子也算：今天真该复习它。内容还没读到的那一样照记录数，跟首页写的是同一个算法 */
export function countOf(s: Stock | null, learn: Mine, mem: MemBox, day: number): Count {
  const lines = s?.lines; return { words: wordsIn(s?.vocab ?? null, mem, day).length, lines: lines ? linesIn(lines, mem, day).length + lines.own.away.length : (FLAGS.lines ? due(mem, 's:', day).length : 0) + ownCount(learn, mem, day) };
}

/** 几样匀着混：各自的先后不动（最可能忘了的在前），哪样多，哪样就多出几个 */
export const mixed = <T>(...piles: (readonly T[])[]): T[] => piles.flatMap((xs) => xs.map((x, i) => ({ x, at: (i + 0.5) / xs.length }))).sort((x, y) => x.at - y.at).map((x) => x.x);
export interface Round { qs: Q[]; /** 这一组以外，今天还剩几个 */ left: number }
export interface Deal { mem: MemBox; learn: Mine; day: number; seed: string; /** 这台手机放不放得出它 */ can(p: Pick<Said, 'recording'>): boolean }
/** 排一组。出不了题的跳过去，不占位子，也不算在「还剩」里 */
export function roundOf(s: Stock, { mem, learn, day, seed, can }: Deal): Round {
  const { vocab, lines } = s, some = lines ? linesIn(lines, mem, day) : [], isOwn = (id: string) => !id.startsWith('s:');
  // 他自己收来的单算一样：单词多的那天，头一组里也有昨天没听懂的那几句
  const ids = mixed(vocab ? wordsIn(vocab, mem, day) : [], some.filter((id) => !isOwn(id)), some.filter(isOwn)), qs: Q[] = []; let i = 0;
  for (; i < ids.length && qs.length < GROUP; i++) { const id = ids[i], q = isWord(id) ? askWord(id, vocab!, mem, seed, { can }) : askLine(id, lines!, mem, seed); if (q) qs.push(q); }
  const all = countOf(s, learn, mem, day); return { qs, left: ids.length - i + (vocab ? 0 : all.words) + (lines ? lines.own.away.length : all.lines) };
}
/** 答错了，换个问法。没有别的问法的，还是它 */
export const againOf = (s: Stock, q: Q, { seed, can }: Pick<Deal, 'seed' | 'can'>): Q => (isWord(q.id) ? s.vocab && againWord(q, s.vocab, `${seed}/${q.k}`, { can }) : s.lines && againLine(q, s.lines, `${seed}/${q.k}`)) || q;
