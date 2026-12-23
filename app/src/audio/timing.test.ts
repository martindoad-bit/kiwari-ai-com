import { describe, expect, it } from 'vitest';
import { LEAD, clampLine, lineAt, micMessage, nextEdge, pickMime, rateOf, seekOf, stopOf } from './timing';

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

describe('倍速', () => {
  const PACES = [1, 0, -1] as const;
  it('对方随段落快慢，平常的段落基础档慢一点，再乘用户倍速', () => {
    expect(PACES.map((pace) => rateOf({ pace, lv: 2 }, false, 1))).toEqual([1.18, 1, 0.8]);
    expect(PACES.map((pace) => rateOf({ pace, lv: 1 }, false, 1))).toEqual([1.18, 0.88, 0.8]);
    expect(rateOf({ pace: 1, lv: 4 }, false, 1.5)).toBeCloseTo(1.77);
  });
  it('放慢时再乘 0.85，最慢 0.68', () => {
    expect(PACES.map((pace) => rateOf({ pace, lv: 3 }, false, 1, true)).map((x) => +x.toFixed(3))).toEqual([1.003, 0.85, 0.68]);
    expect(rateOf({ pace: 0, lv: 1 }, false, 1, true)).toBeCloseTo(0.748);
    expect(rateOf({ pace: -1, lv: 1 }, false, 0.8, true)).toBeCloseTo(0.544); // 用户自己调的倍速另算
  });
  it('自己的示范永远原速', () => {
    for (const pace of PACES) for (const slow of [false, true]) expect(rateOf({ pace, lv: 1 }, true, 1.25, slow)).toBe(1.25);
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
    expect(micMessage('NotAllowedError')).toBe('麦克风没开。去浏览器设置里允许，或者不录，直接说');
  });
});
