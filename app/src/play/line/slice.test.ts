/**
 * 拿 200 句真录音量过（2026-12-24，随机抽，8 个字以上）：
 * 标点 275 处，录音里真停了 273 处，都对上了。藏起一个停顿不告诉它，估出来的位置跟真的差：一半在 42 毫秒以内，九成在 107 毫秒以内，最多 252。
 * 「っ」一定有一小下没声音，拿它量停顿中间估得准不准：53 处，一半在 34 毫秒以内，九成在 92 毫秒以内。
 * 两句停顿对不上（「01-2345-6789」、「ワン・ミン」），只按标点切。
 */
import { describe, expect, it } from 'vitest';
import { align, beatsOf, bitsOf, listen, pausesOf, spanOf, type Heard } from './slice';

const B = '\u200b', RATE = 24000;
/** 造一段声音：[几秒, 有没有声音] */
const sound = (xs: [number, boolean][]) => { const out: number[] = []; for (const [s, on] of xs) for (let i = 0; i < s * RATE; i++) out.push(on ? 0.3 * Math.sin(i / 20) : 0.0001 * Math.sin(i)); return Float32Array.from(out); };
const cut = (l: { ja: string; ruby?: string; w?: [number, number, string][] }, whole = false) => bitsOf(l, whole).map((b) => l.ja.slice(b.s, b.e));
const shop = { ja: 'いらっしゃいませー。袋ご利用ですかー？', ruby: `いらっしゃいませー。${B}{袋|ふくろ}ご{利用|りよう}ですかー？`, w: [[0, 8, 'いらっしゃいませ'], [10, 11, '袋'], [11, 14, '利用']] as [number, number, string][] };

describe('听录音', () => {
  it('找得到开头、结尾和停顿；很短的不算停', () => {
    const h = listen(sound([[0.2, false], [1, true], [0.06, false], [0.5, true], [0.3, false], [1, true], [0.2, false]]), RATE);
    expect(h.from).toBeCloseTo(0.2, 1); expect(h.to).toBeCloseTo(3.06, 1); expect(h.gaps).toHaveLength(1); expect(h.gaps[0].s).toBeCloseTo(1.76, 1); expect(h.gaps[0].e).toBeCloseTo(2.06, 1);
  });
});
describe('看句子', () => {
  it('几拍：小的ゃゅょ不算，っ、ー、ん 算，汉字照读音分', () => { expect(beatsOf(shop).reduce((a, b) => a + b, 0)).toBe(8 + 3 + 1 + 3 + 3 + 1); expect(beatsOf({ ja: '利用', ruby: '{利用|りよう}' })).toEqual([1.5, 1.5]); });
  it('标点连着的算一处，句尾的不算', () => expect(pausesOf('はい。……では、どうぞ。')).toEqual([{ s: 2, e: 5 }, { s: 7, e: 8 }]));
  it('一个词带着后面的助词', () => { expect(cut(shop)).toEqual(['いらっしゃいませー', '袋', 'ご利用ですかー']); expect(cut({ ja: '棚の上のほうに、あります。', w: [[0, 1, '棚'], [2, 3, '上'], [4, 6, 'ほう'], [8, 10, 'ある']] })).toEqual(['棚の', '上の', 'ほうに', 'あります']); });
  it('只按标点切', () => expect(cut(shop, true)).toEqual(['いらっしゃいませー', '袋ご利用ですかー']));
});
describe('对上', () => {
  // 8 拍 1.6 秒，停 0.4，11 拍 2.2 秒
  const h: Heard = { from: 0.1, to: 4.3, gaps: [{ s: 1.7, e: 2.1 }] };
  it('停顿两边各按拍子分', () => { const t = align(shop, h); expect(t.fine).toBe(true); expect(t.stops).toEqual([h.gaps[0]]); expect(t.at(0)).toBeCloseTo(0.1); expect(t.at(9)).toBeCloseTo(1.7); expect(t.at(10)).toBeCloseTo(2.1); expect(t.at(11)).toBeCloseTo(2.7); expect(t.at(shop.ja.length)).toBeCloseTo(4.3); });
  it('两头各多留一点，不超过录音', () => { const [a, b] = spanOf(align(shop, h), h, { s: 10, e: 11 }); expect(a).toBeCloseTo(2.03); expect(b).toBeCloseTo(2.78); expect(spanOf(align(shop, h), h, { s: 0, e: shop.ja.length })[0]).toBeGreaterThanOrEqual(0); });
  it('标点那里没停：连着分', () => { const t = align({ ja: 'はい、そうです' }, { from: 0, to: 1.2, gaps: [] }); expect(t.stops).toEqual([null]); expect(t.at(3)).toBeCloseTo(0.4); expect(t.fine).toBe(true); });
  it('多出来一个长的停顿，不在标点上：信不过，只按标点切', () => expect(align({ ja: 'きょうはいいてんきですね' }, { from: 0, to: 3.2, gaps: [{ s: 1.1, e: 1.9 }] }).fine).toBe(false));
});
