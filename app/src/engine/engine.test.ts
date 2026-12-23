import { beforeEach, describe, expect, it } from 'vitest';
import { SCENES, UNITS, UNIT_ORDER } from '../content';
import type { Clip, Feel, Learn, Level, Session, Step, StepResult, Unit, UnitState, UnitType, Use } from '../types';
import { applyFree, applyResult, bankProgress, canSpeak, dueCount, dueElsewhere, easedTo, listenLevel, nextStep, pinLevel, preview, progress, ranOut, speakLevel, startSession, suggest, summary, where } from './index';

const DAY = 86400000, T0 = new Date(2026, 5, 1, 9).getTime();
const empty = (): Learn => ({ v: 14, unit: null, recent: [], units: {}, clips: {}, asks: {}, tests: {}, bank: {}, saved: [], prefs: { kana: true, zh: { lost: true, check: false, list: true }, speed: 1, noise: true } });

/* ---------- 造内容 ---------- */
type C = Level | [Level, Use];
interface Opt { type?: UnitType; clips?: C[]; asks?: Level[][]; tests?: Level[]; bank?: Level[] }
function make(id: string, o: Opt = {}): Unit {
  const { type = '应答', clips = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4], asks = [[1, 1, 2, 3], [1, 1, 2, 3], [1, 1, 2], [1, 1, 2], [1, 2]], tests = [1, 1, 2, 2, 3, 3], bank = [] } = o;
  const p = (s: string) => ({ ja: s, zh: s, kana: s, recording: s });
  const unit: Unit = {
    id, name: id, type, canDo: '', say: [], keywords: [],
    clips: clips.map((c, i): Clip => {
      const [lv, use] = Array.isArray(c) ? c : [c, 'main' as const];
      return { id: `${id}-${String(i + 1).padStart(2, '0')}`, title: 't', use, scene: '', note: null, lines: [], track: { path: '', starts: [] }, lv, pace: 0, noise: 0, point: `说明${i + 1}` };
    }),
    asks: asks.map((v, i) => ({ id: `${id}-Q${i + 1}`, intent: `问题${i + 1}`, replies: [], variants: v.map((lv, k) => ({ ...p(`${i}/${k}`), lv, reply: null })) })),
    tests: tests.map((lv, i) => ({ id: `${id}-T${i + 1}`, context: null, listen: p('l'), correct: p('c'), wrong: [], why: '', lv })),
    bank: bank.map((lv, i) => ({ id: `${id}-${String(i + 1).padStart(3, '0')}`, mode: '听', group: `组${lv}`, audio: '', read: '', show: '', ok: '', ng: [], zh: '', why: '', lv })),
  };
  UNITS[id] = { id, scene: 99, name: id, type, canDo: '', art: '', clips: unit.clips.map(({ id, title, lv, use }) => ({ id, title, lv, use })), asks: asks.length, tests: tests.length, bank: bank.length };
  return unit;
}
const st = (listen: Level, o: Partial<UnitState> = {}): UnitState => ({ listen, listens: 5, streak: 0, at: T0, placed: true, ...o });
/** 再过 n 天的早上 4 点 */
const dawn = (now: number, n: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 4 ? 1 : 0) + n, 4).getTime(); };

/* ---------- 走一组 ---------- */
type Listen = Extract<Step, { kind: 'listen' }>;
const reply = (s: Step, o: { feel?: Feel; aided?: boolean; spoke?: 0 | 1 | 2; skip?: boolean; ok?: boolean } = {}): StepResult => {
  const ok = o.ok ?? true;
  switch (s.kind) {
    case 'listen': return { kind: 'listen', clip: s.clip, feel: o.feel ?? 2, aided: !!o.aided, ...(s.slow ? { slow: true } : {}) };
    case 'speak': return { kind: 'speak', clip: s.clip, spoke: o.spoke ?? 2, said: o.spoke === 0 ? [] : [1], total: 1, ...(o.skip ? { skipped: true } : {}) };
    case 'quick': return { kind: 'quick', answers: s.items.map((x) => ({ ...x, ok, ms: 1000 })) };
    case 'check': return { kind: 'check', answers: s.tests.map((test) => ({ test, lv: 1 as Level, ok })) };
    case 'bank': return { kind: 'bank', answers: s.items.map((item) => ({ item, ok, ms: 1000 })) };
  }
};
/** 走完一组。how 决定每一步怎么答 */
function run(learn: Learn, unit: Unit, now: number, how: (s: Step, nth: number) => Parameters<typeof reply>[1] = () => ({})) {
  let session: Session = startSession(learn, unit.id, now), heard = 0;
  for (let i = 0; i < 40; i++) {
    const step = nextStep(learn, session, unit, now);
    if (!step) return { learn, session, steps: session.done.map((d) => d.step) };
    expect(nextStep(learn, session, unit, now)).toEqual(step);
    ({ learn, session } = applyResult(learn, session, step, reply(step, how(step, step.kind === 'listen' ? heard++ : heard)), unit, now += 60000));
  }
  throw new Error('一组走不完');
}
const listensOf = (steps: Step[]) => steps.filter((s): s is Listen => s.kind === 'listen');
const hear = (l: Learn, u: Unit, n: number, feel: Feel, aided = false, now = T0) => applyFree(l, u.id, { kind: 'listen', clip: u.clips[n - 1].id, feel, aided }, u, now);

let U: Unit;
beforeEach(() => { U = make('90.1'); });

describe('1 实际有的档', () => {
  it('缺的档直接跳过，exam 不参加', () => {
    const u = make('90.2', { clips: [2, 2, 2, 4, 4, [1, 'exam'], [3, 'exam']] });
    expect(listenLevel(empty(), u.id)).toBe(2);
    expect(progress(empty(), UNITS[u.id])).toMatchObject({ have: [2, 4], total: 5 });
    const { steps, learn } = run(empty(), u, T0);
    expect(listensOf(steps).map((s) => s.lv)).toEqual([2, 2, 4]);
    expect(learn.units[u.id].listen).toBe(4);
  });
});

