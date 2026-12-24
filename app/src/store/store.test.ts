import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import type { Learn } from '../types';
import { emptyLearn } from './shape';

const KEY = 'kiwari.15', V14 = 'kiwari.14', V13 = 'kiwari.11.personal.1';
const R = { scene: 1, unit: null, want: 2 as const }, R2 = { scene: 2, unit: '2.1', want: 'long' as const };
const [C1, C2] = UNITS['1.1'].clips.map((c) => c.id);

let data: Map<string, string>, on: Record<string, (e?: unknown) => void>, full: boolean, visible: string;
/** 重新打开一次页面 */
async function open() {
  vi.resetModules(); on = {};
  return import('./index');
}
const stored = (): Learn => JSON.parse(data.get(KEY)!);

beforeEach(() => {
  data = new Map(); full = false; visible = 'visible';
  vi.useFakeTimers({ now: 1_000_000_000_000 });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k); },
    setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); data.set(k, v); },
  });
  const listen = (k: string, f: (e?: unknown) => void) => { on[k] = f; };
  vi.stubGlobal('window', {}); vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('document', { addEventListener: listen, get visibilityState() { return visible; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('读写', () => {
  it('攒一会儿再写；页面隐藏、关闭时马上写', async () => {
    const s = await open();
    s.update((l) => ({ ...l, range: R })); s.update((l) => ({ ...l, range: R2 }));
    expect(data.has(KEY)).toBe(false);
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ v: 15, range: R2 });
    s.setPrefs({ speed: 0.8 }); on.pagehide();
    expect(stored().prefs.speed).toBe(0.8);
    s.setPrefs({ noise: false }); visible = 'hidden'; on.visibilitychange();
    expect(stored().prefs.noise).toBe(false);
    expect((await open()).getLearn()).toEqual(s.getLearn());
  });
  it('存了再读，一项都不少', async () => {
    const s = await open();
    const clip = { heard: 3, at: 7, passed: 2, later: 5, studied: 6, said: 8, saidN: 2 };
    const note = { id: 'w:袋', kind: 'word' as const, ja: '袋', ruby: '{袋|ふくろ}', read: 'ふくろ', zh: '袋子', why: '要收费', mine: '便利店', from: { clip: C1, line: 0, ja: '袋は？', zh: '袋子呢', ruby: '{袋|ふくろ}は？', recording: 'a.mp3' }, at: 9, known: 10, again: 2 };
    const l: Learn = { ...emptyLearn(), range: R, recent: [{ scene: 1, unit: null }, { scene: 2, unit: '2.1' }], clips: { [C1]: clip }, book: [note], days: { 20000: { clips: 1, secs: 2, study: 3, notes: 4 } }, tests: { '1.1-T1': { first: true, last: false, at: 3 } }, prefs: { kana: false, zh: false, show: 'none', speed: 0.8, noise: false } };
    s.update(() => l); s.flush();
    expect((await open()).getLearn()).toEqual(l);
  });
  it('存不进去、读不出来，照样能用，也说得出来', async () => {
    const s = await open();
    s.update((l) => ({ ...l, range: R })); s.flush(); expect(s.isLost()).toBe(false);
    full = true; s.update((l) => ({ ...l, range: R2 })); s.flush(); on.visibilitychange();
    expect([s.getLearn().range, s.isLost()]).toEqual([R2, true]);
    full = false; s.setPrefs({ kana: false }); s.flush(); expect(s.isLost()).toBe(false);
    expect(stored()).toMatchObject({ range: R2, prefs: { kana: false } });
    vi.stubGlobal('localStorage', undefined);
    const t = await open(); t.update((l) => ({ ...l, range: R })); t.flush();
    expect(t.getLearn().range).toEqual(R);
  });
  it('坏数据不白屏：能用的留下，坏的补默认值', async () => {
    data.set(KEY, '{坏的');
    expect((await open()).getLearn()).toEqual(emptyLearn());
    data.set(KEY, JSON.stringify({ v: 15, range: { scene: 99, want: 2 }, recent: [{ scene: 1, unit: '2.1' }, 3, { scene: 1 }], clips: { [C1]: { heard: 2, at: 1, later: 'x' }, bad: 5 }, asks: [], tests: null, bank: { a: { last: 'x' } }, days: 3, book: [{ id: 'w:x' }, 3, { id: 'w:袋', ja: '袋', from: { clip: C1 } }, { id: 'w:袋', ja: '袋', from: { clip: C1 } }], prefs: { zh: 'no', speed: 99, show: 'all' } }));
    const l = (await open()).getLearn();
    expect(l).toMatchObject({ range: null, recent: [{ scene: 1, unit: null }], asks: {}, tests: {}, days: {}, prefs: { zh: true, kana: true, show: 'ja', speed: 1, noise: true } });
    expect(l.clips).toEqual({ [C1]: { heard: 2, at: 1 } });
    expect(l.book).toEqual([{ id: 'w:袋', kind: 'line', ja: '袋', zh: '', from: { clip: C1, line: 0, ja: '', zh: '', recording: '' }, at: 0, again: 0 }]);
  });
  it('多个标签页：以后写的为准，这边还没写的补在上面', async () => {
    const s = await open();
    s.update((l) => ({ ...l, range: R })); s.flush();
    const other = { ...stored(), range: R2 };
    s.setPrefs({ speed: 0.9 });
    data.set(KEY, JSON.stringify(other)); on.storage({ key: KEY, newValue: data.get(KEY) });
    expect(s.getLearn()).toMatchObject({ range: R2, prefs: { speed: 0.9 } });
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ range: R2, prefs: { speed: 0.9 } });
    on.storage({ key: '别的', newValue: null });
    expect(s.getLearn().range).toEqual(R2);
  });
});

