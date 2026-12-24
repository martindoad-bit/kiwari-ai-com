import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Ask, Learn, QuickItem, Unit } from '../types';
import { ALL, answersTo, hasWord, keyOf, mergeUnits, nextItem, poolFor, repliesOf, sharedIn, spanOf, splits, usualReplies, waysOf } from './ask';
import { optionsFor } from './options';

const dir = new URL('../../site/content/', import.meta.url);
const read = (id: string) => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8')) as Unit;
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read(f.slice(0, -5))).filter((u) => u.asks.length);
const shared = (id: string) => sharedIn(waysOf(units.flatMap((u) => u.asks).find((a) => a.id === id)!).map((x) => x.p)).map((x) => x.say);
/** 要不要袋子，标上答「はい」等于什么。内容里也会写，这里写死，免得跟着内容变 */
const YES: Record<number, string> = { 0: '要', 1: '要', 2: '要', 3: '要', 4: '不要', 5: '要', 8: '不要', 10: '不要' };
const bags: Ask = (() => { const a = read('1.1').asks[0]; return { ...a, kind: undefined, variants: a.variants.map((v, i) => ({ ...v, yes: YES[i] })) }; })();
const learn = (asks: Learn['asks'] = {}) => ({ asks }) as Learn;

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

describe('几种里都有的词', () => {
  it('写的是念法，不是汉字', () => {
    expect(shared('1.1-Q1')).toEqual(['ふくろ']);
    expect(shared('1.1-Q4')).toEqual(['レシート']);
    expect(shared('2.1-Q2')).toEqual(['よやく']);
    expect(shared('1.1-Q3')).toEqual(['しはらい']);
    expect(shared('1.1-Q2')).toContain('カード');
  });
  it('レジぶくろ 也是 ふくろ；数出来的跟句子里对得上', () => {
    const ps = read('1.1').asks[0].variants, [w] = sharedIn(ps);
    expect(w.n).toBe(8);
    expect(ps.filter((p) => hasWord(p, w))).toHaveLength(8);
    expect(spanOf(ps[2], w)).toEqual({ s: 2, e: 3 });
    expect(spanOf(ps[8], w)).toBeNull();
  });
  it('同一个字念法不一样的不算：外（はずして／がいしゅつ）、朝（あさ／ちょうしょく）、紙（かみ／いんし）', () => {
    for (const id of ['14.2-Q1', '4.8-Q3', '11.5-Q5', '11.8-Q1', '1.5-Q2']) for (const w of shared(id)) expect(w.length, id).toBeGreaterThan(1);
    expect(sharedIn([{ ja: '朝', ruby: '{朝|あさ}' }, { ja: '朝食', ruby: '{朝食|ちょうしょく}' }, { ja: '朝食', ruby: '{朝食|ちょうしょく}' }, { ja: '朝', ruby: '{朝|あさ}' }, { ja: '朝', ruby: '{朝|あさ}' }].map((x) => ({ ...x, zh: '', kana: '' })))).toEqual([{ word: '朝', read: 'あさ', say: 'あさ', n: 3 }]);
  });
  it('一半都够不上的、只有一个音的不出', () => {
    expect(shared('5.1-Q1')).toEqual([]);
    expect(shared('7.6-Q2')).toEqual([]);
    for (const u of units) for (const a of u.asks) { const ps = waysOf(a).map((x) => x.p); for (const w of sharedIn(ps)) { expect(w.say.length, a.id).toBeGreaterThan(1); expect(ps.filter((p) => spanOf(p, w)).length, `${a.id} 数出来几种，句子里就标出几种`).toBe(w.n); expect(w.n * 2, a.id).toBeGreaterThanOrEqual(ps.length); } }
  });
});

describe('几件事一起', () => {
  it('合在一起问，编号不撞，选项照样有三个', () => {
    const us = [read('1.1'), read('1.2')], m = mergeUnits(us), sum = (f: (u: Unit) => number) => us.reduce((n, u) => n + f(u), 0);
    expect(m.asks).toHaveLength(sum((u) => u.asks.length));
    expect(new Set(m.asks.map((a) => a.id)).size).toBe(m.asks.length);
    expect(poolFor(learn(), m, ALL)).toHaveLength(sum((u) => poolFor(learn(), u, ALL).length));
    expect(optionsFor(m, '1.2-Q1', 0, 'x')).toHaveLength(3);
    expect(mergeUnits([read('1.1')])).toMatchObject({ id: '1.1' });
  });
});

describe('一问一答的下一句', () => {
  const u = read('1.1');
  const run = (pool: QuickItem[], n: number) => { const past: QuickItem[] = []; for (let i = 0; i < n; i++) past.push(nextItem(pool, past, ((i * 7919) % 101) / 101)!); return past; };
  it('全问过一轮才重来，同一件事尽量不连着', () => {
    const pool = poolFor(learn(), u, ALL), past = run(pool, pool.length);
    expect(pool).toHaveLength(51);
    expect(new Set(past.map(keyOf)).size).toBe(51);
    expect(past.slice(1, 35).every((q, i) => q.ask !== past[i].ask)).toBe(true);
  });
  it('一直有下一句；只剩一句就一直是它；一句都没有是 null', () => {
    const pool = poolFor(learn(), u, { ...ALL, asks: ['1.1-Q1'], levels: [4] });
    expect(run(pool, 5).map(keyOf)).toEqual(Array(5).fill('1.1-Q1/10'));
    expect(nextItem([], [], 0.5)).toBeNull();
  });
  it('只有一件事时，同一句不连着问', () => {
    const past = run(poolFor(learn(), u, { ...ALL, asks: ['1.1-Q1'] }), 60);
    expect(past.slice(1).every((q, i) => keyOf(q) !== keyOf(past[i]))).toBe(true);
  });
  it('只要没听出来的', () => {
    const s = (streak: number) => ({ lv: 1 as const, right: 0, wrong: 1, streak, at: 1 });
    expect(poolFor(learn({ '1.1-Q1/0': s(-1), '1.1-Q2/0': s(2) }), u, { ...ALL, missed: true }).map(keyOf)).toEqual(['1.1-Q1/0']);
  });
});
