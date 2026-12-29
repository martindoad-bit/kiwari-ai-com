import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import type { Learn } from '../types';
import { answer, lost, mute } from '../review';
import { moveIn } from '../review/move';
import { emptyLearn, fixLearn } from './shape';
import { emptyLearn15, fixLearn15, type Learn15 } from './v15.fixture';

const FULL = 'kiwari.17', K16 = 'kiwari.16', KEY = 'kiwari.15', V14 = 'kiwari.14', V13 = 'kiwari.11.personal.1';
const F = { fresh: false, order: 'mix' as const }, R = { ...F, places: ['1'], levels: [2 as const] }, R2 = { ...F, places: ['2.1'], levels: ['long' as const] };
const [C1, C2] = UNITS['1.1'].clips.map((c) => c.id);

let data: Map<string, string>, on: Record<string, (e?: unknown) => void>, full: boolean, room: number, visible: string;
/** 重新打开一次页面 */
async function open() {
  vi.resetModules(); on = {};
  return import('./index');
}
const stored = (): Learn => JSON.parse(data.get(FULL)!);
/** 给 V15 的那份 */
const for15 = () => JSON.parse(data.get(KEY)!) as Learn15 & { seal?: number };
/** 退回 V15 用一次：它读进来、改一样、存回去，只剩它认识的字段 */
const use15 = (f: (l: Learn15) => Learn15 = (l) => ({ ...l, prefs: { ...l.prefs, noise: !l.prefs.noise } })) => data.set(KEY, JSON.stringify(f(fixLearn15(JSON.parse(data.get(KEY) ?? 'null')))));

/** 退回 V16 用一次：它认识的都在，V17 才有的（复习的、停在哪、熟了的、快慢）没了，两份都换成它写的 */
const use16 = (f: (l: Learn) => Learn = (l) => ({ ...l, prefs: { ...l.prefs, noise: !l.prefs.noise } })) => {
  const { cards: _c, stays: _s, done: _d, blooms: _b, tries: _t, ...l } = f(fixLearn(JSON.parse(data.get(K16) ?? data.get(KEY) ?? 'null'))), { pace: _p, level: _l, ...prefs } = l.prefs, x = { ...l, prefs };
  data.set(K16, JSON.stringify({ ...x, show15: 'ja' })); data.set(KEY, JSON.stringify({ seal: 16, ...x }));
};

