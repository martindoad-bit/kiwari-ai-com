/** 选项怎么出：打乱、意思重不重。纯函数，测试在 options.test.ts */
import type { Unit } from '../types';

/** 按 seed 打乱：同一个 seed 永远同一个顺序，重画时选项不会跳 */
export function shuffle<T>(list: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const next = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** 只留字：标点、空格都不算 */
export const bare = (s: string) => s.normalize('NFKC').replace(/[\s\u200b\p{P}\p{S}]/gu, '');
const pairs = (s: string) => { const b = [...bare(s)]; return new Set(b.length < 2 ? b : b.slice(1).map((c, i) => b[i] + c)); };
/** 短的那句，有几成的「二字」出现在另一句里 */
const shared = (a: string, b: string) => { const x = pairs(a), y = pairs(b); return [...x].filter((p) => y.has(p)).length / Math.max(1, Math.min(x.size, y.size)); };
/** 字面上是同一个意思：去标点后一样，或者六成以上重着 */
export const alike = (a: string, b: string): boolean => bare(a) === bare(b) || shared(a, b) > 0.6;

/** 编辑标了「意思一样」（unit.same）的：a 是哪一句（1.1-Q3/0），b 是哪一问（1.1-Q5） */
export function sameAs(unit: Unit, a: string, b: string): boolean {
  const mine = (x: string) => x === a || x === a.split('/')[0], its = (x: string) => x.split('/')[0] === b;
  return (unit.same ?? []).some(([p, q]) => (mine(p) && its(q)) || (mine(q) && its(p)));
}
