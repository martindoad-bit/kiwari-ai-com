/** 口语几页要算的：「看中文说」一轮挑哪几句，按了「没听懂」记在哪一问上，示范里的词换成别的，话题怎么排。纯函数，测试在 SpeakKit.test.ts。「听后回答」挑哪几句在 steps/reply.ts */
import type { Lesson, Saying, Topic } from '../course';
import { common } from '../copy';
import { shuffle } from '../steps/options';
import type { Reply } from '../steps/reply';
import { SIZE, spread } from '../steps/walk';
import type { Base } from '../store/base';
import type { Phrase, Unit } from '../types';
import { readingOf, rubyParts } from '../ui/text';

const bare = (s: string) => s.replace(/[\s\u200b、。？?！!]/g, '');

/* ---------- 看中文说 ---------- */
/** id 是 '1-03/2'：哪一节的「换着说」第几句，answerSay 就记在这个键上 */
export interface Swap { id: string; p: Phrase }
/** 上次没说出来的，一轮最多先来这么多：剩下的位子给别的，不然每轮都是那几句 */
const MISSED = 4;
/**
 * 挑一轮：到日子的先（due，照它的先后；小节的整句只在这儿复习，docs/裁决.md 121）。不够一轮，学过的几节打乱了补：上次没说出来的，再是没说过的，再是最久没说的。同一节的隔开，一字不差的只来一句。
 * can：手机念得出日语。没有录音、手机又念不出来的不出；全都这样，就照出，看字
 */
export function swapsFrom(b: Base, lessons: Pick<Lesson, 'id' | 'say'>[], seed: string, can = false, due: string[] = [], n = SIZE): Swap[] {
  const all = lessons.flatMap((l) => l.say.map((p, i): Swap => ({ id: `${l.id}/${i}`, p }))), loud = all.filter((x) => x.p.recording || can), last = (x: Swap) => b.says[x.id]?.tried.at(-1);
  const at = (x: Swap) => { const i = due.indexOf(x.id); return i < 0 ? due.length : i; }, seen = new Set<string>(), once = shuffle(loud.length ? loud : all, seed).sort((x, y) => at(x) - at(y) || (last(x)?.day ?? 0) - (last(y)?.day ?? 0)).filter((x) => !seen.has(bare(x.p.ja)) && seen.add(bare(x.p.ja)));
  const now = once.filter((x) => due.includes(x.id)), rest = once.filter((x) => !now.includes(x)), first = rest.filter((x) => last(x)?.ok === false).slice(0, MISSED); return spread([...now, ...first, ...rest.filter((x) => !first.includes(x))].slice(0, n), (x) => x.id.split('/')[0]);
}
/** 以前哪天没说出来过，今天还没说：说出来了，才写得上「上次没说出来，今天说出来了」 */
export const unsaidBefore = (b: Base, id: string, today: number): boolean => { const t = b.says[id]?.tried.at(-1); return !!t && !t.ok && t.day < today; };

/* ---------- 听后回答 ---------- */
/** 对方那句是哪一问的第几种问法：按了「没听懂」，记在它上面，跟练一练里按的是同一处。对话里的一句（不是哪种问法），说不上来，null */
export function askedAt(unit: Pick<Unit, 'asks'>, x: Pick<Reply, 'key' | 'them'>): { ask: string; v: number } | null {
  const id = x.key.slice(2).split('/')[0], v = unit.asks.find((a) => a.id === id)?.variants.findIndex((p) => p.ja === x.them.ja && p.recording === x.them.recording) ?? -1; return v < 0 ? null : { ask: id, v };
}

/* ---------- 连说三句 ---------- */
/** 没说过的话题先，照原来的先后；说过的在后面，最久没说的先。第一行永远是最该说的那个 */
export const topicsFor = <T extends Pick<Topic, 'id'>>(b: Pick<Base, 'topics'>, xs: T[]): T[] => [...xs].sort((x, y) => (b.topics[x.id] ?? 0) - (b.topics[y.id] ?? 0));
/** 示范里的一句，在能换的那个词两头切开。标读音的写法跟着切；切口落在一块读音中间的（换的只是半个词），这一句不给换：null */
export function cutAt(p: Pick<Saying, 'ja' | 'ruby'>, from: string): [string, string, string] | null {
  const s = p.ja.indexOf(from), e = s + from.length; if (!from || s < 0) return null;
  const out: [string, string, string] = ['', '', '']; let n = 0;
  for (const x of rubyParts(p.ruby ?? p.ja)) {
    if (typeof x !== 'string') { const to = n + x[0].length, k = to <= s ? 0 : n >= e ? 2 : n >= s && to <= e ? 1 : null; if (k === null) return null; out[k] += `{${x[0]}|${x[1]}}`; n = to; continue; }
    // 换行点不占字。正好在词两头的，留在外面：词换掉了，断开的地方还在
    for (const c of x) if (c === '\u200b') out[n <= s ? 0 : n < e ? 1 : 2] += c; else { out[n < s ? 0 : n < e ? 1 : 2] += c; n++; }
  }
  return out;
}
/** 换进去一个词。拼出来的没有录音，由手机念；整句的中文对不上了，不给，只给这个词的 */
export function putIn(p: Saying, from: string, to: Saying): Saying {
  const cut = cutAt(p, from); if (!cut) return p;
  const ruby = cut[0] + (to.ruby ?? to.ja) + cut[2]; return { ja: p.ja.replace(from, () => to.ja), zh: '', kana: readingOf(ruby), ruby };
}
/** 每一句换成了哪个词：第几句 → 第几个。没换的不在里面 */
export type Picks = Record<number, number>;
export const saidAs = (t: Topic, picks: Picks): Saying[] => t.model.map((p, i) => { const s = t.swaps.find((x) => x.at === i), to = s?.to[picks[i]]; return s && to ? putIn(p, s.from, to) : p; });

/** 哪天说过的：今天、昨天、3 天前，再早写日期。day、today 都是第几天 */
export function dayOf(day: number, today: number): string {
  const n = today - day, d = new Date(day * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, x = d.getUTCDate();
  return n <= 0 ? common.day.today : n === 1 ? common.day.yesterday : n <= 7 ? common.day.ago(n) : y === new Date(today * 86400000).getUTCFullYear() ? common.day.date(m, x) : common.day.dateYear(y, m, x);
}
