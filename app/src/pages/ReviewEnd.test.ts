/** 练完那一页写哪一句：都答过、都对，才说「都听懂了」 */
import { expect, it } from 'vitest';
import { review as words } from '../copy';
import { begin, drop, ending, step, type Done } from '../review/run';
import type { Shown } from '../review/show';
import { isBlank, missedOf, titleOf, type Went } from './ReviewEnd';

const HOW = { q: 'ear', m: 'say', n: 'word', c: 'talk' } as const;
/** 对 ／ 错 ／ 三句里选对了 ／ 点了「跳过」 ／ 不方便出声、在心里过了一遍 ／ 点了「不再复习」 */
type Did = '对' | '错' | '选对' | '跳过' | '心里' | '不再';
/** 照 ReviewGo 的走法走完一组，看写哪一句。没过的回来，第二次都答对 */
function title(...did: [string, Did][]): string | null {
  let run: Went = begin(did.map(([k]) => k)); const met = new Set<string>();
  while (run.at < run.keys.length) {
    const key = run.keys[run.at], d = met.has(key) ? '对' : did.find(([k]) => k === key)![1]; met.add(key);
    if (d === '不再') { run = { ...run, ...drop(run, key), out: [...(run.out ?? []), key] }; continue; }
    const x = { key, how: HOW[key[0] as keyof typeof HOW], said: { ja: key } } as unknown as Shown, one: Done | null = d === '跳过' || d === '心里' ? null : { key, ok: d !== '错', x, ...(d === '选对' ? { picked: true } : {}) };
    run = { ...run, ...step(run, one), ...(d === '跳过' ? { skipped: true } : {}) };
  }
  return titleOf(run, ending(run).all);
}
const { ear, say, both, read } = words.allRight;

it('都答过、都对：照旧，听的说的有哪样写哪样', () => {
  expect(title(['q:a', '对'], ['q:b', '对'])).toBe(ear); expect(title(['q:a', '对'], ['q:b', '对'], ['c:t', '对'])).toBe(ear);
  expect(title(['m:a', '对'], ['c:t', '对'])).toBe(say); expect(title(['q:a', '对'], ['m:b', '对'])).toBe(both); expect(title(['m:a', '选对'])).toBe(read);
});
it('有错的：只写练完了；后来补对了、最后那段没说出来，都一样', () => {
  expect(title(['q:a', '错'], ['q:b', '对'])).toBe(words.done); expect(title(['q:a', '错'], ['q:b', '对'], ['q:c', '对'], ['q:d', '对'])).toBe(words.done); expect(title(['q:a', '对'], ['c:t', '错'])).toBe(words.done);
});
it('有跳过的：没练的那段说不上听懂，也说不上练完，这一句不摆', () => {
  expect(title(['q:a', '对'], ['q:b', '对'], ['c:t', '跳过'])).toBeNull(); expect(title(['m:a', '对'], ['c:t', '跳过'])).toBeNull(); expect(title(['q:a', '错'], ['q:b', '对'], ['c:t', '跳过'])).toBeNull();
});
it('全跳过的：什么都不说', () => { expect(title(['c:t', '跳过'])).toBeNull(); });
it('走完了，可是有没答的（在心里说的、不再复习的）：不说都听懂了，只写练完了', () => {
  expect(title(['q:a', '对'], ['c:t', '心里'])).toBe(words.done); expect(title(['q:a', '对'], ['m:b', '心里'])).toBe(words.done); expect(title(['q:a', '对'], ['q:b', '不再'])).toBe(words.done);
});
it('一组只有一张，点了「不再复习」：照常到练完那页，不是空白；一张没练，不写练完了。撤销了，那张还在', () => {
  const run: Went = { ...drop(begin(['q:a']), 'q:a'), out: ['q:a'] }; expect(run.keys).toEqual([]); expect(isBlank(run)).toBe(false); expect(titleOf(run, ending(run).all)).toBeNull();
  expect(title(['q:a', '不再'], ['q:b', '不再'])).toBeNull(); expect(isBlank({ ...run, keys: ['q:a'], out: [] })).toBe(false);
});
it('一张都排不出来的，才没有这一页', () => { expect(isBlank(begin([]))).toBe(true); expect(isBlank({ ...begin([]), out: [] })).toBe(true); });
it('什么都没练成的，列出跳过了哪段、哪几句不再复习：一样只列一回，撤销了的不列', () => {
  const x = (key: string) => ({ key }) as unknown as Shown, run: Went = { ...begin(['c:t']), at: 1, skipped: true, out: ['q:a'], missed: [x('q:a'), x('c:t'), x('c:t')] }, keys = (xs: Shown[]) => xs.map((y) => y.key);
  const { skipped, out } = missedOf(run); expect([keys(skipped), keys(out)]).toEqual([['c:t'], ['q:a']]); expect(missedOf(begin(['q:a']))).toEqual({ skipped: [], out: [] });
});