describe('从上两版搬过来', () => {
  const v14 = {
    v: 14, unit: '5.3', recent: ['5.3', '5.1', '1.1', '没有'], units: { '5.3': { listen: 3, listens: 5, streak: 1, at: 9 } },
    clips: { [C1]: { heard: 2, feel: 0, at: 50, spoke: 2, spokeAt: 60 }, [C2]: { heard: 1, feel: 2, at: 70, spoke: 1, cued: true } },
    asks: { '1.1-Q1/0': { lv: 1, right: 1, wrong: 0, streak: 1, at: 5 } }, tests: { '1.1-T1': { first: false, last: true, at: 6 } }, bank: { '0.3-001': { right: 1, wrong: 1, last: true, ms: 800, at: 7 } },
    saved: [{ clip: C1, line: 1, ja: '袋', zh: '袋子', kana: 'ふくろ', ruby: '{袋|ふくろ}', isMe: false, recording: 'a.mp3', at: 80, why: 'missed' }, { clip: C1, line: 1, ja: '袋', zh: '袋子', kana: 'ふくろ', recording: 'a.mp3', at: 40, why: 'saved' }, { clip: '1.1-999', line: 0, ja: 'x', at: 1, why: 'saved' }],
    prefs: { kana: false, zh: { lost: true, check: false, list: false }, speed: 0.8, noise: false },
  };
  it('V14：场景和难度接着原来的，听过的、收藏的、答过的都在；旧的不动', async () => {
    data.set(V14, JSON.stringify(v14));
    const s = await open(), l = s.getLearn();
    expect(l.range).toEqual({ scene: 5, unit: null, want: 3 });
    expect(l.recent).toEqual([{ scene: 5, unit: null }, { scene: 1, unit: null }]);
    // 当时没听懂的放进「回头再听」；自己说出来过的算练过说
    expect(l.clips).toEqual({ [C1]: { heard: 2, at: 50, later: 50, said: 60, saidN: 1 }, [C2]: { heard: 1, at: 70 } });
    expect(l.book).toEqual([{ id: `l:${C1}/1`, kind: 'line', ja: '袋', ruby: '{袋|ふくろ}', read: 'ふくろ', zh: '袋子', from: { clip: C1, line: 1, ja: '袋', zh: '袋子', ruby: '{袋|ふくろ}', recording: 'a.mp3' }, at: 80, again: 0 }]);
    expect([l.asks, l.tests, l.bank]).toEqual([v14.asks, v14.tests, v14.bank]);
    expect(l.prefs).toEqual({ kana: false, zh: false, show: 'ja', speed: 0.8, noise: false });
    expect(data.get(V14)).toBe(JSON.stringify(v14));
    s.clearAll();
    expect((await open()).getLearn()).toEqual(emptyLearn());
  });
  it('V14 从来没选过小节：还是第一次', async () => { data.set(V14, JSON.stringify({ v: 14, unit: null, clips: {} })); expect((await open()).getLearn().range).toBeNull(); });
  it('V13：只在没有 V14 时用', async () => {
    const r = (id: string, correct: unknown, time: number) => ({ id, correct, time });
    const old = { last: '1.2', recent: ['1.2', '1.1'], heard: [C1, '9.9-99', 4], spoken: [C2], results: [r('1.1-T1', true, 30), r('1.1-T1', false, 10), r('0.3-001', false, 5), r('9.9-T1', true, 1), null], saved: [{ clip: C1, line: 0, ja: '袋ご利用ですか？', zh: '中', kana: 'か', recording: 'a.mp3', time: 123 }] };
    data.set(V13, JSON.stringify(old));
    const l = (await open()).getLearn();
    expect(l).toMatchObject({ range: { scene: 1, unit: null, want: 2 }, clips: { [C1]: { heard: 1, at: 0 }, [C2]: { heard: 1 } }, tests: { '1.1-T1': { first: false, last: true, at: 30 } }, bank: { '0.3-001': { wrong: 1 } } });
    expect(l.book.map((n) => [n.id, n.at])).toEqual([[`l:${C1}/0`, 123]]);
    data.delete(KEY); data.set(V14, JSON.stringify(v14)); expect((await open()).getLearn().range!.scene).toBe(5);
  });
  it('旧数据坏了就从头开始', async () => { data.set(V13, '[1]'); data.set(V14, '3'); expect((await open()).getLearn()).toEqual(emptyLearn()); });
});