describe('2 从哪里开始', () => {
  it('没练过别处从最低开始；练过的取最近 5 节的中位数减一，最高到常见', () => {
    const l = empty();
    expect(listenLevel(l, U.id)).toBe(1);
    ([4, 4, 3, 3, 2, 1, 1] as Level[]).forEach((lv, i) => { l.units[`80.${i}`] = st(lv, { at: T0 - i }); });
    expect(listenLevel(l, U.id)).toBe(2); // 4 4 3 3 2 → 3，减一
    l.units['80.9'] = st(4, { listens: 0, at: T0 + 1 }); // 没真正听过的不算
    expect(listenLevel(l, U.id)).toBe(2);
    for (const k of Object.keys(l.units)) l.units[k].listen = 4;
    expect(listenLevel(l, U.id)).toBe(2);
    const high = make('90.3', { clips: [3, 3, 4] });
    expect(listenLevel(l, high.id)).toBe(3);
  });
  it('基础到常见只要一段，到进阶要连着两段，到实战在进阶里再连着两段', () => {
    const { steps, learn } = run(empty(), U, T0);
    expect(listensOf(steps).map((s) => s.lv)).toEqual([1, 2, 3]);
    expect(learn.units[U.id]).toMatchObject({ listen: 3, listens: 3, streak: 1 });
    expect(listensOf(run(learn, U, T0 + 3600000).steps).map((s) => s.lv)).toEqual([3, 4, 4]);
    // 最低就是常见的小节：不能一段就上进阶
    const mid = make('90.13', { clips: [2, 2, 2, 3, 3, 4] });
    expect(listensOf(run(empty(), mid, T0).steps).map((s) => s.lv)).toEqual([2, 2, 3]);
  });
  it('第一次不是全懂了，就不再一段一跳', () => {
    const { steps, learn } = run(empty(), U, T0, (_, n) => ({ feel: n === 1 ? 1 : 2 }));
    expect(listensOf(steps).map((s) => s.lv)).toEqual([1, 2, 2]);
    expect(learn.units[U.id]).toMatchObject({ listen: 2, streak: 1 });
  });
  it('看着原文听的不往上走', () => {
    const { steps, learn } = run(empty(), U, T0, () => ({ aided: true }));
    expect(listensOf(steps).map((s) => s.lv)).toEqual([1, 1, 1]);
    expect(learn.units[U.id].listen).toBe(1);
  });
});

describe('3 往上走、往下走', () => {
  const at2 = () => ({ ...empty(), units: { [U.id]: st(2) } });
  it('不同的两段都全懂才往上', () => {
    let l = hear(at2(), U, 4, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 1 });
    l = hear(l, U, 4, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 1 });
    l = hear(l, U, 5, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 3, streak: 0 });
  });
  it('大概懂清零；看原文的、比当前容易的都不算', () => {
    let l = hear(hear(at2(), U, 4, 2), U, 5, 1);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 0 });
    l = hear(hear(hear(at2(), U, 4, 2), U, 5, 2, true), U, 1, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 1 });
    expect(l.clips['90.1-05'].aided).toBe(true);
  });
  it('反复听以前就懂的，不会越走越高', () => {
    let l = hear(hear(at2(), U, 4, 2), U, 5, 1);
    for (const n of [4, 4, 4]) l = hear(l, U, n, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 0 });
  });
  it('没听懂：下一段先换容易的，连着两段才真的降', () => {
    const l0 = { ...empty(), units: { [U.id]: st(3) } };
    const { steps, learn } = run(l0, U, T0, () => ({ feel: 0 }));
    expect(listensOf(steps).map((s) => s.lv)).toEqual([3, 2, 1, 1]); // 最后一段也放慢再听一遍
    expect(learn.units[U.id]).toMatchObject({ listen: 1, streak: -3 });
    expect(hear(l0, U, 7, 0).units[U.id]).toMatchObject({ listen: 3, streak: -1 });
    const back = run(l0, U, T0, (_, n) => ({ feel: n === 0 ? 0 : 2 }));
    expect(listensOf(back.steps).map((s) => s.lv)).toEqual([3, 2, 3]);
  });
  it('换了段容易的听懂了，回到这一档又没听懂，也降', () => {
    const { steps, learn } = run({ ...empty(), units: { [U.id]: st(3) } }, U, T0, (_, n) => ({ feel: n === 1 ? 2 : 0 }));
    expect(listensOf(steps).map((s) => s.lv)).toEqual([3, 2, 3, 3]);
    expect(learn.units[U.id]).toMatchObject({ listen: 2, streak: -1 });
    expect(hear(learn, U, 6, 1).units[U.id].listen).toBe(2);
  });
  it('换了容易的还只是大概懂，就先留在那里', () => {
    const { steps, learn } = run({ ...empty(), units: { [U.id]: st(3) } }, U, T0, (_, n) => ({ feel: n === 0 ? 0 : 1 }));
    expect(listensOf(steps).map((s) => s.lv)).toEqual([3, 2, 2]);
    expect(learn.units[U.id].listen).toBe(3);
  });
  it('没有更容易的了：同一段放慢再听，再换一段也放慢，绝不给更难的', () => {
    const { steps, learn } = run(empty(), U, T0, () => ({ feel: 0 }));
    expect(listensOf(steps).map((s) => [s.clip.slice(-2), !!s.slow])).toEqual([['01', false], ['01', true], ['02', true], ['03', true]]);
    expect(learn.units[U.id].listen).toBe(1);
    const one = make('90.4', { clips: [1, 2, 2, 2, 3] });
    const r = run(empty(), one, T0, () => ({ feel: 0 }));
    expect(listensOf(r.steps).map((s) => s.lv)).toEqual([1, 1]);
    expect(r.steps.map((s) => s.kind)).toEqual(['listen', 'listen', 'quick', 'check']);
  });
  it('第二段没听懂：先放慢再听，再快答', () => {
    const { steps } = run(empty(), make('90.18', { clips: [2, 2, 2, 3] }), T0, (_, n) => ({ feel: n === 1 ? 0 : 1 }));
    expect(steps.map((s) => (s.kind === 'listen' && s.slow ? '放慢' : s.kind))).toEqual(['listen', 'listen', '放慢', 'quick', 'listen', 'check']);
  });
  it('放慢才听懂的：可以开口，但不算往上走；下一段回到平常的速度', () => {
    const { steps, learn } = run(empty(), U, T0, (_, n) => ({ feel: n === 0 ? 0 : 2 }));
    expect(steps.map((s) => s.kind)).toEqual(['listen', 'listen', 'speak', 'listen', 'speak', 'quick', 'listen', 'speak', 'check']);
    expect(listensOf(steps)[2]).toMatchObject({ clip: '90.1-02', why: '放慢听懂了，这段用平常的速度' });
    expect(learn.clips['90.1-01']).toMatchObject({ feel: 2, slow: true });
    expect(learn.units[U.id].listen).toBe(2);
  });
});

