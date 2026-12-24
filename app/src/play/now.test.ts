import { describe, expect, it } from 'vitest';
import type { Clip } from '../types';
import { beforeOf, headingOf, nowOf, wayLine } from './now';
import { WAYS } from './steps';

const line = (isMe: boolean, ja: string, q?: string) => ({ speaker: isMe ? '王' : '店员', isMe, ja, zh: '', kana: ja, recording: 'x', q });
const clip = { id: '1.1-01', lines: [line(false, '袋は'), line(true, '大丈夫です')] } as unknown as Clip;
const base = { clip, lost: null, line: 0, phase: 'line' as const, waiting: false, hush: 0, playing: true, loading: false, solo: null, ended: false, error: null, offline: false, weak: false, slept: false, lap: 1, model: false };
describe('大按钮和上面那一行', () => {
  const at = (v: object, gap: 0 | 1.5 | 'wait' = 0) => { const x = nowOf({ ...base, ...v }, { gap, laps: 2, mine: 'play' }); return [x.main, x.text, x.tone, x.ring]; };
  it('放着：写是谁、第几句', () => expect(at({})).toEqual(['pause', '店员 · 第 1 句，共 2 句', 'calm', 0]));
  it('自己那句写「你」，不写名字', () => expect(at({ line: 1 })[1]).toBe('你 · 第 2 句，共 2 句'));
  it('一句一停：等他点', () => expect(at({ playing: false, waiting: true, phase: 'gap' }, 'wait')).toEqual(['next', '店员 · 第 1 句，共 2 句', 'calm', 0]));
  it('接话：轮到他', () => expect(at({ playing: false, waiting: true, phase: 'turn', line: 1 }, 'wait')).toEqual(['said', '轮到你', 'you', 0]));
  it('跟读：留空有倒数', () => expect(at({ phase: 'gap', hush: 3 }, 1.5)).toEqual(['pause', '跟着说', 'you', 3]));
  it('没有录音的，写明是手机念的', () => { const c = { ...clip, lines: [{ ...clip.lines[0], recording: '' }] } as Clip; expect(at({ clip: c })[1]).toBe('手机念的 · 第 1 句，共 1 句'); });
  it('说完放示范；一段放两遍', () => { expect(at({ line: 1, model: true })[1]).toBe('示范'); expect(at({ phase: 'between', lap: 2, hush: 2 }).slice(1)).toEqual(['第 2 遍，共 2 遍', 'calm', 2]); expect(at({ phase: 'between', hush: .4 })[3]).toBe(0); });
  it('换口气的停顿不倒数', () => expect(at({ phase: 'gap', hush: .35 }, 1.5)[3]).toBe(0));
  it('放完了；定时到了停的', () => { expect(at({ playing: false, ended: true })[0]).toBe('again'); expect(at({ playing: false, slept: true, ended: true })[1]).toBe('时间到，停了'); });
  it('读不到录音：没网、有网只是慢，写的不一样', () => expect([at({ offline: true })[1], at({ offline: true, weak: true })[1]]).toEqual(['没网，这段没存，连上接着放', '录音加载得慢，还在等']));
  it('停着：还是写第几句', () => expect(at({ playing: false, line: 1 }).slice(0, 2)).toEqual(['play', '你 · 第 2 句，共 2 句']));
});
describe('顶上写在放什么', () => {
  const by = (places: string[]) => ({ by: 'filter' as const, filter: { places, levels: [], fresh: false, order: 'mix' as const }, seed: 0 });
  const head = (src: Parameters<typeof headingOf>[0]['src'], ids = ['1.1-01', '1.1-02'], c = clip, line = 0) => { const x = headingOf({ src, ids, at: 0, line }, c, { '1.1-Q1': '问你要不要袋子' }); return `${x.name}｜${x.at}`; };
  it('一处、两处、好几处、全部', () => expect([['1'], ['1', '5.3'], ['1.1', '1.2', '5', '4'], []].map((p) => head(by(p)).split('｜')[0])).toEqual(['便利店', '便利店、诊所', '3 个地方', '16 个地方']));
  it('只有一段、第几段', () => { expect(head(by(['1']))).toBe('便利店｜第 1 段，共 2 段'); expect(head({ by: 'link' }, ['1.1-01'])).toBe('便利店｜1 段'); });
  it('插进来听别的时，写回到哪里', () => {
    const b = (src: Parameters<typeof headingOf>[0]['src'], ids: string[], at: number, line = 0) => beforeOf({ src, ids, at, line, loop: 'list' });
    expect(b(by(['7']), ['7.1-01', '7.1-02', '7.1-03'], 2)).toBe('回到公司，第 3 段'); expect(b({ by: 'book' }, ['book'], 0, 4)).toBe('回到手帐，第 5 句');
  });
  it('手帐、问法', () => {
    expect(head({ by: 'book' }, ['book'], clip, 1)).toBe('手帐｜第 2 条，共 2 条');
    expect(head({ by: 'ask' }, ['ask/1.1-Q1'])).toBe('要不要袋子｜2 种问法');
    expect(head({ by: 'ask' }, ['asks/1.1'], { ...clip, lines: [line(false, '袋', '1.1-Q1')] } as unknown as Clip)).toBe('要不要袋子｜便利店 · 第 1 句，共 1 句');
  });
});
describe('现在怎么放，写成一行', () => {
  it('平常的连着听不写', () => expect(wayLine(WAYS.flow)).toBe(''));
  it('四种放法写名字', () => expect([WAYS.stop, WAYS.echo, WAYS.role].map(wayLine)).toEqual(['一句一停', '跟读', '接话']));
  it('每段几遍、放完停不停，跟平常不一样才写', () => expect([{ ...WAYS.stop, laps: 2 as const }, { ...WAYS.flow, laps: 3 as const, next: false }, { ...WAYS.echo, next: true }].map(wayLine)).toEqual(['一句一停 · 每段 2 遍', '每段 3 遍 · 放完一段停下', '跟读 · 放完一段接着放']));
  it('自己拨的，拨了什么写什么', () => expect([{ ...WAYS.flow, times: 2 as const }, { ...WAYS.flow, gap: 2 as const, mine: 'quiet' as const, next: false }].map(wayLine)).toEqual(['每句 2 遍', '句后留空「长」 · 你的话空出来 · 放完一段停下']));
});
