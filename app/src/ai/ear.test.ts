/** 麦克风上面那一句：说的得是真的。认字本身的测试在 src/audio/dictate.test.ts */
import { expect, it } from 'vitest';
import { voice } from '../copy';
import { lineOf } from './parts';

const words = { denied: '没给', failed: '没成' }, via = 'phone' as const, un = { state: 'unheard', error: 'failed', via } as const;
it('在听、在认、没听到，各写各的；没点的时候不写', () => {
  expect(lineOf({ state: 'listening', error: null, via }, null, false, words)).toBe(voice.on);
  expect(lineOf({ state: 'listening', error: null, via: 'cloud' }, null, false, words)).toBe(voice.onCloud);
  expect(lineOf({ state: 'thinking', error: null, via }, null, false, words)).toBe(voice.wait);
  expect(lineOf(un, null, false, words)).toBe(voice.none);
  expect(lineOf({ state: 'idle', error: null, via }, null, false, words)).toBeNull();
});
it('还在开麦：不写在听；真在等他点允许才写等', () => {
  expect(lineOf({ state: 'opening', error: null, via }, null, false, words)).toBeNull();
  expect(lineOf({ state: 'opening', error: null, via }, null, true, words)).toMatch('允许');
});
it('没连上网才说没网：份用完了、太忙、登录过期，都不说成没网', () => {
  expect(lineOf(un, 'net', false, words)).toBe(voice.net);
  for (const why of ['full', 'busy', 'broken', 'out', 'big'] as const) expect(lineOf(un, why, false, words)).toBe('没成');
});
it('没给麦克风、这台设备认不了日语', () => {
  expect(lineOf({ state: 'idle', error: 'denied', via }, null, false, words)).toBe('没给');
  expect(lineOf({ state: 'idle', error: 'failed', via }, null, false, words)).toBe('没成');
});
