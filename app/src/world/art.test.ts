import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { artOf, FOCUS, PEOPLE, SCENE_ART, unitArtOf } from './art';

/** v3 包的场合背景（tools/make-art.py 的 ROOM3）：听之前只给场合，这十二张里没有人，都是大白天 */
const NEW = ['p-post', 'p-bank', 'p-pharmacy', 'p-supermarket', 'p-selfcheckout', 'p-platform', 'p-taxi', 'p-cafe', 'p-exam-room', 'p-front-door', 'p-phonebooth', 'p-switchboard'];

it('新画的十二张都在，都写了留哪一截，画里没有人', () => {
  for (const a of NEW) { expect(existsSync(new URL(`../../site/art/${a}.webp`, import.meta.url)), a).toBe(true); expect(FOCUS[a], a).toBeGreaterThan(0); expect(PEOPLE[a], a).toBeUndefined(); }
  for (const a of Object.keys(PEOPLE)) expect(a, a).toMatch(/^s-/);
});
it('各有各的画：超市不是便利店，站台上没有车，诊室里没有人，银行的叫号不放役所', () => {
  const at: Record<string, string> = {
    '1.1-36': 'p-supermarket', '1.1-02': 'p-store', '1.3-03': 'p-selfcheckout', '4.5-01': 'p-platform', '4.2-03': 'p-platform', '4.2-01': 'p-station', '4.3-04': 'p-taxi', '2.4-01': 'p-cafe',
    '5.3-01': 'p-exam-room', '5.4-01': 'p-exam-room', '5.2-01': 'p-clinic', '6.1-01': 'p-front-door', '6.1-03': 'p-entry', '14.3-01': 'p-switchboard', '0.8-01': 'p-bank', '0.8-06': 'p-window', '0.1-27': 'p-post', '0.8-05': 'p-pharmacy',
  };
  for (const [id, a] of Object.entries(at)) expect(artOf(id), id).toBe(a);
  expect([SCENE_ART[10], SCENE_ART[14], SCENE_ART[16], SCENE_ART[17], SCENE_ART[18]]).toEqual(['p-phonebooth', 'p-switchboard', 'p-bank', 'p-pharmacy', 'p-post']);
  expect(['4.3', '5.3', '5.4', '1.3', '2.4', '4.5', '6.5'].map(unitArtOf)).toEqual(['p-taxi', 'p-exam-room', 'p-exam-room', 'p-selfcheckout', 'p-cafe', 'p-platform', 'p-front-door']);
});
it('对不上的宁可不放：便利店里的自助机、地铁站台、晚上和下雨打车、前面堵车、牙科、找座位、打出去的电话', () => {
  for (const id of ['1.3-01', '1.1-07', '4.5-03', '4.5-08', '4.3-01', '4.3-11', '4.3-20', '5.3-12', '5.4-08', '3.9-07', '14.1-01', '14.3-15', '10.1-01']) expect(artOf(id), id).toBeUndefined();
  // 话里说了「这么晚打扰」「晚上好」的，不放大白天的玄关
  for (const id of ['6.1-12', '6.5-07', '6.5-12']) expect(artOf(id), id).not.toBe('p-front-door');
});
it('一段只写一张：art.ts 的单子里，同一段、同一节不出现两回（后写的会悄悄盖掉先写的）', () => {
  const src = readFileSync(new URL('./art.ts', import.meta.url), 'utf8'), use = src.slice(src.indexOf('const USE'), src.indexOf('const whole'));
  const seen = new Map<string, string>(); let n = 0;
  for (const [, art, body] of use.matchAll(/'([a-z0-9-]+)': \{([^}]*)\}/g)) for (const [, unit, list] of body.matchAll(/'(\d+\.\d+)': '([^']*)'/g)) {
    const xs = list.split(' ').filter(Boolean), keys = !xs.length || xs[0].startsWith('-') ? [`${unit} 整节`] : xs.map((x) => `${unit}-${x}`);
    for (const k of keys) { expect(seen.get(k), `${k} 写在了 ${seen.get(k)} 和 ${art}`).toBeUndefined(); seen.set(k, art); n++; }
  }
  expect(n).toBeGreaterThan(250);
});
