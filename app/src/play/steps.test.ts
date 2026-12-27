import { describe, expect, it } from 'vitest';
import type { Way } from '../types';
import { after, enter, goesOn, isEcho, playOf, restOf, straight, wayOf, type Act, type Ctx, type Play } from './steps';

const lines = [{ isMe: false, ja: '袋はご利用ですか' }, { isMe: true, ja: '大丈夫です' }, { isMe: false, ja: '108円です' }, { isMe: true, ja: 'はい' }];
const ctx = (p: Partial<Play> = {}, o: Partial<Ctx> = {}): Ctx => ({ play: { mode: 'listen', stop: false, loop: false, ...p }, lines, len: () => 2, ...o });
/** 一直往下走，记下每一步。等他点的地方当成点了 */
const walk = (c: Ctx, n = 20) => {
  const out: string[] = []; let a: Act = enter(c, 0);
  while (out.length < n) {
    if (a.do === 'end') { out.push('end'); break; }
    if (a.do === 'line') { out.push(`${a.line}${a.round > 1 ? `x${a.round}` : ''}`); a = after(c, a); }
    else { if (a.do === 'wait') out.push(a.as === 'turn' ? `?${a.line}` : '…'); else if (a.as === 'echo') out.push('~'); a = a.then; }
  }
  return out.join(' ');
};
describe('一句放完以后', () => {
  it('听：一句接一句', () => expect(walk(ctx())).toBe('0 1 2 3 end'));
  it('每句停一下，最后一句放完就结束', () => expect(walk(ctx({ stop: true }))).toBe('0 … 1 … 2 … 3 end'));
  it('换你说：你的话停下来等，说完放一遍示范；光应一声的照放', () => expect(walk(ctx({ mode: 'role' }))).toBe('0 ?1 1 2 3 end'));
  it('换你说，要跟着说的：示范后面空几秒，最后一句也空；换成了「听」就不空；没说要跟的，照旧', () => {
    const c = ctx({ mode: 'role' }), cur = { line: 1, round: 1, echo: true } as const, tail = ctx({ mode: 'role' }, { lines: lines.slice(0, 2) }), hush = { do: 'hush', as: 'echo', secs: 0.8 + 2 * 1.3, line: 1 };
    expect(after(c, cur)).toEqual({ ...hush, then: { do: 'line', line: 2, round: 1 } }); expect(after(tail, cur)).toEqual({ ...hush, then: { do: 'end' } });
    expect(after(ctx(), cur)).toEqual(after(ctx(), { line: 1, round: 1 })); expect(after(c, { line: 1, round: 1 })).toMatchObject({ as: 'gap', secs: 0.4 }); expect(after(tail, { line: 1, round: 1 })).toEqual({ do: 'end' });
  });
  it('跟读：只在你的话后面空着，店员的敬语不用跟，光应一声的也不用', () => expect(walk(ctx({ mode: 'echo' }))).toBe('0 1 ~ 2 3 end'));
  it('跟读一段你没开口的（广播、问法）：每句后面都空着', () => expect(walk(ctx({ mode: 'echo' }, { lines: lines.filter((l) => !l.isMe) }))).toBe('0 ~ 1 ~ end'));
  it('整段里你只应了一声的：那一声也算', () => { const c = ctx({ mode: 'role' }, { lines: [lines[0], lines[3]] }); expect(walk(c)).toBe('0 ?1 1 end'); expect(isEcho({ ...c, play: { ...c.play, mode: 'echo' } }, 1)).toBe(true); });
  it('连着放：一句两遍，中间空一句', () => { const c = ctx({}, { twice: true }); expect(walk(c)).toBe('0 0x2 1 1x2 2 2x2 3 3x2 end'); expect(after(c, { line: 0, round: 1 })).toMatchObject({ do: 'hush', secs: 2 }); });
  it('慢：每句后面多停半句；跟读空几秒跟句子长短走', () => {
    expect([after(ctx({}, { slow: true }), { line: 0, round: 1 }), after(ctx(), { line: 0, round: 1 }), after(ctx({ mode: 'echo' }), { line: 1, round: 1 })].map((a) => a.do === 'hush' && a.secs)).toEqual([1, 0.4, 0.8 + 2 * 1.3]);
  });
});
describe('记录里的开关', () => {
  const all: Play[] = [{ mode: 'listen', stop: false, loop: false }, { mode: 'listen', stop: true, loop: true }, { mode: 'echo', stop: false, loop: false }, { mode: 'role', stop: false, loop: true }];
  it('写进去再读出来是一样的', () => expect(all.map((p) => playOf(wayOf(p)))).toEqual(all));
  it('以前拨过的，归到最像的一种；循环一句的，不循环了', () => {
    const way = (w: Partial<Way>) => playOf({ loop: 'list', times: 1, gap: 0, mine: 'play', next: true, laps: 1, rest: 1, ...w } as Way);
    expect(way({ gap: 2, times: 3, laps: 2 })).toEqual({ mode: 'echo', stop: false, loop: false }); expect(way({ mine: 'quiet', loop: 'line' })).toEqual({ mode: 'role', stop: false, loop: false }); expect(way({ gap: 'wait' }).stop).toBe(true);
  });
  it('换你说、每句停一下，走完一段停下', () => expect(all.map(goesOn)).toEqual([true, false, true, false]));
});
it('中间不停的才放整段录音', () => {
  const t = { track: { path: 'a', starts: [0] } };
  expect([straight(ctx(), t), straight(ctx({ loop: true }), t), straight(ctx({ stop: true }), t), straight(ctx({}, { slow: true }), t), straight(ctx({}, { twice: true }), t), straight(ctx(), { track: null })]).toEqual([true, true, false, false, false, false]);
});
it('段和段之间，够看一眼场合', () => expect([restOf(''), restOf('一'.repeat(24)), restOf('一'.repeat(99))]).toEqual([2, 2.8, 3.5]));
