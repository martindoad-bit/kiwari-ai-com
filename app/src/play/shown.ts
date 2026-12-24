/** 每一句的字露到哪。点一下出日文，「没听懂」一层一层往外露；露出来的就留着，走开再回来还在 */
import { useSyncExternalStore } from 'react';
import type { Show } from '../types';
import { yours, type Ctx, type Mode } from './steps';

const KEY = 'kiwari.lines';
interface Seen { id: string; ja: number[]; zh: number[] }
/** 留最近几段的 */
const MOST = 12;
const read = (): Seen[] => { try { const x = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(x) ? (x as Seen[]).filter((s) => Array.isArray(s?.ja) && Array.isArray(s.zh)) : []; } catch { return []; } };
let all: Seen[] = typeof sessionStorage === 'undefined' ? [] : read();
const subs = new Set<() => void>();
const put = (xs: Seen[]) => { all = xs.slice(-MOST); try { sessionStorage.setItem(KEY, JSON.stringify(all)); } catch { /* 存不了，回来时重新盖着 */ } subs.forEach((f) => f()); };
const NONE: Seen = { id: '', ja: [], zh: [] };
export const seenIn = (id: string): Seen => all.find((x) => x.id === id) ?? NONE;
export const useSeen = (id: string): Seen => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => seenIn(id));
export function reveal(id: string, line: number, what: 'ja' | 'zh') {
  const s = all.find((x) => x.id === id) ?? { id, ja: [], zh: [] }; if (s[what].includes(line)) return;
  put([...all.filter((x) => x.id !== id), { ...s, [what]: [...s[what], line] }]);
}
/** 在「字」里又点了一次：全照那一档来，单独露出来的都收回去 */
export const coverAll = () => put([]);

/** 现在这一句露着什么。role 换你说：还没轮到的你的话，不管「字」拨在哪都盖着，不然答案就在眼前；轮到了只给中文。echo 跟读：空着给你说的那几秒，亮出日文，不然不知道在跟什么；过了照原来的 */
export function faceOf(o: { show: Show; mode: Mode; twice: boolean; lines: Ctx['lines']; i: number; at: { line: number; phase: string; round: number }; seen: Pick<Seen, 'ja' | 'zh'> }): { ja: boolean; zh: boolean } {
  const { show, mode, twice, lines, i, at, seen } = o, ja = seen.ja.includes(i), zh = seen.zh.includes(i);
  if (twice) { const on = i < at.line || (i === at.line && at.round > 1); return { ja: on || ja, zh: on || zh }; }
  if (mode === 'role' && yours(lines, i)) return i > at.line ? { ja: false, zh: false } : i === at.line && at.phase === 'turn' ? { ja: false, zh: true } : { ja: true, zh: true };
  return { ja: ja || show !== 'none' || (i === at.line && at.phase === 'echo'), zh: zh || show === 'zh' || show === 'cn' };
}
