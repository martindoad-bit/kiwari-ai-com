import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { again, asked, cutAt, forgetAnswers, hasAnswers, howto, shelf, talks, wrote, type Talk } from './box';

let disk: Record<string, string>, room = Infinity;
beforeEach(() => {
  disk = {}; room = Infinity; let t = 1000; vi.spyOn(Date, 'now').mockImplementation(() => t++);
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk[k] ?? null, setItem: (k: string, v: string) => { if (v.length > room) throw new Error('full'); disk[k] = v; }, removeItem: (k: string) => { delete disk[k]; } });
});
afterEach(() => { forgetAnswers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const box = () => shelf<{ n: number }>('x', 3, (x) => typeof x.n === 'number');

it('放进去拿得出来，满了扔最旧的，新的在前', () => { const b = box(); for (let n = 0; n < 5; n++) b.put(`k${n}`, { n }); expect(b.all().map((x) => x.v.n)).toEqual([4, 3, 2]); expect(b.get('k0')).toBeNull(); b.put('k2', { n: 22 }); expect(b.all()[0].v.n).toBe(22); });
it('存着的东西坏了，当没有', () => { disk.x = '{"a":{"at":1,"v":{"n":"?"}},"b":3,"c":{"at":2,"v":{"n":7}}}'; expect(box().all().map((x) => x.id)).toEqual(['c']); disk.x = '[1'; expect(box().all()).toEqual([]); });
it('放不下时留新的；一点都放不下，这次打开期间还在', () => { const b = box(); b.put('a', { n: 1 }); b.put('b', { n: 2 }); room = 40; b.put('c', { n: 3 }); expect(Object.keys(JSON.parse(disk.x) as object)).toEqual(['c']); room = 0; disk = {}; b.put('d', { n: 4 }); expect(b.get('d')?.v.n).toBe(4); });
it('没有 localStorage 也能用', () => { vi.stubGlobal('localStorage', undefined); const b = box(); b.put('a', { n: 1 }); expect(b.get('a')?.v.n).toBe(1); b.drop('a'); expect(b.get('a')).toBeNull(); });
it('清掉：几样都没了，上一版存的也没了', () => { disk['kiwari.ai'] = '{}'; asked.put('a', { rows: [{ q: '拆开讲讲', a: { text: '好', egs: [] } }] }); talks.put('5.3-01', { way: 'on', log: [] }); expect(hasAnswers()).toBe(true); forgetAnswers(); expect(hasAnswers()).toBe(false); expect(disk).toEqual({}); });
it('重新讲：这次的变成上次的；空着的不算', () => { const a = { text: 'はい', at: 1 }, b = { text: ' ', at: 2 }; expect(again({ now: a })).toEqual({ last: a }); expect(again({ now: b, last: a })).toEqual({ last: a }); expect(again({})).toEqual({}); });
it('重说一句：后面的都不要，在它后面看过的也不要', () => {
  const t: Talk = { way: 'on', log: [{ by: 'wen', ja: 'あ' }, { by: 'me', ja: 'い' }, { by: 'wen', ja: 'う' }], seen: { at: 3, fixes: [] } };
  expect(cutAt(t, 1).log).toHaveLength(1); expect(cutAt(t, 1).seen).toBeUndefined(); expect(cutAt(t, 3).seen).toEqual({ at: 3, fixes: [] });
});
it('日语怎么说：问过的新的在前，带着写的中文；框里写着的每个地方各留一份；清掉时都没了', () => {
  for (const zh of ['咳嗽三天了', '想改时间']) howto.put(`5/staff/${zh}`, { zh, to: 'staff', at: '5', ways: [], note: '拿不准' });
  wrote.put('', { zh: '能便宜点吗', to: null, from: '' }); wrote.put('5', { zh: '咳嗽三天了', to: 'staff', from: '5' });
  expect(howto.all().map((x) => x.v.zh)).toEqual(['想改时间', '咳嗽三天了']); expect(wrote.get('')?.v.zh).toBe('能便宜点吗'); wrote.drop('5'); expect(wrote.get('5')).toBeNull(); expect(wrote.get('')).not.toBeNull();
  forgetAnswers(); expect([howto.all(), wrote.get('')]).toEqual([[], null]);
});
