import { expect, it } from 'vitest';
import type { Clip } from '../types';
import { atEnd, nowOf } from './now';

const base = { clip: {} as Clip, bad: null, phase: 'line' as const, waiting: false, hush: 0, playing: true, loading: false, ended: false, error: null, offline: false, weak: false, before: null };
const at = (v: object, more = true) => { const x = nowOf({ ...base, ...v }, more); return [x.main, x.note, x.ring]; };
it('放着就是停，停着就是放；还没出声的转圈', () => expect([at({}), at({ playing: false }), at({ loading: true }), at({ clip: null })].map((x) => x[0])).toEqual(['pause', 'play', 'load', 'load']));
it('每句停一下：还是放；换你说轮到他：说完了', () => expect([at({ playing: false, waiting: true, phase: 'gap' })[0], at({ playing: false, waiting: true, phase: 'turn' })[0]]).toEqual(['play', 'said']));
it('跟读空着的时候有倒数，平常换口气的没有', () => expect([at({ phase: 'echo', hush: 3 })[2], at({ phase: 'gap', hush: 0.4 })[2], at({ phase: 'between', hush: 2 })[2]]).toEqual([3, 0, 0]));
it('放完了：后面还有就往下走，没有了才是再来一遍', () => expect([at({ playing: false, ended: true })[0], at({ playing: false, ended: true }, false)[0]]).toEqual(['play', 'again']));
it('放不出来才说话：没网、有网只是慢、坏了，写的不一样', () => { const xs = [at({ offline: true }), at({ offline: true, weak: true }), at({ playing: false, error: 'x' })].map((x) => x[1]); expect(new Set(xs).size).toBe(3); expect(xs.every(Boolean)).toBe(true); expect(at({})[1]).toBe(''); });
it('停在结尾：又点开一句在放，也还在结尾；拼起来的一批没有结尾', () => { const clip = { id: '1.1-01' } as Clip; expect([atEnd({ clip, ended: true, solo: null }), atEnd({ clip, ended: false, solo: { line: 0, end: true } }), atEnd({ clip, ended: false, solo: { line: 0 } }), atEnd({ clip: { id: 'hands/x' } as Clip, ended: true, solo: null }), atEnd({ clip: null, ended: true, solo: null })]).toEqual([true, true, false, false, false]); });
