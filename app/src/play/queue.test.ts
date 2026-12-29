import { describe, expect, it } from 'vitest';
import { LONGS, SCENES } from '../content';
import { gradeOf, STEPS } from '../grade';
import { allOf, levelOf, pileOf, queueOf, stayKey, stepClips, stepIn } from './list';
import { fixSaved, readSaved } from './queue';

describe('存着的「正在放什么」，读成 1 到 5 档', () => {
  const [clip] = allOf('5.3'), now = { src: { by: 'unit', unit: '5.3', level: gradeOf(clip) }, id: clip, line: 4, t: 9 };
  it('这一版存的原样回来；拨的那一档这件事没有、放着退到的，也原样', () => {
    for (const x of [now, { ...now, end: true, peek: true, before: { src: { by: 'mix', scene: 1, level: 2 }, id: stepClips('s1', 2)[3], line: 1, live: true } }]) expect(readSaved(x)).toEqual(x);
    // 没有那一档的，哪件、哪几档照表现找
    const away = SCENES.flatMap((s) => s.units).flatMap((unit) => STEPS.filter((level) => stepIn(unit, level) !== level).flatMap((level) => stepClips(unit, level).slice(-1).map((id) => ({ src: { by: 'unit', unit, level }, id, line: 2, t: 1 })))); expect(away.length).toBeGreaterThan(0); for (const x of away) expect(readSaved(x)).toEqual(x);
  });
  it('旧版存的 easy、hard、long 换成档：停着的那一段、那一句、那件事、那个地方都还在，单子里找得到它', () => {
    for (const { no, units } of SCENES) for (const u of units) for (const id of allOf(u)) for (const src of [{ by: 'unit', unit: u, level: levelOf(id) }, { by: 'mix', scene: no, level: levelOf(id) }, { by: 'unit', unit: u }]) {
      const x = readSaved({ src, id, line: 5, t: 1 })!; expect([x.id, x.line], `${u} ${id}`).toEqual([id, 5]); expect(x.src).toMatchObject(src.by === 'mix' ? { by: 'mix', scene: no } : { by: 'unit', unit: u }); if (x.src.by !== 'made') expect(STEPS).toContain(x.src.level); expect(queueOf(x.src)).toContain(id);
    }
    // 容易那堆里停在一段不是 2 档的：跟着那一段走
    const [unit, id] = SCENES.flatMap((s) => s.units).flatMap((u) => pileOf(u, 'easy').filter((x) => levelOf(x) === 'easy' && gradeOf(x) !== stepIn(u, 2)).map((x) => [u, x]))[0]; expect(readSaved({ src: { by: 'unit', unit, level: 'easy' }, id, line: 2, t: 1 })?.src).toEqual({ by: 'unit', unit, level: gradeOf(id) });
  });
  it('坏的：没写、写错拨在哪的，看这一段是几档；认不出的当没有', () => {
    for (const level of [undefined, 0, 6, 'x', null]) expect(readSaved({ ...now, src: { ...now.src, level } })).toEqual(now);
    expect([null, 3, {}, { id: '9.9-99' }, { ids: [] }].map(readSaved)).toEqual(Array(5).fill(null)); expect(readSaved({ ...now, before: { id: 'x' } })).toEqual(now); expect(readSaved({ id: 'hands/x', line: 2, t: 1 })?.src).toEqual({ by: 'made' });
  });
});
/* ---------- 老的三堆【页面换完就删】 ---------- */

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
  it('进阶的原样回来', () => { for (const src of [{ by: 'unit', unit: '1.1', level: 'long' }, { by: 'mix', scene: 1, level: 'long' }]) expect(fixSaved({ src, id: '1.L1', line: 9, t: 1 })).toEqual({ src, id: '1.L1', line: 9, t: 1 }); const two = { src: { by: 'unit', unit: '1.2', level: 'long' }, id: pileOf('1.2', 'hard')[1], line: 2, t: 1 }; expect(fixSaved(two)).toEqual(two); });
  it('V18 以前长对话接在稍难后面，存的是 hard：停在长对话中间的，还是那段、那句、那件事、那个地方，记停在哪的键也不变', () => {
    for (const { no, units } of SCENES) for (const l of LONGS.filter((x) => x.scene === no)) {
      for (const u of units) { const x = fixSaved({ src: { by: 'unit', unit: u, level: 'hard' }, id: l.id, line: 9, t: 1 })!; expect(x, `${u} ${l.id}`).toEqual({ src: { by: 'unit', unit: u, level: 'long' }, id: l.id, line: 9, t: 1 }); const from = [...units.slice(units.indexOf(u)), ...units.slice(0, units.indexOf(u))], ids = queueOf(x.src); expect(stayKey(x.src, ids, ids.indexOf(l.id)), `${u} ${l.id}`).toBe(`${from.find((k) => pileOf(k, 'long').includes(l.id))}+`); }
      const x = fixSaved({ src: { by: 'mix', scene: no, level: 'hard' }, id: l.id, line: 9, t: 1 })!; expect(x).toEqual({ src: { by: 'mix', scene: no, level: 'long' }, id: l.id, line: 9, t: 1 }); expect(stayKey(x.src, [l.id], 0)).toBe(`s${no}+`);
    }
    // 点出去听别的之前停在长对话里的，也一样；更早没写哪一堆的，看这一段
    expect(fixSaved({ ...ok, before: { src: { by: 'unit', unit: '1.1', level: 'hard' }, id: '1.L1', line: 9, live: true } })?.before).toEqual({ src: { by: 'unit', unit: '1.1', level: 'long' }, id: '1.L1', line: 9, live: true }); expect(fixSaved({ src: { by: 'unit', unit: '1.1' }, id: '1.L1', line: 9, t: 1 })?.src).toEqual({ by: 'unit', unit: '1.1', level: 'long' });
  });
  it('拼起来的也认得', () => expect(fixSaved({ id: 'hands/q%3A1.1-Q1', line: 2, t: 1 })).toEqual({ src: { by: 'made' }, id: 'hands/q%3A1.1-Q1', line: 2, t: 1 }));
});
