/** 首页要的两样：哪件事能试 5 句了，名牌上落的花。纯函数，测试在 home.test.ts */
import { SCENES, UNITS, unitOf } from '../content';
import type { Learn } from '../types';
import { lastIn } from '../play/list';
import { unitState } from './group';

/** 哪件事能试了：上次停着的那件先；没有就照目录 */
function tryIn(learn: Learn, now: number): string | null {
  const us = new Set([...Object.keys(learn.blooms).map(unitOf), ...Object.keys(learn.clips).map(unitOf), ...Object.keys(learn.bank).map(unitOf)].filter((u) => UNITS[u]));
  return [...us].filter((u) => unitState(learn, u, now).tryNow).sort((a, b) => (lastIn(learn, b)?.at ?? 0) - (lastIn(learn, a)?.at ?? 0) || (a < b ? -1 : 1))[0] ?? null;
}

export interface Hint { to: 'try'; unit: string }
/** 有一件能试了，才有。can：没网、放不出来的不提。今天要复习几个不在这儿，看 src/progress/ */
export function homeHint(learn: Learn, now: number, can: (unit: string) => boolean = () => true): Hint | null { const unit = tryIn(learn, now); return unit && can(unit) ? { to: 'try', unit } : null; }

/** 名牌上落的花：petal 有会了的问，一朵；bloom 有熟了的事，一枝；full 那里的事件件都熟了，两枝 */
export type Bloom = 'petal' | 'bloom' | 'full';
export function bloomsOf(learn: Learn): Record<number, Bloom> {
  const out: Record<number, Bloom> = {};
  for (const a of Object.keys(learn.blooms)) { const u = UNITS[unitOf(a)]; if (u) out[u.scene] = 'petal'; }
  for (const s of SCENES) if (s.units.some((u) => learn.done[u])) out[s.no] = s.units.every((u) => learn.done[u]) ? 'full' : 'bloom';
  return out;
}
