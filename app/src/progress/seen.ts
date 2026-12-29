// 【系统：进度】盖好的房子，哪几栋看过了。首页、图鉴都从 index.ts 拿。先读 docs/系统.md。
/** 看过没有记在这台设备上（kiwari.towns），丢了、坏了，也就是再新一回。 */
import { HOUSES } from './build';

const KEY = 'kiwari.towns';
let had: readonly string[] | null = null;
/** 看过的几栋。读不出来当一栋都没看过 */
export const seenHouses = (): readonly string[] => {
  if (!had) try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); had = HOUSES.filter((h) => Array.isArray(x) && x.includes(h)); } catch { had = []; }
  return had;
};
/** 又看见了 ids 这几栋。没盖的不记，记过的房子没了（清空了记录）也跟着去掉：重新盖好还是新的。没变就不写 */
export function seeHouses(built: readonly string[], ids: readonly string[]): void {
  const was = seenHouses(), now = HOUSES.filter((h) => built.includes(h) && (was.includes(h) || ids.includes(h)));
  if (now.length === was.length && now.every((h) => was.includes(h))) return;
  had = now;
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* 存不了，下次打开再新一回 */ }
}