describe('备份', () => {
  const file = (x: unknown) => ({ text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) }) as File;
  it('导出再恢复，一样；前两版的也能读', async () => {
    const s = await open(); s.update((l) => ({ ...l, range: R, clips: { [C1]: { heard: 1, at: 5 } } }));
    const back = await s.readBackup(file(await s.exportBackup().text()));
    expect(back).toMatchObject({ learn: s.getLearn(), heard: 1, notes: 0 });
    s.clearAll(); s.restoreBackup(back.learn); expect(stored().range).toEqual(R);
    expect((await s.readBackup(file({ app: 'kiwari', version: 14, at: 3, learn: { v: 14, unit: '1.1', clips: { [C1]: { heard: 1 } }, saved: [] } }))).learn.range!.scene).toBe(1);
    expect((await s.readBackup(file({ type: 'kiwari-learning', history: { heard: [C1, C2] } }))).heard).toBe(2);
  });
  it('读不了的说得出原因', async () => {
    const s = await open(), why = async (f: File) => s.readBackup(f).then(() => null, (e) => e.why);
    expect(await why({ text: async () => { throw 0; } } as unknown as File)).toBe('read');
    expect([await why(file('不是')), await why(file({ a: 1 }))]).toEqual(['other', 'other']);
    expect(await why(file({ app: 'kiwari', version: 16, learn: { v: 16 } }))).toBe('newer');
    expect(await why(file({ app: 'kiwari', version: 15, learn: {} }))).toBe('broken');
  });
});
