import { expect, it } from 'vitest';
import { pickBroken, stash } from './broken';

it('都读不出来，才算坏了；留最长的那份', () => {
  expect(pickBroken(['{"v":15,"clips":{"1.1-', null, null])).toBe('{"v":15,"clips":{"1.1-');
  expect(pickBroken(['{"v":15,"cl', '{"seal":17,"v":15,"clips"', ''])).toBe('{"seal":17,"v":15,"clips"');
  expect(pickBroken(['null', '[]', null])).toBe('null');
});
it('有一份读得出来，store 自己会补；一份都没有，是第一次打开', () => {
  expect(pickBroken(['{"v":15,"cl', '{"seal":17}', null])).toBeNull();
  expect(pickBroken([null, null, null])).toBeNull(); expect(pickBroken(['{}', null, null])).toBeNull();
});
it('坏的那份太大，放不下两份：先拿掉给旧版的两份，再不行就挪过来，不会一份都不剩', () => {
  const COPIES = ['kiwari.17', 'kiwari.16', 'kiwari.15'];
  const box = (room: number, init: Record<string, number>) => { const data = new Map(Object.entries(init).map(([k, n]) => [k, 'x'.repeat(n)])); const put = (k: string, v: string | null) => { if (v === null) { data.delete(k); return true; } const n = [...data].reduce((a, [j, x]) => a + (j === k ? 0 : x.length), 0); if (n + v.length > room) return false; data.set(k, v); return true; }; return { data, put }; };
  const small = box(100, { 'kiwari.17': 30 }); expect([stash('x'.repeat(30), COPIES, small.put), [...small.data.keys()]]).toEqual([true, ['kiwari.17', 'kiwari.broken']]);
  const mid = box(100, { 'kiwari.17': 45, 'kiwari.16': 20, 'kiwari.15': 20 }); expect([stash('x'.repeat(45), COPIES, mid.put), [...mid.data.keys()]]).toEqual([true, ['kiwari.17', 'kiwari.broken']]);
  const big = box(100, { 'kiwari.17': 90 }); expect([stash('x'.repeat(90), COPIES, big.put), [...big.data.keys()]]).toEqual([true, ['kiwari.broken']]);
  // 哪儿都放不进去：原来那份放回原处
  const none = box(100, { 'kiwari.17': 90 }), put = (k: string, v: string | null) => k !== 'kiwari.broken' && none.put(k, v); expect([stash('x'.repeat(90), COPIES, put), [...none.data.keys()]]).toEqual([false, ['kiwari.17']]);
});
