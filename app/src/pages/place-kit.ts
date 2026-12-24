/** 地方页的几条规则：一件事有哪些工具、挑的条件怎么算。纯函数，测试在 place-kit.test.ts */
import { SCENES, UNITS } from '../content';
import { poolOf } from '../engine';
import type { Filter, Learn, UnitHead } from '../types';

export type Tool = 'phrases' | 'words' | 'mine' | 'quick' | 'quiz' | 'talk';
/** words（广播里的词）跟「对方会怎么说」是同一页，两样都有时只出一个 */
export const TOOLS: Tool[] = ['phrases', 'words', 'mine', 'quick', 'talk', 'quiz'];
/** 这几样能几件事一起来：挑了哪几件就带哪几件，不用再问是哪件 */
export const TOGETHER = new Set<Tool>(['phrases', 'words', 'mine', 'quick', 'quiz']);
/** 自己要先开口的那几类才有「你要说的」：店员来问的、广播、数字没有 */
const SPEAK = new Set(['办事', '聊天', '短句']);
/** 这件事有没有这样工具 */
export const hasTool = (h: UnitHead, t: Tool): boolean => {
  switch (t) {
    case 'phrases': return h.asks > 0;
    case 'words': return h.type === '只听';
    case 'mine': return SPEAK.has(h.type) && h.asks > 0;
    case 'quick': return h.asks > 1;
    case 'quiz': return h.tests + h.bank > 0;
    case 'talk': return h.clips.length > 0 && h.type !== '只听';
  }
};
/** 点了去哪。hs 不止一件的，只有 TOGETHER 里的几样 */
export const toolPath = (hs: UnitHead[], t: Tool, learn: Learn, f: Pick<Filter, 'levels'>): string => {
  const h = hs[0], q = new URLSearchParams(); if (hs.length > 1) q.set('units', hs.map((x) => x.id).join());
  const to = (page: string) => `/unit/${h.id}/${page}${q.size ? `?${q.toString().replaceAll('%2C', ',')}` : ''}`;
  switch (t) {
    case 'phrases': case 'words': return to('phrases');
    case 'mine': q.set('ask', 'say'); return to('phrases');
    case 'quick': return to('quick');
    case 'quiz': return to(h.tests ? 'test' : 'bank');
    case 'talk': return `/talk/${talkClip(learn, h, f)}`;
  }
};
/** 跟文桑聊哪一段：照他挑的难度，最近听过的先；这件事没有那个难度，才用别的 */
export function talkClip(learn: Learn, h: UnitHead, f: Pick<Filter, 'levels'>): string {
  const fit = poolOf(learn, { places: [h.id], levels: f.levels, fresh: false }), xs = fit.length ? fit : h.clips, at = (id: string) => (learn.clips[id]?.heard ? learn.clips[id].at : 0);
  return (xs.filter((c) => at(c.id)).sort((a, b) => at(b.id) - at(a.id))[0] ?? xs.find((c) => c.use === 'main') ?? xs[0]).id;
}

/** 挑中的是这里的哪几件；一件都没挑 = 这里全部 */
export const pickedIn = (scene: number, f: Pick<Filter, 'places'>): { on: UnitHead[]; all: boolean } => {
  const units = SCENES.find((s) => s.no === scene)?.units ?? [], on = units.filter((u) => f.places.includes(u));
  return { on: (on.length ? on : units).map((u) => UNITS[u]), all: !on.length };
};
/** 列表从哪儿开始露：接着放的那一段前面留两段，再往前的收起来，点了才出 */
export const windowOf = (at: number): number => (at > 4 ? at - 2 : 0);
/** 挑得很窄（只有一种难度，或者只要没听过的）：那一行要一眼看出来，不然会以为这里就这么几段 */
export const narrow = (f: Pick<Filter, 'levels' | 'fresh'>): boolean => f.levels.length === 1 || f.fresh;

/** 归在别处、可是走进这里的人会来找的 */
export const ALSO: Record<number, string[]> = { 9: ['2.6'] };
/** 跟打工有关的，提醒先看在留资格 */
export const WORK = ['7.7', '7.8'];
