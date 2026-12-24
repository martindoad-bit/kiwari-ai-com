import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { emptyLearn } from '../store/shape';
import { isLong } from '../engine';
import { allOf, filling, firstOf, hasBoth, homeOf, lastStay, lastWay, levelOf, keyOf, nextAt, pileOf, placeOf, queueOf, stayKey, stayOf, switched, turns, unitAt } from './list';

const unit = (u: string, level: 'easy' | 'hard' = 'easy') => queueOf({ by: 'unit', unit: u, level }), LEVELS = ['easy', 'hard'] as const;
describe('接下来放哪几段', () => {
  it('一件事分两堆：容易的；难一点的，后面接长的。两堆合起来一段不漏', () => {
    for (const u of Object.values(UNITS)) if (u.clips.length) {
      expect(hasBoth(u.id), u.id).toBe(true); expect([...pileOf(u.id, 'easy'), ...pileOf(u.id, 'hard')]).toEqual(allOf(u.id)); for (const l of LEVELS) for (const id of pileOf(u.id, l)) expect(levelOf(id), id).toBe(l);
      const n = pileOf(u.id, 'hard').findIndex(isLong); if (n >= 0) expect(pileOf(u.id, 'hard').slice(n).every(isLong)).toBe(true);
    }
    expect(pileOf('0.3', 'easy')).toEqual([]);
  });
  it('只放拨着的那一堆；放完接同一个地方的下一件，还是那一堆，转一圈，一段不重一段不漏', () => {
    for (const s of SCENES) for (const u of s.units) for (const l of LEVELS) {
      const ids = unit(u, l), all = s.units.flatMap((x) => pileOf(x, l)); if (!all.length) continue;
      expect(new Set(ids).size).toBe(ids.length); expect([...ids].sort()).toEqual([...new Set(all)].sort()); expect(ids.slice(0, pileOf(u, l).length)).toEqual(pileOf(u, l));
    }
    const us = unit('1.8').map(unitOf); expect([us[0], us.at(-1)]).toEqual(['1.8', '1.7']);
  });
  it('随便听听：一件事一段轮着来，也只放那一堆；长的在难的最后', () => {
    for (const level of LEVELS) { const ids = queueOf({ by: 'mix', scene: 1, level }); const us = SCENES[0].units; expect(ids.slice(0, us.length).map(unitOf)).toEqual(us); expect(ids.every((x) => levelOf(x) === level)).toBe(true); expect(ids.filter(isLong).length).toBe(level === 'hard' ? LONGS.filter((l) => l.scene === 1).length : 0); }
  });
  it('拼起来的放完就停，别的转回头', () => expect([turns({ by: 'unit', unit: '1.1', level: 'easy' }), turns({ by: 'mix', scene: 1, level: 'easy' }), turns({ by: 'made' }), turns(null)]).toEqual([true, true, false, false]));
  it('下一段：挨着的先；到底了回头接漏下的；这一堆一段不剩了，才是下一件', () => {
    const src = { by: 'unit', unit: '1.1', level: 'hard' } as const, ids = queueOf(src), all = pileOf('1.1', 'hard'), end = all.length - 1, next = pileOf('1.2', 'hard')[0], heard = (...xs: string[]) => new Set(xs), is = (s: Set<string>) => (id: string) => s.has(id), go = (at: number, s: Set<string>) => { const x = nextAt(src, ids, at, is(s)); return [ids[x.to], x.done]; };
    expect(go(0, heard())).toEqual([all[1], false]);
    // 从中间听起、听到底：前面几段还在
    const late = heard(all[0], ...all.slice(4)); expect(go(end, late)).toEqual([all[1], false]);
    // 正在补漏的：只接没听过的，后面那几段不再来一遍；补完就是放完了
    const f = (at: number, s: Set<string>) => filling(src, ids, at, is(s)), fill = (at: number, s: Set<string>) => { const x = nextAt(src, ids, at, is(s), true); return [ids[x.to], x.done]; };
    expect([f(1, late), f(0, late), f(1, heard()), f(end, heard(...all.slice(0, end)))]).toEqual([true, false, false, false]);
    expect(fill(1, heard(...late, all[1]))).toEqual([all[2], false]); expect(fill(3, heard(...all))).toEqual([next, true]); expect(go(end, heard(...all))).toEqual([next, true]);
    expect(nextAt({ by: 'mix', scene: 1, level: 'easy' }, ['1.1-01', '1.2-01'], 1, () => false)).toEqual({ to: 0, done: false }); expect(nextAt({ by: 'made' }, ['hands/x'], 0, () => false).done).toBe(false);
  });
  it('开关拨过去了：还是这件事，从那一堆里头一段没过的起；都过了从头；没拨不用换', () => {
    const src = { by: 'unit', unit: '1.1', level: 'hard' } as const, ids = queueOf(src), easy = pileOf('1.1', 'easy'), to = (at: number, ...gone: string[]) => { const x = switched(src, ids, at, 'easy', (id) => gone.includes(id))!; return [x.src, x.ids[x.to]]; };
    expect(switched(src, ids, 0, 'hard', () => false)).toBeNull(); expect(switched({ by: 'made' }, ['hands/x'], 0, 'hard', () => false)).toBeNull();
    expect(to(2)).toEqual([{ by: 'unit', unit: '1.1', level: 'easy' }, easy[0]]); expect(to(2, easy[0], easy[1])[1]).toBe(easy[2]); expect(to(2, ...easy)[1]).toBe(easy[0]);
    // 自己接到了下一件的，是下一件的那一堆
    expect(to(ids.findIndex((x) => unitOf(x) === '1.2'))).toEqual([{ by: 'unit', unit: '1.2', level: 'easy' }, pileOf('1.2', 'easy')[0]]);
  });
});
describe('停在哪，记在谁名下', () => {
  it('接到下一件了，就记下一件；难的那一堆另记一个；长对话跟着它前面的那件', () => {
    const src = { by: 'unit', unit: '1.1', level: 'hard' } as const, ids = queueOf(src), next = ids.findIndex((x) => unitOf(x) === '1.2'), long = ids.findIndex(isLong);
    expect([stayKey(src, ids, 0), stayKey(src, ids, next), unitAt(src, ids, long), stayKey(src, ids, long)]).toEqual(['1.1+', '1.2+', '1.1', '1.1+']);
    expect([stayKey({ ...src, level: 'easy' }, ['1.1-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'easy' }, ['1.4-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'hard' }, ['1.4-01'], 0), stayKey({ by: 'made' }, ['hands/q%3A1.1-Q1'], 0)]).toEqual(['1.1', 's1', 's1+', null]);
    expect([keyOf('1.1-01'), keyOf(pileOf('1.1', 'hard')[0]), keyOf('1.L1')]).toEqual(['1.1', '1.1+', '1.4+']);
  });
  it('两堆各记各的；分两堆以前记的那一个，在哪一堆就算哪一堆的', () => {
    const [h] = pileOf('1.1', 'hard'), a = { clip: '1.1-02', line: 2, at: 5 }, b = { clip: h, line: 3, at: 9 }, of = (stays: object) => LEVELS.map((l) => stayOf({ stays } as never, '1.1', l));
    expect([of({ '1.1': a, '1.1+': b }), of({ '1.1': b }), of({ '1.1': a }), of({})]).toEqual([[a, b], [undefined, b], [a, undefined], [undefined, undefined]]);
  });
  it('长对话算同一个地方里的头一件', () => { expect(homeOf('1.L1')).toBe('1.4'); expect(homeOf('1.1-01')).toBe('1.1'); for (const l of LONGS) expect(UNITS[homeOf(l.id)]).toBeTruthy(); });
  it('最近停下的那一处', () => {
    expect(lastStay(emptyLearn())).toBeNull();
    const stays = { '1.1': { clip: '1.1-01', line: 1, at: 5 }, '1.2': { clip: '1.2-01', line: 0, at: 7 }, s5: { clip: '5.3-01', line: 0, at: 9 }, '9.9': { clip: '9.9-01', line: 0, at: 99 } }, at = (recent: string[], more: object = {}) => lastStay({ ...emptyLearn(), stays, recent: recent.map(placeOf), ...more });
    // 旧版的记录：没写是不是自己点的，最近停下的；只写了去过哪个地方的，是那个地方最近停下的
    expect([at([]), lastStay({ ...emptyLearn(), stays, recent: [{ scene: 1, unit: null }] })]).toEqual(['s5', '1.2']);
    // 他点的是 1.1，自己接到了 1.2：还是 1.1。1.1 从头放完了、没有停着的了，也还是它
    expect([at(['1.1']), at(['1.1', 's5'], { stays: { '1.2': stays['1.2'] }, clips: { '1.1-01': { heard: 1, at: 1 } } })]).toEqual(['1.1', '1.1']);
    // 停在难的那一堆里的也算
    expect(at(['1.4', '1.1'], { stays: { '1.4+': { clip: '1.4-09', line: 2, at: 3 } } })).toBe('1.4');
    // 点进去没听就走了的，不算
    expect(at(['2.2', '1.2'])).toBe('1.2');
  });
  it('首页那张卡片：看拨着的那一堆。停在半路的、还没听过的接着听；听完了没练过的练一练；练过的、没有练一练的再听一遍', () => {
    const l = emptyLearn(), done = { clips: { '1.1-01': { heard: 1, at: 1 }, '1.3-01': { heard: 1, at: 1 } } }, card = (how: string) => ({ ...done, cards: { 'q:1.1-Q1': { from: 'drill', at: 1, step: 0, due: 1, tried: [{ day: 1, ok: false, how, kind: 'intent' }] } } }), at = (o: object, k = '1.1') => lastWay({ ...l, ...o } as never, k);
    expect([at({ ...done, stays: { '1.1': { clip: '1.1-01', line: 0, at: 1 } } }), at({}), at(done), at(card('self')), at(card('pick')), at(done, '1.3'), at({}, 's1'), at({ ...done, prefs: { ...l.prefs, level: 'hard' } })]).toEqual(['resume', 'resume', 'drill', 'drill', 'again', 'again', 'resume', 'resume']);
  });
  it('只听了一段长对话，锁着屏自己接到下一件：接着听的还是他点进去的那件', () => {
    const at = { clip: '6.8-01', line: 0, at: 9 }; expect(lastStay({ ...emptyLearn(), recent: [{ scene: 6, unit: '6.7' }], clips: { '6.L4': { heard: 1, at: 5 } }, stays: { '6.8': at } })).toBe('6.7');
  });
  it('没停在哪的：头一段没听过、也没跳过的；都听过了从头', () => {
    const at = (clips: object) => firstOf({ clips } as never, ['a', 'b', 'c']), h = { heard: 1, at: 1 };
    expect([at({}), at({ a: h }), at({ a: h, b: { heard: 0, at: 0, passed: 1 } }), at({ a: h, b: { heard: 0, at: 0, passed: 1 }, c: h }), at({ a: h, b: h, c: h })]).toEqual(['a', 'b', 'c', 'b', 'a']);
  });
});
