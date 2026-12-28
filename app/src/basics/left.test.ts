import { beforeEach, expect, it, vi } from 'vitest';
import { forget, leaveAt, leftAt } from './left';

const box = new Map<string, string>(), at = { at: { step: 1 as const, n: 2 }, ids: ['はい'], again: [-1] };
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } }); });

it('几节都学到一半，各记各的；学完一节只删它的，都删了连键也不留', () => {
  leaveAt('1-01', at); leaveAt('1-02', { ...at, again: [] }); expect(leftAt('1-01')).toEqual(at);
  forget('1-01'); expect(leftAt('1-01')).toBeNull(); expect(leftAt('1-02')?.ids).toEqual(['はい']); forget('1-02'); expect(box.size).toBe(0);
});
it('写乱了的当没有；存不进去也不出错', () => {
  for (const x of ['{', '[]', '{"1-01":{"at":{"step":9,"n":0},"ids":[],"again":[]}}', '{"1-01":{"at":{"step":1,"n":-1},"ids":[],"again":[]}}', '{"1-01":{"at":{"step":1,"n":0}}}']) { box.set('kiwari.lesson', x); expect(leftAt('1-01')).toBeNull(); }
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } });
  expect(() => { leaveAt('1-01', at); forget('1-01'); }).not.toThrow(); expect(leftAt('1-01')).toBeNull();
});
