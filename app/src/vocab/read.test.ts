import { expect, it } from 'vitest';
import { waysOf } from './ask';
import { partsOf, yomi } from './look';
import { also, misread, two, twoWay } from './read';
import { beatsOf, keyOf, sounds } from './sound';
import { SPARE, suitOf } from './suit';
import { all, ids } from './vocab.fixture';

const key = (s: string) => keyOf(beatsOf(s)), kanji = ids.filter((id) => waysOf(all, all.words[id]).includes('read'));
const seeds = Array.from({ length: 12 }, (_, i) => `念${i}`), seen = (id: string) => [...new Set(seeds.flatMap((s) => misread(all, all.words[id], s)))];
it('表里写到的词，词库里都有', () => { const ja = new Set(ids.map((id) => all.words[id].ja)); expect([...Object.keys(also), ...Object.keys(two)].filter((x) => !ja.has(x))).toEqual([]); });
it('有汉字的词全出两遍：三个不重样，听着也不一样；没有一个是真的读法；看得见的假名照留着；对的不总是最长、最短、正中间', () => {
  let long = 0, short = 0, mid = 0, n = 0;
  for (const id of kanji) for (const s of ['甲', '乙']) {
    const w = all.words[id], xs = misread(all, w, s), right = yomi(w), four = [right, ...xs], parts = partsOf(w), head = parts[0].r ? '' : parts[0].t, tail = parts.at(-1)!.r ? '' : parts.at(-1)!.t;
    expect(xs, id).toHaveLength(3); expect(new Set(four.map(key)).size, `${id} ${four}`).toBe(4);
    for (const x of xs) { expect([w.kana, ...Object.keys(also[w.ja] ?? {})].map(key), `${id} ${x}`).not.toContain(key(x)); expect(x.startsWith(head) && x.endsWith(tail), `${id} ${x}`).toBe(true); expect(x, id).toMatch(/^(?![っんー])[ぁ-ゖァ-ヶー]+$/); expect(x, id).not.toMatch(/まんこ|ちんこ|うんこ/); }
    const sum = four.map((a) => four.reduce((t, b) => t + (a === b ? 0 : sounds(beatsOf(a), beatsOf(b))), 0)); n++;
    if (xs.every((x) => x.length < right.length)) long++; if (xs.every((x) => x.length > right.length)) short++; if (sum.slice(1).every((t) => t < sum[0] - 1e-6)) mid++;
  }
  for (const x of [long, short, mid]) expect(x / n).toBeLessThan(0.25);
}, 180000);
it('写法一样、念法不一样的两个词，互相不当错的', () => { for (const s of 'abcdefgh') for (const id of ['入れる', '入れる（はいれる）']) expect(misread(all, all.words[id], s).filter((x) => x === 'いれる' || x === 'はいれる')).toEqual([]); });
it('嘴上真这么说的，不当错的：ほんと、だいじょぶ、じでんしゃ；ん 后面接着 いん 的，不改成 い（ぜいいん、げいいん）', () => {
  for (const [id, x] of [['本当', 'ほんと'], ['大丈夫', 'だいじょぶ'], ['自転車', 'じでんしゃ'], ['面倒', 'めんど'], ['全員', 'ぜいいん'], ['原因', 'げいいん'], ['店員', 'ていいん'], ['洗濯機', 'せんたっき']]) expect(seen(id), id).not.toContain(x);
  for (const id of kanji) { const r = yomi(all.words[id]); if (/ん[あいうえおやゆよ]/.test(r)) expect(seen(id), id).not.toContain(r.replace(/ん(?=[あいうえおやゆよ])/, 'い')); }
});
it('几号、几个、百千万：错的都是自己那一套里真的读音，一个拼的都没有', () => {
  const real = (suit: string) => new Set([...Object.values(all.words), ...SPARE].filter((w) => suitOf(w) === suit).map(yomi));
  const dates = real('date'), counts = real('count'), sums = real('sum');
  for (const id of kanji) {
    const w = all.words[id], suit = suitOf(w), set = suit === 'date' ? dates : suit === 'sum' ? sums : suit === 'count' && /^(.|.[つ人日])$/.test(w.ja) ? counts : null;
    if (set) for (const x of seen(id)) expect(set.has(x), `${id} ${x}`).toBe(true);
  }
  for (const x of seen('九つ')) expect(x).toMatch(/つ$|^とお$/);
  for (const x of seen('9日')) expect(x).not.toMatch(/ようび|なんにち/);
  expect(seen('一人暮らし').sort()).toEqual(['ひとりくらし', 'ふたりくらし', 'ふたりぐらし']);
});
it('带假名的词，不拼名词进去：没有「レジさくら」', () => { for (const [id, re] of [['レジ袋', /^レジ[ふぶ][くぐ]ろ$/], ['ゴミ箱', /^ゴミ[はば][こご]$/], ['もう一度', /^もう(いち|ひと)[どと]$/]] as [string, RegExp][]) for (const x of seen(id)) expect(x, id).toMatch(re); });
it('一样的字有两个念法、意思不一样的，认得出：题上要带中文', () => { for (const id of ['入れる', '入れる（はいれる）', '1日（ついたち）', '十（とお）', '一日（いちにち）', '方', '十分', '辛い']) expect(twoWay(all, all.words[id]), id).toBe(true); for (const id of ['会社', '本当', '電車']) expect(twoWay(all, all.words[id]), id).toBe(false); });
