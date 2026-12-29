import { describe, expect, it, vi } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { FIRST } from '../data/first';
import { isLong } from '../engine';
import { gradeOf, STEPS, type Step } from '../grade';
import { emptyLearn } from '../store/shape';
import type { ClipState, Learn, Pile, Stay } from '../types';
import { allOf, filling, firstOf, homeOf, isStray, lastStay, lastWay, levelIn, levelOf, keyOf, nextAt, pileOf, pilesFor, placeOf, queueOf, resumeAt, stayKey, stayOf, stepClips, stepIn, stepsFor, switched, turns, unitAt, wayAt } from './list';

/** 拼出来的几段自带档数，别的照表 */
const FAKE = vi.hoisted(() => new Map<string, number>());
vi.mock('../grade', async (real) => { const m = await real<typeof import('../grade')>(); return { ...m, gradeOf: (id: string) => (FAKE.get(id) ?? m.gradeOf(id)) as Step }; });
/* 难度表会重算：这里不写死哪件事有几档、几件事没有 2 档。对照的都从名册和表里现数，不经过 list.ts；退档的规矩另写一遍来对。规矩本身拿拼出来的几件事钉死，跟表没关系 */
const WITH = Object.values(UNITS).filter((u) => u.clips.length), clipsOf = (units: string[]) => [...new Set([...units.flatMap((u) => UNITS[u].clips), ...LONGS.filter((l) => units.some((u) => UNITS[u].scene === l.scene && l.units.includes(u)))].map((c) => c.id))];
const count = (units: string[], g: Step) => clipsOf(units).filter((x) => gradeOf(x) === g).length, has = (units: string[]) => STEPS.filter((g) => count(units, g));
const fall = (steps: Step[], s: Step): Step | null => { const low = steps.filter((x) => x <= s); return low.at(-1) ?? steps[0] ?? null; };
const on = (unit: string, level: Step) => ({ by: 'unit', unit, level }) as const, mix = (scene: number, level: Step) => ({ by: 'mix', scene, level }) as const;
/** 拿来试的，照表挑：U 五档都有、各有几段、老的两堆里都有它的 2 和 3，下一件事 V 也有 2 和 3；LOW 没有 1、2 档，最容易的那档不止一段 */
const nextOf = (u: string, g: Step) => { const us = SCENES.find((s) => s.units.includes(u))!.units, i = us.indexOf(u); return [...us.slice(i + 1), ...us.slice(0, i)].find((x) => count([x], g)); };
const enough = (u: string) => { const [a, b, c, d] = STEPS.slice(1).map((s) => clipsOf([u]).filter((x) => gradeOf(x) === s)), both = (xs: string[]) => ['easy', 'hard'].every((p) => xs.some((x) => levelOf(x) === p)); return a.length > 1 && c.length > 2 && d.length > 0 && both(a) && b.length > 2 && both(b) && count([u], 1) > 0 && UNITS[u].asks > 0 && !!nextOf(u, 2) && nextOf(u, 2) === nextOf(u, 3); };
const U = WITH.find((u) => enough(u.id))!.id, V = nextOf(U, 3)!, S = UNITS[U].scene, LOW = WITH.find((u) => { const [g] = has([u.id]); return g > 2 && count([u.id], g) > 1; })!.id;
const heard = (xs: string[], at = 1) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at }])), half = (stop: number, at: number): ClipState => ({ heard: 0, at: 0, stop, stopAt: at });
describe('拨在几档，就放几档', () => {
  it('一件事的每一段正好在一档里，一段不漏；名字说的那几段排在它那一档的最前，长对话在最后', () => {
    for (const { id } of WITH) {
      const has = stepsFor(id), all = has.flatMap((s) => stepClips(id, s)); expect([...all].sort(), id).toEqual([...allOf(id)].sort()); expect(new Set(all).size).toBe(all.length); expect(has).toEqual([...has].sort());
      for (const s of has) { const xs = stepClips(id, s); expect(stepIn(id, s)).toBe(s); expect(new Set(xs.map(gradeOf)), `${id} ${s}`).toEqual(new Set([s])); expect(xs.map(isLong), id).toEqual(xs.map(isLong).sort()); const top = (FIRST[id] ?? []).filter((x) => gradeOf(x) === s); expect(xs.slice(0, top.length)).toEqual(top); }
    }
    expect([stepsFor('0.3'), stepIn('0.3', 2), stepClips('0.3', 2), stepsFor('99.9'), stepIn('s99', 2)]).toEqual([[], null, [], [], null]);
  });
  it('没有那一档的，退到最近的一档，先往容易的退；说得出退到了几档', () => {
    for (const [k, us] of [...WITH.map((u) => [u.id, [u.id]] as const), ...SCENES.map((s) => [`s${s.no}`, s.units] as const)]) {
      const steps = has([...us]); expect(stepsFor(k), k).toEqual(steps); for (const s of STEPS) { const got = fall(steps, s), ids = stepClips(k, s); expect(stepIn(k, s), `${k} ${s}`).toBe(got); expect(ids.map(gradeOf), `${k} ${s}`).toEqual(Array(got ? count([...us], got) : 0).fill(got)); }
    }
  });
  it('拼几件事，把退档钉死：退到最近的容易的，哪怕难的那档更近；往后接的不退，没有那一档的跳过去', () => {
    const make: Record<string, Step[]> = { 97.1: [3, 4], 97.2: [1, 4], 97.3: [1, 2, 4, 5], 97.4: [5], 97.5: [], 97.6: [2, 2] };
    for (const [u, gs] of Object.entries(make)) UNITS[u] = { ...UNITS['1.2'], id: u, scene: 97, clips: gs.map((g, i) => { const id = `${u}-0${i + 1}`; FAKE.set(id, g); return { ...UNITS['1.2'].clips[0], id }; }) }; SCENES.push({ ...SCENES[0], no: 97, units: Object.keys(make) });
    try {
      expect(Object.keys(make).map((u) => STEPS.map((s) => stepIn(u, s)))).toEqual([[3, 3, 3, 4, 4], [1, 1, 1, 4, 4], [1, 2, 2, 4, 5], [5, 5, 5, 5, 5], [null, null, null, null, null], [2, 2, 2, 2, 2]]);
      const src = on('97.1', 2), ids = queueOf(src); expect(ids).toEqual(['97.1-01', '97.3-02', '97.6-01', '97.6-02']); expect(ids.map((_, i) => unitAt(src, ids, i))).toEqual(['97.1', '97.3', '97.6', '97.6']); expect(queueOf(on('97.4', 3))).toEqual(['97.4-01', '97.1-01']);
      expect([queueOf(mix(97, 2)), queueOf(mix(97, 4))]).toEqual([['97.3-02', '97.6-01', '97.6-02'], ['97.1-02', '97.2-02', '97.3-03']]);
    } finally { SCENES.pop(); FAKE.clear(); for (const u of Object.keys(make)) delete UNITS[u]; }
  });
  it('放完接同一个地方下一件事的同一档，没有那一档的跳过去；转一圈，一段不重一段不漏。只有他自己点的那件会退', () => {
    for (const { units } of SCENES) for (const s of STEPS) {
      const far = fall(has(units), s); if (far === null) continue; const all = clipsOf(units).filter((x) => gradeOf(x) === far);
      for (const u of units) {
        const ids = queueOf(on(u, s)), mine = stepClips(u, s), rest = ids.slice(mine.length); expect(ids.slice(0, mine.length), `${u} ${s}`).toEqual(mine); expect(new Set(ids).size).toBe(ids.length);
        expect(rest.every((x) => gradeOf(x) === far), `${u} ${s}`).toBe(true); expect([...new Set([...all, ...mine])].sort()).toEqual([...ids].sort());
        const order = [...units.slice(units.indexOf(u)), ...units.slice(0, units.indexOf(u))], went = ids.map((_, i) => order.indexOf(unitAt(on(u, s), ids, i))); expect(went, `${u} ${s}`).toEqual([...went].sort((a, b) => a - b));
      }
    }
  });
  it('用户说的那一下：拨在 2，随便点进哪个地方、哪件事，除了没有 1、2 档的，放的都不超过 2；接下去的也是', () => {
    const over = SCENES.flatMap(({ no, units }) => units.flatMap((u) => { const ids = queueOf(on(u, 2)), mine = stepClips(u, 2).length; return ids.filter((x, i) => gradeOf(x) > 2 && has(i < mine ? [u] : units)[0] < 3).map((x) => `s${no} ${u} ${x}`); })); expect(over).toEqual([]);
  });
  it('随便听听也照档：一件事一段轮着来，长对话也在里面；这个地方没有那一档的，退法一样', () => {
    for (const { no, units } of SCENES) for (const s of STEPS) { const ids = queueOf(mix(no, s)), got = fall(has(units), s); expect(ids, `${no} ${s}`).toEqual(stepClips(`s${no}`, s)); expect([...ids].sort()).toEqual(clipsOf(units).filter((x) => gradeOf(x) === got).sort()); expect(new Set(ids).size).toBe(ids.length); }
    // 头一轮：有这一档的事，一件一段，照名册的先后
    for (const { no, units } of SCENES) for (const s of has(units)) { const us = units.filter((u) => clipsOf([u]).some((x) => gradeOf(x) === s && homeOf(x) === u)); expect(queueOf(mix(no, s)).slice(0, us.length).map(homeOf), `${no} ${s}`).toEqual(us); }
  });
  it('只有一档的、只有长对话的、一段都没有的（内容改了会有）：不空、不崩', () => {
    const add = (id: string, n: number) => { UNITS[id] = { ...UNITS['1.2'], id, scene: 98, clips: Array.from({ length: n }, (_, i) => ({ ...UNITS['1.2'].clips[0], id: `${id}-0${i + 1}` })) }; };
    add('98.1', 2); add('98.2', 0); add('98.3', 0); SCENES.push({ ...SCENES[0], no: 98, units: ['98.1', '98.2', '98.3'] }); LONGS.push({ ...LONGS[0], id: '98.L1', scene: 98, units: ['98.2'] });
    try {
      // 尺子上没有的，都当 3
      for (const s of STEPS) { expect([stepIn('98.1', s), stepIn('98.2', s), stepIn('98.3', s)]).toEqual([3, 3, null]); for (const u of ['98.1', '98.2', '98.3']) { const ids = queueOf(on(u, s)); expect(ids).toHaveLength(3); expect(ids[nextAt(on(u, s), ids, 2, () => true).to]).toBe(ids[0]); } expect(queueOf(mix(98, s))).toEqual(['98.1-01', '98.L1', '98.1-02']); expect(stayOf({ stays: {}, clips: {} }, '98.3', s)).toBeUndefined(); }
    } finally { SCENES.pop(); LONGS.pop(); for (const n of [1, 2, 3]) delete UNITS[`98.${n}`]; }
  });
  it('一档放完了是下一件的；漏下的先补；开关拨过去了，从那一档头一段没过的起', () => {
    const src = on(U, 3), ids = queueOf(src), mine = stepClips(U, 3), end = mine.length - 1, is = (...xs: string[]) => (id: string) => xs.includes(id);
    expect(nextAt(src, ids, 0, is())).toEqual({ to: 1, done: false }); expect(nextAt(src, ids, end, is(...mine.slice(2)))).toEqual({ to: 0, done: false }); expect(filling(src, ids, 0, is(...mine.slice(2)))).toBe(true);
    const x = nextAt(src, ids, end, is(...mine)); expect([x.done, unitAt(src, ids, x.to), ids[x.to]]).toEqual([true, V, stepClips(V, 3)[0]]);
    const go = (from: Step, i: number, to: Step, u = U, ...gone: string[]) => { const q = queueOf(on(u, from)), y = switched(on(u, from), q, i, to, is(...gone)); return y && [y.src, y.ids[y.to]]; }, two = stepClips(U, 2);
    expect([go(3, 1, 3), go(3, 1, 2), go(3, 1, 2, U, two[0]), go(3, mine.length, 2)]).toEqual([null, [on(U, 2), two[0]], [on(U, 2), two[1]], [on(V, 2), stepClips(V, 2)[0]]]);
    // LOW 没有 1、2 档：在 2 和 1 之间拨，放的还是那几段，接着往下，不又从头；放完了，算放完
    const nine = stepClips(LOW, 2); expect([go(2, 0, 1, LOW), go(2, nine.length - 1, 1, LOW, ...nine)]).toEqual([[on(LOW, 1), nine[1]], null]);
    const q = queueOf(mix(S, 2)), z = switched(mix(S, 2), q, 3, 4, () => false)!; expect([z.src, z.ids[z.to]]).toEqual([mix(S, 4), queueOf(mix(S, 4))[0]]);
  });
});
describe('停在哪，五档各回各的', () => {
  const [one, two, three, four, five] = STEPS.map((s) => stepClips(U, s)), of = (stays: Learn['stays'], clips: Learn['clips'] = {}, k = U) => STEPS.map((s) => { const x = stayOf({ stays, clips }, k, s); return x && [x.clip, x.line]; });
  it('1、2 档记在不带加号的键上，3、4、5 记在带加号的上：旧版只认得这两种；连着放的几段记在同一个键上', () => {
    for (const { no, units } of SCENES) for (const s of STEPS) for (const src of [...units.map((u) => on(u, s)), mix(no, s)]) { const ids = queueOf(src); ids.forEach((id, i) => expect(stayKey(src, ids, i)).toBe((src.by === 'mix' ? `s${no}` : unitAt(src, ids, i)) + (gradeOf(id) < 3 ? '' : '+'))); }
    expect([one, two, three, four, five].every((xs) => xs.length)).toBe(true);
  });
  it('旧版的记录两个键都看，看停着的那一段是几档：容易那堆里停在一段 3 档的，拨到 3 就在', () => {
    const odd = three.find((x) => levelOf(x) === 'easy')!, low = two.find((x) => levelOf(x) === 'hard')!; expect([odd, low].every(Boolean)).toBe(true);
    expect(of({ [U]: { clip: odd, line: 4, at: 9 } })).toEqual([undefined, undefined, [odd, 4], undefined, undefined]); expect(of({ [`${U}+`]: { clip: low, line: 2, at: 9 } })).toEqual([undefined, [low, 2], undefined, undefined, undefined]);
    // 两个键上都是 3 档的，照近的；停下以后又听完了的，不算
    const far = three.find((x) => levelOf(x) === 'hard')!, both = { [U]: { clip: odd, line: 4, at: 9 }, [`${U}+`]: { clip: far, line: 1, at: 5 } }; expect([of(both)[2], of(both, { [odd]: { heard: 1, at: 12 } })[2]]).toEqual([[odd, 4], [far, 1]]); expect(of({ [U]: both[U] }, heard(three, 12))[2]).toBeUndefined();
  });
  it('旧版停在一段 3 档的中间，先去放了 2 档，那个键被盖掉了：拨回 3，还在那一句', () => {
    const odd = three.find((x) => levelOf(x) === 'easy')!; expect(of({ [U]: { clip: two[1], line: 0, at: 20 } }, { [odd]: half(4, 9), [two[0]]: { heard: 1, at: 19 } })).toEqual([undefined, [two[1], 0], [odd, 4], undefined, undefined]);
    // 从搜索点开看了几句的，后来没再碰这件事：不算停在那儿
    expect(of({}, { [odd]: half(4, 9) })[2]).toBeUndefined();
  });
  it('共用一个键的几档，拨来拨去各回各停的地方；真放完了的，没有停着的', () => {
    const at4 = { [`${U}+`]: { clip: four[2], line: 3, at: 30 } }, clips = { [three[0]]: { heard: 1, at: 8 }, [three[1]]: half(5, 10), [four[2]]: half(3, 30), [five[0]]: { heard: 1, at: 20 } };
    expect(of(at4, clips)).toEqual([undefined, undefined, [three[1], 5], [four[2], 3], five[1] ? [five[1], 0] : undefined]);
    // 4 档放完，键清掉了：3 档的还在。3 档自己放完的，没有
    expect(of({}, { ...clips, ...heard(four, 40) })[2]).toEqual([three[1], 5]); expect(of({}, heard(three, 40))[2]).toBeUndefined(); expect(of(at4, { ...heard(three, 8), [four[2]]: half(3, 30) })[2]).toBeUndefined();
    const q = queueOf(mix(S, 3)); expect(of({ [`s${S}+`]: { clip: queueOf(mix(S, 4))[1], line: 2, at: 9 } }, { [q[4]]: half(2, 6) }, `s${S}`)[2]).toEqual([q[4], 2]); expect(of({}, { [q[4]]: half(2, 6) }, `s${S}`)[2]).toBeUndefined();
  });
});
describe('首页那张卡片', () => {
  const went = [{ scene: S, unit: U }], [two, three] = ([2, 3] as const).map((s) => stepClips(U, s)), card = { [`q:${U}-Q1`]: { from: 'drill' as const, at: 1, step: 0, due: 1, tried: [{ day: 1, ok: false, how: 'pick' as const, pace: 'normal' as const }] } };
  const L = (grade: Step | undefined, o: Partial<Learn> = {}): Learn => { const l = emptyLearn(); return { ...l, recent: went, ...o, prefs: { ...l.prefs, ...(grade ? { grade } : {}), ...o.prefs } }; };
  it('停在半路的、这一档还有没听过的接着听；这一档都听完了，没练过练一练，练过再听一遍', () => {
    const at = (o: Partial<Learn>, step: Step = 2) => wayAt(L(step, o), U, step);
    expect([at({}), at({ clips: heard(two) }), at({ clips: heard(two), cards: card }), at({ clips: heard(two.slice(1)) }), at({ clips: { ...heard(two.slice(1)), [two[0]]: { heard: 0, at: 0, passed: 4 } } }), at({ clips: heard(two) }, 3), at({ clips: heard(two), stays: { [U]: { clip: two[0], line: 0, at: 9 } } })]).toEqual(['resume', 'drill', 'again', 'resume', 'drill', 'resume', 'resume']);
    // 没有练一练的事（1.3）；没有 2 档的事看退到的那一档；随便听听的总是接着听
    expect([wayAt(L(2, { clips: heard(stepClips('1.3', 2)) }), '1.3', 2), wayAt(L(2, { clips: heard(stepClips(LOW, 2)) }), LOW, 2) === 'resume', wayAt(L(2), `s${S}`, 2)]).toEqual(['again', false, 'resume']);
  });
  it('一处都没去过是 null；平常照拨着的那一档，停在哪接哪', () => {
    expect(resumeAt(emptyLearn(), null)).toBeNull(); expect(resumeAt(L(2, { clips: heard([two[0]]), stays: { [U]: { clip: two[1], line: 3, at: 9 } } }), 2)).toEqual({ k: U, way: 'resume', step: 2, clip: two[1] }); expect(resumeAt(L(2, { clips: heard(two) }), 2)).toEqual({ k: U, way: 'drill', step: 2 });
    expect(resumeAt(L(undefined, { clips: heard(three), prefs: { ...emptyLearn().prefs, level: 'hard' } }), null)).toMatchObject({ way: 'drill', step: 3 });
  });
  it('旧版升上来，没定过档：听到一半的不管是几档，首页还是接着它；放哪一档是那一段的', () => {
    for (const [level, key] of [['easy', U], ['hard', `${U}+`], ['long', `${U}+`]] as const) for (const clip of pileOf(U, level)) for (const was of [level, null]) {
      const l = L(undefined, { stays: { [key]: { clip, line: 2, at: 9 } }, clips: { [clip]: half(2, 9) }, prefs: { ...emptyLearn().prefs, level } }), x = resumeAt(l, was)!; expect(x, `${level} ${clip}`).toEqual({ k: U, way: 'resume', step: gradeOf(clip), clip }); expect([stayOf(l, U, x.step)?.line, queueOf(on(U, x.step)).includes(clip)]).toEqual([2, true]);
    }
    const [m] = queueOf({ by: 'mix', scene: S, level: 'easy' }).filter((x) => gradeOf(x) === 3); expect(resumeAt(L(undefined, { recent: [{ scene: S, unit: null }], stays: { [`s${S}`]: { clip: m, line: 2, at: 9 } } }), 'easy')).toEqual({ k: `s${S}`, way: 'resume', step: 3, clip: m });
  });
  it('拨着 2，从单子上点了一段 3 的，听到一半走了：接着它。停下以后自己拨过的、停在开头的、后来又听完了的，照拨着的那一档', () => {
    const at = (was: Step | null, line = 4, clips: Learn['clips'] = {}) => { const x = resumeAt(L(2, { stays: { [`${U}+`]: { clip: three[1], line, at: 9 } }, clips }), was)!; return [x.step, x.clip]; };
    expect([at(2), at(null), at(3), at(2, 0)]).toEqual([[3, three[1]], [3, three[1]], [2, undefined], [2, undefined]]);
    // 旧版留在另一个键上的，这一版听完了也还在那儿：不能又请他接着听
    const odd = three.find((x) => levelOf(x) === 'easy')!; expect(resumeAt(L(2, { stays: { [U]: { clip: odd, line: 4, at: 9 } }, clips: heard(three, 12) }), 2)).toMatchObject({ step: 2, way: 'resume' });
    expect([isStray(U, three[0], 2, 2), isStray(U, two[0], 2, 2), isStray(LOW, stepClips(LOW, 2)[0], 2, 2), isStray(U, three[0], 2, 'easy'), isStray(U, undefined, 2, 2)]).toEqual([true, false, false, true, false]);
  });
});

