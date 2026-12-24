/** 最近搜过的，新的在前。只存在这台设备上 */
import { howto } from '../ai/box';

const KEY = 'kiwari.search', MANY = 8;
interface Past { q: string; at: number }
/** 从没存过的，先放以前问过文桑的那几句 */
const read = (): Past[] => { try { const s = localStorage.getItem(KEY); if (s === null) return howto.all().map((x) => ({ q: x.v.zh, at: x.at })); const x: unknown = JSON.parse(s); return Array.isArray(x) ? x.filter((p): p is Past => typeof p?.q === 'string' && typeof p.at === 'number') : []; } catch { return []; } };
const write = (xs: Past[]) => { try { localStorage.setItem(KEY, JSON.stringify(xs.slice(0, MANY))); } catch { /* 存不进去就不留 */ } };
/** 放一个到最前。打着打着变长了的（ふく → ふくろ），只留最后那个 */
export function join(xs: Past[], q: string, at: number): Past[] {
  const near = (p: Past) => at - p.at < 60_000 && (q.startsWith(p.q) || p.q.startsWith(q));
  return [{ q, at }, ...xs.filter((p) => p.q !== q && !near(p))];
}
export const keepPast = (q: string) => { if (q) write(join(read(), q, Date.now())); };
export const pastOf = (): string[] => read().slice(0, MANY).map((p) => p.q);
export const clearPast = () => write([]);