beforeEach(() => {
  data = new Map(); full = false; room = Infinity; visible = 'visible';
  vi.useFakeTimers({ now: 1_000_000_000_000 });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k); },
    setItem: (k: string, v: string) => { if (full || [...data].reduce((n, [x, y]) => n + (x === k ? 0 : y.length), v.length) > room) throw new Error('QuotaExceededError'); data.set(k, v); },
  });
  const listen = (k: string, f: (e?: unknown) => void) => { on[k] = f; };
  vi.stubGlobal('window', {}); vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('document', { addEventListener: listen, get visibilityState() { return visible; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('读写', () => {
  it('攒一会儿再写；页面隐藏、关闭时马上写', async () => {
    const s = await open();
    s.update((l) => ({ ...l, filter: R })); s.update((l) => ({ ...l, filter: R2 }));
    expect(data.has(FULL)).toBe(false);
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ v: 15, filter: R2 });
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
    const l: Learn = { ...emptyLearn(), filter: R, recent: [{ scene: 1, unit: null }, { scene: 2, unit: '2.1' }], clips: { [C1]: clip }, book: [note], days: { 20000: { clips: 1, secs: 2, study: 3, notes: 4 } }, tests: { '1.1-T1': { first: true, last: false, at: 3 } }, prefs: { kana: false, zh: false, show: 'cn', list: 'ja', speed: 0.85, pace: 'slow', level: 'hard', noise: false, size: 2, way: { loop: 'line', times: 3, gap: 'wait', mine: 'after', next: false, laps: 2, rest: 0 }, book: { hide: 'ja', by: 'place' } } };
    s.update(() => l); s.flush();
    expect((await open()).getLearn()).toEqual(l);
  });
  it('存不进去、读不出来，照样能用，也说得出来', async () => {
    const s = await open();
    s.update((l) => ({ ...l, filter: R })); s.flush(); expect(s.isLost()).toBe(false);
    full = true; s.update((l) => ({ ...l, filter: R2 })); s.flush(); on.visibilitychange();
    expect([s.getLearn().filter, s.isLost()]).toEqual([R2, true]);
    full = false; s.setPrefs({ kana: false }); s.flush(); expect(s.isLost()).toBe(false);
    expect(stored()).toMatchObject({ filter: R2, prefs: { kana: false } });
    vi.stubGlobal('localStorage', undefined);
    const t = await open(); t.update((l) => ({ ...l, filter: R })); t.flush();
    expect(t.getLearn().filter).toEqual(R);
  });
  it('坏数据不白屏：能用的留下，坏的补默认值', async () => {
    data.set(KEY, '{坏的');
    expect((await open()).getLearn()).toEqual(emptyLearn());
    data.set(KEY, JSON.stringify({ v: 15, range: { scene: 99, want: 2 }, recent: [{ scene: 1, unit: '2.1' }, 3, { scene: 1 }], clips: { [C1]: { heard: 2, at: 1, later: 'x' }, bad: 5 }, asks: [], tests: null, bank: { a: { last: 'x' } }, days: 3, book: [{ id: 'w:x' }, 3, { id: 'w:袋', ja: '袋', from: { clip: C1 } }, { id: 'w:袋', ja: '袋', from: { clip: C1 } }], prefs: { zh: 'no', speed: 99, show: 'all' } }));
    const l = (await open()).getLearn();
    expect(l).toMatchObject({ filter: { places: [], levels: [1, 2] }, recent: [{ scene: 1, unit: null }], asks: {}, tests: {}, days: {}, prefs: { zh: true, kana: true, show: 'none', speed: 1, noise: true } });
    expect(l.clips).toEqual({ [C1]: { heard: 2, at: 1 } });
    expect(l.book).toEqual([{ id: 'w:袋', kind: 'line', ja: '袋', zh: '', from: { clip: C1, line: 0, ja: '', zh: '', recording: '' }, at: 0, again: 0 }]);
  });
  it('多个标签页：以后写的为准，这边还没写的补在上面', async () => {
    const s = await open();
    s.update((l) => ({ ...l, filter: R })); s.flush();
    const other = { ...stored(), filter: R2 };
    s.setPrefs({ speed: 0.9 });
    data.set(FULL, JSON.stringify(other)); on.storage({ key: FULL });
    expect(s.getLearn()).toMatchObject({ filter: R2, prefs: { speed: 0.9 } });
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ filter: R2, prefs: { speed: 0.9 } });
    on.storage({ key: '别的' });
    expect(s.getLearn().filter).toEqual(R2);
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
    expect(l.filter).toEqual({ ...F, places: ['5'], levels: [3] });
    expect(l.recent).toEqual([{ scene: 5, unit: null }, { scene: 1, unit: null }]);
    // 当时没听懂的放进「回头再听」；自己说出来过的算练过说
    expect(l.clips).toEqual({ [C1]: { heard: 2, at: 50, later: 50, said: 60, saidN: 1 }, [C2]: { heard: 1, at: 70 } });
    expect(l.book).toEqual([{ id: `l:${C1}/1`, kind: 'line', ja: '袋', ruby: '{袋|ふくろ}', read: 'ふくろ', zh: '袋子', from: { clip: C1, line: 1, ja: '袋', zh: '袋子', ruby: '{袋|ふくろ}', recording: 'a.mp3' }, at: 80, again: 0 }]);
    expect([l.asks, l.tests, l.bank]).toEqual([v14.asks, v14.tests, v14.bank]);
    expect(l.prefs).toEqual({ ...emptyLearn().prefs, kana: false, zh: false, speed: 0.8, pace: 'slow', noise: false });
    expect(data.get(V14)).toBe(JSON.stringify(v14));
    s.clearAll();
    expect((await open()).getLearn()).toEqual(emptyLearn());
  });
  it('V14 从来没选过小节：还是第一次', async () => { data.set(V14, JSON.stringify({ v: 14, unit: null, clips: {} })); expect((await open()).getLearn().filter).toEqual(emptyLearn().filter); });
  it('V13：只在没有 V14 时用', async () => {
    const r = (id: string, correct: unknown, time: number) => ({ id, correct, time });
    const old = { last: '1.2', recent: ['1.2', '1.1'], heard: [C1, '9.9-99', 4], spoken: [C2], results: [r('1.1-T1', true, 30), r('1.1-T1', false, 10), r('0.3-001', false, 5), r('9.9-T1', true, 1), null], saved: [{ clip: C1, line: 0, ja: '袋ご利用ですか？', zh: '中', kana: 'か', recording: 'a.mp3', time: 123 }] };
    data.set(V13, JSON.stringify(old));
    const l = (await open()).getLearn();
    expect(l).toMatchObject({ filter: { places: ['1'], levels: [2] }, clips: { [C1]: { heard: 1, at: 0 }, [C2]: { heard: 1 } }, tests: { '1.1-T1': { first: false, last: true, at: 30 } }, bank: { '0.3-001': { wrong: 1 } } });
    expect(l.book.map((n) => [n.id, n.at])).toEqual([[`l:${C1}/0`, 123]]);
    for (const k of [KEY, K16, FULL]) data.delete(k); data.set(V14, JSON.stringify(v14)); expect((await open()).getLearn().filter.places).toEqual(['5']);
  });
  it('旧数据坏了就从头开始', async () => { data.set(V13, '[1]'); data.set(V14, '3'); expect((await open()).getLearn()).toEqual(emptyLearn()); });
});

