import { describe, expect, it } from 'vitest';
import { LEAD, clampLine, lineAt, micMessage, nextEdge, pickMime, rateOf, seekOf, slowly, stopOf } from './timing';

// 1.1-12
const S = [0, 2.626, 5.27333, 6.47, 7.83733, 10.11133, 12.35333, 14.446, 15.57867];

describe('行号', () => {
  it('开头、每句开始、句子中间、结尾之后', () => {
    expect(lineAt(S, 0)).toBe(0);
    S.forEach((s, i) => { expect(lineAt(S, s)).toBe(i); expect(lineAt(S, s + 0.5)).toBe(i); });
    expect(lineAt(S, 999)).toBe(8);
    expect(lineAt([0], 5)).toBe(0);
  });
  it('只提前 LEAD 秒换，误差小于 0.15 秒', () => {
    expect(LEAD).toBeLessThan(0.15);
    for (let i = 1; i < S.length; i++) { expect(lineAt(S, S[i] - LEAD - 0.001)).toBe(i - 1); expect(lineAt(S, S[i] - LEAD + 0.001)).toBe(i); }
  });
  it('从第 i 句放起，行号就是 i', () => { S.forEach((_, i) => expect(lineAt(S, seekOf(S, i))).toBe(i)); });
  it('越界的行号收回来', () => { expect([-3, 2, 99, NaN].map((i) => clampLine(S, i))).toEqual([0, 2, 8, 0]); });
});

describe('停止点', () => {
  it('在这一句的声音结束以后、下一句开始以前', () => {
    // 实测：上一句的声音最晚在下一句 starts 之前 0.356 秒结束
    for (let i = 0; i + 1 < S.length; i++) { const t = stopOf(S, i)!; expect(t).toBeGreaterThan(S[i + 1] - 0.35); expect(t).toBeLessThan(S[i + 1] - LEAD); expect(lineAt(S, t)).toBe(i); }
  });
  it('最后一句放到录音结束', () => { expect(stopOf(S, 8)).toBeNull(); expect(stopOf([0], 0)).toBeNull(); });
  it('下一个时间点：换行号和停下，取早的', () => {
    expect(nextEdge(S, 0, null)).toBeCloseTo(2.546);
    expect(nextEdge(S, 0, stopOf(S, 0))).toBeCloseTo(2.426);
    expect(nextEdge(S, 16, null)).toBeNull();
  });
});

describe('速度', () => {
  const PACES = [1, 0, -1] as const, r = (pace: 'slow' | 'normal' | 'fast', me = false) => PACES.map((p) => +rateOf({ pace: p }, me, pace).toFixed(3));
  it('拨在平常就是原速：没有别处偷偷再乘', () => expect(rateOf({ pace: 0 }, false, 'normal')).toBe(1));
  it('场合写着说得快、说得慢的，再乘一点；合起来 0.7 到 1.3', () => expect([r('slow'), r('normal'), r('fast')]).toEqual([[0.935, 0.85, 0.722], [1.1, 1, 0.85], [1.3, 1.2, 1.02]]));
  it('你说的那几句只跟着他拨的走', () => expect([r('slow', true), r('normal', true), r('fast', true)]).toEqual([[0.85, 0.85, 0.85], [1, 1, 1], [1.2, 1.2, 1.2]]));
  it('一种问法、一个示范，没有哪段对话的，也算得出', () => expect([rateOf(null, false, 'slow'), rateOf(undefined, true, 'fast')]).toEqual([0.85, 1.2]));
  it('没听懂的慢放：一定比刚才慢，除非已经最慢了', () => {
    for (const p of ['slow', 'normal', 'fast'] as const) for (const x of PACES) { const now = rateOf({ pace: x }, false, p); expect(slowly(now)).toBeLessThan(now); expect(slowly(now)).toBeGreaterThanOrEqual(0.7); }
    expect([slowly(1.3), slowly(1), slowly(0.85)]).toEqual([0.8, 0.8, 0.7]);
  });
});

describe('录音', () => {
  it('Safari 用 mp4，别的用 webm，都不行就不指定', () => {
    expect(pickMime(() => true, true)).toBe('audio/mp4');
    expect(pickMime(() => true, false)).toBe('audio/webm;codecs=opus');
    expect(pickMime((t) => t === 'audio/mp4', false)).toBe('audio/mp4');
    expect(pickMime(() => false, true)).toBeNull();
  });
  it('每种原因有自己的说明', () => {
    expect(new Set(['NotAllowedError', 'NotFoundError', 'NotReadableError'].map(micMessage)).size).toBe(3);
    expect(micMessage('NotAllowedError')).toContain('麦克风没开');
  });
});
