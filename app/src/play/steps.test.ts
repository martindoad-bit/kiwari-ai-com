import { describe, expect, it } from 'vitest';
import { after, enter, straight, wayName, WAYS, type Act, type Ctx } from './steps';
import type { Way } from '../types';

const lines = [{ isMe: false, ja: '袋はご利用ですか' }, { isMe: true, ja: '大丈夫です' }, { isMe: false, ja: '108円です' }, { isMe: true, ja: 'はい' }];
const ctx = (way: Partial<Way>, range: [number, number] | null = null): Ctx => ({ way: { ...WAYS.flow, ...way }, lines, len: () => 2, range });
/** 一直往下走，记下每一步。等他点的地方当成点了 */
const walk = (c: Ctx, n: number) => {
  const out: string[] = []; let a: Act = enter(c, c.range?.[0] ?? 0);
  while (out.length < n) {
    if (a.do === 'end') { out.push('end'); break; }
    if (a.do === 'line') { out.push(`${a.line}${a.round > 1 ? `x${a.round}` : ''}`); a = after(c, a); }
    else { if (a.as === 'turn') out.push(`${a.do}!${a.line}`); else if (a.do === 'wait') out.push('…'); a = a.then; }
  }
  return out.join(' ');
};
describe('一句放完以后', () => {
  it('平常一句接一句', () => expect(walk(ctx({}), 9)).toBe('0 1 2 3 end'));
  it('每句放三遍', () => expect(walk(ctx({ times: 3 }), 7)).toBe('0 0x2 0x3 1 1x2 1x3 2'));
  it('一句一停，最后一句放完就结束', () => expect(walk(ctx(WAYS.stop), 20)).toBe('0 … 1 … 2 … 3 end'));
  it('接话：你的话停下来等，说完放一遍示范；光应一声的照放', () => expect(walk(ctx(WAYS.role), 20)).toBe('0 wait!1 1 2 3 end'));
  it('接话不要示范', () => expect(walk(ctx({ ...WAYS.role, mine: 'quiet' }), 20)).toBe('0 wait!1 2 3 end'));
  it('接话时每句放两遍，示范只放一遍', () => expect(walk(ctx({ ...WAYS.role, times: 2 }), 7)).toBe('0 0x2 wait!1 1 2 2x2 3'));
  it('接话不等人：按这句的长度留空', () => { const a = enter(ctx({ mine: 'quiet' }), 1); expect(a).toMatchObject({ do: 'hush', as: 'turn', line: 1 }); expect((a as { secs: number }).secs).toBeGreaterThan(2.5); });
  it('这句循环', () => expect(walk(ctx({ loop: 'line' }), 3)).toBe('0 0 0'));
  it('这句循环，接话时轮到你：先说，再放示范，一直这样', () => { const c = ctx({ ...WAYS.role, loop: 'line' }); expect(after(c, { line: 1, round: 1 })).toMatchObject({ do: 'hush', then: { do: 'wait', as: 'turn', line: 1, then: { do: 'line', model: true } } }); });
  it('跟读：光应一声的不留空；开着放慢，换口气的时间长一点', () => { expect(after(ctx(WAYS.echo), { line: 3, round: 1 }).do).toBe('end'); expect(after({ ...ctx({ gap: 0 }), slow: true }, { line: 0, round: 1 })).toMatchObject({ secs: 0.8 }); });
  it('这段循环', () => expect(walk(ctx({ loop: 'clip' }), 6)).toBe('0 1 2 3 0 1'));
  it('只放第 2 到第 3 句', () => expect(walk(ctx({}, [1, 2]), 5)).toBe('1 2 1 2 1'));
  it('只放一句，这句又是你的：接话时也不会死循环', () => expect(walk(ctx(WAYS.role, [1, 1]), 3)).toBe('wait!1 1 1'));
  it('留空跟句子长短走', () => expect(after(ctx({ gap: 1.5 }), { line: 0, round: 1 })).toMatchObject({ do: 'hush', secs: 0.8 + 2 * 1.3 }));
});
it('认得出四种放法；循环不影响', () => {
  expect(wayName(WAYS.echo)).toBe('echo'); expect(wayName({ ...WAYS.stop, loop: 'line' })).toBe('stop'); expect(wayName({ ...WAYS.flow, times: 2 })).toBeNull();
});
it('中间不停的才放整段录音', () => {
  const t = { track: { path: 'a', starts: [0] } };
  expect([straight(ctx({}), t), straight(ctx({ times: 2 }), t), straight(ctx({}), { track: null }), straight(ctx({}, [0, 1]), t)]).toEqual([true, false, false, false]);
});
