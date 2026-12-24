import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Ask, Unit } from '../types';
import { answersTo, heapsOf, isOpen, othersOf, repliesFor, repliesOf, splits, usualReplies, waysOf } from './ask';

const dir = new URL('../../site/content/', import.meta.url);
const read = (id: string) => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8')) as Unit;
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read(f.slice(0, -5))).filter((u) => u.asks.length);
/** 要不要袋子，标上答「はい」等于什么。内容里也会写，这里写死，免得跟着内容变 */
const YES: Record<number, string> = { 0: '要', 1: '要', 2: '要', 3: '要', 4: '不要', 5: '要', 8: '不要', 10: '不要' };
const bags: Ask = (() => { const a = read('1.1').asks[0]; return { ...a, kind: undefined, variants: a.variants.map((v, i) => ({ ...v, yes: YES[i] })) }; })();

describe('各种问法', () => {
  it('容易的在前，不适合这里的不出现，号还是原来的号', () => {
    const a = read('5.1').asks[1], xs = waysOf(a);
    expect(xs.map((x) => x.p.lv)).toEqual([...xs.map((x) => x.p.lv)].sort());
    expect(xs.some((x) => x.p.off)).toBe(false);
    for (const x of xs) expect(a.variants[x.i]).toBe(x.p);
  });
  it('答法一样的只留一句', () => {
    for (const u of units) for (const x of u.asks) {
      const r = repliesOf(x);
      expect(new Set(r.map((y) => y.p.ja)).size).toBe(r.length);
      expect(new Set(r.map((y) => y.id)).size).toBe(r.length);
    }
  });
  it('这一句配着的答法单独给；通用的几句不混进别的问法自带的', () => {
    const a = bags;
    expect(answersTo(a, 6).own?.p.ja).toBe('持ってます。');
    expect(answersTo(a, 0).own?.p.ja).toBe('大丈夫です。');
    expect(answersTo(a, 10).own?.p.ja).toBe('あ、はい、テープで。');
    expect(answersTo(a, 0).more.map((x) => x.p.ja)).toEqual(['一枚お願いします。', '持ってます。']);
  });
  it('说的内容不一样的、行和不行都有的，没有通用的答法', () => {
    for (const kind of ['diff', 'both'] as const) {
      const a: Ask = { ...bags, kind };
      expect(usualReplies(a)).toEqual([]);
      expect(answersTo(a, 0)).toMatchObject({ own: { p: { ja: '大丈夫です。' } }, more: [] });
    }
  });
  it('会答反的分两堆：答「はい」是要的、是不要的，说不上的在最后；每堆里容易的在前', () => {
    expect(splits(bags)).toBe(true);
    expect(waysOf(bags).map((x) => x.p.yes ?? '')).toEqual([...waysOf(bags).map((x) => x.p.yes ?? '')].sort((a, b) => ['要', '不要', ''].indexOf(a) - ['要', '不要', ''].indexOf(b)));
    expect(waysOf(bags)).toHaveLength(11);
    expect(splits({ ...bags, variants: bags.variants.map((v) => ({ ...v, yes: undefined })) })).toBe(false);
  });
});

it('会答反的一堆一堆给，小标题是答「はい」等于什么；光答「はい」不行的一堆，说不上的在最后', () => {
  expect(heapsOf(bags).map((h) => [h.yes, h.open, h.rest, h.ways.map((w) => w.i)])).toEqual([['要', undefined, undefined, expect.any(Array)], ['不要', undefined, undefined, expect.any(Array)], [undefined, true, undefined, expect.arrayContaining([7, 9])], [undefined, undefined, true, [6]]]);
  expect(heapsOf({ ...bags, kind: 'diff' })).toHaveLength(1);
});
it('光答「はい」不行的：问哪个、几个、怎么样的，只说半句的', () => {
  const open = ['袋は？', 'レシートはどうされますか？', 'お箸は何膳お付けしますか？', 'ホットですか、アイスですか？', '温めはいかがなさいますか？', 'いつなら行けそう？'], not = ['来週あたり、どう？', 'かにはいかがですか？', 'いつも通ってる道、あります？', 'お先でーす。', '手帳がなければ、お作りしましょうか？'];
  expect([...open, ...not].filter((ja) => isOpen({ ja }))).toEqual(open);
});
it('别的说法：跟刚才那句答法一边的在前，反着的另起一堆，刚才那句自己不放', () => {
  const of = (i: number) => othersOf(bags, (p) => p.ja === bags.variants[i].ja), a = of(4), b = of(0);
  expect(a.map((h) => h.yes)).toEqual(['不要', '要', undefined, undefined]); expect(a[0].ways.map((w) => w.i)).not.toContain(4); expect(b[0].yes).toBe('要'); expect(b.flatMap((h) => h.ways).some((w) => w.i === 0)).toBe(false);
  for (const h of [...a, ...b]) expect(new Set(h.ways.map((w) => w.p.yes)).size).toBe(1);
  for (const u of units) for (const x of u.asks) for (const h of othersOf(x, (p) => p === x.variants[0])) expect(h.ways.every((w) => w.p.recording && !w.p.off)).toBe(true);
});
it('最后的「怎么答」：每一问都说得出，除了各说各的', () => {
  for (const u of units) for (const a of u.asks) { const n = repliesFor(a).length; if (a.kind) expect(n).toBe(0); else expect(n, a.id).toBeGreaterThan(0); }
});
