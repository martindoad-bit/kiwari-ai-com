/** 问过的、聊过的、讲过的，都只存在这台设备上，放满了扔最旧的。设置里能清。测试在 box.test.ts */
import type { Answer, Feedback, Fix, To, Ways } from './read';
import type { Level } from '../types';
import type { Said, TalkWay } from './prompts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
interface Item { at: number; v: unknown }
export interface Shelf<T> { get(id: string): { v: T; at: number } | null; put(id: string, v: T): void; drop(id: string): void; /** 新的在前 */ all(): { id: string; v: T; at: number }[]; clear(): void }

/** cap：最多留几条。good：存着的东西还认不认得，不认得的当没有，不让页面白掉 */
export function shelf<T>(key: string, cap: number, good: (x: Obj) => boolean): Shelf<T> {
  // 存不进去（满了、无痕）的时候，这次打开期间还在
  let mem: Record<string, Item> = {};
  const load = (): Record<string, Item> => { try { const s = localStorage.getItem(key); const x: unknown = s ? JSON.parse(s) : null; return isObj(x) ? x as Record<string, Item> : mem; } catch { return mem; } };
  const save = (o: Record<string, Item>) => {
    const ids = Object.keys(o).sort((a, b) => o[b].at - o[a].at); for (const id of ids.slice(cap)) delete o[id];
    mem = o;
    for (let n = Math.min(ids.length, cap); n > 0; n = Math.floor(n / 2)) try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(ids.slice(0, n).map((id) => [id, o[id]])))); return; } catch { /* 放不下，留一半新的再试 */ }
  };
  const ok = (x: unknown): x is Item => isObj(x) && isObj(x.v) && good(x.v);
  return {
    get: (id) => { const x = load()[id]; return ok(x) ? { v: x.v as T, at: Number(x.at) || 0 } : null; },
    put: (id, v) => save({ ...load(), [id]: { at: Date.now(), v } }),
    drop: (id) => { const { [id]: _, ...rest } = load(); mem = rest; try { localStorage.setItem(key, JSON.stringify(rest)); } catch { /* 本来就没存进去 */ } },
    all: () => Object.entries(load()).filter(([, x]) => ok(x)).map(([id, x]) => ({ id, v: x.v as T, at: x.at })).sort((a, b) => b.at - a.at),
    clear: () => { mem = {}; try { localStorage.removeItem(key); } catch { /* 没有就算了 */ } },
  };
}

/** 问过的一条。own：自己打的字 */
export interface Row { q: string; own?: true; a: Answer }
export const asked = shelf<{ rows: Row[] }>('kiwari.wen.ask', 60, (x) => Array.isArray(x.rows) && x.rows.every((r) => isObj(r) && typeof r.q === 'string' && isObj(r.a) && typeof r.a.text === 'string' && Array.isArray(r.a.egs)));
/** 一句最多留这么多问 */
export const ROWS = 12;
/** 「日语怎么说」问过的一句：写的什么、对谁说、在哪个地方问的（没有是空的），和回答 */
export interface How extends Ways { zh: string; to: To | null; at: string }
export const howto = shelf<How>('kiwari.wen.how', 30, (x) => Array.isArray(x.ways) && typeof x.zh === 'string');
/** 「日语怎么说」框里写着的，每个地方各留一份，点叉才清。from：点开的是在哪儿问过的 */
export interface Wrote { zh: string; to: To | null; from: string }
export const wrote = shelf<Wrote>('kiwari.wen.wrote', 20, (x) => typeof x.zh === 'string' && typeof x.from === 'string');
export interface Talk { way: TalkWay; /** 自己写的那件事，或者这次哪里不一样 */ what?: string; /** 说得多难。没写的照那段对话 */ lv?: Level; log: Said[]; /** 看过一次哪几句能更自然。at：聊到第几条时看的 */ seen?: { at: number; fixes: Fix[] } }
export const talks = shelf<Talk>('kiwari.wen.talk', 20, (x) => Array.isArray(x.log) && x.log.every((l) => isObj(l) && typeof l.ja === 'string'));
export interface Told { text: string; at: number; fb?: Feedback }
/** 讲一遍：正在写的，和上次讲的 */
export const tells = shelf<{ now?: Told; last?: Told }>('kiwari.wen.tell', 40, () => true);

const OLD = 'kiwari.ai';
const SHELVES = [asked, howto, wrote, talks, tells];
/** 问过、聊过、讲过什么没有 */
export const hasAnswers = () => SHELVES.some((s) => s.all().length > 0);
/** 全清掉。上一版存的答案也一起 */
export const forgetAnswers = () => { for (const s of SHELVES) s.clear(); try { localStorage.removeItem(OLD); } catch { /* 没有就算了 */ } };

/** 重新讲：现在这一次变成「上次讲的」。没写几个字的不算 */
export const again = (x: { now?: Told; last?: Told }): { now?: Told; last?: Told } => (x.now?.text.trim() ? { last: x.now } : { ...(x.last ? { last: x.last } : {}) });
/** 从第 i 条起不要了：重说这一句 */
export const cutAt = (t: Talk, i: number): Talk => ({ ...t, log: t.log.slice(0, i), ...(t.seen && t.seen.at > i ? { seen: undefined } : {}) });
