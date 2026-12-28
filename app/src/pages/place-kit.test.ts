import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, soloIn, UNIT_ORDER, UNITS, wasAt } from '../content';
import { home } from '../copy';
import { FIRST } from '../data/first';
import type { Unit } from '../types';
import { pathOf, upOf } from '../world/names';
import { OTHERS, TOWN } from '../world/town';
import { allOf, firstOf, pileOf } from '../play/list';
import { emptyLearn } from '../store/shape';
import type { Learn, Pile } from '../types';
import { beginOf, hasSay, heardIn, muteAt, nobody, onlyQuiz, pilesOf, playable, quizPath, tilesOf } from './place-kit';

const read = (id: string) => JSON.parse(readFileSync(new URL(`../../site/content/${id}.json`, import.meta.url), 'utf8')) as Unit;
describe('一件事那一页', () => {
  it('说有的，内容里真的有；内容里有的，都说得出来', () => {
    for (const h of Object.values(UNITS)) {
      const u = read(h.id);
      expect(h.asks, h.id).toBe(u.asks.length);
      expect(hasSay(h.id), h.id).toBe(u.say.length > 0 || u.asks.length > 0);
      expect(onlyQuiz(h), h.id).toBe(!u.clips.length); if (onlyQuiz(h)) expect(u.bank.length, h.id).toBeGreaterThan(0);
      if (nobody(h)) { expect(u.asks, h.id).toHaveLength(0); expect(u.keywords.length, h.id).toBeGreaterThan(0); }
    }
  });
  it('对话一段不少；短名都有；长的至少在一件事里找得到', () => {
    const long = new Set<string>();
    for (const h of Object.values(UNITS)) {
      const x = pilesOf(h.id, 'easy'), of = (long: boolean) => x.filter((p) => (p.name === 'long') === long).flatMap((p) => p.xs);
      expect(of(false).map((c) => c.id).sort(), h.id).toEqual(h.clips.map((c) => c.id).sort());
      for (const c of x.flatMap((p) => p.xs)) expect(c.s, c.id).toBeTruthy(); for (const c of of(true)) long.add(c.id);
    }
    expect(LONGS.filter((l) => !long.has(l.id)).map((l) => l.id)).toEqual([]);
  });
  it('拨着的那一堆摆在最前，别的由易到难；换一档只换先后，一段不多不少', () => {
    const names = (u: string, level: Pile) => pilesOf(u, level).map((p) => p.name).join();
    // 三档的：便利店结账；两档的：炸鸡和咖啡，没有长对话，拨在长对话上，摆最前的是稍难；只有题的，一堆都没有
    expect((['easy', 'hard', 'long'] as const).map((l) => names('1.1', l))).toEqual(['easy,hard,long', 'hard,easy,long', 'long,easy,hard']);
    expect((['easy', 'hard', 'long'] as const).map((l) => names('1.2', l))).toEqual(['easy,hard', 'hard,easy', 'hard,easy']); expect(names('0.3', 'long')).toBe('');
    for (const u of Object.keys(UNITS)) {
      const ids = (l: Pile) => pilesOf(u, l).flatMap((p) => p.xs.map((c) => c.id));
      for (const l of ['easy', 'hard', 'long'] as const) { expect([...ids(l)].sort(), u).toEqual([...allOf(u)].sort()); expect(ids(l).slice(0, pileOf(u, l).length), u).toEqual(pileOf(u, l)); }
    }
  });
});
it('提到最前面的几段：真有，真在最前面，一段不重；列表、放的先后是同一张单子', () => {
  for (const [u, ids] of Object.entries(FIRST)) {
    const x = pilesOf(u, 'easy'), easy = x.find((p) => p.name === 'easy')!.xs, all = x.filter((p) => p.name !== 'long').flatMap((p) => p.xs.map((c) => c.id));
    expect(easy.slice(0, ids.length).map((c) => c.id), u).toEqual(ids); expect([...all].sort(), u).toEqual(UNITS[u].clips.map((c) => c.id).sort()); expect(easy.slice(ids.length).every((c) => c.lv < 3), u).toBe(true);
  }
});
it('每件事都进得去', () => {
  expect([...new Set(SCENES.flatMap((s) => tilesOf(s.no)))].sort()).toEqual([...UNIT_ORDER].sort());
});
it('没网的时候，下载过、听过的才放得出来', () => {
  const none = { clips: {} }, have = (...x: string[]) => new Set(x);
  expect(playable('1.1', have(), none)).toBe(false); expect(playable('1.1', have('1.1-05'), none)).toBe(true); expect(playable('1.1', have('1.L1'), none)).toBe(true);
  expect(playable('1.2', have('1.1-05'), none)).toBe(false); expect(playable('1.2', have(), { clips: { '1.2-01': { heard: 1, at: 1 } } })).toBe(true);
});

