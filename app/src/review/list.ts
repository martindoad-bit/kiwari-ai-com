/** 复习页下面的本子：他收藏的、没听懂的、没说出来的，按事分。纯函数，测试在 list.test.ts */
import { UNITS } from '../content';
import { headOf, isLong, sceneNoOf } from '../engine';
import { dayNo } from '../engine/day';
import type { Learn } from '../types';
import { answered, idOf, noteOf, shownOf, spotOf, topicOf, wonAs, zhOnly, type Lane, type Told } from './cards';
import { homeUnit, howOf, keysOf, unitIn } from './group';
import { minesIn } from './turns';

export type Tab = 'line' | 'word' | 'talk';
export interface Item {
  /** 一行一个 */ id: string; key: string; tab: Tab;
  /** 没过的是哪一句（1.1-01/3、1.1-Q1/2）。整张卡就是这一句的（收藏的），不写 */ line?: string;
  /** 他自己收藏的 */ kept: boolean; /** 还没过来的：没听懂 ／ 没答对 ／ 没说出来 ／ 不认识 */ missed?: Lane | 'wrong'; /** 小签换成「听懂了」「说出来了」：没过的那天，后来就是这一句又对了，过两天再考一回才拿走；或者就是今天过的，明天拿走。这时候 missed 是又对了叫什么（cards.ts 的 wonAs） */ mended?: boolean;
  /** 哪件事，跟着他在哪段对话里听到的走；自己加的没有 */ unit: string | null; /** 哪个地方的号；自己加的、没归地方的是 null */ scene: number | null; at: number; /** 点过「不再复习」；只有中文、日文还没补的也是 */ off: boolean;
  /** 这一句多长，字还没读到的时候画声波用。不知道的给个大概 */ len: number;
}
const DAY = 86400000, whyOf = (x: Told): Lane | 'wrong' => (x.mended ? wonAs(x) : answered(x) ? 'wrong' : x.lane);
/**
 * 本子里只有两样：他自己收藏的，和还没过来的那几句：要那一句自己过了才拿走，拿走的同时就在「会了的」最上面（cards.ts 的 fateOf）。从来没错过的照样到日子回来考，不摆出来——摆出来，他收藏的就被淹了。
 * 今天过的那几句，今天还摆着，小签当场换掉，明天才拿走。
 * 收藏的都在，点了「不再复习」的也在。没过的一句一行，同一问里两句没听懂的是两行；就是他收藏的那句，还是一行。
 */
export function itemsIn(learn: Learn, now = Date.now()): Item[] {
  const today = dayNo(now), kept = learn.book.map((n) => `n:${n.id}`), talks = Object.keys(learn.clips).filter((id) => learn.clips[id].later && headOf(id)).map((id) => `c:${id}`), live = keysOf(learn), out: Item[] = [], seen = new Set<string>();
  const placed = (unit: string | null, none: number | null) => ({ unit, scene: unit ? sceneNoOf(unit) : none });
  for (const key of [...kept, ...talks]) {
    const n = key[0] === 'n' ? noteOf(learn, key) : undefined, c = learn.cards[key], how = howOf(learn, key), own = n?.from.clip ? `${n.from.clip}/${n.from.line}` : '', open = n && c && !c.off ? shownOf(learn, key, today).filter((x) => (n.kind === 'line' ? x.line === own || x.at === topicOf(learn, key) : x.at === key || x.line === own)) : [], top = open.find((x) => !x.mended) ?? open[0];
    for (const x of open) seen.add(`${x.lane} ${x.at}`);
    out.push({ id: key, key, tab: how === 'talk' ? 'talk' : how === 'word' ? 'word' : 'line', kept: true, ...(top ? { missed: whyOf(top), ...(top.mended ? { mended: true } : {}) } : {}), ...(how === 'talk' ? { /* 整段的长对话连着办几件，只写地方（world/names.ts） */ unit: isLong(idOf(key)) ? null : unitIn(learn, key), scene: sceneNoOf(idOf(key)) } : placed(unitIn(learn, key), n?.place ?? null)), at: Math.max(n?.at || c?.at || 0, (top?.day ?? 0) * DAY), off: !!c?.off || (!!n && zhOnly(n.id)), len: n ? (n.from.ja || n.ja).length : 9 });
  }
  const topics = new Set<string>();
  for (const key of live) {
    if (key[0] === 'c' || topics.has(topicOf(learn, key))) continue; topics.add(topicOf(learn, key));
    for (const x of shownOf(learn, key, today)) {
      const line = x.line ?? '', id = `${x.lane} ${x.at}`; if (!line || seen.has(id)) continue; seen.add(id);
      // 在对话里听到的，跟着那段走
      const clip = spotOf(`m:${line}`).clip; out.push({ id, key, tab: 'line', line, kept: false, missed: whyOf(x), ...(x.mended ? { mended: true } : {}), ...placed(headOf(clip) ? homeUnit(clip) : unitIn(learn, key), null), at: x.day * DAY, off: false, len: 9 + [...line].reduce((a, y) => a + y.charCodeAt(0), 0) % 9 });
    }
  }
  return out;
}
export interface Heap { id: string; scene: number | null; unit: string | null; items: Item[]; /** 先打开着 */ open: boolean }
/** 先打开几件事；东西不多的，都打开，一眼看得见自己收了什么 */
const OPEN = 3, FEW = 30;
/** 一件事一块（词是一个地方一块）。有没懂的几件在最前，再是最近放进来的，打开着；一块里面也是没懂的在前。别的照目录的先后，只有名字，点了再打开——收了一百多句的，也找得到是哪件事 */
export function heapsIn(items: Item[], tab: Tab): Heap[] {
  const by = new Map<string, Heap>(), order = Object.keys(UNITS), mine = items.filter((x) => x.tab === tab).sort((a, b) => Number(!!b.missed) - Number(!!a.missed) || b.at - a.at), few = mine.length <= FEW;
  // 词一件事里往往只有一两个，按事分全是标题：按地方分
  for (const x of mine) { const unit = tab === 'word' ? null : x.unit, id = `${x.scene ?? ''}/${unit ?? ''}`, h = by.get(id); if (h) h.items.push(x); else by.set(id, { id, scene: x.scene, unit, items: [x], open: few || by.size < OPEN }); }
  const xs = [...by.values()], place = (h: Heap) => (h.scene ?? 99) * 1000 + (h.unit ? order.indexOf(h.unit) : 999);
  return [...xs.filter((h) => h.open), ...xs.filter((h) => !h.open).sort((a, b) => place(a) - place(b))];
}
/** 一打开看哪一栏：东西最多的那栏。收了十七个词、一句话的人，先开「句子」就只看见一条，以为别的都丢了 */
export const homeTab = (items: Item[]): Tab => { const n = (t: Tab) => items.filter((x) => x.tab === t).length; return tabsOf(items).sort((a, b) => n(b) - n(a))[0] ?? 'line'; };
/** 哪几栏有东西，照先后。空的栏不出 */
export const tabsOf = (items: Item[]): Tab[] => (['line', 'word', 'talk'] as const).filter((t) => items.some((x) => x.tab === t));
/** 复习还空着：最近听过、有他说的话的那段 */
export const lastHeard = (learn: Learn): string | null => Object.entries(learn.clips).filter(([id, c]) => c.heard && headOf(id) && minesIn(id)).sort(([, a], [, b]) => b.at - a.at)[0]?.[0] ?? null;
