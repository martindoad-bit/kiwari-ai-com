/** 打一句中文，在 App 自己的句子里找意思相近的现成说法。纯函数，测试在 near.test.ts */
import type { SearchRow } from '../content';

/** 只看意思：不看标点、空格、客套和「我、您」这种有没有都一样的字 */
const FLUFF = /不好意思|对不起|麻烦(?:您|你)?|请问(?:一下)?|劳驾|那个|一下|[我您你请吧啊呢嘛呀哦的了]/g;
const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
const core = (s: string) => { const p = plain(s); return p.replace(FLUFF, '') || p; };
const ASK = /能不能|可不可以|有没有|是不是|要不要|行不行|好不好|会不会|吗|什么|哪|怎么|几|多少|多久|谁/;
/** 「不要」和「要」差一个字，意思正好反过来 */
const not = (s: string) => /[不没别无]/.test(s.replace(/不好意思|对不起|能不能|可不可以|有没有|是不是|要不要|行不行|好不好|会不会|不过/g, ''));
/** 一个字、连着两个字，都算 */
const grams = (s: string) => { const c = [...s]; return new Set([...c, ...c.slice(0, -1).map((x, i) => x + c[i + 1])]); };

export interface Near { find(zh: string, n: number): { row: SearchRow; score: number }[] }
/** 越少见的字越说明问题：「退」比「想」有用 */
export function nearIndex(rows: SearchRow[]): Near {
  const xs = rows.map((row) => ({ row, g: grams(core(row[3])), not: not(row[3]), ask: ASK.test(row[3]) || /[?？]\s*$/.test(row[3]) })), seen = new Map<string, number>();
  for (const x of xs) for (const g of x.g) seen.set(g, (seen.get(g) ?? 0) + 1);
  const w = (g: string) => Math.log(1 + xs.length / (1 + (seen.get(g) ?? 0))) * (g.length > 1 ? 1.2 : 1), sum = (gs: Iterable<string>) => { let n = 0; for (const g of gs) n += w(g); return n; };
  const size = xs.map((x) => sum(x.g));
  return {
    find(zh, n) {
      const q = core(zh); if ([...q].length < 2) return [];
      // 最说明问题的三个字对上多少：「有点累」没对上「累」，对上「有点」不算
      const g = grams(q), all = sum(g), key = [...g].filter((k) => [...k].length < 2).sort((a, b) => w(b) - w(a)).slice(0, 3), most = sum(key), no = not(zh), ask = ASK.test(zh) || /[?？]\s*$/.test(zh), out: { row: SearchRow; score: number }[] = [];
      xs.forEach((x, i) => {
        let hit = 0; for (const k of g) if (x.g.has(k)) hit += w(k);
        if (!hit) return;
        const r = hit / all, p = hit / size[i], f = (3.25 * p * r) / (2.25 * p + r);
        const t = sum(key.filter((k) => x.g.has(k))) / most, score = f * (0.7 + 0.45 * t) * (x.not === no ? 1 : 0.55) * (x.ask === ask ? 1 : 0.8);
        if (score >= LEAST) out.push({ row: x.row, score });
      });
      const said = new Set<string>();
      return out.sort((a, b) => b.score - a.score).filter(({ row }) => { const k = plain(row[2]); return !said.has(k) && said.add(k); }).slice(0, n);
    },
  };
}
/** 低于这个，多半只是撞了几个字 */
const LEAST = 0.475;
/** 差不多的只留一句：「取消今天的预约」「取消明天的预约」 */
export function varied(rows: SearchRow[], n: number): SearchRow[] {
  const kept: Set<string>[] = [], alike = (a: Set<string>, b: Set<string>) => [...a].filter((k) => b.has(k)).length / Math.min(a.size, b.size);
  return rows.filter((row) => { if (kept.length >= n) return false; const x = grams(core(row[3])); return !kept.some((y) => alike(x, y) > 0.75) && !!kept.push(x); });
}
