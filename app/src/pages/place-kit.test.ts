import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, soloIn, UNIT_ORDER, UNITS, wasAt } from '../content';
import { home, place as words } from '../copy';
import { FIRST } from '../data/first';
import type { Unit } from '../types';
import { pathOf, upOf } from '../world/names';
import { thing } from '../world/things';
import { OTHERS, TOWN } from '../world/town';
import { gradeOf, STEPS, type Step } from '../grade';
import { allOf, firstOf, stepClips, stepIn } from '../play/list';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { beginOf, farOf, groupsOf, hasSay, heardIn, muteAt, nobody, onlyQuiz, pilesOf, playable, quizPath, tilesOf } from './place-kit';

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
      const xs = pilesOf(h.id).flatMap((p) => p.xs), own = new Set(h.clips.map((c) => c.id));
      expect(xs.map((c) => c.id).sort(), h.id).toEqual([...allOf(h.id)].sort()); expect(xs.filter((c) => own.has(c.id)), h.id).toHaveLength(own.size);
      for (const c of xs) { expect(c.s, c.id).toBeTruthy(); if (!own.has(c.id)) long.add(c.id); }
    }
    expect(LONGS.filter((l) => !long.has(l.id)).map((l) => l.id)).toEqual([]);
  });
  it('照难度分开，由易到难，没有的那一档不列；一档里的先后就是放的先后', () => {
    const steps = (u: string) => pilesOf(u).map((p) => p.step).join('');
    // 五档都有的：便利店结账；没有 5 的：炸鸡和咖啡；从 3 起的：先打电话问；从 4 起的：搬家登记；只有题的，一档都没有
    expect(['1.1', '1.2', '5.1', '11.2', '0.3'].map(steps)).toEqual(['12345', '123', '345', '45', '']);
    for (const u of Object.keys(UNITS)) for (const { step, xs } of pilesOf(u)) { expect(xs.length, u).toBeGreaterThan(0); expect(xs.map((c) => c.id), u).toEqual(stepClips(u, step)); expect(xs.every((c) => gradeOf(c.id) === step), u).toBe(true); }
  });
  it('名字说的那几段，在自己那一档的最前面', () => {
    for (const [u, ids] of Object.entries(FIRST)) for (const { step, xs } of pilesOf(u)) { const mine = ids.filter((id) => gradeOf(id) === step); expect(xs.slice(0, mine.length).map((c) => c.id), u).toEqual(mine); }
  });
});
describe('他拨的、这里放的、写出来的，是同一档', () => {
  const L = (grade: Step): Learn => ({ ...emptyLearn(), prefs: { ...emptyLearn().prefs, grade } });
  it('不管拨在几，写着的那一档就是点「开始听」放的那一档；地方页上那一条也是', () => {
    for (const u of Object.keys(UNITS)) for (const step of STEPS) {
      const at = stepIn(u, step), first = firstOf(L(step), stepClips(u, step)); if (at === null) { expect(first, u).toBeUndefined(); continue; }
      expect(gradeOf(first!), `${u} ${step}`).toBe(at); expect(pilesOf(u).some((p) => p.step === at), u).toBe(true);
      expect(gradeOf(beginOf(L(step), [u], null)!.clip!), `${u} ${step}`).toBe(at);
    }
  });
  it('最低的一档比他拨的高两档以上，格子上写出来，写的就是最低那一档；差一档、有得退的不写', () => {
    // 先打电话问从 3 起，搬家登记从 4 起，电车和电梯里只有 1 和 4；只有题的不写；一个地方随便听听也一样：银行从 3 起
    expect([1, 2, 3].map((s) => farOf('5.1', s as Step))).toEqual([3, null, null]); expect([1, 2, 3].map((s) => farOf('11.2', s as Step))).toEqual([4, 4, null]);
    expect(farOf('3.9', 2)).toBeNull(); expect(farOf('0.3', 1)).toBeNull(); expect([farOf('s16', 1), farOf('s16', 2), farOf('s1', 1)]).toEqual([3, null, null]);
    for (const u of Object.keys(UNITS)) for (const step of STEPS) { const low = pilesOf(u)[0]?.step; expect(farOf(u, step), `${u} ${step}`).toBe(low && low - step >= 2 ? low : null); }
  });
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

describe('寺子屋分组（裁决 147）', () => {
  it('0.1 到 0.12 每件正好在一组里，一件不漏、不重；在哪一组、先后，就是组名旁边写的那几件', () => {
    const groups = groupsOf(0)!, all = groups.flatMap((g) => g.units);
    expect(new Set(all).size).toBe(all.length); expect([...all].sort()).toEqual([...tilesOf(0)].sort());
    expect(Object.fromEntries(groups.map((g) => [words.groups[g.id], g.units.map((u) => thing(u).name)]))).toEqual({
      数字: ['价格', '时间和日期', '数量和人数', '电话和地址'], 听力: ['片假名', '听不出的词', '随口的说法', '要还是不要', '叫号', '机器语音'], 提问: ['再说一遍', '不懂就问'],
    });
    // 有名字的组都用上了；变形那一组不在这里，是两条
    expect(['forms', ...groups.map((g) => g.id)].sort()).toEqual(Object.keys(words.groups).sort());
  });
  it('别的地方不分组', () => { for (const s of SCENES) if (s.no) expect(groupsOf(s.no), String(s.no)).toBeNull(); });
});

describe('从这里开始：放哪一件', () => {
  const shop = tilesOf(1), temple = tilesOf(0), [a, b, c] = shop, clip = (u: string, i = 0) => stepClips(u, 2)[i];
  const L = (o: Partial<Learn> = {}): Learn => ({ ...emptyLearn(), ...o }), heard = (...ids: string[]): Learn['clips'] => Object.fromEntries(ids.map((id) => [id, { heard: 1, at: 1 }])), done = (...us: string[]) => Object.fromEntries(us.map((u) => [u, 1])), stay = (id: string, at: number) => ({ clip: id, line: 2, at });
  it('新来的，头一件的头一段', () => { expect(beginOf(L(), shop, null)).toMatchObject({ unit: a, way: 'start', clip: clip(a) }); });
  it('停在半路的先，几件都停着就最近的那件；别的地方停着的不算', () => {
    const l = L({ clips: heard(clip(a)), stays: { [a]: stay(clip(a, 1), 5), [c]: stay(clip(c, 1), 9), '2.1': stay(clip('2.1'), 99) } });
    expect(beginOf(l, shop, null)).toMatchObject({ unit: c, way: 'resume', clip: clip(c, 1) }); expect(beginOf({ ...l, stays: { [a]: l.stays[a] } }, shop, null)).toMatchObject({ unit: a, way: 'resume', clip: clip(a, 1) });
    // 掌握了的，又听到一半：还是接着它
    expect(beginOf({ ...l, done: done(c) }, shop, null)?.unit).toBe(c);
  });
  it('停在另一档里的不算停在半路：点下去放的不是它', () => {
    const hard = stepClips(a, 3)[1], l = L({ stays: { [`${a}+`]: stay(hard, 5) } });
    expect(beginOf(l, shop, null)).toMatchObject({ unit: a, way: 'start' }); expect(beginOf({ ...l, prefs: { ...l.prefs, grade: 3 } }, shop, null)).toMatchObject({ unit: a, way: 'resume', clip: hard });
  });
  it('没停着的，头一件没听过的；掌握了的跳过去', () => { expect(beginOf(L({ clips: heard(clip(a)) }), shop, null)).toMatchObject({ unit: b, way: 'start', clip: clip(b) }); expect(beginOf(L({ clips: heard(clip(a)), done: done(b) }), shop, null)?.unit).toBe(c); });
  it('都听过了，头一件没掌握的，从它没听过的那段起；都掌握了，没有，停着也没有', () => {
    const l = L({ clips: heard(...shop.map((u) => clip(u))), done: done(a) }); expect(beginOf(l, shop, null)).toMatchObject({ unit: b, way: 'start', clip: firstOf(l, stepClips(b, 2)) });
    expect(beginOf({ ...l, done: done(...shop), stays: { [a]: stay(clip(a), 5) } }, shop, null)).toBeNull(); expect(beginOf(L(), [], null)).toBeNull();
  });
  it('只有题的，去练；答过一道就往后走，不一直是它；它不打勾', () => {
    const q = temple.find((u) => onlyQuiz(UNITS[u]))!, i = temple.indexOf(q), before = L({ clips: heard(...temple.slice(0, i).map((u) => clip(u))) }), after = { ...before, bank: { [`${q}-001`]: { right: 1, wrong: 0, last: true, ms: 0, at: 1 } } };
    expect(beginOf(before, temple, null)).toEqual({ unit: q, way: 'drill' }); expect(beginOf(after, temple, null)?.unit).toBe(temple[i + 1]); expect(heardIn(after, q)).toBe(false); expect(quizPath(q)).toBe(`/unit/${q}/bank?of=*`);
  });
  describe('难不难也看（裁决 134）', () => {
    const at = (grade: Step, o: Partial<Learn> = {}): Learn => L({ ...o, prefs: { ...emptyLearn().prefs, grade } }), clinic = tilesOf(5), pick = (l: Learn, us: readonly string[]) => beginOf(l, us)?.unit, low = (u: string) => pilesOf(u)[0]?.step ?? 0;
    it('没听过的里头，先推够得着的头一件：拨 1 进诊所，是说症状，不是从 3 起的先打电话问；拨 2，照原来的先后', () => {
      expect(clinic.slice(0, 3).map(low)).toEqual([3, 3, 2]); expect(beginOf(at(1), clinic)).toMatchObject({ unit: '5.3', way: 'start', step: 2 }); expect(beginOf(at(1), clinic)).not.toHaveProperty('far'); expect(pick(at(2), clinic)).toBe('5.1');
      // 说症状听过了，下一件够得着的
      expect(pick(at(1, { clips: heard(stepClips('5.3', 2)[0]) }), clinic)).toBe('5.4');
    });
    it('没听过的都够不着，才推头一件，牌子挂着', () => {
      expect(beginOf(at(1), tilesOf(16))).toMatchObject({ unit: '11.6', step: 3, far: true });
      expect(beginOf(at(1, { clips: heard(...['5.3', '5.4'].map((u) => stepClips(u, 2)[0])) }), clinic)).toMatchObject({ unit: '5.1', step: 3, far: true });
    });
    it('停在半路的照旧最先，再难也是它', () => { const id = stepClips('5.1', 1)[1]; expect(beginOf(at(1, { stays: { '5.1+': stay(id, 5) } }), clinic)).toMatchObject({ unit: '5.1', way: 'resume', clip: id, step: 3, far: true }); });
    it('全 App 随便哪几件都挑得出，先后照给的；够得着的有，就一定不挂牌；写的档就是那一段的档', () => {
      const all = SCENES.flatMap((s) => s.units);
      for (const us of [all, [...all].reverse(), ['11.2', '1.1'], ...SCENES.map((s) => s.units)]) for (const g of STEPS) {
        const b = beginOf(at(g), us)!, first = us.find((u) => low(u) <= g + 1); expect(b.unit).toBe(first ?? us[0]); expect(!!b.far).toBe(!first); expect(b.step).toBe(b.clip && gradeOf(b.clip));
      }
    });
  });
  it('没网，放不出来的往后找；停着的那段没存，也不算；一件都没有，没有', () => {
    const l = L({ stays: { [a]: stay(clip(a, 1), 5) } });
    expect(beginOf(l, shop, new Set())).toBeNull(); expect(beginOf(l, shop, new Set([clip(c)]))).toMatchObject({ unit: c, way: 'start', clip: clip(c) }); expect(beginOf(l, shop, new Set([clip(a, 1), clip(c)]))?.unit).toBe(a);
    expect(beginOf(L({ clips: heard(...stepClips(a, 2)) }), shop, new Set())).toMatchObject({ unit: a, way: 'start', clip: clip(a) }); expect(beginOf(L(), temple.filter((u) => onlyQuiz(UNITS[u])), new Set())).toBeNull();
  });
  it('听过：听完过一段才算，停在半路、跳过去的不算', () => { expect(heardIn(L({ clips: heard(clip(a)) }), a)).toBe(true); expect(heardIn(L({ clips: heard(clip(a)) }), b)).toBe(false); expect(heardIn({ clips: { [clip(a)]: { heard: 0, at: 1, passed: 1 } } }, a)).toBe(false); });
});
