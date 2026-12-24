import { describe, expect, it } from 'vitest';
import { asksWord, begin, drop, ending, step, swap, type Done, type Run } from './run';
import type { Shown } from './show';

const d = (key: string, ok: boolean, was = false, v?: number, ja = key): Done => ({ key, ok, was, x: { key, how: key[0] === 'c' ? 'talk' : key[0] === 'm' ? 'say' : key[0] === 'n' ? 'word' : 'ear', ...(key[0] === 'q' ? { ask: key.slice(2) } : {}), v, said: { ja } } as unknown as Shown });
/** 走完一组：bad 里写着第几次来还没过 */
const walk = (keys: string[], bad: Record<string, number> = {}): Run => { let r = begin(keys); const n: Record<string, number> = {}; for (let i = 0; i < 60 && r.at < r.keys.length; i++) { const k = r.keys[r.at]; n[k] = (n[k] ?? 0) + 1; r = step(r, d(k, n[k] > (bad[k] ?? 0))); } return r; };
const A = 'abcdefgh'.split('').map((x) => `q:${x}`), line = (r: Run) => r.keys.map((k) => k.slice(2)).join('');

describe('一组走到哪', () => {
  it('都过了，走完就完；没过的隔三张再来，最多回来两次', () => {
    expect(line(walk(A))).toBe('abcdefgh'); expect(line(walk(A, { 'q:a': 1 }))).toBe('abcdaefgh'); expect(line(walk(A, { 'q:a': 9 }))).toBe('abcdaefgah');
    // 快完了：至少隔两张，不够就不来了，明天再说
    expect(line(walk(A, { 'q:f': 1 }))).toBe('abcdefghf'); expect(line(walk(A, { 'q:g': 1, 'q:h': 1 }))).toBe('abcdefgh'); expect(line(walk(A.slice(0, 3), { 'q:a': 1 }))).toBe('abca'); expect(line(walk(A.slice(0, 2), { 'q:a': 1 }))).toBe('ab');
  });
  it('对话一直在最后，不重走', () => { expect(line(walk([...A.slice(0, 4), 'c:z'], { 'q:b': 1, 'c:z': 3 }))).toBe('abcdbz'); });
  it('做了几成只往前，不往回', () => { let r = begin(A), was = 0; for (const ok of [true, true, false, true, false, true, true, true, true, true]) { r = step(r, d(r.keys[r.at], ok)); expect(r.part).toBeGreaterThanOrEqual(was); was = r.part; } expect(was).toBe(1); });
  it('不用再问：后面排着的也不来了；跟出过的一样的，换别的一张，没有别的就少一张', () => { let r = step(begin(A), d('q:a', false)); expect(line(r)).toBe('abcdaefgh'); expect([line(swap(r, 'q:z')), line(swap(r, null)), line(swap(begin([...A.slice(0, 4), 'c:t']), 'q:z', 'q:c'))]).toEqual(['azcdaefgh', 'acdaefgh', 'cbdzt']); expect(line(drop(r, 'q:a'))).toBe('abcdefgh'); r = drop(r, 'q:b'); expect(r.keys[r.at]).toBe('q:c'); });
  it('全是词的一组：头一张不问认不认识，不连着问，最多三成；没过又回来的也一样', () => {
    for (const n of [3, 5, 7, 8]) for (const bad of [0, 1, 9]) {
      let r = begin(Array.from({ length: n }, (_, i) => `n:${i}`)), prev: Shown['how'] | null = null, left = bad; const hows: string[] = [];
      while (r.at < r.keys.length) { const how: 'word' | 'ear' = asksWord(r, prev) ? 'word' : 'ear', ok = left-- <= 0; hows.push(how); prev = how; r = step(r, { key: r.keys[r.at], ok, x: { key: r.keys[r.at], how } as unknown as Shown }); }
      expect(hows[0]).toBe('ear'); expect(hows.some((h, i) => i && h === 'word' && hows[i - 1] === 'word')).toBe(false); expect(hows.filter((h) => h === 'word').length / hows.length).toBeLessThanOrEqual(0.3); if (n > 3) expect(hows).toContain('word');
    }
  });
  it('错得再多，一组也只到十二张', () => { expect(walk(A, Object.fromEntries(A.map((k) => [k, 9]))).keys).toHaveLength(12); });
  it('练完：没过的一句一行，全列，照先后；同一问里两句没听懂的是两行，同一句几次都没过的一行；听的说的分开', () => {
    const r: Run = { ...begin(A), done: [d('q:a', false, false, 1, 'さいしょ'), d('q:b', true), d('m:x', false), d('q:c', false), d('n:w', false), d('q:a', false, false, 2, 'あとの'), d('q:c', false), d('q:a', true, false, 3, 'もう一つ')] }, e = ending(r);
    expect([e.weak.ear.map((x) => x.x.how === 'ear' && x.x.said.ja), e.weak.say.map((x) => x.key), e.weak.word.map((x) => x.key), e.all]).toEqual([['さいしょ', 'q:c', 'あとの'], ['m:x'], ['n:w'], null]);
    expect(Object.values(ending(walk(A, Object.fromEntries(A.map((k) => [k, 9])))).weak).flat()).toHaveLength(8);
  });
  it('一句都没错：听的都懂了、说的都说出来了，有哪样写哪样；错过一句，哪怕后来补对了，也不写', () => {
    const all = (...ks: string[]) => ending({ ...begin(A, ['1.1-Q1']), done: ks.map((k) => d(k, true)) }, ['1.1-Q1', '1.1-Q2']); expect([all('q:a', 'm:b').all, all('q:a', 'c:z').all, all('m:b', 'n:w').all, all('q:a').blooms]).toEqual([{ ear: true, say: true }, { ear: true, say: false }, { ear: false, say: true }, ['1.1-Q2']]);
    expect(ending(walk(A, { 'q:a': 1 })).all).toBeNull(); expect(ending({ ...begin(A), done: [d('q:a', true), d('c:z', false)] }).all).toBeNull();
  });
  it('这一组里没听懂过的那一问，不说它开了花：下面正列着它；没说出来的不碍着听的', () => {
    const at = (key: string, ok: boolean, ask: string): Done => { const y = d(key, ok); return { ...y, x: { ...y.x, ask } as Shown }; }, e = ending({ ...begin(A), done: [at('q:a', false, '1.1-Q1'), at('q:b', true, '1.1-Q2'), at('m:c', false, '1.1-Q2')] }, ['1.1-Q1', '1.1-Q2']);
    expect([e.blooms, e.weak.ear.map((x) => x.key), e.weak.say.map((x) => x.key)]).toEqual([['1.1-Q2'], ['q:a'], ['m:c']]);
  });
  it('好消息全列：以前没过的就是这一句，今天头一回就过了；回来才对的不算', () => {
    const e = (...done: Done[]) => { const { ear, say } = ending({ ...begin(A), done }).better; return [...ear, ...say].map((x) => x.key); }; expect(e(d('m:a', true, true), d('q:b', true, true), d('q:c', true))).toEqual(['q:b', 'm:a']); expect(e(d('q:a', false, true), d('q:a', true, true))).toEqual([]);
  });
});
