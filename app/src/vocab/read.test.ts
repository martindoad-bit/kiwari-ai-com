import { expect, it } from 'vitest';
import { hasKanji, partsOf, yomi } from './look';
import { also, misread } from './read';
import { beatsOf, keyOf, sounds } from './sound';
import { all, ids } from './vocab.fixture';

const key = (s: string) => keyOf(beatsOf(s)), kanji = ids.filter((id) => hasKanji(all.words[id].ja));
it('表里写到的词，词库里都有', () => { const ja = new Set(ids.map((id) => all.words[id].ja)); expect(Object.keys(also).filter((x) => !ja.has(x))).toEqual([]); });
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