describe('说到做到', () => {
  it('放慢以后（听懂了或大概懂）：下一段平常的速度、不更难；没有别的就听旧的', () => {
    const u = make('90.19', { clips: [1, 2, 2, 3] });
    for (const f of [1, 2] as Feel[]) {
      const { steps } = run(empty(), u, T0, (_, n) => ({ feel: n === 0 ? 0 : f }));
      expect(listensOf(steps).map((s) => [s.lv, !!s.slow])).toEqual([[1, false], [1, true]]);
    }
    const why = listensOf(run(empty(), U, T0, (_, n) => ({ feel: n === 0 ? 0 : 1 })).steps)[2];
    expect(why).toMatchObject({ lv: 1, why: '放慢也是大概懂，再听一段差不多的' });
  });
  it('放慢再听的那遍不另算一次；欠两段的，第一段听懂了接着还第二段', () => {
    const a = run(empty(), U, T0, () => ({ feel: 0 }));
    expect(a.learn.clips['90.1-01'].heard).toBe(1);
    const b = listensOf(run(a.learn, U, T0 + DAY).steps);
    expect(b.slice(0, 2).map((s) => s.clip)).toEqual(['90.1-03', '90.1-02']);
  });
  it('到期的积多了，一组说 3 段、少听一段；上次为什么没说出来，照实写', () => {
    const l = empty();
    for (const n of [1, 2, 3, 4, 5]) l.clips[`90.1-0${n}`] = { heard: 1, feel: 2, at: 0, spoke: 1, step: 0, spokeAt: 0, due: T0 - n, ...(n === 5 ? { cued: true } : {}) };
    const { steps } = run(l, U, T0);
    expect(steps.filter((s) => s.kind === 'speak' && s.from === 'review').map((s) => s.why)).toEqual(['上次是看着中文说的，这次不看', '上次没全说出来，再试一次', '上次没全说出来，再试一次']);
    expect(listensOf(steps)).toHaveLength(2);
  });
});

describe('昨天没听懂的', () => {
  const NIGHT = T0 + DAY;
  const first = (l: Learn, now: number) => nextStep(l, startSession(l, U.id, now), U, now)!;
  it('隔一夜，第一段就是它；同一天不催；看了原文、放慢了才懂的也算', () => {
    const l = hear(hear({ ...empty(), units: { [U.id]: st(2) } }, U, 4, 0), U, 5, 1, false, T0 + 1000);
    expect(first(l, T0 + 3600000)).not.toMatchObject({ clip: '90.1-05' });
    expect(first(l, NIGHT)).toMatchObject({ clip: '90.1-05', why: '昨天大概懂，再听一遍' });
    const m = hear({ ...empty(), units: { [U.id]: st(2) } }, U, 4, 2, true);
    expect(first(m, NIGHT)).toMatchObject({ clip: '90.1-04', why: '昨天看了原文才懂，再听一遍' });
    expect(preview(m, UNITS[U.id], NIGHT)).toBe('先听上次没全懂的，再听新的');
  });
  it('比现在这一档难的不催；听了四次还不懂的，隔四天', () => {
    expect(first(hear({ ...empty(), units: { [U.id]: st(2) } }, U, 7, 0), NIGHT)).not.toMatchObject({ clip: '90.1-07' });
    let l: Learn = { ...empty(), units: { [U.id]: st(2) } };
    for (let i = 0; i < 4; i++) l = hear(l, U, 4, 1);
    expect(first(l, NIGHT)).not.toMatchObject({ clip: '90.1-04' });
    expect(first(l, T0 + 4 * DAY)).toMatchObject({ clip: '90.1-04' });
  });
  it('后来自己听懂了，记下日期；当天听懂、看了原文、放慢的不算', () => {
    const l = hear(empty(), U, 1, 0);
    expect(l.clips['90.1-01'].stuck).toBe(T0);
    expect(hear(l, U, 1, 2, false, T0 + 60000).clips['90.1-01'].won).toBeUndefined();
    expect(hear(l, U, 1, 2, true, NIGHT).clips['90.1-01'].won).toBeUndefined();
    const w = hear(l, U, 1, 2, false, NIGHT);
    expect(w.clips['90.1-01']).toMatchObject({ won: NIGHT, stuck: T0 });
    expect(hear(w, U, 1, 2, false, NIGHT + DAY).clips['90.1-01'].won).toBe(NIGHT);
  });
});

describe('4 自测错得多，先不往上', () => {
  const wrong = (l: Learn, ids: number[], ok: boolean, now: number) => applyFree(l, U.id, { kind: 'check', answers: ids.map((i) => ({ test: `${U.id}-T${i}`, lv: 1, ok })) }, U, now);
  it('对的不到一半就停在原处，核对过了再走', () => {
    let l: Learn = { ...empty(), units: { [U.id]: st(2) } };
    l = wrong(l, [1, 2, 3], false, T0);
    expect(l.units[U.id].listen).toBe(1); // 先退了一档
    l.units[U.id].listen = 2;
    l = hear(hear(l, U, 4, 2), U, 5, 2);
    expect(l.units[U.id]).toMatchObject({ listen: 2, streak: 1 });
    l = wrong(l, [1, 2], true, T0 + 1);
    expect(hear(l, U, 6, 2).units[U.id].listen).toBe(3);
  });
  it('只做过 1 题、或错的是更难的题，不拦', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(2) } };
    expect(hear(hear(wrong(l, [1], false, T0), U, 4, 2), U, 5, 2).units[U.id].listen).toBe(3);
    expect(hear(hear(wrong(l, [5, 6], false, T0), U, 4, 2), U, 5, 2).units[U.id].listen).toBe(3);
  });
});

