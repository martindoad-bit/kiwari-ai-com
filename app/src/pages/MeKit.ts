/** 「我的」最上面几块要的数和行，从 useProgress() 给的里头挑。只挑、只排，不定规矩：什么算练、怎么算掌握，看 src/time、src/memory */
import { unitOf } from '../content';
import { common, progress as words, sentences } from '../copy';
import { place } from '../copy/place';
import type { Built, Progress, Today } from '../progress';
import { BUILD } from '../progress';
import type { TimeBox } from '../store';
import type { Spent, Summary } from '../time';
import type { Learn } from '../types';
import { TOWNS, type House, type Town } from '../world/atlas';

const { names } = common;

/** 今天的时间分三样，照这个先后摆 */
export const KINDS = ['hear', 'say', 'quiz'] as const;
type Kind = (typeof KINDS)[number];
/**
 * 三样各写几秒：交给 words.spent 写成字，几个分钟数加起来正好是总数写的那个。各舍各的零头，三样会比总数少一两分钟；少几分钟，就从零头最大的补起，一样补一分钟。
 * 练过、没补到、又不满一分钟的，原样给，写出来是「不到 1 分钟」；没练的是 0。
 * 图鉴、首页也写其中一样的时间，这个该住在【练习时间】，先放这儿
 */
export function evenOf(s: Spent): Record<Kind, number> {
  const min = (secs: number) => Math.floor(secs / 60), short = min(s.all) - KINDS.reduce((n, k) => n + min(s[k]), 0), up = [...KINDS].sort((a, b) => (s[b] % 60) - (s[a] % 60)).slice(0, Math.max(0, short)), of = (k: Kind) => (up.includes(k) ? (min(s[k]) + 1) * 60 : s[k]);
  return { hear: of('hear'), say: of('say'), quiz: of('quiz') };
}

/** 说几天 */
const SAY = 7;
/**
 * 「一共练了」旁边要不要说一声：V19 以前只记了听对话的时间（store/time.ts，设备名是「…-old」），课程、复习、开口那几分钟没有，他看着会少。
 * 只给有老时间的人。从三样都算的头一天起，说七天，自己不出。不等新的超过老的：老的常常只有一两分钟，当天练两分钟就没了；攒了十小时的，又要挂两个月
 */
export function oldIn({ days }: Pick<TimeBox, 'days'>, today: number): boolean {
  const all = Object.entries(days), old = (who: string) => who.endsWith('-old'), first = Math.min(...all.filter(([, on]) => Object.keys(on).some((who) => !old(who))).map(([d]) => Number(d)));
  return all.some(([, on]) => Object.keys(on).some(old)) && today - first < SAY;
}

/** 一根柱子多高（0 到 1）：跟这周最多的那天比。最多的也不到十分钟，就跟十分钟比，练了一分钟不会顶满 */
const LEAST = 600;
export interface Column { /** 周一是 0 */ i: number; secs: number; tall: number; /** 柱子上面的数，几分钟。没练的不写 */ on: string; at: 'past' | 'today' | 'later' }
export function columnsOf(week: Summary['week'], today: number): Column[] {
  const most = Math.max(LEAST, ...week.map((d) => d.all));
  return week.map((d, i) => ({ i, secs: d.all, tall: d.all / most, on: d.all <= 0 ? '' : d.all < 60 ? '<1' : String(Math.floor(d.all / 60)), at: d.day === today ? 'today' : d.day < today ? 'past' : 'later' }));
}

/** 头一回来：一秒没练，什么都没学过 */
export const isFirst = (p: Progress) => !(p.time.total.all > 0) && p.today.none && ![p.words, p.lines, p.things].some((b) => b.seen);

export interface Lot { /** 画哪一栋，在哪条街上 */ town: Town; house: House; /** 画里这一栋盖好了没有 */ up: boolean; /** 今天刚盖好的，名字的键 */ fresh: string | null; /** 离下一栋还差几秒，从上一栋算起走了几成。都盖好了是 null */ next: { secs: number; done: number } | null }
const lots = new Map(TOWNS.flatMap((town) => town.spots.map((house) => [house.id, { town, house }] as const)));
/** 一共练了多久那一块配哪栋：今天刚盖好的先给他看；平常是下一栋；都盖好了，是最后一栋 */
export function lotOf(t: Built): Lot | null {
  const fresh = t.fresh.at(-1) ?? null, id = fresh ?? t.next?.id ?? t.houses.at(-1), at = id === undefined ? undefined : lots.get(id);
  if (!at) return null;
  const from = t.n ? BUILD[t.n - 1] * 60 : 0, all = BUILD[t.n] * 60 - from;
  return { ...at, up: at.house.id !== t.next?.id, fresh, next: t.next && { secs: t.next.secs, done: Math.min(1, Math.max(0, 1 - t.next.secs / all)) } };
}

export interface Row { k: string; name: string; /** 右边 */ did: string; /** 名字下面的小字：哪几样 */ sub?: string }
/** 名字下面写几样 */
const FEW = 3;
/**
 * 今天自己开口说过的几句，说出来没有都算，一句说几遍算一句：听后回答、「你可以说」里的练一练，记的是同一种，分不出是哪边的，所以那一行写「口语」。
 * 换你说是三个里选（pick），在心里说的不记，都不在里面。这个该是【进度】的 Today 给，先放这儿
 */
export const saidOn = (learn: Pick<Learn, 'cards'>, day: number): string[] => Object.entries(learn.cards).filter(([, c]) => c.tried.some((x) => x.day === day && x.how === 'self' && x.kind === 'say')).map(([key]) => key.slice(2));
/** 今天练了什么，一样一行，是 0 的不出。said：saidOn 给的。对话、口语写是哪几件事（结账、问路），不写短名：短名里带逗号，连起来分不开。名字由外面给，没读到的是空的 */
export function rowsOf(t: Today, said: string[], time: Summary['today'], nameOf: { clip(id: string): string | undefined; unit(id: string): string | undefined; topic(id: string): string | undefined }): Row[] {
  const some = (ids: string[], f: (id: string) => string | undefined) => [...new Set(ids.map(f).filter((x): x is string => !!x))].slice(0, FEW).join('、'), w = words.today;
  const even = evenOf(time), rows: Row[] = [
    { k: 'words', name: names.vocab, did: w.words(t.words.fresh, t.words.again) },
    { k: 'lines', name: names.sentences, did: w.lines(t.lines.fresh, t.lines.again) },
    { k: 'clips', name: place.clips, did: t.clips.length ? w.clips(t.clips.length) : '', sub: some(t.clips, nameOf.clip) },
    // 几个：跟上面句子那行一个写法。文案给了这一行自己的字，就换过来
    { k: 'say', name: names.speak, did: said.length ? sentences.daily.each(said.length) : '', sub: some(said.map(unitOf), nameOf.unit) },
    { k: 'topics', name: names.topic, did: some(t.topics, nameOf.topic) },
  ].filter((r) => r.did);
  // 练一练只记了时间，上面一行都没有：写练了多久，不能空着，也不能说今天没练。跟读、和文桑聊、聊到一半的话题也只有时间：开过口，上面又没有口语的，补一行
  const bare = (k: Kind) => !rows.length || (k === 'say' && !said.length && !t.topics.length);
  return [...rows, ...KINDS.filter((k) => time[k] > 0 && bare(k)).map((k) => ({ k, name: words.time.what[k], did: words.spent(even[k]) }))];
}
