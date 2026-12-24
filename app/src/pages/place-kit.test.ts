import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNITS } from '../content';
import { headOf } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn, Unit, Want } from '../types';
import { hasTool, pickedIn, talkClip, TOOLS, toolPath, windowOf } from './place-kit';

const read = (id: string) => JSON.parse(readFileSync(new URL(`../../site/content/${id}.json`, import.meta.url), 'utf8')) as Unit;
describe('地方页的工具', () => {
  it('说有的，内容里真的有；内容里有的，都说得出来', () => {
    for (const h of Object.values(UNITS)) {
      const u = read(h.id);
      expect(hasTool(h, 'phrases'), h.id).toBe(u.asks.length > 0);
      expect(hasTool(h, 'mine'), h.id).toBe(u.say.some((p) => p.recording));
      expect(hasTool(h, 'quiz'), h.id).toBe(u.tests.length + u.bank.length > 0);
      if (hasTool(h, 'words')) expect(u.keywords.length, h.id).toBeGreaterThan(0);
    }
  });
  it('每件事至少有一样能做的', () => { for (const h of Object.values(UNITS)) expect(h.clips.length > 0 || TOOLS.some((t) => hasTool(h, t)), h.id).toBe(true); });
  it('聊的那一段真的有；照挑的难度，听过的从最近听的那段聊起', () => {
    const none = emptyLearn(), L = (clips: Learn['clips']) => ({ ...none, clips });
    for (const h of Object.values(UNITS)) if (hasTool(h, 'talk')) for (const levels of [[], [4], ['long']] as Want[][]) expect(headOf(talkClip(none, h, { levels })), h.id).toBeTruthy();
    expect(headOf(talkClip(none, UNITS['1.1'], { levels: [4] }))!.lv).toBe(4);
    expect(talkClip(L({ '1.1-09': { heard: 1, at: 5 }, '1.1-12': { heard: 2, at: 9 } }), UNITS['1.1'], { levels: [] })).toBe('1.1-12');
    // 听过的不是他挑的那个难度，就不用
    const lv = headOf('1.1-12')!.lv, other: Want = lv === 4 ? 3 : 4;
    expect(headOf(talkClip(L({ '1.1-12': { heard: 2, at: 9 } }), UNITS['1.1'], { levels: [other] }))!.lv).toBe(other);
  });
  it('几件事一起去，地址里带着是哪几件', () => {
    const hs = [UNITS['5.1'], UNITS['5.3']], l = emptyLearn();
    expect(toolPath(hs, 'phrases', l, { levels: [] })).toBe('/unit/5.1/phrases?units=5.1,5.3');
    expect(toolPath(hs, 'mine', l, { levels: [] })).toBe('/unit/5.1/phrases?units=5.1,5.3&ask=say');
    expect(toolPath(hs.slice(1), 'quick', l, { levels: [] })).toBe('/unit/5.3/quick');
  });
  it('接着放的那段前面最多留两段', () => { expect([0, 4, 5, 40].map(windowOf)).toEqual([0, 0, 3, 38]); });
  it('一件都没挑就是全部', () => {
    expect(pickedIn(5, { places: ['5'] })).toMatchObject({ all: true }); expect(pickedIn(5, { places: ['5'] }).on).toHaveLength(7);
    expect(pickedIn(5, { places: ['5.3', '5.1'] }).on.map((h) => h.id)).toEqual(['5.1', '5.3']);
  });
});