/* ---------- 跟档没关系的，和老的三堆 ---------- */

const unit = (u: string, level: Pile = 'easy') => queueOf({ by: 'unit', unit: u, level }), LEVELS = ['easy', 'hard', 'long'] as const;
/** 照老的三堆测的【页面换完就删】，里面跟堆没关系的几条留下、换成档 */
describe('接下来放哪几段', () => {
  it('一件事分三堆：容易的、稍难的、长的。稍难里没有长的，进阶里只有长的；合起来一段不漏', () => {
    for (const u of Object.values(UNITS)) if (u.clips.length) {
      const has = pilesFor(u.id); expect(has.flatMap((l) => pileOf(u.id, l))).toEqual(allOf(u.id)); expect(has, u.id).toEqual(allOf(u.id).some(isLong) ? ['easy', 'hard', 'long'] : ['easy', 'hard']);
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
    for (const { no } of SCENES) { const longs = LONGS.filter((l) => l.scene === no).map((l) => l.id), at = (level: Pile) => queueOf({ by: 'mix', scene: no, level }); expect([...at('long')].sort(), `${no}`).toEqual([...(longs.length ? longs : at('hard'))].sort()); expect(at('long').length, `${no}`).toBeGreaterThan(0); }
  });
  it('只有一档、两档的事（现在没有，内容改了会有）：拨在哪都放它有的，不空、不崩', () => {
    const clips = UNITS['1.2'].clips, add = (id: string, lv: ((n: number) => boolean) | null) => { UNITS[id] = { ...UNITS['1.2'], id, scene: 99, clips: lv ? clips.filter((c) => lv(c.lv)).map((c) => ({ ...c, id: c.id.replace('1.2', id) })) : [] }; }, long = { ...LONGS[0], id: '99.L1', scene: 99, units: ['99.3', '99.4'] };
    add('99.1', (n) => n < 3); add('99.2', (n) => n > 2); add('99.3', null); add('99.4', (n) => n < 3); add('99.5', null); SCENES.push({ ...SCENES[0], no: 99, units: ['99.1', '99.2', '99.3', '99.4', '99.5'] }); LONGS.push(long);
    try {
      expect(['99.1', '99.2', '99.3', '99.4', '99.5'].map((u) => [pilesFor(u).join(), LEVELS.map((l) => levelIn(u, l)).join()])).toEqual([['easy', 'easy,easy,easy'], ['hard', 'hard,hard,hard'], ['long', 'long,long,long'], ['easy,long', 'easy,easy,long'], ['', ',,']]);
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
    const mix = { by: 'mix', scene: 1, level: 'hard' } as const, x = switched(mix, queueOf(mix), 3, 'long', () => false)!; expect([x.src, isLong(x.ids[x.to])]).toEqual([{ by: 'mix', scene: 1, level: 'long' }, true]);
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
    expect([stayKey({ ...src, level: 'easy' }, ['1.1-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'easy' }, ['1.4-01'], 0), stayKey({ by: 'mix', scene: 1, level: 'hard' }, [pileOf('1.4', 'hard')[0]], 0), stayKey({ by: 'made' }, ['hands/q%3A1.1-Q1'], 0)]).toEqual(['1.1', 's1', 's1+', null]);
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
