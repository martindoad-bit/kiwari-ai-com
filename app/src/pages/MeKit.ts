/** 「我的」最上面几块要的数和行，从 useProgress() 给的里头挑。只挑、只排，不定规矩：什么算练、怎么算掌握，看 src/time、src/memory */
import { common, progress as words } from '../copy';
import { place } from '../copy/place';
import type { Built, Progress, Today } from '../progress';
import { BUILD } from '../progress';
import type { Summary } from '../time';
import { TOWNS, type House, type Town } from '../world/atlas';

const { names } = common;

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
/** 今天练了什么，一样一行，是 0 的不出。对话写是哪几件事（结账、问路），不写短名：短名里带逗号，连起来分不开。名字由外面给，没读到的是空的 */
export function rowsOf(t: Today, time: Summary['today'], nameOf: { clip(id: string): string | undefined; topic(id: string): string | undefined }): Row[] {
  const some = (ids: string[], f: (id: string) => string | undefined) => [...new Set(ids.map(f).filter((x): x is string => !!x))].slice(0, FEW).join('、'), w = words.today;
  const rows: Row[] = [
    { k: 'words', name: names.vocab, did: w.words(t.words.fresh, t.words.again) },
    { k: 'lines', name: names.sentences, did: w.lines(t.lines.fresh, t.lines.again) },
    { k: 'clips', name: place.clips, did: t.clips.length ? w.clips(t.clips.length) : '', sub: some(t.clips, nameOf.clip) },
    { k: 'topics', name: names.topic, did: some(t.topics, nameOf.topic) },
  ].filter((r) => r.did);
  // 练一练、听后回答、和文桑聊只记了时间，上面一行都没有：写练了多久，不能空着，也不能说今天没练
  return rows.length ? rows : (['hear', 'say', 'quiz'] as const).filter((k) => time[k] > 0).map((k) => ({ k, name: words.time.what[k], did: words.spent(time[k]) }));
}