describe('从 V15 接过来', () => {
  it('上次选的那一处、那个难度还在；播放页的字从盖着开始；退回去也不丢东西', async () => {
    data.set(KEY, JSON.stringify({ v: 15, range: { scene: 2, unit: '2.1', want: 3 }, recent: [], clips: { [C1]: { heard: 1, at: 5 } }, book: [], prefs: { kana: true, zh: true, show: 'ja', speed: 0.9, noise: true } }));
    const l = (await open()).getLearn();
    expect(l.filter).toEqual({ ...F, places: ['2.1'], levels: [3] });
    expect(l.prefs).toEqual({ ...emptyLearn().prefs, speed: 0.9, pace: 'slow' });
    expect(l.clips[C1].heard).toBe(1);
  });
  it('以前学习本里的一条不少', async () => {
    const from = { clip: C1, line: 0, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' }, book = Array.from({ length: 300 }, (_, i) => ({ id: `w:${i}`, kind: ['word', 'say', 'line'][i % 3], ja: `${i}`, zh: '', from: i % 7 ? from : { ...from, clip: '9.9-99' }, at: i, again: 0, ...(i % 5 ? {} : { known: 1, mine: '备注', why: '一\n\n二' }) }));
    data.set(KEY, JSON.stringify({ v: 15, range: null, book, prefs: {} }));
    let s = await open(); expect(s.getLearn().book.map(({ ai: _, ...n }) => n)).toEqual(book);
    // 存着文桑回答的，认得出是 AI 写的
    expect(s.getLearn().book.filter((n) => n.ai)).toHaveLength(60);
    s.setPrefs({ kana: false }); s.flush(); s = await open(); expect(s.getLearn().book.map((n) => n.id)).toEqual(book.map((n) => n.id));
  });
  it('自己凑的几组：存了再读还在，坏的扔掉', async () => {
    const p = { id: 'p:1', name: '明天看病', notes: ['w:a', 'o:1'], at: 3 };
    let s = await open(); s.update((l) => ({ ...l, packs: [p] })); s.flush(); expect((await open()).getLearn().packs).toEqual([p]);
    data.set(FULL, JSON.stringify({ v: 15, packs: [p, 3, { id: 'x' }, { id: 'p:1', name: '重的' }, { id: 'p:2', name: '乙', notes: ['a', 4, 'a'] }] }));
    s = await open(); expect(s.getLearn().packs).toEqual([p, { id: 'p:2', name: '乙', notes: ['a'], at: 0 }]);
  });
  it('V16 最早几版把自己加的藏在 V15 认识的字段里，存成那样的也读得回来', async () => {
    const old = { id: 'o:1', kind: 'word', ja: '改札', zh: '检票口', from: { clip: 'own', line: 6, ja: '', zh: '站台', recording: '' }, at: 3, again: 0 }, back = { id: 'o:1', kind: 'word', ja: '改札', zh: '检票口', own: true, where: '站台', place: 5, from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at: 3, again: 0 };
    const lent = { ...old, id: 'o:2', from: { ...old.from, line: 0, ja: '改札', recording: 'a.mp3', zh: '检票口' } };
    // 没让 V15 碰过的 ／ 碰过的（只剩它认识的字段）
    data.set(KEY, JSON.stringify({ v: 15, filter: R, book: [{ ...old, own: true, where: '站台', place: 5, ai: true }] })); expect((await open()).getLearn().book).toEqual([{ ...back, ai: true }]);
    data.clear(); data.set(KEY, JSON.stringify({ v: 15, book: [old, lent] }));
    const [a, b] = (await open()).getLearn().book; expect(a).toEqual(back);
    // 借了对话录音的：zh 是那句的中文，不是在哪儿听到的
    expect(b.where).toBeUndefined(); expect(b.from).toEqual({ clip: '', line: 0, ja: '改札', zh: '检票口', recording: 'a.mp3' });
  });
  it('自己加的一条没有原来的对话，也留得住', async () => {
    const own = { id: 'o:1', kind: 'say', ja: 'よろしかったでしょうか', zh: '这样可以吗', own: true, where: '便利店', from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at: 3, again: 0 };
    data.set(KEY, JSON.stringify({ v: 15, book: [own, { ...own, id: 'x', own: undefined }] }));
    expect((await open()).getLearn().book).toEqual([own]);
  });
});

describe('自己的一份，给 V15 的一份', () => {
  const NOW = 1_000_000_000_000, at = { clip: C1, line: 0, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' }, none = { clip: '', line: 0, ja: '', zh: '', recording: '' };
  const NOTES = [
    { id: 'o:1', kind: 'word' as const, ja: '改札', ruby: '{改札|かいさつ}', read: 'かいさつ', zh: '检票口', why: '车站', own: true as const, where: '站台', place: 0, ai: true as const, from: none, at: 9, again: 0 },
    { id: 'o:2', kind: 'line' as const, ja: '袋は？', zh: '袋子呢', own: true as const, where: '楼下', from: { ...none, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' }, at: 8, again: 0 },
    { id: 's:要る', kind: 'line' as const, ja: '要る', zh: '要', own: true as const, ai: true as const, from: none, at: 7, again: 0 },
    { id: 'w:袋', kind: 'word' as const, ja: '袋', read: 'ふくろ', zh: '袋子', ai: true as const, why: '要收费', from: at, at: 6, again: 1 },
    { id: `l:${C1}/0`, kind: 'line' as const, ja: '袋は？', read: 'ふくろは？', zh: '袋子呢', from: at, at: 5, again: 0 },
  ];
  /** 每样东西都有一点 */
  const all = (): Learn => {
    let l = moveIn(base(), NOW); l = answer(l, 'n:w:袋', { ok: true, how: 'self', pace: 'slow' }, NOW); l = lost(l, C2, 1, NOW); l = mute(l, 'n:o:2', NOW); l = answer(l, 'q:1.1-Q2', { ok: true, how: 'pick', v: 3, pace: 'fast' }, NOW);
    return { ...l, stays: { 1.1: { clip: C1, line: 2, at: 5 }, s1: { clip: C2, line: 0, at: 6 } }, done: { 2.1: 8 } };
  };
  const base = (): Learn => ({
    ...emptyLearn(), filter: { places: ['2.1'], levels: [3], fresh: true, order: 'seq' }, mix: { places: ['5', '1.1'], levels: [4, 'long'], fresh: false, order: 'met' }, spots: { 2: { levels: [3], fresh: true, order: 'seq' }, 5: { levels: [], fresh: false, order: 'met' } }, groups: [{ name: '上班听的', filter: { places: ['7'], levels: [], fresh: false, order: 'rand' } }],
    recent: [{ scene: 5, unit: null }], clips: { [C1]: { heard: 1, at: 5, later: 6, sure: 7 }, [C2]: { heard: 0, at: 0, passed: 3, stop: 12, stopAt: 4 } }, book: NOTES, packs: [{ id: 'p:1', name: '明天看病', notes: ['o:1', 'w:袋'], at: 2 }, { id: 'p:2', name: '甲', notes: ['s:要る'], at: 1 }],
    asks: { '1.1-Q1/0': { lv: 1, right: 1, wrong: 0, streak: 1, at: 5 } }, tests: { '1.1-T1': { first: false, last: true, at: 6 } }, bank: { '0.3-001': { right: 1, wrong: 1, last: true, ms: 800, at: 7 } }, days: { 20000: { clips: 1, secs: 2, study: 3, notes: 4 } },
    prefs: { kana: false, zh: false, show: 'cn', list: 'ja', speed: 0.85, pace: 'slow', level: 'hard', noise: false, size: 2, way: { loop: 'clip', times: 3, gap: 1.5, mine: 'after', next: false, laps: 2, rest: 0 }, book: { hide: 'zh', by: 'place' } },
  });
  /** 装上 V16，用成那样，关掉 */
  const used = async () => { const s = await open(); s.update(() => all()); s.flush(); return s; };

  it('去 V15 用一圈再回来，一样都不少；再来一圈也是', async () => {
    await used(); expect((await open()).getLearn()).toEqual(all());
    // 只看不动：V15 没存过，还是我们写的那份
    expect(fixLearn15(for15()).book).toHaveLength(NOTES.length); expect((await open()).getLearn()).toEqual(all());
    for (const noise of [true, false]) {
      use15(); expect(for15().seal).toBeUndefined(); expect(for15()).not.toHaveProperty('packs'); expect(JSON.stringify(for15())).not.toMatch(/"(sure|stop|ai|where|own|filter|cards|stays|done|pace)":/);
      expect((await open()).getLearn()).toEqual({ ...all(), prefs: { ...all().prefs, noise } });
      // 合好以后两份都是我们写的了
      expect(for15().seal).toBe(16); expect(stored().packs).toHaveLength(2);
    }
  });
  it('在 V15 里改的都算数：听过的、备注、记住了、新记的、答的题；删掉的不复活', async () => {
    await used();
    use15((l) => ({ ...l, prefs: { ...l.prefs, speed: 1.1, kana: true, show: 'zh' }, recent: [{ scene: 4, unit: null }, ...l.recent], tests: {}, days: { ...l.days, 20001: { clips: 9, secs: 9, study: 0, notes: 1 } },
      clips: { ...l.clips, [C1]: { heard: 2, at: 50 }, [C2]: { heard: 1, at: 60 } },
      book: [{ ...NOTES[4], id: 'w:新', at: 99 }, ...l.book.filter((n) => n.id !== 's:要る').map((n) => (n.id === 'o:1' ? { ...n, mine: '备注', known: 77 } : n.id === 'w:袋' ? { ...n, at: 98, why: undefined } : n))] }));
    const l = (await open()).getLearn(), note = (id: string) => l.book.find((n) => n.id === id);
    expect(l.prefs).toEqual({ ...all().prefs, noise: false, speed: 1.1, kana: true });
    expect([l.recent[0].scene, l.tests, l.days[20001].clips]).toEqual([4, {}, 9]);
    // 会了的还是会了；在 V15 里取消了「回头再听」就是取消了；从头听完了，就没有停在哪了
    expect(l.clips).toEqual({ [C1]: { heard: 2, at: 50, sure: 7 }, [C2]: { heard: 1, at: 60 } });
    expect(note('o:1')).toEqual({ ...NOTES[0], mine: '备注', known: 77 }); expect(note('w:新')).toBeDefined(); expect(note('s:要る')).toBeUndefined();
    // 在 V15 里删了又重新记的，是新的一条，不带以前的
    expect(note('w:袋')!.ai).toBeUndefined();
    // 里面的删光了的那组也没了
    expect(l.packs.map((p) => p.name)).toEqual(['明天看病']);
    // 「打开原文时」是 V15 自己的，再退回去还是他选的那样；播放页的字不受影响
    expect([for15().prefs.show, stored().prefs.show]).toEqual(['zh', 'cn']);
  });
  it('V16 前几版不认识后来加的字段：它写过，也不丢', async () => {
    await used(); const { spots: _, ...old } = all(); data.set(KEY, JSON.stringify({ ...old, packs: [] }));
    const l = (await open()).getLearn(); expect(l.spots).toEqual(all().spots); expect(l.packs).toEqual([]);
  });
  it('在 V15 里清空了，回来也是空的', async () => { await used(); use15(() => emptyLearn15()); expect((await open()).getLearn()).toEqual(emptyLearn()); expect(for15().seal).toBe(16); });
  it('给 V15 写一份它认识的「在听哪里」', async () => {
    const s = await used(), of = (x: Partial<Learn>) => { s.update(() => ({ ...all(), ...x })); s.flush(); return fixLearn15(for15()).range; };
    expect(of({})).toEqual({ scene: 2, unit: '2.1', want: 3 });
    expect(of({ filter: { ...F, places: ['5'], levels: ['long'] } })).toEqual({ scene: 5, unit: null, want: 'long' });
    // 挑了几处、几档：最近去过的地方，第一个难度
    expect(of({ filter: { ...F, places: ['1', '2'], levels: [2, 3] } })).toEqual({ scene: 5, unit: null, want: 2 });
    expect(of({ filter: { ...F, places: [], levels: [] }, recent: [] })).toEqual({ scene: 1, unit: null, want: 2 });
    expect(of({ ...emptyLearn() })).toBeNull();
  });
  it('放不下的时候先保住完整的那份；V15 从空的开始用过，回来两边都在', async () => {
    const s = await used(), one = data.get(FULL)!.length;
    room = one + 400; s.setPrefs({ size: 1 }); s.flush();
    expect(s.isLost()).toBe(false); expect(data.has(KEY)).toBe(false); expect(stored().prefs.size).toBe(1);
    expect((await open()).getLearn()).toEqual({ ...all(), prefs: { ...all().prefs, size: 1 } });
    room = Infinity; use15(() => ({ ...emptyLearn15(), clips: { [C2]: { heard: 2, at: 70 } }, book: [{ ...NOTES[4], id: 'w:新', at: 99 }] }));
    const l = (await open()).getLearn();
    expect(l.book.map((n) => n.id)).toEqual(['w:新', ...NOTES.map((n) => n.id)]); expect(l.packs).toHaveLength(2); expect(l.clips[C2]).toMatchObject({ heard: 2, at: 70, stop: 12 }); expect(l.clips[C1].sure).toBe(7);
    // 又放得下了：两份都写，下次 V15 删的才算数
    use15((x) => ({ ...x, book: x.book.slice(0, 1) })); expect((await open()).getLearn().book.map((n) => n.id)).toEqual(['w:新']);
  });
  it('给 V15 的那份写不进去、里面又是它写的：拿掉，不让旧的盖掉新的', async () => {
    await used(); use15(); const s = await open(); data.set(KEY, JSON.stringify(fixLearn15(for15()))); room = data.get(FULL)!.length + 900;
    s.update((l) => ({ ...l, book: [{ ...NOTES[4], id: 'w:新', at: 99 }, ...l.book] })); s.flush();
    expect(data.has(KEY)).toBe(false); expect((await open()).getLearn().book[0].id).toBe('w:新');
  });
  it('写到一半关了：完整的那份新、给 V15 的那份旧，用新的', async () => {
    const s = await used(), old = data.get(KEY)!; s.setPrefs({ size: 1 }); s.flush(); data.set(KEY, old); expect((await open()).getLearn().prefs.size).toBe(1);
  });
  it('完整的那份坏了，从给 V16 的那份读得全；那份也没了，从给 V15 的那份读，复习里的照收藏的重新搬', async () => {
    await used(); data.set(FULL, '{坏的'); expect((await open()).getLearn()).toEqual(all());
    data.set(FULL, '{坏的'); data.delete(K16); const l = (await open()).getLearn(); expect(l.book).toEqual(all().book); expect(Object.keys(l.cards)).toContain('n:w:袋');
  });
  it('开着 V15 的旧页面：它写了，这边马上合进来，还没写的也补上；这边写的它也看得到', async () => {
    const s = await used(); s.setPrefs({ size: 1 });
    use15((l) => ({ ...l, clips: { ...l.clips, [C1]: { heard: 5, at: 80 } } })); on.storage({ key: KEY });
    expect(s.getLearn().clips[C1]).toEqual({ heard: 5, at: 80, sure: 7 }); expect(s.getLearn().prefs.size).toBe(1); expect(s.getLearn().packs).toHaveLength(2);
    vi.advanceTimersByTime(500); expect([stored().prefs.size, stored().clips[C1].heard, for15().clips[C1].heard, for15().seal]).toEqual([1, 5, 5, 16]);
    // 通知还没到就要写了：先看一眼，不盖掉它的
    s.setPrefs({ size: 2 }); use15((l) => ({ ...l, clips: { ...l.clips, [C1]: { heard: 6, at: 90 } } })); vi.advanceTimersByTime(500);
    expect([stored().clips[C1].heard, stored().prefs.size]).toEqual([6, 2]);
  });
  it('两个标签页：另一页写的两份，先后两次通知，中间不会退回旧的', async () => {
    const s = await used(); use15((l) => ({ ...l, clips: { ...l.clips, [C1]: { heard: 5, at: 80 } } })); on.storage({ key: KEY });
    // 另一页合好、又记了一条，先写完整的那份
    const more = { ...s.getLearn(), book: [{ ...NOTES[4], id: 'w:新', at: 99 }, ...s.getLearn().book] }; data.set(FULL, JSON.stringify(more)); on.storage({ key: FULL });
    data.set(KEY, JSON.stringify({ seal: 16, ...more })); on.storage({ key: KEY });
    expect(s.getLearn().book[0].id).toBe('w:新');
    // 别处把存储整个清掉
    data.clear(); on.storage({ key: null }); expect(s.getLearn()).toEqual(emptyLearn());
  });
  it('清空、恢复备份，两份一起换', async () => {
    const s = await used(), f = { text: async () => s.exportBackup().text() } as File, back = await s.readBackup(f);
    expect(back.learn).toEqual(all());
    expect(JSON.parse(await s.exportBackup().text()).version).toBe(17);
    s.clearAll(); expect([stored().book, for15().book, for15().seal]).toEqual([[], [], 16]); expect((await open()).getLearn()).toEqual(emptyLearn());
    const t = await open(); t.restoreBackup(back.learn); expect([stored().packs.length, for15().book.length]).toEqual([2, NOTES.length]); expect((await open()).getLearn()).toEqual(all());
  });
});

describe('跟 V16 来回', () => {
  const at = { clip: C1, line: 0, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' }, note = (id: string, x = {}) => ({ id, kind: 'word' as const, ja: id.slice(2), zh: '', from: at, at: 5, again: 0, ...x }), NOW = 1_000_000_000_000;
  /** V16 写的记录 */
  const v16 = (): Learn => ({ ...emptyLearn(), clips: { [C1]: { heard: 1, at: 5, later: 6 }, [C2]: { heard: 2, at: 7, sure: 8 } }, book: [note('w:袋'), note('w:箸', { known: 9 })], asks: { '1.1-Q1/0': { lv: 1, right: 1, wrong: 0, streak: 1, at: 5 }, '1.1-Q2/0': { lv: 1, right: 0, wrong: 1, streak: -1, at: 6 } }, tests: { '1.1-T1': { first: true, last: true, at: 3 } } });

  it('第一次打开：收藏的、答过的都进复习，搬一次；关了再开不重搬', async () => {
    use16(v16); let s = await open(); const l = s.getLearn();
    expect(Object.keys(l.cards).sort()).toEqual([`c:${C1}`, 'n:w:箸', 'n:w:袋', 'q:1.1-Q1', 'q:1.1-Q2'].sort());
    expect([l.cards['n:w:袋'].step, l.cards['n:w:箸'].step, l.cards['q:1.1-Q1'].step, l.cards['q:1.1-Q2'].step]).toEqual([0, 2, 2, 0]); expect(l.tests).toEqual(v16().tests);
    s.update((x) => answer(mute(x, 'n:w:箸', NOW), 'n:w:袋', { ok: true, how: 'self', pace: 'normal' }, NOW)); s.flush(); const was = s.getLearn();
    s = await open(); expect(s.getLearn()).toEqual(was);
  });
  it('退回去用几天：V17 自己的都在；那边新收藏的接上，拿掉的跟着没；答过的问也接上', async () => {
    use16(v16); let s = await open(); s.update((l) => ({ ...answer(l, 'n:w:袋', { ok: true, how: 'self', pace: 'normal' }, NOW), stays: { 1.1: { clip: C1, line: 2, at: 5 }, s2: { clip: '2.1-01', line: 1, at: 6 } }, done: { 1.2: 4 }, prefs: { ...l.prefs, pace: 'fast', speed: 1.2 } })); s.flush(); const was = s.getLearn();
    // 只看不动
    expect((await open()).getLearn()).toEqual(was);
    use16((l) => ({ ...l, clips: { ...l.clips, [C1]: { heard: 9, at: 50 } }, book: [note('w:新', { at: 60 }), l.book[0]], asks: { ...l.asks, '1.2-Q1/0': { lv: 1, right: 1, wrong: 0, streak: 1, at: 70 } } }));
    s = await open(); const l = s.getLearn();
    // 停在哪：那边后来又听过的，用后来的
    expect([l.stays, l.done, l.prefs.pace]).toEqual([{ ...was.stays, 1.1: { clip: C1, line: 0, at: 50 } }, was.done, 'fast']); expect(l.cards['n:w:袋']).toEqual(was.cards['n:w:袋']); expect(l.clips[C1].heard).toBe(9);
    expect(l.cards['n:w:新']).toMatchObject({ from: 'keep', step: 0 }); expect(l.cards['q:1.2-Q1']).toMatchObject({ from: 'drill', step: 1 });
    expect([l.cards['n:w:箸'], l.cards[`c:${C1}`]]).toEqual([undefined, undefined]);
    // 合好以后三份都是我们写的，再开一次还是这样
    expect([data.get(K16)!.slice(0, 10), for15().seal]).toEqual(['{"seal":17', 16]); expect((await open()).getLearn()).toEqual(l);
  });
  it('先退到 V16、再退到 V15、再回来，都接得上', async () => {
    use16(v16); await open(); use16((l) => ({ ...l, book: [note('w:甲'), ...l.book] })); use15((l) => ({ ...l, book: [note('w:乙'), ...l.book] }));
    const l = (await open()).getLearn(); expect(l.book.map((n) => n.id)).toEqual(['w:乙', 'w:甲', 'w:袋', 'w:箸']); expect(l.cards['n:w:乙'] && l.cards['n:w:甲']).toBeTruthy(); expect(l.cards['q:1.1-Q1'].step).toBe(2);
  });
  it('在 V16 里改了倍速，算慢还是快跟着改', async () => {
    use16(v16); await open(); use16((l) => ({ ...l, prefs: { ...l.prefs, speed: 0.8 } })); expect((await open()).getLearn().prefs.pace).toBe('slow');
  });
  it('在 V16 里清空了，回来也是空的', async () => { use16(v16); await open(); use16(() => emptyLearn()); expect((await open()).getLearn()).toEqual(emptyLearn()); });
  it('放不下的时候，先不写给旧版的那两份；旧版从空的开始用过，回来两边都在', async () => {
    use16(v16); const s = await open(); room = data.get(FULL)!.length + 300; s.setPrefs({ size: 1 }); s.flush();
    expect([s.isLost(), data.has(K16), data.has(KEY), stored().prefs.size]).toEqual([false, false, false, 1]);
    room = Infinity; use16(() => ({ ...emptyLearn(), book: [note('w:新', { at: 99 })] }));
    const l = (await open()).getLearn(); expect(l.book.map((n) => n.id).sort()).toEqual(['w:新', 'w:箸', 'w:袋'].sort()); expect(l.cards['n:w:新']).toBeDefined(); expect(l.cards['n:w:箸'].step).toBe(2);
  });
  it('还开着 V16 的旧页面：它写了，这边马上合进来，还没写的也补上', async () => {
    use16(v16); const s = await open(); s.update((l) => answer(l, 'n:w:袋', { ok: true, how: 'self', pace: 'normal' }, NOW));
    use16((l) => ({ ...l, book: [note('w:新'), ...l.book] })); on.storage({ key: K16 }); on.storage({ key: KEY });
    const l = s.getLearn(); expect(l.cards['n:w:袋'].tried).toHaveLength(1); expect(l.cards['n:w:新']).toBeDefined();
    vi.advanceTimersByTime(500); expect(stored().cards['n:w:袋'].tried).toHaveLength(1); expect((await open()).getLearn()).toEqual(l);
  });
  it('V16 的备份恢复过来，一样搬进复习；V17 的备份，复习的几样原样在', async () => {
    const s = await open(), file = (x: unknown) => ({ text: async () => JSON.stringify(x) }) as File;
    const a = await s.readBackup(file({ app: 'kiwari', version: 15, at: 3, learn: { ...v16(), cards: undefined, stays: undefined, done: undefined } })); expect(Object.keys(a.learn.cards)).toHaveLength(5);
    s.restoreBackup(a.learn); s.update((l) => answer(l, 'n:w:袋', { ok: false, how: 'self', pace: 'normal' }, NOW)); s.flush(); const was = s.getLearn(), saved = await s.exportBackup().text();
    s.clearAll(); expect((await open()).getLearn()).toEqual(emptyLearn()); s.restoreBackup((await s.readBackup({ text: async () => saved } as File)).learn); expect(s.getLearn()).toEqual(was);
  });
});

describe('难度第三档（V18）', () => {
  const at = { clip: C1, line: 0, ja: '袋は？', zh: '袋子呢', recording: 'a.mp3' };
  /** 拨在进阶上，别的每样也有一点 */
  const some = (): Learn => ({ ...lost(moveIn({ ...emptyLearn(), filter: R, clips: { [C1]: { heard: 3, at: 7, sure: 8 } }, book: [{ id: 'w:袋', kind: 'word', ja: '袋', zh: '袋子', from: at, at: 5, again: 0 }], days: { 20000: { clips: 1, secs: 2, study: 3, notes: 4 } } }, 1_000_000_000_000), C2, 1, 1_000_000_000_000), stays: { 1.1: { clip: C1, line: 2, at: 9 } }, done: { 2.1: 8 }, prefs: { ...emptyLearn().prefs, kana: false, speed: 0.85, pace: 'slow', level: 'long' } });
  const used = async () => { const s = await open(); s.update(() => some()); s.flush(); return s; };
  /** V17 只认得 easy、hard，别的字段跟现在一样：它读检查记录的那段，跟这一版只差这一句 */
  const fix17 = (x: unknown): Learn => { const l = fixLearn(x); return l.prefs.level === 'long' ? { ...l, prefs: { ...l.prefs, level: 'easy' } } : l; };

  it('存了再读还是进阶；以前存的两档照旧；认不得的当简单', async () => {
    await used(); expect((await open()).getLearn()).toEqual(some());
    for (const [x, y] of [['easy', 'easy'], ['hard', 'hard'], ['long', 'long'], ['max', 'easy'], [3, 'easy'], [undefined, 'easy']]) expect(fixLearn({ v: 15, prefs: { level: x } }).prefs.level).toBe(y);
  });
  it('退回 V17：它当成简单，别的一样不少；它存过再升上来，也只有难度变成简单', async () => {
    await used(); const easy = { ...some(), prefs: { ...some().prefs, level: 'easy' as const } };
    const l = fix17(stored()); expect(l).toEqual(easy);
    // V17 只看不动，没存过：升上来还是进阶
    expect((await open()).getLearn()).toEqual(some());
    // V17 改了一样，三份都照它的写
    const x = { ...l, prefs: { ...l.prefs, noise: false } }; data.set(FULL, JSON.stringify({ ...x, show15: 'ja' })); data.set(K16, JSON.stringify({ seal: 17, ...x, show15: 'ja' })); data.set(KEY, JSON.stringify({ seal: 16, ...x, prefs: { ...x.prefs, show: 'ja', show16: x.prefs.show } }));
    expect((await open()).getLearn()).toEqual({ ...easy, prefs: { ...easy.prefs, noise: false } });
  });
  it('退回 V16、V15 用一圈再回来：它们没有难度，还是进阶，别的也不少', async () => {
    await used(); use16(); expect((await open()).getLearn()).toEqual({ ...some(), prefs: { ...some().prefs, noise: false } });
    use15(); expect((await open()).getLearn()).toEqual(some());
  });
  it('备份带着走；同一份备份给 V17 读，也只有难度当成简单', async () => {
    const s = await used(), text = await s.exportBackup().text(); s.clearAll(); expect(s.getLearn().prefs.level).toBe('easy');
    s.restoreBackup((await s.readBackup({ text: async () => text } as File)).learn); expect(s.getLearn()).toEqual(some());
    expect(fix17(JSON.parse(text).learn)).toEqual({ ...some(), prefs: { ...some().prefs, level: 'easy' } });
  });
});

describe('听、说各在几档（V19）', () => {
  const GRADE = 'kiwari.grade';
  /** V18 自己存一次：这两样它不认识，三份里都没有了（它写的开头也有记号） */
  const use18 = (f: (l: Learn) => Learn = (l) => ({ ...l, prefs: { ...l.prefs, noise: !l.prefs.noise } })) => {
    const l = f(fixLearn(stored())), { grade: _, sayGrade: __, ...prefs } = l.prefs, x = { ...l, prefs };
    data.set(FULL, JSON.stringify({ ...x, show15: 'ja' })); data.set(K16, JSON.stringify({ seal: 17, ...x, show15: 'ja' })); data.set(KEY, JSON.stringify({ seal: 16, ...x, prefs: { ...prefs, show: 'ja', show16: prefs.show } }));
  };
  const used = async () => { const s = await open(); s.update((l) => ({ ...l, clips: { [C1]: { heard: 1, at: 5 } } })); s.setPrefs({ grade: 5, sayGrade: 2 }); s.flush(); return s; };
  const marks = (l: Learn) => [l.prefs.grade, l.prefs.sayGrade, l.prefs.level];

  it('改了听的那一档，level 跟着写给旧版看：1、2 容易，3、4 难一点，5 长的；改说的不动它', async () => {
    const s = await open(); for (const [g, level] of [[1, 'easy'], [3, 'hard'], [2, 'easy'], [4, 'hard'], [5, 'long']] as const) { s.setPrefs({ grade: g }); expect(s.getLearn().prefs.level).toBe(level); }
    s.setPrefs({ sayGrade: 1 }); s.update((l) => ({ ...l, prefs: { ...l.prefs, grade: 5 } })); s.flush(); for (const k of [FULL, K16, KEY]) expect(JSON.parse(data.get(k)!).prefs.level).toBe('long'); expect(marks((await open()).getLearn())).toEqual([5, 1, 'long']);
  });
  it('没定过就是没有，不写成 0，也不多写一个键；认不得的当没定', async () => {
    const s = await open(); s.setPrefs({ level: 'hard' }); s.flush(); expect(stored().prefs).not.toHaveProperty('grade'); expect(data.has(GRADE)).toBe(false); expect(s.getLearn().prefs.level).toBe('hard');
    for (const x of [0, 6, 2.5, '3', null]) expect(fixLearn({ v: 15, prefs: { grade: x, sayGrade: x } }).prefs).toEqual(emptyLearn().prefs);
  });
  it('退回 V18 存过一次再升上来：两样都在，它改的也都算数；来几回都一样', async () => {
    await used(); for (const noise of [false, true]) { use18(); expect(stored().prefs).not.toHaveProperty('grade'); const l = (await open()).getLearn(); expect(marks(l)).toEqual([5, 2, 'long']); expect([l.prefs.noise, l.clips[C1].heard]).toEqual([noise, 1]); }
  });
  it('V18 里拨过难度的、V17 读不懂 long 写成 easy 的：回来还是照定过的档', async () => { await used(); use18((l) => ({ ...l, prefs: { ...l.prefs, level: 'easy' } })); expect(marks((await open()).getLearn())).toEqual([5, 2, 'long']); });
  it('退回 V16、V15 存过一次再升上来：也在；完整的那份坏了，从别的份里读得回来', async () => {
    await used(); use16(); expect(marks((await open()).getLearn())).toEqual([5, 2, 'long']); use15(); expect(marks((await open()).getLearn())).toEqual([5, 2, 'long']);
    data.set(FULL, '{坏的'); expect(marks((await open()).getLearn())).toEqual([5, 2, 'long']); for (const k of [FULL, K16, KEY]) data.set(k, '{坏的'); expect(marks((await open()).getLearn())).toEqual([5, 2, 'long']);
  });
  it('还开着 V18 的旧页面：它写了，这边的两样不丢', async () => { const s = await used(); use18(); on.storage({ key: FULL }); expect(marks(s.getLearn())).toEqual([5, 2, 'long']); s.setPrefs({ grade: 1 }); s.flush(); use18(); expect(marks((await open()).getLearn())).toEqual([1, 2, 'easy']); });
  it('不要了（重新找起点）、清空了：不从小键里冒回来', async () => {
    const s = await used(); s.setPrefs({ grade: undefined }); s.flush(); expect((await open()).getLearn().prefs.grade).toBeUndefined(); s.clearAll(); expect(data.has(GRADE)).toBe(false); expect((await open()).getLearn()).toEqual(emptyLearn());
  });
  it('备份带着走；老备份没有这两样，留着手上的', async () => {
    const s = await used(), file = (x: unknown) => ({ text: async () => JSON.stringify(x) }) as File, x = JSON.parse(await s.exportBackup().text()); s.clearAll(); s.restoreBackup((await s.readBackup(file(x))).learn); expect(marks(s.getLearn())).toEqual([5, 2, 'long']);
    delete x.learn.prefs.grade; delete x.learn.prefs.sayGrade; x.learn.prefs.level = 'hard'; s.restoreBackup((await s.readBackup(file(x))).learn); expect(marks(s.getLearn())).toEqual([5, 2, 'long']); s.clearAll(); s.restoreBackup((await s.readBackup(file(x))).learn); expect(marks(s.getLearn())).toEqual([undefined, undefined, 'hard']);
  });
});

describe('备份', () => {
  const file = (x: unknown) => ({ text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) }) as File;
  it('导出再恢复，一样；前两版的也能读', async () => {
    const s = await open(); s.update((l) => ({ ...l, filter: R, clips: { [C1]: { heard: 1, at: 5 } } }));
    const back = await s.readBackup(file(await s.exportBackup().text()));
    expect(back).toMatchObject({ learn: s.getLearn(), heard: 1, notes: 0 });
    s.clearAll(); s.restoreBackup(back.learn); expect(stored().filter).toEqual(R);
    expect((await s.readBackup(file({ app: 'kiwari', version: 14, at: 3, learn: { v: 14, unit: '1.1', clips: { [C1]: { heard: 1 } }, saved: [] } }))).learn.filter.places).toEqual(['1']);
    expect((await s.readBackup(file({ type: 'kiwari-learning', history: { heard: [C1, C2] } }))).heard).toBe(2);
  });
  it('读不了的说得出原因', async () => {
    const s = await open(), why = async (f: File) => s.readBackup(f).then(() => null, (e) => e.why);
    expect(await why({ text: async () => { throw 0; } } as unknown as File)).toBe('read');
    expect([await why(file('不是')), await why(file({ a: 1 }))]).toEqual(['other', 'other']);
    expect(await why(file({ app: 'kiwari', version: 18, learn: { v: 18 } }))).toBe('newer');
    expect(await why(file({ app: 'kiwari', version: 17, learn: {} }))).toBe('broken');
  });
});
