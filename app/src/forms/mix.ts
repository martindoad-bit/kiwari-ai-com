// 【系统：变形】按 seed 出随机数：同一个 seed 永远同一组题，重画的时候不会跳。先读 docs/系统.md。
export function rand(seed: string): () => number {
  let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 分最高的那一个。空的给 undefined */
export function best<T>(xs: readonly T[], score: (x: T, i: number) => number): T | undefined {
  let top: T | undefined, n = -Infinity; xs.forEach((x, i) => { const s = score(x, i); if (s > n) { n = s; top = x; } }); return top;
}
