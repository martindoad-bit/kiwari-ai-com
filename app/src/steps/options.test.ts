import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Unit } from '../types';
import { alike, apart, optionsFor, saysOf } from './options';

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
  it('先用同一件事里容易听混的：要不要、是不是不要、自己带没带', () => {
    const u = units.find((x) => x.id === '1.1')!, yes: Record<number, string> = { 0: '要', 1: '要', 2: '要', 3: '要', 4: '不要', 5: '要', 8: '不要', 10: '不要' };
    const m: Unit = { ...u, asks: u.asks.map((a) => (a.id === '1.1-Q1' ? { ...a, kind: undefined, variants: a.variants.map((v, i) => ({ ...v, yes: yes[i] })) } : a)) }, bag = m.asks[0].variants;
    for (const i of [0, 1, 4, 6, 8, 10]) for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const others = optionsFor(m, '1.1-Q1', i, seed).filter((o) => !o.right).map((o) => bag.findIndex((v) => v.zh === o.text));
      expect(others.some((k) => k >= 0), `${i}${seed}`).toBe(true);
      // 「要袋子吗」旁边不会摆「袋子要吗」
      for (const k of others) if (k >= 0) expect(yes[i] !== undefined && yes[i] === yes[k]).toBe(false);
    }
    expect(apart(m.asks[0], bag[0], bag[7])).toBe(false);
  });
  it('行和不行都有的，不互相当选项；内容不一样的可以', () => {
    const pick = (id: string) => { const m = units.find((x) => x.id === id.split('-')[0])!; return { m, a: m.asks.find((x) => x.id === id)! }; }, { m: u, a } = pick('5.1-Q3'), as = (kind: 'both' | 'diff') => ({ ...u, asks: u.asks.map((x) => (x === a ? { ...a, kind } : x)) }) as Unit, zh = a.variants.map((v) => v.zh);
    const mates = (m: Unit) => ['a', 'b', 'c'].flatMap((seed) => optionsFor(m, a.id, 0, seed).filter((o) => !o.right && zh.includes(o.text)));
    expect(mates(as('both'))).toEqual([]);
    expect(mates(as('diff')).length).toBeGreaterThan(3);
    // 「稍等」和「等我一下」答法一样，不放在一起考
    const wait = pick('1.4-Q5').a, v = wait.variants;
    for (const x of v) for (const y of v) if (x !== y && x.reply && x.reply.ja === y.reply?.ja && !/\d/.test(x.zh + y.zh)) expect(apart({ ...wait, kind: 'diff' }, x, y)).toBe(false);
  });
  it('同一个 seed 永远一样；off 的说法没有选项', () => {
    const u = units.find((x) => x.asks.some((a) => a.variants.some((v) => v.off)))!, s = saysOf(u)[0], [ask, i] = s.key.split('/');
    expect(optionsFor(u, ask, Number(i), 'x')).toEqual(optionsFor(u, ask, Number(i), 'x'));
    const a = u.asks.find((x) => x.variants.some((v) => v.off))!;
    expect(optionsFor(u, a.id, a.variants.findIndex((v) => v.off), 'x')).toEqual([]);
  });
});
