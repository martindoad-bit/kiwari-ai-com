import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { emptyLearn } from '../store/shape';
import { isLong } from '../engine';
import type { ClipState, Pile, Stay } from '../types';
import { allOf, filling, firstOf, hasBoth, homeOf, lastStay, lastWay, levelIn, levelOf, keyOf, nextAt, pileOf, pilesFor, placeOf, queueOf, stayKey, stayOf, switched, turns, unitAt } from './list';

const unit = (u: string, level: Pile = 'easy') => queueOf({ by: 'unit', unit: u, level }), LEVELS = ['easy', 'hard', 'long'] as const;
describe('接下来放哪几段', () => {
  it('一件事分三堆：容易的、稍难的、长的。稍难里没有长的，进阶里只有长的；合起来一段不漏', () => {
    for (const u of Object.values(UNITS)) if (u.clips.length) {
      const has = pilesFor(u.id); expect(hasBoth(u.id), u.id).toBe(true); expect(has.flatMap((l) => pileOf(u.id, l))).toEqual(allOf(u.id)); expect(has, u.id).toEqual(allOf(u.id).some(isLong) ? ['easy', 'hard', 'long'] : ['easy', 'hard']);
      for (const l of has) for (const id of pileOf(u.id, l)) { expect(levelOf(id), id).toBe(l); expect(isLong(id), id).toBe(l === 'long'); }
    }
    expect([pilesFor('1.1'), pilesFor('1.2'), pilesFor('0.3'), pilesFor('99.9')]).toEqual([['easy', 'hard', 'long'], ['easy', 'hard'], [], []]);
    expect(LEVELS.map((l) => pileOf('0.3', l))).toEqual([[], [], []]);
  });
  it('没有长的那件事，拨在进阶上放它稍难的；每件有对话的事，拨在哪都放得出来', () => {
    expect(pileOf('1.2', 'long')).toEqual(pileOf('1.2', 'hard')); expect([levelIn('1.2', 'long'), levelIn('1.1', 'long'), levelIn('0.3', 'long')]).toEqual(['hard', 'long', null]);
    for (const u of Object.values(UNITS)) if (u.clips.length) for (const l of LEVELS) expect(pileOf(u.id, l).length, `${u.id} ${l}`).toBeGreaterThan(0);
  });
  it('只放拨着的那一堆；放完接同一个地方的下一件，还是那一堆，转一圈，一段不重一段不漏', () => {
    for (const s of SCENES) for (const u of s.units) for (const l of ['easy', 'hard'] as const) {
      const ids = unit(u, l), all = s.units.flatMap((x) => pileOf(x, l)); if (!all.length) continue;
      expect(new Set(ids).size).toBe(ids.length); expect([...ids].sort()).toEqual([...new Set(all)].sort()); expect(ids.slice(0, pileOf(u, l).length)).toEqual(pileOf(u, l)); expect(ids.filter(isLong)).toEqual([]);
    }
    const us = unit('1.8').map(unitOf); expect([us[0], us.at(-1)]).toEqual(['1.8', '1.7']);
  });
  it('进阶：往后只接有长对话的事，这个地方的长对话一段不漏；点进来的那件没有长的，先放它稍难的；整个地方都没有的，照稍难的来', () => {
    for (const s of SCENES) for (const u of s.units) {
      const ids = unit(u, 'long'), mine = pileOf(u, 'long'), longs = LONGS.filter((l) => l.scene === s.no).map((l) => l.id), src = { by: 'unit', unit: u, level: 'long' } as const; if (!longs.length) { expect(ids, u).toEqual(unit(u, 'hard')); continue; }
      expect(new Set(ids).size).toBe(ids.length); expect(ids.slice(0, mine.length), u).toEqual(mine); expect(ids.filter(isLong).sort(), u).toEqual([...longs].sort()); expect(ids.slice(mine.length).every(isLong), u).toBe(true);
      // 一段长对话排在哪件下面，跟以前接在稍难后面的时候一样：从这件起先轮到的那件
      const from = [...s.units.slice(s.units.indexOf(u)), ...s.units.slice(0, s.units.indexOf(u))]; ids.forEach((id, i) => { if (isLong(id)) expect(unitAt(src, ids, i), `${u} ${id}`).toBe(from.find((x) => pileOf(x, 'long').includes(id))); });
    }
    expect(unit('0.1', 'long').length).toBeGreaterThan(pileOf('0.1', 'hard').length);
  });
  it('随便听听：一件事一段轮着来，也只放那一堆；进阶放这个地方的长对话，没有长对话的地方照稍难的来', () => {
    for (const level of ['easy', 'hard'] as const) { const ids = queueOf({ by: 'mix', scene: 1, level }); const us = SCENES.find((s) => s.no === 1)!.units; expect(ids.slice(0, us.length).map(unitOf)).toEqual(us); expect(ids.every((x) => levelOf(x) === level)).toBe(true); expect(ids.filter(isLong)).toEqual([]); }
    for (const { no } of SCENES) { const longs = LONGS.filter((l) => l.scene === no).map((l) => l.id), at = (level: Pile) => queueOf({ by: 'mix', scene: no, level }); expect(at('long'), `${no}`).toEqual(longs.length ? longs : at('hard')); expect(at('long').length, `${no}`).toBeGreaterThan(0); }
  });
  it('只有一档、两档的事（现在没有，内容改了会有）：拨在哪都放它有的，不空、不崩', () => {
    const clips = UNITS['1.2'].clips, add = (id: string, lv: ((n: number) => boolean) | null) => { UNITS[id] = { ...UNITS['1.2'], id, scene: 99, clips: lv ? clips.filter((c) => lv(c.lv)).map((c) => ({ ...c, id: c.id.replace('1.2', id) })) : [] }; }, long = { ...LONGS[0], id: '99.L1', scene: 99, units: ['99.3', '99.4'] };
    add('99.1', (n) => n < 3); add('99.2', (n) => n > 2); add('99.3', null); add('99.4', (n) => n < 3); add('99.5', null); SCENES.push({ ...SCENES[0], no: 99, units: ['99.1', '99.2', '99.3', '99.4', '99.5'] }); LONGS.push(long);
    try {
      expect(['99.1', '99.2', '99.3', '99.4', '99.5'].map((u) => [pilesFor(u).join(), hasBoth(u), LEVELS.map((l) => levelIn(u, l)).join()])).toEqual([['easy', false, 'easy,easy,easy'], ['hard', false, 'hard,hard,hard'], ['long', false, 'long,long,long'], ['easy,long', true, 'easy,easy,long'], ['', false, ',,']]);
      for (const l of LEVELS) for (const u of ['99.1', '99.2', '99.3', '99.4']) { const src = { by: 'unit', unit: u, level: l } as const, ids = queueOf(src); expect(ids.slice(0, pileOf(u, l).length), `${u} ${l}`).toEqual(pileOf(u, l)); expect(pileOf(u, l).length).toBeGreaterThan(0); expect(ids[nextAt(src, ids, ids.length - 1, () => true).to]).toBeTruthy(); }
      for (const l of LEVELS) { expect(queueOf({ by: 'mix', scene: 99, level: l }).length).toBeGreaterThan(0); expect(queueOf({ by: 'unit', unit: '99.5', level: l }).length).toBeGreaterThan(0); expect(stayOf({ stays: {}, clips: {} }, '99.5', l)).toBeUndefined(); }
    } finally { SCENES.pop(); LONGS.pop(); for (const n of [1, 2, 3, 4, 5]) delete UNITS[`99.${n}`]; }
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
  it('拨到进阶、从进阶拨回来：都还是这件事；进阶里放到了下一件的，是下一件的那一堆', () => {
    const go = (u: string, from: Pile, i: number, level: Pile, ...gone: string[]) => { const src = { by: 'unit', unit: u, level: from } as const, x = switched(src, queueOf(src), i, level, (id) => gone.includes(id)); return x && [x.src, x.ids[x.to]]; }, longs = pileOf('1.1', 'long'), hard = pileOf('1.1', 'hard');
    expect([go('1.1', 'hard', 2, 'long'), go('1.1', 'hard', 2, 'long', longs[0]), go('1.1', 'easy', 0, 'long')]).toEqual([longs[0], longs[1], longs[0]].map((id) => [{ by: 'unit', unit: '1.1', level: 'long' }, id]));
    expect(go('1.1', 'long', 0, 'hard', hard[0])).toEqual([{ by: 'unit', unit: '1.1', level: 'hard' }, hard[1]]); const ids = unit('1.1', 'long'), i = ids.indexOf('1.L4'); expect(go('1.1', 'long', i, 'hard')).toEqual([{ by: 'unit', unit: '1.5', level: 'hard' }, pileOf('1.5', 'hard')[0]]);
    const mix = { by: 'mix', scene: 1, level: 'hard' } as const, x = switched(mix, queueOf(mix), 3, 'long', () => false)!; expect([x.src, x.ids[x.to]]).toEqual([{ by: 'mix', scene: 1, level: 'long' }, '1.L1']);
  });
  it('这件事没有长的，拨到进阶放的还是这几段：接着往下，不把正放着的又放一遍；放完了，照旧算放完', () => {
    const src = { by: 'unit', unit: '1.2', level: 'hard' } as const, ids = queueOf(src), all = pileOf('1.2', 'hard'), go = (at: number, ...gone: string[]) => switched(src, ids, at, 'long', (id) => gone.includes(id));
    const x = go(0)!; expect([x.src, x.ids[x.to]]).toEqual([{ by: 'unit', unit: '1.2', level: 'long' }, all[1]]); const y = go(2, ...all.slice(0, 3))!; expect(y.ids[y.to]).toBe(all[3]); expect(go(all.length - 1, ...all)).toBeNull();
    // 反过来也是：拨着进阶放的是稍难的，拨回稍难
    const back = switched({ ...src, level: 'long' }, unit('1.2', 'long'), 1, 'hard', () => false)!; expect([back.src, back.ids[back.to]]).toEqual([src, all[2]]);
  });
});
describe('停在哪，记在谁名下', () => {
  it('接到下一件了，就记下一件；稍难的另记一个；进阶跟稍难记在同一个键上，旧版认得', () => {
    const src = { by: 'unit', unit: '1.1', level: 'hard' } as const, ids = queueOf(src), next = ids.findIndex((x) => unitOf(x) === '1.2'), far = { ...src, level: 'long' } as const, longs = queueOf(far);
    expect([stayKey(src, ids, 0), stayKey(src, ids, next)]).toEqual(['1.1+', '1.2+']); expect([0, longs.indexOf('1.L4')].map((i) => [longs[i], unitAt(far, longs, i), stayKey(far, longs, i)])).toEqual([['1.L1', '1.1', '1.1+'], ['1.L4', '1.5', '1.5+']]);
    for (const { no, units } of SCENES) for (const s of [...units.map((u) => ({ by: 'unit', unit: u, level: 'long' }) as const), { by: 'mix', scene: no, level: 'long' } as const]) { const xs = queueOf(s); xs.forEach((_, i) => expect(stayKey(s, xs, i)).toMatch(/^(s\d+|\d+\.\d+)\+$/)); }
    expect(stayKey({ by: 'mix', scene: 1, level: 'long' }, ['1.L1'], 0)).toBe('s1+');
    expect([stayKey({ ...src, level: 'easy' }, ['1.1-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'easy' }, ['1.4-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'hard' }, ['1.4-01'], 0), stayKey({ by: 'made' }, ['hands/q%3A1.1-Q1'], 0)]).toEqual(['1.1', 's1', 's1+', null]);
    expect([keyOf('1.1-01'), keyOf(pileOf('1.1', 'hard')[0]), keyOf('1.L1')]).toEqual(['1.1', '1.1+', '1.4+']);
  });
  it('两堆各记各的；分两堆以前记的那一个，在哪一堆就算哪一堆的', () => {
    const [h] = pileOf('1.1', 'hard'), a = { clip: '1.1-02', line: 2, at: 5 }, b = { clip: h, line: 3, at: 9 }, of = (stays: object) => (['easy', 'hard'] as const).map((l) => stayOf({ stays } as never, '1.1', l));
    expect([of({ '1.1': a, '1.1+': b }), of({ '1.1': b }), of({ '1.1': a }), of({})]).toEqual([[a, b], [undefined, b], [a, undefined], [undefined, undefined]]);
  });
  it('稍难、进阶记在一个键上：拨来拨去，各回各停的地方', () => {
    const hard = pileOf('1.1', 'hard'), longs = pileOf('1.1', 'long'), H: Stay = { clip: hard[1], line: 3, at: 5 }, far: Stay = { clip: '1.L1', line: 9, at: 8 }, half = (stop: number, at: number): ClipState => ({ heard: 0, at: 0, stop, stopAt: at }), done = (at: number): ClipState => ({ heard: 1, at }), of = (s: Stay | undefined, clips: Record<string, ClipState>, k = '1.1') => LEVELS.map((l) => { const x = stayOf({ stays: s ? { [`${k}+`]: s } : {}, clips }, k, l); return x && [x.clip, x.line]; });
    // 键上是谁的，谁照着它；另一堆照那几段自己记的：没听完的，从停的那句
    expect(of(far, { [hard[0]]: done(3), [hard[1]]: half(3, 5), '1.L1': half(9, 8) })).toEqual([undefined, [hard[1], 3], ['1.L1', 9]]); expect(of(H, { [hard[1]]: half(3, 9), '1.L1': half(9, 8) })).toEqual([undefined, [hard[1], 3], ['1.L1', 9]]);
    // 停在一段的结尾、跳过去了的，是后面那段；后面的听过了，找没听过的；都听过了，没有停着的
    expect(of(far, { [hard[0]]: done(3) })[1]).toEqual([hard[1], 0]); expect(of(far, { [hard[0]]: { heard: 0, at: 0, passed: 6, stop: 2, stopAt: 6 } })[1]).toEqual([hard[1], 0]); expect(of(far, { [hard[0]]: done(6), [hard[1]]: done(4), [hard[2]]: done(5) })[1]).toEqual([hard[3], 0]);
    for (const at of [(i: number) => i + 1, () => 5, (i: number) => 90 - i]) expect(of(far, Object.fromEntries(hard.map((x, i) => [x, done(at(i))])))[1]).toBeUndefined();
    // 那一堆根本没碰过：没有停着的。老用户拨着稍难、停在长对话中间：在进阶里还在，稍难里不把长的拿来充数
    expect(of(far, { '1.L1': half(9, 8) })).toEqual([undefined, undefined, ['1.L1', 9]]); expect(of(far, {})).toEqual([undefined, undefined, ['1.L1', 9]]); expect(stayOf({ stays: { '1.1+': far } }, '1.1', 'hard')).toBeUndefined();
    // 进阶听完了，键上空了：稍难的还在；反过来也是。自己放完、跳完的，键上空着就是没有
    const all = Object.fromEntries(longs.map((x, i) => [x, done(i + 20)])); expect(of(undefined, { ...all, [hard[1]]: half(3, 5) })).toEqual([undefined, [hard[1], 3], undefined]); expect(of(undefined, { [longs[0]]: done(2), [hard[1]]: half(3, 5) })).toEqual([undefined, undefined, [longs[1], 0]]); expect(of(undefined, { [hard[1]]: half(3, 5) })).toEqual([undefined, undefined, undefined]);
    // 没有长的那件事，拨在进阶上，就是稍难停的地方
    const two = pileOf('1.2', 'hard'), at: Stay = { clip: two[2], line: 1, at: 4 }; expect(of(at, {}, '1.2')).toEqual([undefined, [two[2], 1], [two[2], 1]]);
    // 随便听听也一样
    const mix = queueOf({ by: 'mix', scene: 1, level: 'hard' }); expect(of(far, { [mix[4]]: half(2, 6) }, 's1')).toEqual([undefined, [mix[4], 2], ['1.L1', 9]]); expect(of(undefined, { [mix[4]]: half(2, 6), '1.L1': half(9, 8) }, 's1')).toEqual([undefined, undefined, undefined]);
  });
  it('首页那张卡片，拨在进阶上：长对话停在半路的、一段没听过的接着听；都听完了练一练', () => {
    const l = emptyLearn(), long = { ...l.prefs, level: 'long' as const }, heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: 1 }])), at = (o: object) => lastWay({ ...l, prefs: long, ...o }, '1.1');
    expect([at({ clips: heard(['1.1-01']) }), at({ clips: heard(['1.L1']), stays: { '1.1+': { clip: '1.L2', line: 0, at: 2 } } }), at({ clips: heard(pileOf('1.1', 'long')) })]).toEqual(['resume', 'resume', 'drill']); expect(lastStay({ ...l, stays: { '1.1+': { clip: '1.L1', line: 9, at: 2 } } })).toBe('1.1');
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
