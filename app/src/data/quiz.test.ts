/**
 * 题库的表：便利店袋子这一组，答「はい」等于什么。
 * 图鉴要拿「要不要袋子」和「自带袋子了吗」这一对判断听没听懂：听到「袋」就答「はい」的，这里得判得出来。
 * 这几句是照日文一句一句念过写下来的，内容改了要回来看。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { optionsFor } from '../steps/kinds';
import type { Unit } from '../types';

const u = JSON.parse(readFileSync(new URL('../../site/content/1.1.json', import.meta.url), 'utf8')) as Unit, bags = u.asks.find((a) => a.id === '1.1-Q1')!;
const SEEDS = 'abcdefghijkl'.split(''), rightOf = (v: number, s: string) => { const q = optionsFor(u, bags.id, v, 'yes', s)!; return [q.q, q.opts.find((o) => o.right)!.text]; };

it('袋子：问要不要的，答はい是要；「よろしいですか」「そのままで」是不要；「お持ちですか」是带了。三边不混', () => {
  expect(Object.fromEntries(bags.variants.flatMap((v) => (v.yes && !v.off ? [[v.ja, v.yes]] : [])))).toEqual({
    '袋はご利用ですか？': '要', '袋いりますか？': '要', 'レジ袋はご利用になりますか？': '要', '袋、お付けしますか？': '要', '袋は有料になりますけど、お付けしますか？': '要',
    '袋よろしいですか？': '不要', 'そのままで大丈夫ですか？': '不要', 'シールでよろしいですか？': '不要',
    'エコバッグはお持ちですか？': '带了',
  });
});
it('「エコバッグはお持ちですか」：带了答はい，没带答いえ，两种题面都出得来', () => {
  const v = bags.variants.findIndex((p) => p.ja === 'エコバッグはお持ちですか？'), got = SEEDS.map((s) => rightOf(v, s));
  expect(new Set(got.map((x) => x.join('→')))).toEqual(new Set(['你自己带了袋子→はい', '你没带袋子→いえ']));
});
it('同一个题面「你不要袋子」：问要不要的答いえ，问「不用吧」的答はい', () => {
  const at = (ja: string) => bags.variants.findIndex((p) => p.ja === ja), no = (v: number) => SEEDS.map((s) => rightOf(v, s)).find((x) => x[0] === '你不要袋子')![1];
  expect([no(at('袋はご利用ですか？')), no(at('袋いりますか？')), no(at('袋よろしいですか？')), no(at('そのままで大丈夫ですか？'))]).toEqual(['いえ', 'いえ', 'はい', 'はい']);
});
it('长对话的细节题：编号在，line 不越界，三个选项不同，正解的位置打散了（台词多一句少一句，line 要跟着改）', () => {
  // 有错的时候退出码是 1，这里会抛出来，连着是哪一道
  expect(execFileSync('node', [fileURLToPath(new URL('../../tools/details-check.mjs', import.meta.url))], { encoding: 'utf8' })).toContain('细节题');
});