describe('5 听哪一段', () => {
  const pick = (l: Learn, u: Unit) => { const s = nextStep(l, startSession(l, u.id, T0), u, T0); return s?.kind === 'listen' ? s.clip.split('-')[1] : s?.kind; };
  it('没听过的 main → extra → 没全懂里最久的 → 更难的 → 最久的', () => {
    const u = make('90.5', { clips: [[1, 'extra'], 1, 1, 2] });
    const l: Learn = { ...empty(), units: { [u.id]: st(1) } };
    const set = (n: number, feel: Feel, at: number) => { l.clips[`${u.id}-0${n}`] = { heard: 1, feel, at }; };
    expect(pick(l, u)).toBe('02');
    set(2, 1, T0 - 5000); expect(pick(l, u)).toBe('03');
    set(3, 1, T0 - 7000); expect(pick(l, u)).toBe('01');
    set(1, 2, T0 - 9000); expect(pick(l, u)).toBe('03');
    set(2, 2, T0 - 5000); set(3, 2, T0 - 7000); expect(pick(l, u)).toBe('04');
    set(4, 2, T0 - 1000); expect(pick(l, u)).toBe('01');
  });
  it('难的都听过了：听没听过的容易段落，不在最高档里打转', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(4) } };
    for (const n of [10, 11]) l.clips[U.clips[n - 1].id] = { heard: 1, feel: 2, at: T0 - DAY };
    const { steps } = run(l, U, T0);
    expect(listensOf(steps).map((s) => s.lv)).toEqual([3, 3, 3]);
    expect(listensOf(steps)[0].why).toBe('难的都听过了，这段容易但没听过');
  });
  it('大概懂、这一档又没有别的：先听容易的；连容易的也没有，才给难的，照实说', () => {
    const u = make('90.14', { clips: [1, 2, 3] }), l: Learn = { ...empty(), units: { [u.id]: st(2) } };
    expect(listensOf(run(l, u, T0, () => ({ feel: 1 })).steps).slice(0, 2).map((s) => [s.lv, s.why])).toEqual([[2, '接着上次，听一段新的'], [1, '上一段大概懂，先听一段容易的']]);
    const v = make('90.15', { clips: [1, 2, 2] });
    expect(listensOf(run(empty(), v, T0, () => ({ feel: 1 })).steps)[1]).toMatchObject({ lv: 2, why: '这一档都听过了，这段难一点' });
  });
  it('到期该说的，不当旧段落整段重放', () => {
    const u = make('90.16', { clips: [1, 1, 1, 1, 1] }), l: Learn = { ...empty(), units: { [u.id]: st(1) } };
    u.clips.forEach((c, i) => { l.clips[c.id] = { heard: 1, feel: 2, at: T0 - 9 * DAY + i, spoke: 2, step: 1, spokeAt: T0 - 5 * DAY, due: i < 4 ? T0 - 9 + i : T0 + DAY }; });
    expect(listensOf(run(l, u, T0).steps)[0].clip).toBe('90.16-05');
  });
  it('一组里不重复', () => {
    const u = make('90.6', { clips: [1, 2, 3] });
    let l = empty();
    for (let d = 0; d < 6; d++) {
      const r = run(l, u, T0 + d * DAY, (_, n) => ({ feel: (n % 3) as Feel }));
      const ids = r.steps.flatMap((s) => ((s.kind === 'listen' && !s.slow) || (s.kind === 'speak' && s.from === 'review') ? [s.clip] : []));
      expect(new Set(ids).size).toBe(ids.length);
      l = r.learn;
    }
  });
});

describe('6 一组的节奏', () => {
  const kinds = (s: Step[]) => s.map((x) => (x.kind === 'speak' ? x.from : x.kind)).join(' ');
  it('应答类：听懂就说，第 2 段后快答，最后自测', () => {
    const { steps } = run(empty(), U, T0);
    expect(kinds(steps)).toBe('listen fresh listen fresh quick listen fresh check');
    expect(kinds(run(empty(), U, T0, () => ({ feel: 1 })).steps)).toBe('listen listen quick listen check');
  });
  it('到期的先说，最多 2 段；别的小节的不混进来，首页另外列', () => {
    const v = make('90.7');
    const l = empty();
    const clip = (id: string, due: number) => { l.clips[id] = { heard: 1, feel: 2, at: T0 - 3 * DAY, spoke: 2, step: 1, spokeAt: T0 - 2 * DAY, due }; };
    clip(`${v.id}-03`, T0 - 2); clip(`${U.id}-01`, T0 - 3); clip(`${U.id}-04`, T0 - 1); clip(`${U.id}-05`, T0 - 1); clip(`${v.id}-02`, T0 + DAY);
    expect(dueElsewhere(l, U.id, T0).map((x) => [x.head.id, x.n])).toEqual([[v.id, 1]]);
    const { steps } = run(l, U, T0);
    expect(steps.slice(0, 3).map((s) => ('clip' in s ? [s.unit, s.clip, s.kind] : s.kind))).toEqual([[U.id, '90.1-01', 'speak'], [U.id, '90.1-04', 'speak'], [U.id, '90.1-02', 'listen']]);
    expect(steps.at(-1)).toMatchObject({ kind: 'check', tests: { length: 2 } });
  });
  it('已经说得出、还没到期的，听懂了不再问', () => {
    const l = { ...empty(), units: { [U.id]: st(1) } };
    l.clips['90.1-01'] = { heard: 1, feel: 1, at: 0, spoke: 2, step: 1, spokeAt: T0 - DAY, due: T0 + DAY };
    for (const n of [2, 3]) l.clips[`90.1-0${n}`] = { heard: 1, feel: 2, at: 0 };
    const { steps } = run(l, U, T0);
    expect(kinds(steps.slice(0, 2))).toBe('listen listen');
  });
  it('只听类：4 段、3 题，没有开口和快答', () => {
    const u = make('90.8', { type: '只听', asks: [] });
    const { steps } = run(empty(), u, T0);
    expect(kinds(steps)).toBe('listen listen listen listen check');
    expect(steps.at(-1)).toMatchObject({ tests: { length: 3 } });
  });
  it('问法太少就跳过快答', () => {
    expect(kinds(run(empty(), make('90.9', { type: '短句', asks: [[1, 2]] }), T0, () => ({ feel: 1 })).steps)).toBe('listen listen listen check');
    const few = run(empty(), make('90.9', { type: '短句', asks: [[1, 1, 1]] }), T0).steps.find((s) => s.kind === 'quick');
    expect(few).toMatchObject({ items: { length: 3 } });
  });
  it('题库：10 题一组，两组；既有对话又有题库的先题库再听 2 段', () => {
    const b = make('91.1', { type: '题库', clips: [], asks: [], tests: [], bank: [...Array(12).fill(2), ...Array(12).fill(1)] });
    const { steps, learn } = run(empty(), b, T0, (s) => ({ ok: s.kind !== 'bank' || s.items.includes('91.1-013') }));
    expect(kinds(steps)).toBe('bank bank');
    const ids = steps.flatMap((s) => (s.kind === 'bank' ? s.items : []));
    expect(ids.slice(0, 13)).toEqual([13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1].map((n) => `91.1-${String(n).padStart(3, '0')}`));
    expect(new Set(ids).size).toBe(20);
    // 只剩做对的：只出一批，慢的在前
    const l = structuredClone(learn);
    b.bank.forEach((x, i) => { l.bank[x.id] = { right: 1, wrong: 0, last: true, ms: i === 7 ? 9000 : 1000 + i, at: 0 }; });
    const again = run(l, b, T0 + DAY).steps;
    expect(kinds(again)).toBe('bank');
    expect(again[0]).toMatchObject({ items: expect.arrayContaining(['91.1-008', '91.1-024']) });
    const mix = make('91.2', { type: '题库', asks: [], bank: Array(30).fill(1) });
    expect(kinds(run(empty(), mix, T0).steps)).toBe('bank listen listen check');
  });
  it('自测先出没做过的、离当前近的，再出上次错的；比当前高两档的不出', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(2) } };
    l.tests[`${U.id}-T3`] = { first: false, last: false, at: 5 };
    l.tests[`${U.id}-T4`] = { first: true, last: true, at: 0 };
    const check = (x: Learn) => { const s = run(x, U, T0, () => ({ feel: 1 })).steps.at(-1)!; return s.kind === 'check' ? s.tests.map((t) => t.split('-')[1]) : []; };
    expect(check(l)).toEqual(['T1', 'T2', 'T3']); // 一段都没听懂，不往上够
    for (const n of [1, 2, 5, 6]) l.tests[`${U.id}-T${n}`] = { first: true, last: true, at: n };
    expect(check(l)).toEqual(['T3', 'T4', 'T1']);
    expect(check({ ...empty(), units: { [U.id]: st(1) } })).toEqual(['T1', 'T2']);
    const hard = make('90.17', { tests: [3, 3, 4] });
    expect(run(empty(), hard, T0, () => ({ feel: 1 })).steps.at(-1)!.kind).toBe('listen');
  });
  it('跳过开口不算失败，也不进复习', () => {
    const { learn } = run(empty(), U, T0, () => ({ skip: true }));
    expect(learn.clips['90.1-01']).toMatchObject({ feel: 2 });
    expect(learn.clips['90.1-01'].spoke).toBeUndefined();
    expect(dueCount(learn, T0 + 99 * DAY)).toBe(0);
    // 到期的跳过：放到明天，成绩不动
    const l = empty(); l.clips['90.1-01'] = { heard: 1, feel: 2, at: 0, spoke: 2, step: 2, spokeAt: 0, due: T0 };
    const s0 = startSession(l, U.id, T0), step = nextStep(l, s0, U, T0)!;
    const r = applyResult(l, s0, step, reply(step, { skip: true }), U, T0);
    expect(r.learn.clips['90.1-01']).toMatchObject({ step: 2, spoke: 2, due: dawn(T0, 1) });
  });
});

