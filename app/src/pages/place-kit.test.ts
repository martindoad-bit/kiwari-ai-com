import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, soloIn, UNIT_ORDER, UNITS, wasAt } from '../content';
import { home } from '../copy';
import { FIRST } from '../data/first';
import type { Unit } from '../types';
import { pathOf, upOf } from '../world/names';
import { OTHERS, TOWN } from '../world/town';
import { hasSay, nobody, onlyQuiz, pilesOf, playable, tilesOf } from './place-kit';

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
      const x = pilesOf(h.id), all = [...x.easy, ...x.twist, ...x.long];
      expect([...x.easy, ...x.twist].map((c) => c.id).sort(), h.id).toEqual(h.clips.map((c) => c.id).sort());
      for (const c of all) expect(c.s, c.id).toBeTruthy(); for (const c of x.long) long.add(c.id);
    }
    expect(LONGS.filter((l) => !long.has(l.id)).map((l) => l.id)).toEqual([]);
  });
});
it('提到最前面的几段：真有，真在最前面，一段不重；列表、放的先后是同一张单子', () => {
  for (const [u, ids] of Object.entries(FIRST)) {
    const x = pilesOf(u), all = [...x.easy, ...x.twist].map((c) => c.id);
    expect(x.easy.slice(0, ids.length).map((c) => c.id), u).toEqual(ids); expect([...all].sort(), u).toEqual(UNITS[u].clips.map((c) => c.id).sort()); expect(x.easy.slice(ids.length).every((c) => c.lv < 3), u).toBe(true);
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
