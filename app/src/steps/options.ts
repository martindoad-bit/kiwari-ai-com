/** 「选意思」的三个选项：这句话的中文意思，加两个容易听混的。纯函数，测试在 options.test.ts */
import type { Ask, Unit, Variant } from '../types';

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
/** 短的那句，有几成的「二字」出现在另一句里 */
const shared = (a: string, b: string) => { const x = pairs(a), y = pairs(b); return [...x].filter((p) => y.has(p)).length / Math.max(1, Math.min(x.size, y.size)); };
/** 字面上是同一个意思：去标点后一样，或者六成以上重着 */
export const alike = (a: string, b: string): boolean => bare(a) === bare(b) || shared(a, b) > 0.6;

/** 一种说法。key 是「问题/第几句」，和 unit.same 的写法一样；unit.extra 里的没有 key */
interface Say { key: string; ask: string; ja: string; zh: string; lv: number }
const covers = (name: string, s: Say) => name === s.key || name === s.ask;
export function sameMeaning(unit: Unit, a: Say, b: Say): boolean {
  return alike(a.zh, b.zh) || (!!a.ja && bare(a.ja) === bare(b.ja))
    || (unit.same ?? []).some(([p, q]) => (covers(p, a) && covers(q, b)) || (covers(p, b) && covers(q, a)));
}
export const saysOf = (unit: Unit): Say[] => unit.asks.flatMap((a) => a.variants.flatMap((v, i) => (v.off ? [] : [{ key: `${a.id}/${i}`, ask: a.id, ja: v.ja, zh: v.zh, lv: v.lv }])));

const same = (a?: string | null, b?: string | null) => !!a && !!b && bare(a) === bare(b);
const nums = (s: string) => (s.match(/\d+/g) ?? []).join();
/**
 * 同一件事里，这两种问法意思真的不一样，能放在一起选。
 * 会答反的，一个答「はい」是要、一个是不要，算。一个问要不要、一个问自己带没带的，还有说的内容本来就不一样的，看配着的答法：
 * 答法一样，听混了也不要紧，多半只是换个讲法（「稍等」「等我一下」），不拿来考；数字不一样的（2 楼、3 楼）算不一样。
 * 行和不行都有的不算，免得让人以为是一回事。
 */
export function apart(ask: Ask, a: Variant, b: Variant): boolean {
  if (ask.kind === 'both' || alike(a.zh, b.zh)) return false;
  if (a.yes && b.yes) return a.yes !== b.yes;
  const answers = !!a.reply && !!b.reply && !same(a.reply.ja, b.reply.ja), n = nums(a.zh), m = nums(b.zh);
  if (ask.kind === 'diff') return (answers && shared(a.zh, b.zh) < 0.5) || (!!n && !!m && n !== m);
  return !!(a.yes || b.yes) && answers;
}
/**
 * 先用同一件事里容易听混的，不够再用别的事：页面上常常写着在问哪件事，三个选项只有一个讲袋子，不用听就能选对。
 * 别的事每件最多出一句：同一件事的几种问法，意思本来就差不多。
 */
export function optionsFor(unit: Unit, ask: string, variant: number, seed: string): { text: string; right: boolean }[] {
  const all = saysOf(unit), said = all.find((s) => s.key === `${ask}/${variant}`), home = unit.asks.find((a) => a.id === ask);
  if (!said || !home) return [];
  const v = home.variants, of = (s: Say) => v[Number(s.key.split('/')[1])];
  // 长度差不多、同一个难度的在前；一样合适的随便挑，下次不总是那两个
  const far = (s: Say) => Math.round(Math.abs(s.zh.length - said.zh.length) / 3) + (s.lv === said.lv ? 0 : 1);
  const near = (xs: Say[]) => shuffle(xs, seed).sort((a, b) => far(a) - far(b));
  const here = near(all.filter((s) => s.ask === ask && s !== said && apart(home, v[variant], of(s))));
  const own = near(all.filter((s) => s.ask !== ask)), extra = shuffle(unit.extra ?? [], seed).map((zh): Say => ({ key: '', ask: zh, ja: '', zh, lv: said.lv }));
  const picked = [said];
  for (const s of here) if (picked.length < 3 && picked.every((p) => p === said || apart(home, of(p), of(s))) && picked.every((p) => !sameMeaning(unit, p, s))) picked.push(s);
  for (const s of [...own, ...extra]) if (picked.length < 3 && picked.every((p) => p.ask !== s.ask && !sameMeaning(unit, p, s))) picked.push(s);
  return shuffle(picked.map((s) => ({ text: s.zh, right: s === said })), seed);
}
