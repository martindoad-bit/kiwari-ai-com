/** 播放页「一段放完问一句」（裁决 106）的几样判断：什么时候问、连着答对几段、这一轮答过哪几句、要不要停下来看一眼。纯函数，测试在 PlayRound.test.ts。只在内存里，不存 */
import type { Phrase } from '../types';

/** 答满这么多句，停一下 */
export const FULL = 5;
/** 离开播放页（去了别的页、锁了屏）这么久（毫秒），重新数 */
export const AWAY = 10 * 60_000;

export interface Row { /** 哪一段的第几句：1.1-03/2 */ at: string; clip: string; ok: boolean; p: Phrase }
export interface Round {
  /** 哪件事 */ unit: string;
  /** 连着答对的是哪几段。同一段再来一遍又答对，还是一段 */ right: string[];
  /** 这一轮答过的，先答的在前。没答的不在里面 */ rows: Row[];
  /** 上一段问的是哪一问，不连着问同一问 */ last?: string;
  /** 什么时候离开的。null：在看着 */ left: number | null;
}
/** 又来到这件事：换了一件、走开太久了，重新数；不然接着 */
export const enter = (r: Round | null, unit: string, now: number): Round => (r && r.unit === unit && (r.left === null || now - r.left < AWAY) ? (r.left === null ? r : { ...r, left: null }) : { unit, right: [], rows: [], left: null });
/** 走开了。已经走开的，还照头一次的时间算 */
export const leave = (r: Round | null, now: number): Round | null => (r && r.left === null ? { ...r, left: now } : r);
/** 答了一句。同一句又答了（再来一遍、答对以后又点「没听懂」），照后一回的。满了还没看过小结就又往下听的（锁了屏、从列表里点走），接着往后添，看过才清 */
export function tally(r: Round, row: Row): Round {
  const again = r.rows.some((x) => x.at === row.at), rows = again ? r.rows.map((x) => (x.at === row.at ? row : x)) : [...r.rows, row];
  return { ...r, rows, right: row.ok ? [...r.right.filter((x) => x !== row.clip), row.clip] : [] };
}
/** 答满了，该停下来看一眼了。换了一件事的不算 */
export const isFull = (r: Round | null, unit: string): boolean => r?.unit === unit && r.rows.length >= FULL;
/** 看过小结了：几句清掉，连着答对几段接着数 */
export const turnOver = (r: Round | null): Round | null => r && { ...r, rows: [] };
/** 连着答对了几段。换了一件事的，是 0。mine：只数哪几段（现在放的这一堆里的） */
export const streakOf = (r: Round | null, unit: string, mine: (clip: string) => boolean = () => true): number => (r?.unit === unit ? r.right.filter(mine).length : 0);

/** 这会儿能不能问。sheet：开着弹层（⋯、词卡、文桑），问了他也看不见；ready：出题要的几样读好了没有；long：长对话不问这一句（裁决 106），听了一分半钟只考一句听没听清，没意思，后面摆的是「做听力题」（裁决 123） */
export const canAsk = (o: { ready: boolean; sheet: boolean; long: boolean }): boolean => o.ready && !o.sheet && !o.long;
/** 这一句的字，刚才已经揭开过了（按过「没听懂」、自己点开的）：知道答案了，不问（裁决 108） */
export const opened = (seen: { ja: number[]; zh: number[] }, line: number): boolean => seen.ja.includes(line) || seen.zh.includes(line);
/** 答完了自己往下接吗。没对的、答满了的、他又碰过屏幕的，停着等他 */
export const flowsOn = (o: { ok: boolean; full: boolean; poked: boolean }): boolean => o.ok && !o.full && !o.poked;