it('「放不出来」一页只说一次：跟在放不了的头一句下面；手机念得出、都有录音的，不说', () => {
  const xs = ['a', '', 'c', '', ''].map((recording, i) => ({ id: `x/${i}`, p: { ja: 'はい。', kana: '', zh: '', ...(recording ? { recording } : {}) } }));
  expect(muteAt(xs, (p) => !!p.recording)).toBe('x/1'); expect(muteAt(xs.slice(2), (p) => !!p.recording)).toBe('x/3');
  expect(muteAt(xs, () => true)).toBeUndefined(); expect(muteAt([xs[0]], (p) => !!p.recording)).toBeUndefined();
});

describe('首页', () => {
  it('每个地方都点得到，不重；一排三格，凑整排', () => { expect([...TOWN.map((s) => s.no), ...OTHERS].sort((a, b) => a - b)).toEqual(SCENES.map((s) => s.no).sort((a, b) => a - b)); expect(OTHERS.length % 3).toBe(0); });
  it('名牌底下的小字，三个词以内', () => { for (const s of Object.values(home.subs)) { expect(s.split('、').length, s).toBeLessThanOrEqual(3); expect(s.length, s).toBeLessThanOrEqual(7); } });
});

describe('一件事只摆在一个地方', () => {
  const of = (no: number) => SCENES.find((s) => s.no === no)!.units;
  it('每件事正好在一处；开户、改地址都在银行，役所里没有；点喝的在居酒屋，定食屋没有', () => {
    const all = SCENES.flatMap((s) => s.units); expect(new Set(all).size).toBe(all.length); expect([...all].sort()).toEqual(Object.keys(UNITS).sort());
    for (const s of SCENES) for (const u of s.units) expect(UNITS[u].scene, u).toBe(s.no);
    expect([of(16), of(17), of(18), of(9)]).toEqual([['11.6', '11.8'], ['1.6'], ['6.3'], ['2.6', '9.1', '9.2', '9.3', '9.4']]);
    for (const [no, u] of [[11, '11.6'], [11, '11.8'], [1, '1.6'], [6, '6.3'], [2, '2.6']] as const) expect(tilesOf(no), u).not.toContain(u);
    expect([16, 17, 18, 11, 9, 2].map(wasAt)).toEqual([11, 1, 6, 11, 9, 2]); expect(tilesOf(5)).toContain('5.6');
  });
  it('只有一件的直接进去，返回首页；别的先到那个地方，返回也到那儿', () => {
    expect([16, 17, 18].map(soloIn)).toEqual([undefined, '1.6', '6.3']); expect([11, 16, 17, 18].map(pathOf)).toEqual(['/scene/11', '/scene/16', '/unit/1.6', '/unit/6.3']);
    expect(['11.6', '11.8', '11.1', '2.6', '1.6', '6.3'].map(upOf)).toEqual(['/scene/16', '/scene/16', '/scene/11', '/scene/9', '/', '/']);
  });
  it('长对话跟着头一件走，哪个地方都有它那件事', () => { for (const l of LONGS) expect(l.units.some((u) => UNITS[u].scene === l.scene), l.id).toBe(true); expect(LONGS.find((l) => l.id === '11.L3')!.scene).toBe(16); });
});

