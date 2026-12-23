import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Unit } from '../types';
import { alike, optionsFor, saysOf } from './options';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit).filter((u) => u.asks.length);

describe('快答选项', () => {
  it('字面一样的认得出来', () => {
    expect(alike('要袋子吗？', '要袋子吗')).toBe(true);
    expect(alike('大概什么时候好？', '什么时候好？')).toBe(true);
    expect(alike('要袋子吗？', '有积分卡吗？')).toBe(false);
  });
  it('真实内容里每一句：3 个选项互不相同，没有意思重复的，off 的不出现', () => {
    let n = 0;
    const bad: string[] = [];
    for (const u of units) {
      const live = u.asks.flatMap((a) => a.variants.flatMap((v, i) => (v.off ? [] : [{ ask: a.id, i, zh: v.zh }])));
      const known = new Set([...live.map((v) => v.zh), ...(u.extra ?? [])]);
      // 不借用 sameMeaning，直接照着 unit.same 把不能一起出现的两句中文列出来
      const zhOf = (k: string) => live.filter((v) => k === v.ask || k === `${v.ask}/${v.i}`).map((v) => v.zh);
      const no = new Set((u.same ?? []).flatMap(([p, q]) => zhOf(p).flatMap((x) => zhOf(q).flatMap((y) => [`${x}|${y}`, `${y}|${x}`]))));
      for (const v of live) for (const seed of ['a', 'b', 'c']) {
        n++;
        const opts = optionsFor(u, v.ask, v.i, seed + v.i), t = opts.map((o) => o.text), right = opts.filter((o) => o.right).map((o) => o.text);
        const pairs = [[0, 1], [0, 2], [1, 2]] as const;
        if (t.length !== 3 || right.join() !== v.zh || t.some((x) => !known.has(x)) || pairs.some(([x, y]) => alike(t[x], t[y]) || no.has(`${t[x]}|${t[y]}`))) bad.push(`${v.ask}/${v.i} ${t.join('｜')}`);
      }
    }
    expect(bad).toEqual([]);
    expect(n).toBeGreaterThan(7000);
  });
  it('同一个 seed 永远一样；off 的说法没有选项', () => {
    const u = units.find((x) => x.asks.some((a) => a.variants.some((v) => v.off)))!, s = saysOf(u)[0], [ask, i] = s.key.split('/');
    expect(optionsFor(u, ask, Number(i), 'x')).toEqual(optionsFor(u, ask, Number(i), 'x'));
    const a = u.asks.find((x) => x.variants.some((v) => v.off))!;
    expect(optionsFor(u, a.id, a.variants.findIndex((v) => v.off), 'x')).toEqual([]);
  });
});
