import { describe, expect, it } from 'vitest';
import { fixSaved } from './queue';

const filter = { places: ['5'], levels: [2], fresh: false, order: 'mix' }, ok = { src: { by: 'filter', filter, seed: 3 }, ids: ['5.3-01', '5.3-02'], at: 1, line: 4, t: 9 };
describe('存着的播放列表', () => {
  it('好的原样回来', () => expect(fixSaved({ ...ok, end: true, before: { ...ok, loop: 'clip', live: true, once: true } })).toEqual({ ...ok, end: true, before: { src: ok.src, ids: ok.ids, at: 1, line: 4, loop: 'clip', live: true, once: true } }));
  it('不是列表的、一段都认不出的，当没有', () => expect([null, 3, 'x', [], {}, { ids: [] }, { ids: ['constructor', '9.9-99', 7] }, { ids: '5.3-01' }].map(fixSaved)).toEqual(Array(8).fill(null)));
  it('src 坏了：不知道是哪儿来的，列表还在', () => {
    for (const src of [undefined, 1, {}, { by: 'filter' }, { by: 'filter', filter: {} }, { by: 'filter', filter: { places: 5 } }, { by: 'unit' }, { by: 'unit', unit: 'constructor' }, { by: '__proto__' }]) expect(fixSaved({ ...ok, src })).toMatchObject({ src: null, ids: ok.ids, at: 1 });
  });
  it('条件里不认识的去掉', () => expect(fixSaved({ ...ok, src: { by: 'filter', filter: { places: ['5', 'constructor', 8.5], levels: [2, 9], order: 'x' }, seed: 'a' } })?.src).toEqual({ by: 'filter', filter, seed: 0 }));
  it('撤掉了几段：还停在原来那一段；那一段没了，停在它的位置、从头', () => {
    expect(fixSaved({ ...ok, ids: ['9.9-99', '5.3-01', '5.3-02'], at: 2 })).toMatchObject({ ids: ok.ids, at: 1, line: 4 });
    expect(fixSaved({ ...ok, ids: ['5.3-01', '9.9-99', '5.3-02'], at: 1, end: true })).toEqual({ ...ok, at: 1, line: 0 });
  });
  it('第几段、第几句写坏了', () => expect(fixSaved({ ...ok, at: 'x', line: -3 })).toMatchObject({ at: 0, line: 0 }));
  it('before 坏了就当没有插进来过', () => { for (const before of [1, {}, { ids: [] }, { ids: ['x'] }]) expect(fixSaved({ ...ok, before })).toEqual(ok); });
  it('手帐、问法这些拼起来的也认得', () => expect(fixSaved({ src: { by: 'ask' }, ids: ['ask/1.1-Q1'], at: 0, line: 2, t: 1 })?.ids).toEqual(['ask/1.1-Q1']));
});