describe('从这里开始：放哪一件', () => {
  const shop = tilesOf(1), temple = tilesOf(0), [a, b, c] = shop, clip = (u: string, i = 0) => pileOf(u, 'easy')[i];
  const L = (o: Partial<Learn> = {}): Learn => ({ ...emptyLearn(), ...o }), heard = (...ids: string[]): Learn['clips'] => Object.fromEntries(ids.map((id) => [id, { heard: 1, at: 1 }])), done = (...us: string[]) => Object.fromEntries(us.map((u) => [u, 1])), stay = (id: string, at: number) => ({ clip: id, line: 2, at });
  it('新来的，头一件的头一段', () => { expect(beginOf(L(), shop, null)).toEqual({ unit: a, way: 'start', clip: clip(a) }); });
  it('停在半路的先，几件都停着就最近的那件；别的地方停着的不算', () => {
    const l = L({ clips: heard(clip(a)), stays: { [a]: stay(clip(a, 1), 5), [c]: stay(clip(c, 1), 9), '2.1': stay(clip('2.1'), 99) } });
    expect(beginOf(l, shop, null)).toEqual({ unit: c, way: 'resume', clip: clip(c, 1) }); expect(beginOf({ ...l, stays: { [a]: l.stays[a] } }, shop, null)).toEqual({ unit: a, way: 'resume', clip: clip(a, 1) });
    // 掌握了的，又听到一半：还是接着它
    expect(beginOf({ ...l, done: done(c) }, shop, null)?.unit).toBe(c);
  });
  it('停在另一堆里的不算停在半路：点下去放的不是它', () => {
    const hard = pileOf(a, 'hard')[1], l = L({ stays: { [`${a}+`]: stay(hard, 5) } });
    expect(beginOf(l, shop, null)).toMatchObject({ unit: a, way: 'start' }); expect(beginOf({ ...l, prefs: { ...l.prefs, level: 'hard' } }, shop, null)).toEqual({ unit: a, way: 'resume', clip: hard });
  });
  it('没停着的，头一件没听过的；掌握了的跳过去', () => { expect(beginOf(L({ clips: heard(clip(a)) }), shop, null)).toEqual({ unit: b, way: 'start', clip: clip(b) }); expect(beginOf(L({ clips: heard(clip(a)), done: done(b) }), shop, null)?.unit).toBe(c); });
  it('都听过了，头一件没掌握的，从它没听过的那段起；都掌握了，没有，停着也没有', () => {
    const l = L({ clips: heard(...shop.map((u) => clip(u))), done: done(a) }); expect(beginOf(l, shop, null)).toEqual({ unit: b, way: 'start', clip: firstOf(l, pileOf(b, 'easy')) });
    expect(beginOf({ ...l, done: done(...shop), stays: { [a]: stay(clip(a), 5) } }, shop, null)).toBeNull(); expect(beginOf(L(), [], null)).toBeNull();
  });
  it('只有题的，去练；答过一道就往后走，不一直是它；它不打勾', () => {
    const q = temple.find((u) => onlyQuiz(UNITS[u]))!, i = temple.indexOf(q), before = L({ clips: heard(...temple.slice(0, i).map((u) => clip(u))) }), after = { ...before, bank: { [`${q}-001`]: { right: 1, wrong: 0, last: true, ms: 0, at: 1 } } };
    expect(beginOf(before, temple, null)).toEqual({ unit: q, way: 'drill', clip: undefined }); expect(beginOf(after, temple, null)?.unit).toBe(temple[i + 1]); expect(heardIn(after, q)).toBe(false); expect(quizPath(q)).toBe(`/unit/${q}/bank?of=*`);
  });
  it('没网，放不出来的往后找；停着的那段没存，也不算；一件都没有，没有', () => {
    const l = L({ stays: { [a]: stay(clip(a, 1), 5) } });
    expect(beginOf(l, shop, new Set())).toBeNull(); expect(beginOf(l, shop, new Set([clip(c)]))).toEqual({ unit: c, way: 'start', clip: clip(c) }); expect(beginOf(l, shop, new Set([clip(a, 1), clip(c)]))?.unit).toBe(a);
    expect(beginOf(L({ clips: heard(...pileOf(a, 'easy')) }), shop, new Set())).toEqual({ unit: a, way: 'start', clip: clip(a) }); expect(beginOf(L(), temple.filter((u) => onlyQuiz(UNITS[u])), new Set())).toBeNull();
  });
  it('听过：听完过一段才算，停在半路、跳过去的不算', () => { expect(heardIn(L({ clips: heard(clip(a)) }), a)).toBe(true); expect(heardIn(L({ clips: heard(clip(a)) }), b)).toBe(false); expect(heardIn({ clips: { [clip(a)]: { heard: 0, at: 1, passed: 1 } } }, a)).toBe(false); });
});
