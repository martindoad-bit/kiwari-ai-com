import { describe, expect, it } from 'vitest';
import { faceOf } from './shown';

const lines = [{ isMe: false, ja: '袋はご利用ですか' }, { isMe: true, ja: '大丈夫です' }, { isMe: false, ja: '108円です' }];
const at = (i: number, o: object = {}, seen: { ja?: number[]; zh?: number[] } = {}) => { const f = faceOf({ show: 'none', mode: 'listen', twice: false, lines, i, at: { line: 0, phase: 'line', round: 1 }, seen: { ja: [], zh: [], ...seen }, ...o }); return `${f.ja ? '日' : ''}${f.zh ? '中' : ''}`; };
describe('一句的字露到哪', () => {
  it('照「字」那一档；以前的「只看中文」当成两样都看', () => expect((['none', 'ja', 'zh', 'cn'] as const).map((show) => at(0, { show }))).toEqual(['', '日', '日中', '日中']));
  it('单独点开过的，盖着也露着', () => expect([at(0, {}, { ja: [0] }), at(0, {}, { ja: [0], zh: [0] }), at(1, {}, { ja: [0] })]).toEqual(['日', '日中', '']));
  it('换你说：没轮到的盖着，字都开着也盖；轮到了只给中文；说完两样都有', () => {
    const o = { mode: 'role', show: 'zh' }, w = (line: number, phase: string) => at(1, { ...o, at: { line, phase, round: 1 } }, { ja: [1] });
    expect([w(0, 'line'), w(1, 'turn'), w(1, 'line'), w(2, 'line')]).toEqual(['', '中', '日中', '日中']); expect(at(2, o)).toBe('日中');
  });
  it('跟读：空着给你说的那几秒亮出日文，放的时候、过了都照原来的盖着', () => { const w = (line: number, phase: string) => at(1, { mode: 'echo', at: { line, phase, round: 1 } }); expect([w(1, 'line'), w(1, 'echo'), w(2, 'line')]).toEqual(['', '日', '']); });
  it('连着放：第一遍没有字，第二遍有', () => { const o = (round: number) => ({ twice: true, at: { line: 1, phase: 'line', round } }); expect([at(0, o(1)), at(1, o(1)), at(1, o(2)), at(2, o(2))]).toEqual(['日中', '', '日中', '']); });
});
