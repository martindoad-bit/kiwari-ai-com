import { describe, expect, it } from 'vitest';
import { fixSaved } from './queue';

const ok = { src: { by: 'unit', unit: '5.3', level: 'easy' }, id: '5.3-02', line: 4, t: 9 };
describe('存着的「正在放什么」', () => {
  it('好的原样回来', () => expect(fixSaved({ ...ok, end: true, peek: true, before: { src: { by: 'mix', scene: 1, level: 'easy' }, id: '1.1-01', line: 1, live: true } })).toEqual({ ...ok, end: true, peek: true, before: { src: { by: 'mix', scene: 1, level: 'easy' }, id: '1.1-01', line: 1, live: true } }));
  it('认不出的，当没有', () => expect([null, 3, 'x', [], {}, { id: 'constructor' }, { id: '9.9-99' }, { id: 7 }, { ids: [] }, { ids: ['book'] }].map(fixSaved)).toEqual(Array(10).fill(null)));
  it('不知道是从哪放的：就当是从那件事里', () => { for (const src of [undefined, 1, {}, { by: 'unit', unit: 'constructor' }, { by: 'mix', scene: 99 }, { by: '__proto__' }]) expect(fixSaved({ ...ok, src })).toMatchObject({ src: ok.src, id: ok.id }); });
  it('那张列表里没有这一段：也从那件事里放', () => expect(fixSaved({ ...ok, src: { by: 'mix', scene: 1 } })?.src).toEqual(ok.src));
  it('旧版存的一整张列表：停在原来那一段、那一句', () => {
    const old = { src: { by: 'filter', filter: { places: ['5'] }, seed: 0 }, ids: ['5.3-01', '5.3-02'], at: 1, line: 4, t: 9, before: { src: null, ids: ['1.1-01'], at: 0, line: 0, loop: 'list' } };
    expect(fixSaved(old)).toEqual(ok); expect(fixSaved({ ...old, at: 5 })).toBeNull();
  });
  it('第几句写坏了', () => expect(fixSaved({ ...ok, line: -3 })?.line).toBe(0));
  it('before 坏了就当没有', () => { for (const before of [1, {}, { id: 'x' }]) expect(fixSaved({ ...ok, before })).toEqual(ok); });
  it('分两堆以前存的：看这一段在哪一堆；写着容易的、段却是难的，跟着段走', () => { const hard = { by: 'unit', unit: '1.1', level: 'hard' }; for (const src of [{ by: 'unit', unit: '1.1' }, { by: 'unit', unit: '1.1', level: 'easy' }, { by: 'unit', unit: '1.1', level: 'x' }]) expect(fixSaved({ src, id: '1.1-09', line: 0, t: 1 })?.src).toEqual(hard); });
  it('拼起来的也认得', () => expect(fixSaved({ id: 'hands/q%3A1.1-Q1', line: 2, t: 1 })).toEqual({ src: { by: 'made' }, id: 'hands/q%3A1.1-Q1', line: 2, t: 1 }));
});