describe('7 问法快答', () => {
  const ans = (l: Learn, variant: number, lv: Level, ok: boolean) => applyFree(l, U.id, { kind: 'quick', answers: [{ ask: `${U.id}-Q1`, variant, lv, ok, ms: 1 }] }, U, T0);
  const lvl = (l: Learn) => l.asks[`${U.id}-Q1`].lv;
  it('不同说法连着对 2 次往上，连着错 2 次往下', () => {
    let l = ans(ans(empty(), 0, 1, true), 0, 1, true);
    expect(lvl(l)).toBe(1);
    l = ans(l, 1, 1, true); expect(lvl(l)).toBe(2);
    l = ans(l, 2, 2, false); expect(lvl(l)).toBe(2);
    l = ans(l, 2, 2, false); expect(lvl(l)).toBe(1);
    // 夹进来的难一档的错了，不算退步
    expect(ans(ans(empty(), 2, 2, false), 2, 2, false).asks[`${U.id}-Q1`]).toMatchObject({ lv: 1, streak: 0, wrong: 2 });
  });
  it('没有额外记录的旧数据也能用', () => {
    const l = empty(); l.asks[`${U.id}-Q1`] = { lv: 1, right: 1, wrong: 0, streak: 1, at: 1 };
    expect(lvl(ans(l, 0, 1, true))).toBe(2);
    expect(run(l, U, T0).steps.some((s) => s.kind === 'quick')).toBe(true);
  });
  it('5 句、覆盖 5 个问题、只夹 1 句难的、不重复，下次换没出现过的说法', () => {
    const q = (l: Learn) => { const r = run(l, U, T0); const s = r.steps.find((x) => x.kind === 'quick')!; return { ...r, items: s.kind === 'quick' ? s.items : [] }; };
    const a = q(empty());
    expect(a.items).toHaveLength(5);
    expect(new Set(a.items.map((x) => x.ask)).size).toBe(5);
    expect(a.items.filter((x) => x.lv > 1)).toHaveLength(1);
    const b = q(a.learn), key = (x: { ask: string; variant: number }) => `${x.ask}/${x.variant}`;
    expect(new Set([...a.items, ...b.items].map(key)).size).toBe(10);
  });
  it('只有 2 个问题时可以重复问，但说法不重复', () => {
    const u = make('90.10', { asks: [[1, 1, 1, 2], [1, 1, 2]] });
    const s = run(empty(), u, T0).steps.find((x) => x.kind === 'quick')!;
    const items = s.kind === 'quick' ? s.items : [];
    expect(items).toHaveLength(5);
    expect(new Set(items.map((x) => `${x.ask}/${x.variant}`)).size).toBe(5);
  });
});

