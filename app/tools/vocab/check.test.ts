import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { GONE } from '../../src/vocab/data';
// @ts-expect-error 工具是 mjs，没有类型
import { audioOf, build, parse } from '../build-vocab.mjs';
// @ts-expect-error 工具是 mjs，没有类型
import { check, hasWord, loadAll } from './check.mjs';

interface Draft { ja: string; zh: string; note?: string; ex: unknown }
interface Data { books: { id: string; name: string; core?: true; sets: { name: string; words: string[] }[] }[]; words: Record<string, Draft>; has: (f: string) => boolean }
const data = loadAll() as Data;
/** 改一份稿的副本再查 */
const after = (f: (d: Data) => void) => { const d = { ...data, books: structuredClone(data.books), words: structuredClone(data.words) }; f(d); return (check(d) as { bad: string[] }).bad.join('\n'); };

it('现在的稿没有错：2000 个词，核心五本各 100，别的 10 到 15 本', () => { expect(check(data).bad).toEqual([]); });
it('原来 1500 个词，拿掉 35 个，剩下的编号一个没改：学过的记录靠编号认。拿掉的编号不再用。新词加在 words.json 的最后面', () => {
  const ids = Object.keys(data.words); expect(GONE.size).toBe(35); expect(ids.filter((id) => GONE.has(id))).toEqual([]);
  expect(createHash('sha256').update(ids.slice(0, 1465).join()).digest('hex').slice(0, 16)).toBe('d47437ef54d62e2f');
});
it('分错了、重了、中文撞了、读音不对、例句里没有这个词，查得出来', () => {
  expect(after((d) => { d.books[0].sets[0].words[0] = 'これ'; })).toMatch(/これ　.+都有/);
  expect(after((d) => { d.books[5].sets[0].words.pop(); })).toMatch(/一共 1999 个词/);
  expect(after((d) => { d.words['着物'].zh = d.words['服'].zh; })).toMatch(/服、着物　中文一样/);
  expect(after((d) => { d.words['津波'].ja = '{津波|つは}'; })).toMatch(/津波　读音跟词典不一样/);
  expect(after((d) => { d.words['津波'].ja = '津波'; })).toMatch(/津波 有字没标读音/);
  expect(after((d) => { d.words['津波'].ex = { ja: '{地震|じしん}です。', zh: '是地震。' }; })).toMatch(/津波　例句里没有它/);
  expect(after((d) => { d.words['津波'].ex = '9.9-99/0'; })).toMatch(/津波 例句没有这一句/);
});
it('打开哪一本，头十个都是用得着的：「是、不是、这个、那个」排不到前面；一天 10 个，头三天是买东西、点菜', () => {
  expect(after((d) => { const w = d.books[3].sets[3].words; d.books[3].sets[0].words.unshift(w.pop()!); w.push(d.books[3].sets[0].words.pop()!); })).toMatch(/头十个里有「はい」/);
  const first = data.books.flatMap((b) => b.sets.flatMap((s) => s.words)).slice(0, 30);
  expect(first.slice(0, 3)).toEqual(['袋', '箸', '温める']); for (const w of first) expect(data.books[0].sets.slice(0, 2).some((s) => s.words.includes(w)), w).toBe(true);
  // 收银台前店员真在问的，头三天就学到；价钱在第一本里
  for (const w of ['店内', '持ち帰り', '暗証番号', 'タッチ', '差し込む', '有料', '利用']) expect(first, w).toContain(w);
  for (const w of ['百', '千', '万', '円', '一個']) expect(data.books[0].sets.some((s) => s.words.includes(w)), w).toBe(true);
});
it('写法一样的词各有各的录音；缺的列进单子，词和句子分得开', () => {
  expect(audioOf('ただいま（回家）')).not.toBe(audioOf('ただいま'));
  const need = (build({ ...data, has: () => false }) as { need: { ja: string; kana: string; file: string; who: string; word?: true }[] }).need;
  expect(need.find((x) => x.who === '津波')).toMatchObject({ ja: '津波', kana: 'つなみ', word: true });
  expect(new Set(need.map((x) => x.file)).size).toBe(need.length);
  expect(need.filter((x) => /的例句$/.test(x.who) && x.word)).toEqual([]);
});
it('标记拆成写法和读音；变了词尾也认得', () => {
  expect(parse('{切符|きっぷ}を {一枚|いちまい} ください。')).toMatchObject({ ja: '切符を一枚ください。', kana: 'きっぷをいちまいください。' });
  for (const [ja, w] of [['足がしびれました。', 'しびれる'], ['電話が鳴っています。', '鳴る'], ['大丈夫。早く来て。', '早い'], ['静かにしてください。', '静か']]) expect(hasWord(ja, w), `${ja} ${w}`).toBe(true);
  expect(hasWord('どこですか？', '駅')).toBe(false);
  // 价钱写成数字的：300円 里有百，3000円 里有千、没有百
  expect([['300円です。', '百'], ['3000円ですか？', '千'], ['3000円ですか？', '百'], ['850円です。', '千']].map(([ja, w]) => hasWord(ja, w))).toEqual([true, true, false, false]);
});
