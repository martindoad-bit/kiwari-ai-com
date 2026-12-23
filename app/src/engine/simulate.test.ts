/** 用真实内容模拟三种用户，各练 10 天、每天 2 组，看难度走得对不对。 */
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { UNITS } from '../content';
import type { Feel, Learn, Level, Spoke, Step, StepResult, Unit } from '../types';
import { applyResult, listenLevel, nextStep, progress, speakLevel, startSession } from './index';

const DIR = new URL('../../site/content/', import.meta.url);
const IDS = ['1.1', '5.3', '4.5', '0.3', '3.2'], TALK = IDS.filter((x) => x !== '0.3');
const DAYS = 10, SEEDS = 20, DAY = 86400000, T0 = new Date(2026, 5, 1, 8).getTime();

/** 各档「全懂了」的机会。没全懂的，一半是大概懂，一半是没听懂 */
const USERS = { 初级: [0.85, 0.45, 0.15, 0.05], 中级: [0.95, 0.8, 0.45, 0.2], 高手: [0.99, 0.97, 0.9, 0.75] };
type User = keyof typeof USERS;

function rng(seed: number) {
  let a = seed * 2654435761;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 难度还没标的小节，按固定种子造一份合理的分布 */
function load(id: string): Unit {
  const u: Unit = JSON.parse(readFileSync(new URL(`${id}.json`, DIR), 'utf8')), r = rng(7);
  const roll = (): Level => { const x = r(); return x < 0.25 ? 1 : x < 0.65 ? 2 : x < 0.9 ? 3 : 4; };
  if (u.clips.length && new Set(u.clips.map((c) => c.lv)).size === 1) u.clips.forEach((c) => { c.lv = roll(); });
  for (const a of u.asks) if (new Set(a.variants.map((v) => v.lv)).size === 1) a.variants.forEach((v, i) => { v.lv = i ? roll() : 1; });
  UNITS[id] = { ...UNITS[id], clips: u.clips.map(({ id, title, lv, use }) => ({ id, title, lv, use })) };
  return u;
}

/** at：听的时候在第几档 */
interface Heard { group: number; clip: string; slow: boolean; lv: Level; feel: Feel; at: Level }
interface Walk { learn: Learn; groups: Step[][]; heard: Heard[]; byGroup: number[]; speak: number; doneAt: number }

function walk(unit: Unit, user: User, seed: number): Walk {
  const p = USERS[user], r = rng(seed), hit = (lv: Level) => r() < p[lv - 1];
  const lvOfTest = (id: string) => unit.tests.find((t) => t.id === id)!.lv;
  const answer = (s: Step): StepResult => {
    switch (s.kind) {
      case 'listen': return { kind: 'listen', clip: s.clip, aided: false, feel: hit(s.slow ? Math.max(1, s.lv - 1) as Level : s.lv) ? 2 : r() < 0.5 ? 1 : 0, ...(s.slow ? { slow: true } : {}) };
      case 'speak': { const x = r(), good = 0.5 + p[1] * 0.4; return { kind: 'speak', clip: s.clip, said: [1], spoke: (x < good ? 2 : x < good + 0.2 ? 1 : 0) as Spoke, ...(r() < 0.1 ? { skipped: true } : {}) }; }
      case 'quick': return { kind: 'quick', answers: s.items.map((x) => ({ ...x, ok: hit(x.lv) || r() < 0.25, ms: 2000 })) };
      case 'check': return { kind: 'check', answers: s.tests.map((test) => ({ test, lv: lvOfTest(test), ok: hit(lvOfTest(test)) || r() < 0.33 })) };
      case 'bank': return { kind: 'bank', answers: s.items.map((item) => ({ item, ok: r() < 0.5 + p[1] / 2, ms: 1000 + r() * 4000 })) };
    }
  };
  let learn: Learn = { v: 14, unit: unit.id, recent: [unit.id], units: {}, clips: {}, asks: {}, tests: {}, bank: {}, saved: [], prefs: { kana: true, zh: { lost: true, check: false, list: true }, speed: 1, noise: true } };
  const out: Walk = { learn, groups: [], heard: [], byGroup: [], speak: 0, doneAt: 0 };
  for (let g = 0; g < DAYS * 2; g++) {
    let now = T0 + Math.floor(g / 2) * DAY + (g % 2) * DAY / 2, session = startSession(learn, unit.id, now), step: Step | null;
    while ((step = nextStep(learn, session, unit, now))) {
      if (session.done.length > 14) throw new Error('一组太长');
      expect([...step.why].length, step.why).toBeLessThanOrEqual(34);
      expect(step.why).not.toMatch(/[A-Z]\d|第.档|undefined|null/);
      const result = answer(step);
      if (step.kind === 'listen' && result.kind === 'listen') out.heard.push({ group: g, clip: step.clip, slow: !!step.slow, lv: step.lv, feel: result.feel, at: listenLevel(learn, unit.id) });
      ({ learn, session } = applyResult(learn, session, step, result, unit, (now += 50000)));
    }
    out.groups.push(session.done.map((d) => d.step));
    out.byGroup.push(listenLevel(learn, unit.id));
    if (!out.doneAt && progress(learn, UNITS[unit.id]).done) out.doneAt = g + 1;
  }
  return { ...out, learn, speak: speakLevel(learn, unit.id) };
}

const share = <T,>(xs: T[], f: (x: T) => boolean) => (xs.length ? xs.filter(f).length / xs.length : 0);
const pct = (x: number) => `${Math.round(x * 100)}%`;

describe.skipIf(!existsSync(DIR))('模拟 10 天', () => {
  const units: Record<string, Unit> = {}, all: { user: User; id: string; seed: number; w: Walk }[] = [];
  const of = (user: User, ids = TALK) => all.filter((x) => x.user === user && ids.includes(x.id));
  beforeAll(() => {
    for (const id of IDS) units[id] = load(id);
    for (const user of Object.keys(USERS) as User[]) for (const id of IDS) for (let seed = 1; seed <= SEEDS; seed++) all.push({ user, id, seed, w: walk(units[id], user, seed) });
  });

  it('不会卡死：每组都有事做，不超过 12 步', () => {
    for (const { w, id } of all) for (const g of w.groups) {
      expect(g.length).toBeGreaterThanOrEqual(id === '0.3' ? 1 : 2);
      expect(g.filter((s) => s.kind === (id === '0.3' ? 'bank' : 'listen')).length).toBeGreaterThanOrEqual(1);
      expect(g.length).toBeLessThanOrEqual(12);
    }
  });
  it('同一组里不重复', () => {
    for (const { w } of all) for (const g of w.groups) {
      const main = g.flatMap((s) => ((s.kind === 'listen' && !s.slow) || (s.kind === 'speak' && s.from === 'review') ? [s.clip] : []));
      const small = g.flatMap((s) => (s.kind === 'quick' ? s.items.map((x) => `${x.ask}/${x.variant}`) : s.kind === 'check' ? s.tests : s.kind === 'bank' ? s.items : []));
      expect(new Set(main).size).toBe(main.length);
      expect(new Set(small).size).toBe(small.length);
    }
  });
  it('没听懂以后，同一组里绝不给更难的；有更容易的一定更容易', () => {
    let seen = 0;
    for (const { w, id } of all) w.heard.forEach((h, i) => {
      const p = w.heard[i - 1];
      if (!p || p.group !== h.group || p.feel !== 0) return;
      seen++;
      expect(h.lv <= p.lv, `${id} ${p.lv}→${h.lv}`).toBe(true);
    });
    expect(seen).toBeGreaterThan(100);
  });
  it('没听懂的段落，第二天第一段就回来', () => {
    let back = 0, all1 = 0;
    for (const { w } of all) w.groups.forEach((g, i) => {
      if (i % 2 || !i) return;
      const bad = w.heard.filter((h) => (h.group === i - 1 || h.group === i - 2)), lastOf = new Map(bad.map((h) => [h.clip, h]));
      if (![...lastOf.values()].some((h) => (h.feel < 2 || h.slow) && h.lv === 1)) return;
      all1++;
      const f = g.find((s) => s.kind === 'listen');
      if (f?.kind === 'listen' && lastOf.has(f.clip)) back++;
    });
    // 差的那一点是听了四次以上、先放几天的
    expect(back / all1).toBeGreaterThan(0.9);
  });
  it('高手也不会几天里只听同几段：还有没听过的，就不重放', () => {
    for (const id of TALK) {
      const r = of('高手', [id]).map(({ w }) => { const times = w.heard.slice(0, Math.min(18, UNITS[id].clips.filter((c) => c.use !== 'exam').length)); return new Set(times.map((h) => h.clip)).size / times.length; });
      expect(r.reduce((a, b) => a + b, 0) / r.length, id).toBeGreaterThan(0.75);
      expect(Math.min(...r), id).toBeGreaterThanOrEqual(0.55);
    }
  });
  it('初级大部分时间在基础、常见', () => {
    // 小的小节（5.3 只有 11 段）容易的几天就听完了，后面只能给难的，所以段落占比会比档位占比低
    for (const id of TALK) {
      const h = of('初级', [id]).flatMap((x) => x.w.heard);
      expect(share(h, (k) => k.at <= 2), id).toBeGreaterThan(0.5);
      expect(share(h, (k) => k.lv <= 2), id).toBeGreaterThan(0.5);
    }
  });
  it('高手 2 组以内到进阶以上', () => {
    expect(share(of('高手'), (x) => x.w.byGroup[1] >= 3)).toBeGreaterThanOrEqual(0.95);
  });
  it('中级听得懂的（全懂＋大概懂）占六成以上', () => {
    for (const id of TALK) expect(share(of('中级', [id]).flatMap((x) => x.w.heard), (h) => h.feel > 0), id).toBeGreaterThan(0.6);
  });
  it('打印走势', () => {
    const rows = ['用户  小节  听到第几档（20 组，第 1 种子）  各档占比 1/2/3/4     在 1–2 档  全懂 大概 没懂  好组  步数  说到  练完'];
    for (const user of Object.keys(USERS) as User[]) for (const id of TALK) {
      const xs = of(user, [id]), h = xs.flatMap((x) => x.w.heard), f = xs[0].w, n = xs.flatMap((x) => x.w.groups.map((g) => g.length));
      const groups = xs.flatMap((x) => x.w.groups.map((_, g) => x.w.heard.filter((k) => k.group === g))).filter((g) => g.length);
      rows.push([user, id.padEnd(4), f.byGroup.join(''), [1, 2, 3, 4].map((l) => pct(share(h, (k) => k.lv === l)).padStart(4)).join(' '), pct(share(h, (k) => k.at <= 2)).padStart(6),
        [2, 1, 0].map((k) => pct(share(h, (x) => x.feel === k)).padStart(4)).join(' '), pct(share(groups, (g) => share(g, (k) => k.feel > 0) >= 0.6)).padStart(4),
        `${Math.min(...n)}–${Math.max(...n)} 均 ${(n.reduce((a, b) => a + b, 0) / n.length).toFixed(1)}`, f.speak, pct(share(xs, (x) => x.w.doneAt > 0)).padStart(4)].join('  '));
    }
    for (const user of Object.keys(USERS) as User[]) {
      const xs = of(user, ['0.3']);
      rows.push(`${user}  0.3   做过 ${Math.round(xs.reduce((a, x) => a + Object.keys(x.w.learn.bank).length, 0) / xs.length)} / ${units['0.3'].bank.length} 题，练完 ${pct(share(xs, (x) => x.w.doneAt > 0))}`);
    }
    console.log(rows.join('\n'));
  });
});