describe('8 开口以后隔多久再来', () => {
  const say = (l: Learn, spoke: 0 | 1 | 2, now: number, from: 'review' | 'fresh' = 'review') => {
    const step: Step = { kind: 'speak', unit: U.id, clip: '90.1-01', from, why: '' };
    return applyResult(l, startSession(l, U.id, now), step, { kind: 'speak', clip: '90.1-01', spoke, said: [] }, U, now).learn;
  };
  it('2、5、12、30、30 天；看了提示或说不出是 1 天', () => {
    let l = hear(empty(), U, 1, 2), now = T0;
    for (const [i, gap] of [2, 5, 12, 30, 30].entries()) {
      l = say(l, 2, now);
      expect(l.clips['90.1-01']).toMatchObject({ step: i + 1, due: dawn(now, gap) });
      now = dawn(now, gap);
      expect(dueCount(l, now - 1)).toBe(0);
      expect(dueCount(l, now, U.id)).toBe(1);
    }
    l = say(l, 1, now); expect(l.clips['90.1-01']).toMatchObject({ step: 5, due: dawn(now, 1) });
    l = say(l, 0, now); expect(l.clips['90.1-01']).toMatchObject({ step: 4, due: dawn(now, 1) });
  });
  it('没听懂过的不进复习；同一天反复说只算一次', () => {
    const l = say(hear(empty(), U, 1, 1), 2, T0);
    expect(l.clips['90.1-01'].due).toBeUndefined();
    const m = say(hear(empty(), U, 1, 2), 2, T0);
    expect(say(m, 2, T0 + 60000).clips['90.1-01']).toMatchObject({ step: 1, due: dawn(T0, 2) });
  });
  it('刚听完就说，最多算看了提示；以前自己说出来过的，不受影响', () => {
    const l = say(hear(empty(), U, 1, 2), 2, T0, 'fresh');
    expect(l.clips['90.1-01']).toMatchObject({ spoke: 1, step: 0, due: dawn(T0, 1) });
    expect(progress(l, UNITS[U.id]).spoken).toBe(0);
    const m = say(l, 2, T0 + DAY);
    expect(m.clips['90.1-01']).toMatchObject({ spoke: 2, step: 1 });
    expect(say(m, 2, T0 + DAY + 1000, 'fresh').clips['90.1-01']).toEqual(m.clips['90.1-01']);
    expect(progress(m, UNITS[U.id]).spoken).toBe(1);
  });
});

describe('自测核对「全懂了」', () => {
  it('当前档或以下的题错了一半以上就退一档；对一半以上、只错更难的题，不退', () => {
    const at = (lv: Level): Learn => ({ ...empty(), units: { [U.id]: st(lv) } });
    const check = (l: Learn, oks: [number, boolean][]) => listenLevel(applyFree(l, U.id, { kind: 'check', answers: oks.map(([n, ok]) => ({ test: `90.1-T${n}`, lv: U.tests[n - 1].lv, ok })) }, U, T0), U.id);
    expect(check(at(3), [[1, false], [3, false], [5, true]])).toBe(2);
    expect(check(at(3), [[1, true], [3, true], [5, false]])).toBe(3);
    expect(check(at(1), [[1, true], [5, false], [6, false]])).toBe(1);
    expect(check(at(3), [[5, false]])).toBe(3);
  });
});

describe('9 说到第几档', () => {
  it('至少两段说得出的那一档；一段算最低；没有是 0', () => {
    const l = empty(), said = (n: number) => { l.clips[U.clips[n - 1].id] = { heard: 1, feel: 2, at: 0, spoke: 2 }; };
    expect(speakLevel(l, U.id)).toBe(0);
    said(7); expect(speakLevel(l, U.id)).toBe(1);
    said(4); expect(speakLevel(l, U.id)).toBe(2);
    said(8); expect(speakLevel(l, U.id)).toBe(3);
  });
  it('说出来过的，复习时看了提示也不倒回「还没开始」；只开过口、没自己说出来的，不算档', () => {
    const l = empty(); l.clips[U.clips[6].id] = { heard: 1, feel: 2, at: 0, spoke: 1, step: 1 };
    expect(speakLevel(l, U.id)).toBe(1);
    l.clips[U.clips[6].id] = { heard: 1, feel: 2, at: 0, spoke: 0, step: 0 };
    expect([speakLevel(l, U.id), progress(l, UNITS[U.id]).tried]).toEqual([0, true]);
  });
  it('只听、题库没有说', () => {
    const u = make('90.11', { type: '只听' });
    const l = empty(); for (const c of u.clips) l.clips[c.id] = { heard: 1, feel: 2, at: 0, spoke: 2 };
    expect(speakLevel(l, u.id)).toBe(0);
    expect([canSpeak(UNITS[u.id]), canSpeak(UNITS[U.id]), canSpeak({ type: '题库' })]).toEqual([false, true, false]);
  });
});

describe('10 练得差不多了', () => {
  it('对话：听到最高档、听懂 8 段、说得出 5 段，自测和问法也要对得上', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(4) } }, h = UNITS[U.id];
    const got = (n: number, spoke?: 2) => { l.clips[U.clips[n - 1].id] = { heard: 1, feel: 2, at: 0, ...(spoke ? { spoke } : {}) }; };
    for (const n of [10, 11, 7, 8, 9]) got(n, 2);
    for (const n of [4, 5]) got(n);
    for (let i = 1; i <= 4; i++) l.tests[`90.1-T${i}`] = { first: true, last: true, at: 0 };
    for (let i = 1; i <= 4; i++) l.asks[`90.1-Q${i}`] = { lv: 2, right: 2, wrong: 0, streak: 0, at: 0 };
    expect(progress(l, h)).toMatchObject({ started: true, listen: 4, understood: 7, spoken: 5, done: false });
    got(6); expect(progress(l, h).done).toBe(true);
    l.units[U.id].listen = 3; expect(progress(l, h).done).toBe(false); l.units[U.id].listen = 4;
    l.tests['90.1-T1'].last = l.tests['90.1-T2'].last = false; expect(progress(l, h).done).toBe(false);
    l.tests['90.1-T1'].last = true; expect(progress(l, h).done).toBe(true);
    delete l.asks['90.1-Q4']; expect(progress(l, h).done).toBe(false);
  });
  it('这一档都听懂了但整节没练完：ranOut', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(1) } }, h = UNITS[U.id];
    expect(ranOut(l, h)).toBe(false);
    for (const n of [1, 2, 3]) l.clips[`90.1-0${n}`] = { heard: 1, feel: 2, at: 0 };
    expect(ranOut(l, h)).toBe(true);
    l.units[U.id].listen = 2; expect(ranOut(l, h)).toBe(false);
  });
  it('题库：做过八成、对八成', () => {
    const b = make('91.3', { type: '题库', clips: [], asks: [], tests: [], bank: Array(10).fill(1) }), l = empty(), h = UNITS[b.id];
    const set = (n: number, last: boolean) => { l.bank[b.bank[n].id] = { right: 1, wrong: 0, last, ms: 1, at: 0 }; };
    for (let i = 0; i < 7; i++) set(i, true);
    expect(progress(l, h).done).toBe(false);
    set(7, false); expect(progress(l, h).done).toBe(true);
    set(6, false); expect(progress(l, h)).toMatchObject({ started: true, done: false });
    expect(bankProgress(l, h)).toEqual({ total: 10, done: 8, right: 6 });
  });
});

