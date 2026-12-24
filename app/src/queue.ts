/** 现在听到哪一段、下一段是哪一段。两种：按选好的场景和难度给（/listen）；从场景、搜索、学习本里点进来的，照那个列表往下走（/play/编号） */
import { SCENES, UNITS, unitOf } from './content';
import { fitWant, headOf, nextClip, poolOf, type Has } from './engine';
import { go } from './router';
import type { Learn, Range } from './types';

const NOW = 'kiwari.now', LIST = 'kiwari.list';
const read = <T,>(k: string): T | null => { try { return JSON.parse(sessionStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* 存不了就只在这一页有效 */ } };

/* ---------- 按场景和难度 ---------- */
interface Now { key: string; id: string; done?: boolean; /** 这个范围里都听过了，已经说过一声 */ again?: boolean }
const keyOf = (r: Range) => `${r.scene}/${r.unit}/${r.want}`;
/** 正在听的这一段：换过范围、上次已经听完的，给新的。中途走开再回来，还是它 */
export function current(learn: Learn, want: Range, at: number, has?: Has): { id: string; again: boolean } | null {
  const r = fitWant(want);
  const n = read<Now>(NOW);
  if (n && n.key === keyOf(r) && !n.done && poolOf(r).some((c) => c.id === n.id)) return { id: n.id, again: !!n.again };
  return advance(learn, r, at, n?.key === keyOf(r) ? [n.id] : [], has);
}
/** 下一段。not：刚听的 */
export function advance(learn: Learn, want: Range, at: number, not: string[], has?: Has): { id: string; again: boolean } | null {
  const r = fitWant(want), x = nextClip(learn, r, at, not, has);
  if (x) write(NOW, { key: keyOf(r), id: x.id, again: x.again } satisfies Now);
  return x;
}
/** 这一段听完了：离开以后再「开始听」，给下一段 */
export const finish = (id: string) => { const n = read<Now>(NOW); if (n?.id === id) write(NOW, { ...n, done: true }); };

/* ---------- 从列表里点进来 ---------- */
/** 打开列表里的一段。ids：列表上从上到下的顺序；at：直接到第几句 */
export function openFrom(ids: string[], id: string, line?: number) { write(LIST, ids); go(`/play/${id}${line === undefined ? '' : `/${line}`}`); }
/** 用链接打开的（<Link>），点之前先记下列表 */
export const remember = (ids: string[]) => write(LIST, ids);
/** 一个小节里全部对话，容易的在前 */
export const listOf = (unit: string): string[] => (UNITS[unit]?.clips ?? []).map((c, i) => ({ c, i })).sort((a, b) => a.c.lv - b.c.lv || a.i - b.i).map((x) => x.c.id);
/** 这一段在哪个列表里：没有记着的，就用它那个小节的（长对话用那个场景的） */
export function around(id: string): { ids: string[]; at: number } {
  const xs = read<string[]>(LIST);
  const ids = Array.isArray(xs) && xs.includes(id) ? xs : id.includes('.L') ? poolOf({ scene: sceneNoOf(id), unit: null, want: 'long' }).map((c) => c.id) : listOf(unitOf(id));
  return { ids, at: ids.indexOf(id) };
}
/** 段落属于哪个大场景 */
export const sceneNoOf = (id: string): number => { const h = headOf(id); return h && 'scene' in h ? h.scene : UNITS[unitOf(id)]?.scene ?? SCENES[0].no; };
