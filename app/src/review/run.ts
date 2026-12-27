/** 一组走到哪了：没过的隔几张再来，练完写什么。纯函数，测试在 run.test.ts */
import type { Lane } from './cards';
import type { Shown } from './show';

/** 没过的，中间隔这么多张再来；剩下的不够，至少隔这么几张；一样最多回来几次；说的还是那一句，只回来一次；一组连回来的在内最多几张 */
export const GAP = 3, LEAST = 2, BACK = 2, SAY = 1, MOST = 12;

export interface Done { key: string; ok: boolean; /** 这一张是什么样的 */ x: Shown; /** 就是这一句，以前哪天没过，到今天才再练 */ was?: boolean; /** 说的卡，不方便出声，是三句里选的：对了不说他「说出来了」，错了不说他「没说出来」 */ picked?: boolean }
export interface Run {
  /** 要来的几张，照先后。回来的排在里面，写两遍 */
  keys: string[]; at: number;
  /** 答过的 */
  done: Done[];
  /** 出过的，不管答没答：哪张卡放了哪几句、让他说了哪句。一样的不出第二遍（deal.ts） */
  heard: { key: string; sig: string }[];
  /** 做了几成。回来的插进来，也不往回缩 */
  part: number;
  /** 开始的时候已经会了的问：练完看多了哪几问 */
  had: string[];
}
export const begin = (keys: string[], had: string[] = []): Run => ({ keys, at: 0, done: [], heard: [], part: 0, had });
/** 这一张考的是听、说还是词 */
export const laneOf = (x: Pick<Shown, 'how'>): Lane => (x.how === 'say' || x.how === 'talk' ? 'say' : x.how === 'word' ? 'word' : 'ear');

/** 听的、换不出样子的一句：一组里不再回来。那一张里慢放过一遍，揭开又听过一遍，再放还是那段录音。说的，连着没说出来的，今天也就这一回 */
const plain = (x: Shown): boolean => (x.how === 'ear' && !x.ask && !x.word) || (x.how === 'say' && !!x.tired);
/** 没过的再来一次，插在哪；不来了是 -1。对话留在最后，回来的排在它前面；它自己没过的，不再走一遍 */
export function backAt(keys: string[], at: number, back = BACK): number {
  const key = keys[at], times = keys.slice(0, at + 1).filter((k) => k === key).length - 1; if (key[0] === 'c' || times >= back || keys.length >= MOST) return -1;
  const end = keys.at(-1)?.[0] === 'c' ? keys.length - 1 : keys.length, spot = Math.min(at + GAP + 1, end);
  return spot - at - 1 >= LEAST ? spot : -1;
}
/** 答完一张，去下一张。没答的（跳过了、先不出声）是 null */
export function step(run: Run, one: Done | null): Run {
  const { at } = run; let { keys } = run;
  if (one && !one.ok && !plain(one.x)) { const i = backAt(keys, at, one.x.how === 'say' ? SAY : BACK); if (i >= 0) keys = [...keys.slice(0, i), one.key, ...keys.slice(i)]; }
  return { ...run, keys, at: at + 1, done: one ? [...run.done, one] : run.done, part: Math.max(run.part, (at + 1) / keys.length) };
}
/** 做不出来的、点了「不再复习」的：后面的也不来了 */
export const drop = (run: Run, key: string): Run => ({ ...run, keys: run.keys.filter((k, i) => i < run.at || k !== key) });
/** 这一张跟这一组里出过的一样，换成别的来。没有别的了，就少一张。up：后面的哪一张提上来顶它，换来的排到后面去（对话还在最后） */
export function swap(run: Run, key: string | null, up?: string): Run {
  const past = run.keys.slice(0, run.at), rest = run.keys.slice(run.at + 1), more = key === null ? [] : [key]; if (!up) return { ...run, keys: [...past, ...more, ...rest] };
  const left = rest.filter((k) => k !== up), end = left.at(-1)?.[0] === 'c' ? left.length - 1 : left.length; return { ...run, keys: [...past, up, ...left.slice(0, end), ...more, ...left.slice(end)] };
}

/** 「认识／不认识」最多占一组的几成 */
const ASK = 0.3;
/**
 * 轮到的是一个词、一个说法：这一张问「认识／不认识」（true），还是听它在的那句（false）。这不是背单词：头一张不问，连着两张不问，一组里最多三成。
 * prev 是上一张出来的是什么样的，点了「不再复习」、跳过的也算
 */
export const asksWord = (run: Run, prev: Shown['how'] | null): boolean => run.at > 0 && prev !== null && prev !== 'word' && run.done.filter((d) => d.x.how === 'word').length + 1 <= run.keys.length * ASK;

export interface Ending {
  /** 今天开了花的几问。这一组里没听懂过的，今天不说它开了：下面正列着它 */
  blooms: string[];
  /** 没过的，一句一行，全列，照他练的先后。同一问里两句没听懂的，是两行；同一句回来几次都没过的，一行 */
  weak: Record<Lane, Done[]>;
  /** 好消息：以前哪天没过的就是这一句，今天头一回就过了 */
  better: Record<Lane, Done[]>;
  /** 说的卡，三句里选错了的：不是没说出来，是没答对。没有就不写 */
  wrong?: Done[];
  /** 一句都没错：听的都懂了，说的都说出来了。这一组里没有听的、没有说的，就没有那一样；说的都是三句里选的，也没有 */
  all: { ear: boolean; say: boolean } | null;
}
export function ending(run: Run, blooms: string[] = []): Ending {
  const lines = run.done.filter((d) => d.x.how !== 'talk'), wrong: Done[] = [], seen = new Set<string>(), first = new Set<string>(), had = new Set(run.had);
  const weak: Ending['weak'] = { ear: [], say: [], word: [] }, better: Ending['better'] = { ear: [], say: [], word: [] };
  for (const d of lines) {
    const lane = laneOf(d.x), id = `${lane} ${lane === 'word' ? d.key : 'said' in d.x ? d.x.said?.ja : ''}`, again = first.has(d.key); first.add(d.key);
    if (!d.ok) { if (!seen.has(id)) (d.picked ? wrong : weak[lane]).push(d); seen.add(id); } else if (d.was && !again && !d.picked) better[lane].push(d);
  }
  const missed = new Set(weak.ear.map((d) => d.x.ask)), clean = lines.length > 0 && run.done.every((d) => d.ok), has = (lane: Lane) => lines.some((d) => laneOf(d.x) === lane && !d.picked);
  return { blooms: blooms.filter((a) => !had.has(a) && !missed.has(a)), weak, better, ...(wrong.length ? { wrong } : {}), all: clean ? { ear: has('ear'), say: has('say') } : null };
}