describe('11 为什么是这一段', () => {
  const whys = (feels: Feel[], l = empty()) => listensOf(run(l, U, T0, (_, n) => ({ feel: feels[n] })).steps).map((s) => s.why);
  it('按真实原因写，不提前说出内容', () => {
    expect(whys([2, 2, 2])).toEqual(['从最容易的开始', '上一段全懂了，这段难一点', '连着两段全懂了，这段难一点']);
    expect(whys([1, 0, 1, 1]).slice(0, 3)).toEqual(['从最容易的开始', '上一段大概懂，再听一段差不多的', '还是刚才那段，放慢一点']);
    expect(whys([0, 2, 1], { ...empty(), units: { [U.id]: st(3) } })).toEqual(['接着上次，听一段新的', '上一段没听懂，换一段简单的', '上一段全懂了，这段难一点']);
    expect(whys([1, 1, 1], pinLevel(empty(), U.id, 3, T0))[0]).toBe('按你选的，从进阶开始');
  });
  it('到期的说清楚是什么时候的事', () => {
    const l = empty(); l.clips['90.1-01'] = { heard: 1, feel: 2, at: T0 - 9 * DAY, spoke: 2, step: 1, spokeAt: T0 - 2 * DAY, due: T0 };
    expect(nextStep(l, startSession(l, U.id, T0), U, T0)!.why).toBe('两天前说得出，看还记不记得');
  });
});

describe('12 首页小字、推荐、自己选', () => {
  it('preview 说清楚接下来做什么', () => {
    const h = UNITS[U.id];
    expect(preview(empty(), h, T0)).toBe('先听 3 段，听懂的接着自己说');
    const l: Learn = { ...empty(), units: { [U.id]: st(2) } };
    expect(preview(l, h, T0)).toBe('听 3 段新的，听懂的接着自己说');
    l.clips['90.1-04'] = { heard: 1, feel: 2, at: 0 };
    expect(preview(l, h, T0)).toBe('听 3 段，听懂的接着自己说');
    delete l.clips['90.1-04'];
    for (const n of [1, 2, 3]) l.clips[`90.1-0${n}`] = { heard: 1, feel: 2, at: 0, spoke: 2, due: T0 };
    expect(preview(l, h, T0)).toBe('先说 2 段听懂过的，再听 3 段新的');
  });
  it('suggest：同一场景的下一个 → 练过一半的 → 同一栏的', () => {
    const [a, b] = SCENES[0].units, far = UNIT_ORDER.at(-1)!, l = { ...empty(), unit: a, units: { [far]: st(1), [a]: st(1) } };
    const ids = suggest(l, T0).map((u) => u.id);
    expect(ids).toEqual([b, far, SCENES[0].units[2]]);
    expect(suggest(empty(), T0, 1).map((u) => u.id)).toEqual([UNIT_ORDER[0]]);
    const end = SCENES[0].units.at(-1)!;
    expect(suggest({ ...empty(), unit: end }, T0, 2).map((u) => u.id)).toEqual([a, SCENES[1].units[0]]);
  });
  it('点一下别的档看看、没真听，点回自动就还原；听到第几档不变', () => {
    const l: Learn = { ...empty(), units: { [U.id]: st(2) } }, up = pinLevel(pinLevel(l, U.id, 4, T0), U.id, 3, T0);
    expect([listenLevel(up, U.id), progress(up, UNITS[U.id]).listen]).toEqual([3, 2]);
    expect(listenLevel(pinLevel(up, U.id, null, T0), U.id)).toBe(2);
    expect(progress(pinLevel(empty(), U.id, 4, T0), UNITS[U.id]).listen).toBe(0);
  });
  it('只有「はい」的不用开口；每句都在别的段落说过的也不用', () => {
    const u = make('90.20', { clips: [1, 1, 1] }), line = (ja: string) => ({ speaker: '王', isMe: true, ja, zh: '', kana: '', recording: '' });
    u.clips[0].lines = [line('はい。')]; u.clips[1].lines = [line('Suicaで。')]; u.clips[2].lines = [line('はい、はい。'), line('Suicaで。')];
    const kinds = run(empty(), u, T0).steps.map((s) => ('clip' in s ? `${s.kind}${s.clip.slice(-1)}` : s.kind));
    expect(kinds.filter((k) => /listen|speak/.test(k))).toEqual(['listen1', 'listen2', 'speak2', 'listen3']);
  });
  it('今天做过的自测题，今天不再出', () => {
    const a = run(empty(), U, T0), b = run(a.learn, U, T0 + 3600000), ids = (x: typeof a) => x.steps.flatMap((s) => (s.kind === 'check' ? s.tests : []));
    expect(ids(a)).toHaveLength(3);
    expect(ids(b).filter((t) => ids(a).includes(t))).toEqual([]);
  });
  it('pinLevel 之后照样升降，null 取消', () => {
    let l = pinLevel(empty(), U.id, 3, T0);
    expect([listenLevel(l, U.id), l.units[U.id].pinned]).toEqual([3, true]);
    expect(listenLevel(pinLevel(l, U.id, null, T0), U.id)).toBe(1);
    l = hear(hear(l, U, 7, 2), U, 8, 2);
    expect(listenLevel(l, U.id)).toBe(4);
    expect(pinLevel(l, U.id, null, T0).units[U.id]).toMatchObject({ listen: 4 });
    expect(pinLevel(l, U.id, null, T0).units[U.id].pinned).toBeUndefined();
    // 上次在容易的那档大概懂，也不能盖过自己选的
    const p = pinLevel(hear(empty(), U, 1, 1), U.id, 3, T0);
    expect(nextStep(p, startSession(p, U.id, T0), U, T0)).toMatchObject({ kind: 'listen', lv: 3 });
  });
});

