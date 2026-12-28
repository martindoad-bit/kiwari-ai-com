/** 首页要的两样：木头卡片底下多出来的那一行，名牌上落的花。纯函数，测试在 home.test.ts */
import { SCENES, UNITS, unitOf } from '../content';
import { dayNo } from '../engine/day';
import type { Card, Learn } from '../types';
import { answered, lackOf } from './cards';
import { lastIn } from '../play/list';
import { unitState } from './group';
import { todayKeys } from './today';

/** 哪件事能试了：上次停着的那件先；没有就照目录 */
function tryIn(learn: Learn, now: number): string | null {
  const us = new Set([...Object.keys(learn.blooms).map(unitOf), ...Object.keys(learn.clips).map(unitOf), ...Object.keys(learn.bank).map(unitOf)].filter((u) => UNITS[u]));
  return [...us].filter((u) => unitState(learn, u, now).tryNow).sort((a, b) => (lastIn(learn, b)?.at ?? 0) - (lastIn(learn, a)?.at ?? 0) || (a < b ? -1 : 1))[0] ?? null;
}

/** 上次怎么了：没听懂 ／ 没说出来 ／ 不认识 ／ 收藏了还没练过 ／ 练过的 */
export type What = 'ear' | 'say' | 'word' | 'keep' | 'did';
/** 哪天：昨天 ／ 前天 ／ 前几天（一周里） ／ 再早 */
export type When = 1 | 2 | 'days' | 'long';
export type Hint = { to: 'try'; unit: string } | { to: 'review'; what: What; when: When };

/** 最后一张接话不一定有卡片（没收藏过、没练过的）：不拿它说事。照最后一回说：当天补上了的，不说没听懂、没说出来 */
function lastOf(learn: Learn, key: string): { what: What; day: number } | null {
  const c: Card | undefined = learn.cards[key], last = c?.tried.at(-1); if (!c) return null;
  if (!last) return { what: c.from === 'keep' ? 'keep' : 'did', day: dayNo(c.at) };
  const lack = lackOf(learn, key)[0]; if (lack) return lack.lane === 'say' && answered(lack) ? { what: 'did', day: Math.max(lack.day, last.day, c.saw ?? 0) } : { what: lack.lane, day: lack.day };
  // 说不上是哪一句的旧记录：看最后一次。练过的，不方便出声、在心里过了一眼的也算那天练过
  return last.ok || key[0] === 'c' || (last.kind === 'say' && last.how === 'pick') ? { what: 'did', day: Math.max(last.day, c.saw ?? 0) } : { what: last.kind === 'say' ? 'say' : 'ear', day: last.day };
}
const whenOf = (gone: number): When => (gone <= 1 ? 1 : gone === 2 ? 2 : gone <= 7 ? 'days' : 'long');
/** 今天这一组还剩的（跟复习页同一个口：today.ts 的 todayKeys，那边说「完成了」，这里就没有）里，上次没过的，收藏了没练过的，练过的，各挑最近的一天。今天才放进来的明天才到日子，所以头一天没有；今天这一组练完了，也没有 */
function dueIn(learn: Learn, now: number): Hint | null {
  const today = dayNo(now), xs = todayKeys(learn, now).flatMap((k) => lastOf(learn, k) ?? []).filter((x) => x.day < today), rank = (w: What) => (w === 'did' ? 2 : w === 'keep' ? 1 : 0);
  const [x] = xs.sort((a, b) => rank(a.what) - rank(b.what) || b.day - a.day); return x ? { to: 'review', what: x.what, when: whenOf(today - x.day) } : null;
}
/** 一次只一行，有才出。能试的、该练的两样都有，隔天轮着来：一直不点那一样，也不挡着另一样 */
export function homeHint(learn: Learn, now: number, can: (unit: string) => boolean = () => true): Hint | null {
  const unit = tryIn(learn, now), due = dueIn(learn, now); return unit && can(unit) && (!due || dayNo(now) % 2 === 0) ? { to: 'try', unit } : due;
}

/** 名牌上落的花：petal 有会了的问，一朵；bloom 有熟了的事，一枝；full 那里的事件件都熟了，两枝 */
export type Bloom = 'petal' | 'bloom' | 'full';
export function bloomsOf(learn: Learn): Record<number, Bloom> {
  const out: Record<number, Bloom> = {};
  for (const a of Object.keys(learn.blooms)) { const u = UNITS[unitOf(a)]; if (u) out[u.scene] = 'petal'; }
  for (const s of SCENES) if (s.units.some((u) => learn.done[u])) out[s.no] = s.units.every((u) => learn.done[u]) ? 'full' : 'bloom';
  return out;
}
