/** 档位的基本算法，和引擎自己多记的几个字段。 */
import { UNITS, unitOf } from '../content';
import type { ClipHead, ClipState, Learn, Level, Unit, UnitHead, UnitType } from '../types';

/* 引擎自己多记的东西。都是可选的：旧数据没有也能用。 */
declare module '../types' {
  interface UnitState {
    /** 找位置已经结束 */
    placed?: boolean;
    /** 在这一节里最后听的一段 */
    last?: string;
    /** 连着全懂的是哪几段（同一段不重复算） */
    run?: string[];
    /** 在当前这一档连着几段没听懂。中间换了容易的、听懂了，不清零 */
    miss?: number;
    /** 连着几段不同的都全懂了，升档也不清零（找位置时用） */
    full?: number;
    /** 自测错得多，刚退了一档，还没开始听。听了一段就去掉 */
    eased?: boolean;
  }
  interface Learn {
    /** key: 问题 id。seen：出现过的说法，最近的在后；ok：连着答对的是哪几种说法 */
    asked?: Record<string, { seen: number[]; ok: number[] }>;
  }
}

export const DAY = 86400000;
/** 一天从早上 4 点算起，熬夜练的算前一天。返回是第几天 */
export const dayNo = (t: number) => { const d = new Date(t - 4 * 3600000); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
/** 再过 n 天那天的早上 4 点 */
export const morning = (now: number, n: number) => { const d = new Date(now - 4 * 3600000); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 4).getTime(); };
export const canSpeakType = (t: UnitType) => t !== '只听' && t !== '题库';

/** 这一节用来「听一段」的段落。有内容文件时以内容为准 */
export const poolOf = (id: string, unit?: Unit | UnitHead): ClipHead[] => (unit?.id === id ? unit : UNITS[id])?.clips.filter((c) => c.use !== 'exam') ?? [];
export const headOf = (clip: string): ClipHead | undefined => UNITS[unitOf(clip)]?.clips.find((c) => c.id === clip);

/** 实际有的档，从低到高 */
export const levelsIn = (xs: { lv: Level }[]): Level[] => [...new Set(xs.map((x) => x.lv))].sort((a, b) => a - b);
/** 收到有的档里：不超过 lv 的最高一档，没有就最低一档 */
export const fit = (have: Level[], lv: number): Level => have.filter((x) => x <= lv).at(-1) ?? have[0] ?? 1;
export const up = (have: Level[], lv: number): Level | undefined => have.find((x) => x > lv);
export const down = (have: Level[], lv: number): Level => have.filter((x) => x < lv).at(-1) ?? have[0] ?? 1;

/** 第一次进这一节，从哪一档开始 */
function startLevel(learn: Learn, id: string, have: Level[]): Level {
  const near = Object.entries(learn.units).filter(([k, s]) => k !== id && s.listens > 0).sort((a, b) => b[1].at - a[1].at).slice(0, 5).map(([, s]) => s.listen).sort((a, b) => a - b);
  if (!near.length) return fit(have, 1);
  const mid = (near[(near.length - 1) >> 1] + near[near.length >> 1]) / 2;
  // 别处听得再好，新场景的词也是生的：最高从「常见」开始
  return fit(have, Math.min(2, Math.max(1, Math.floor(mid - 1))));
}
/** 现在听第几档。没听过、也没自己指定的，每次按别处的情况重新算 */
export function levelAt(learn: Learn, id: string, have: Level[]): Level {
  const s = learn.units[id];
  return s && (s.listens > 0 || s.pinned) ? fit(have, s.listen) : startLevel(learn, id, have);
}

export const understood = (c?: ClipState) => c?.feel === 2;
/** 没看原文、没放慢，就全懂了 */
export const solid = (c?: ClipState) => c?.feel === 2 && !c.aided && !c.slow;
/** 最近一次没有自己听懂，是哪一种 */
export const lack = (c: ClipState): Lack => (c.feel === 0 ? 'none' : c.feel === 1 ? 'part' : c.slow ? 'slow' : 'read');
/** 没听懂 / 大概懂 / 放慢了才懂 / 看了原文才懂 */
export type Lack = 'none' | 'part' | 'slow' | 'read';
/** 欠着的：最近一次没有自己听懂，而且隔了一夜。听了四次以上还不懂的，隔四天再来 */
export const owed = (c: ClipState | undefined, now: number) => !!c && c.feel !== undefined && !solid(c) && dayNo(now) - dayNo(c.at) >= (c.heard >= 4 ? 4 : 1);

/** 最近 4 道自测（当前档或以下）错了一半以上：先不往上走 */
export function shaky(learn: Learn, unit: Unit, lv: Level): boolean {
  const xs = unit.tests.filter((t) => t.lv <= lv && learn.tests[t.id]).map((t) => learn.tests[t.id]).sort((a, b) => b.at - a.at).slice(0, 4);
  return xs.length >= 2 && xs.filter((t) => t.last).length * 2 < xs.length;
}

/** 到时间该再说一遍的段落，先到期的在前 */
export function dueClips(learn: Learn, now: number, unitId?: string): string[] {
  return Object.entries(learn.clips)
    .filter(([id, c]) => solid(c) && c.due !== undefined && c.due <= now && (!unitId || unitOf(id) === unitId) && headOf(id) && canSpeakType(UNITS[unitOf(id)].type))
    .sort((a, b) => a[1].due! - b[1].due!).map(([id]) => id);
}

/** 这一节里欠着的，最近的在前。小结里说「明天先听哪段」和第二天真的放哪段，用的是同一个。比现在这一档难的，只还当时听懂了一些的；刚因为自测退了一档，先听那一档的，不还 */
export function debts(learn: Learn, unitId: string, now: number, unit?: Unit): string[] {
  const pool = poolOf(unitId, unit), cur = levelAt(learn, unitId, levelsIn(pool));
  if (learn.units[unitId]?.eased) return [];
  return pool.filter((c) => owed(learn.clips[c.id], now) && (c.lv <= cur || learn.clips[c.id].feel !== 0)).map((c) => c.id).sort((a, b) => learn.clips[b].at - learn.clips[a].at);
}
