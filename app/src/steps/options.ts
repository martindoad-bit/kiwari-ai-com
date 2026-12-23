/** 快答的三个选项：这句话的中文意思，加两个别的问题的意思。纯函数，规则见 docs/产品设计.md。 */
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

const bare = (s: string) => s.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '');
const pairs = (s: string) => { const b = [...bare(s)]; return new Set(b.length < 2 ? b : b.slice(1).map((c, i) => b[i] + c)); };
/** 字面上是同一个意思：去标点后一样，或者短的那句有六成以上的「二字」出现在另一句里 */
export function alike(a: string, b: string): boolean {
  if (bare(a) === bare(b)) return true;
  const x = pairs(a), y = pairs(b), hit = [...x].filter((p) => y.has(p)).length;
  return hit > 0.6 * Math.min(x.size, y.size);
}

/** 一种说法。key 是「问题/第几句」，和 unit.same 的写法一样；unit.extra 里的没有 key */
interface Say { key: string; ask: string; ja: string; zh: string; lv: number }
const covers = (name: string, s: Say) => name === s.key || name === s.ask;
export function sameMeaning(unit: Unit, a: Say, b: Say): boolean {
  return alike(a.zh, b.zh) || (!!a.ja && bare(a.ja) === bare(b.ja))
    || (unit.same ?? []).some(([p, q]) => (covers(p, a) && covers(q, b)) || (covers(p, b) && covers(q, a)));
}
export const saysOf = (unit: Unit): Say[] => unit.asks.flatMap((a) => a.variants.flatMap((v, i) => (v.off ? [] : [{ key: `${a.id}/${i}`, ask: a.id, ja: v.ja, zh: v.zh, lv: v.lv }])));

export function optionsFor(unit: Unit, ask: string, variant: number, seed: string): { text: string; right: boolean }[] {
  const all = saysOf(unit), said = all.find((s) => s.key === `${ask}/${variant}`);
  if (!said) return [];
  // 长度差不多、同一档的在前；一样合适的随机挑，下次练不总是那两个
  const far = (s: Say) => Math.round(Math.abs(s.zh.length - said.zh.length) / 3) + (s.lv === said.lv ? 0 : 1);
  const own = shuffle(all.filter((s) => s.ask !== ask), seed).sort((a, b) => far(a) - far(b));
  const extra = shuffle(unit.extra ?? [], seed).map((zh): Say => ({ key: '', ask: zh, ja: '', zh, lv: said.lv }));
  const picked = [said];
  // 每个问题最多出一句：同一个问题的几种说法，意思本来就差不多
  for (const s of [...own, ...extra]) if (picked.length < 3 && picked.every((p) => p.ask !== s.ask && !sameMeaning(unit, p, s))) picked.push(s);
  return shuffle(picked.map((s) => ({ text: s.zh, right: s === said })), seed);
}