describe('13–14 单独练、小结', () => {
  it('单独听和组里听，记的一样；不改传进来的数据', () => {
    const l = empty(), frozen = JSON.stringify(l), s = startSession(l, U.id, T0), step = nextStep(l, s, U, T0)!;
    const a = applyResult(l, s, step, reply(step), U, T0).learn, b = applyFree(l, U.id, reply(step), U, T0);
    expect(a).toEqual(b);
    expect(JSON.stringify(l)).toBe(frozen);
    expect(s.done).toHaveLength(0);
  });
  it('小结数得对', () => {
    const { learn, session } = run(empty(), U, T0, (s, n) => ({ feel: n >= 2 ? 0 : 2, ok: s.kind !== 'quick' }));
    const sum = summary(learn, session, T0 + 8 * 60000);
    const bad = listensOf(session.done.map((d) => d.step))[2].clip;
    expect(sum).toMatchObject({ listened: 3, understood: 2, told: 2, alone: [0, 0], quick: [0, 5], check: [3, 3], bank: [0, 0], from: 1, to: learn.units[U.id].listen, minutes: 8, won: [], next: { clip: bad, lack: 'none' } });
    expect(sum.said).toEqual([{ clip: '90.1-01', line: 1 }, { clip: '90.1-04', line: 1 }]);
    // 小结说明天先听哪段，第二天第一段就是哪段
    expect(nextStep(learn, startSession(learn, U.id, T0 + DAY), U, T0 + DAY)).toMatchObject({ kind: 'speak' });
    expect(listensOf(run(learn, U, T0 + DAY).steps)[0].clip).toBe(bad);
    // 同一段放慢再听，算一段；第二天听懂了，写进小结
    const a = run(empty(), U, T0, () => ({ feel: 0 }));
    expect(summary(a.learn, a.session, T0)).toMatchObject({ listened: 3, understood: 0, helped: 0, up: false, next: { clip: '90.1-03', lack: 'none' } });
    const b = run(a.learn, U, T0 + DAY);
    expect(summary(b.learn, b.session, T0 + DAY).won).toEqual(['90.1-02', '90.1-03']);
  });
  it('where：一格一格往前，写清楚第几段', () => {
    const l = empty(); l.clips['90.1-11'] = { heard: 1, feel: 2, at: 0, spoke: 1, step: 0, spokeAt: 0, due: T0 };
    let learn = l, session = startSession(l, U.id, T0); const seen: [number, number, string][] = [];
    for (let step; (step = nextStep(learn, session, U, T0));) { const w = where(learn, session, U, step, T0); seen.push([w.at, w.of, w.label]); ({ learn, session } = applyResult(learn, session, step, reply(step), U, T0)); }
    expect(seen).toEqual([[1, 6, '先说听懂过的'], [2, 6, '第 1 段'], [2, 6, '第 1 段'], [3, 6, '第 2 段'], [3, 6, '第 2 段'],
      [4, 6, '一问一答'], [5, 6, '第 3 段'], [5, 6, '第 3 段'], [6, 6, '自测']]);
    const r = run(empty(), U, T0, (_, n) => ({ feel: n === 0 ? 0 : 2 }));
    expect(r.session.done.filter((d) => d.step.kind === 'listen').map((d) => { const i = r.session.done.indexOf(d); return where(empty(), { ...r.session, done: r.session.done.slice(0, i) }, U, d.step, T0).label; })).toEqual(['第 1 段', '第 1 段', '第 2 段', '第 3 段']);
  });
});

describe('自测错得多', () => {
  const bad = (l: Learn, now = T0) => applyFree(l, U.id, { kind: 'check', answers: [1, 2, 3].map((i) => ({ test: `${U.id}-T${i}`, lv: U.tests[i - 1].lv, ok: false })) }, U, now);
  const firstOf = (l: Learn, now: number) => nextStep(l, startSession(l, U.id, now), U, now) as Listen;
  it('退一档，说一声；听了一段就不再说', () => {
    let l = bad({ ...hear(empty(), U, 4, 2), units: { [U.id]: st(2) } });
    expect(easedTo(l, U.id)).toBe(1);
    const s = firstOf(l, T0 + DAY);
    expect(s).toMatchObject({ lv: 1, why: '自测错得多，先听一段基础的' });
    l = applyFree(l, U.id, { kind: 'listen', clip: s.clip, feel: 1, aided: false }, U, T0 + DAY);
    expect(easedTo(l, U.id)).toBeNull();
  });
  it('下面一档早就全听懂了：不退，也不往上走', () => {
    let l = empty();
    for (const n of [1, 2, 3, 4]) l = hear(l, U, n, 2);
    l = bad({ ...l, units: { [U.id]: st(2) } });
    expect(listenLevel(l, U.id)).toBe(2); expect(easedTo(l, U.id)).toBeNull();
    for (const n of [5, 6]) l = hear(l, U, n, 2);
    expect(listenLevel(l, U.id)).toBe(2);
  });
  it('说了先听哪一档，就先听哪一档：昨天欠的放到第二段', () => {
    const l = hear({ ...empty(), units: { [U.id]: st(2) } }, U, 4, 1), x = bad(l);
    expect(summary(l, startSession(l, U.id, T0), T0).next?.clip).toBe(U.clips[3].id);
    // 退了档以后，小结不再说「明天先听这一段」
    expect(summary(x, startSession(x, U.id, T0), T0).next).toBeNull();
    expect(preview(x, UNITS[U.id], T0 + DAY)).toBe('听 3 段，从「基础」开始');
    const s = firstOf(x, T0 + DAY); expect(s).toMatchObject({ lv: 1, why: '自测错得多，先听一段基础的' });
    const r = applyResult(x, startSession(x, U.id, T0 + DAY), s, reply(s, { feel: 1 }), U, T0 + DAY);
    expect(nextStep(r.learn, r.session, U, T0 + DAY)).toMatchObject({ clip: U.clips[3].id, why: '昨天大概懂，再听一遍' });
  });
  it('接着又做一遍自测，不再退第二档', () => {
    const l = bad({ ...empty(), units: { [U.id]: st(3) } });
    expect(listenLevel(l, U.id)).toBe(2); expect(listenLevel(bad(l), U.id)).toBe(2);
  });
});

describe('一问一答不把同一个问题挨着问', () => {
  it('两种说法隔开', () => {
    const u = make('90.8', { asks: [[1, 1, 1, 2], [1, 1, 2]] });
    const s = run(empty(), u, T0).steps.find((x) => x.kind === 'quick')!;
    const asks = s.kind === 'quick' ? s.items.map((x) => x.ask) : [];
    expect(asks.length).toBeGreaterThanOrEqual(4);
    expect(asks.slice(1, 4).every((a, i) => a !== asks[i])).toBe(true);
  });
});

describe('只有对方在说的段落', () => {
  it('全懂了也不请他开口', () => {
    const u = make('90.7', { asks: [], tests: [] }), l = (isMe: boolean) => ({ speaker: 'x', isMe, ja: '袋ください', zh: '', kana: '', recording: '' });
    u.clips.forEach((c, i) => { c.lines = i ? [l(false), l(true)] : [l(false)]; });
    const kinds = run(empty(), u, T0).steps.map((s) => s.kind);
    expect(kinds.slice(0, 2)).toEqual(['listen', 'listen']);
    expect(kinds).toContain('speak');
  });
});
