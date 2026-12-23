import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import type { Learn, Line, Session, Unit } from '../types';
import { emptyLearn, fixLearn } from './shape';

const KEY = 'kiwari.14', OLD = 'kiwari.11.personal.1';
const line = (ja: string): Line => ({ speaker: '店員', isMe: false, ja, zh: '中', kana: 'か', recording: 'a.mp3' });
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
    s.chooseUnit('1.1'); s.chooseUnit('1.2');
    expect(data.has(KEY)).toBe(false);
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ v: 14, unit: '1.2', recent: ['1.2', '1.1'] });
    s.setPrefs({ speed: 0.8 }); on.pagehide();
    expect(stored().prefs.speed).toBe(0.8);
    s.setPrefs({ noise: false }); visible = 'hidden'; on.visibilitychange();
    expect(stored().prefs.noise).toBe(false);
    expect((await open()).getLearn()).toEqual(s.getLearn());
  });
  it('一段的记录存了再读，一项都不少', async () => {
    const s = await open();
    const clip = { heard: 3, feel: 2 as const, aided: true, slow: true, stuck: 5, won: 6, at: 7, spoke: 1 as const, cued: true, step: 2, spokeAt: 8, due: 9 };
    s.update((l) => ({ ...l, clips: { [C1]: clip } })); s.flush();
    expect((await open()).getLearn().clips[C1]).toEqual(clip);
  });
  it('存不进去、读不出来，照样能用', async () => {
    const s = await open();
    s.chooseUnit('1.1'); s.flush();
    full = true; s.chooseUnit('1.2'); s.flush(); on.visibilitychange();
    expect(s.getLearn().unit).toBe('1.2');
    full = false; s.setPrefs({ kana: false }); s.flush();
    expect(stored()).toMatchObject({ unit: '1.2', prefs: { kana: false } });
    vi.stubGlobal('localStorage', undefined);
    const t = await open(); t.chooseUnit('1.1'); t.flush(); t.saveSession(null);
    expect([t.getLearn().unit, t.loadSession()]).toEqual(['1.1', null]);
  });
  it('存不进去时说得出来，存得进去了就不说', async () => {
    const s = await open();
    s.chooseUnit('1.1'); s.flush(); expect(s.isLost()).toBe(false);
    full = true; s.chooseUnit('1.2'); s.flush(); expect(s.isLost()).toBe(true);
    full = false; s.setPrefs({ noise: false }); s.flush(); expect(s.isLost()).toBe(false);
  });
  it('坏数据不白屏：能用的留下，坏的补默认值', async () => {
    data.set(KEY, '{坏的');
    expect((await open()).getLearn()).toEqual((await open()).emptyLearn());
    data.set(KEY, JSON.stringify({ v: 14, unit: '没有这一节', recent: ['1.1', 3, '1.1', 'x'], units: { '1.1': { listen: 9, listens: -2, streak: 'a' }, bad: 5 }, clips: { [C1]: { heard: 2, feel: 7, spoke: 2, due: 5 } }, asks: [], tests: null, bank: { a: { last: 'x' } }, saved: [{ clip: C1 }, 3], prefs: { zh: 'no', speed: 99 } }));
    const l = (await open()).getLearn();
    expect(l).toMatchObject({ unit: null, recent: ['1.1'], units: { '1.1': { listen: 1, listens: 0, streak: 0, at: 0 } }, asks: {}, tests: {}, saved: [], prefs: { zh: { lost: true, check: false, list: true }, kana: true, speed: 1, noise: true } });
    expect(l.clips[C1]).toEqual({ heard: 2, at: 0, spoke: 2, due: 5 });
    expect(Object.keys(l.units)).toEqual(['1.1']);
  });
  it('放慢、没听懂过、后来听懂、连着全懂几段，都留得住；坏的扔掉', async () => {
    const c = { heard: 3, feel: 2, slow: true, stuck: 5, won: 9, at: 9 };
    data.set(KEY, JSON.stringify({ v: 14, units: { '1.1': { listen: 2, listens: 3, streak: 0, at: 5, full: 2 }, '1.2': { listen: 1, listens: 1, streak: 0, at: 5, full: -1 } }, clips: { [C1]: c, [C2]: { heard: 1, at: 1, slow: 'x', stuck: '昨天', won: null } } }));
    const l = (await open()).getLearn();
    expect([l.units['1.1'].full, l.units['1.2'].full]).toEqual([2, undefined]);
    expect(l.clips).toEqual({ [C1]: c, [C2]: { heard: 1, at: 1 } });
  });
  it('多个标签页：以后写的为准，这边还没写的补在上面', async () => {
    const s = await open(), seen = vi.fn();
    s.chooseUnit('1.1'); s.flush();
    const other = { ...stored(), unit: '2.1', recent: ['2.1', '1.1'] };
    s.setPrefs({ speed: 0.9 });
    data.set(KEY, JSON.stringify(other)); on.storage({ key: KEY, newValue: data.get(KEY) }); seen();
    expect(s.getLearn()).toMatchObject({ unit: '2.1', prefs: { speed: 0.9 } });
    vi.advanceTimersByTime(500);
    expect(stored()).toMatchObject({ unit: '2.1', prefs: { speed: 0.9 } });
    on.storage({ key: '别的', newValue: null });
    expect(s.getLearn().unit).toBe('2.1');
  });
});

describe('中文的开关', () => {
  const zh = async (x: unknown) => { data.set(KEY, JSON.stringify({ v: 14, prefs: { zh: x } })); return (await open()).getLearn().prefs.zh; };
  it('以前只有一个：关掉的，没听懂以后和列表里都关；核对原文时从关开始', async () => {
    expect(await zh(false)).toEqual({ lost: false, check: false, list: false });
    expect(await zh(true)).toEqual({ lost: true, check: false, list: true });
    expect(await zh(undefined)).toEqual({ lost: true, check: false, list: true });
  });
  it('现在每个地方各记各的，坏的补默认值', async () => {
    expect(await zh({ lost: false, check: true, list: false })).toEqual({ lost: false, check: true, list: false });
    expect(await zh({ check: true, list: '坏的' })).toEqual({ lost: true, check: true, list: true });
  });
});

describe('从旧版搬过来', () => {
  const old = {
    last: '1.2', recent: ['1.2', '1.1', '没有'], heard: [C1, C2, '9.9-99', 4], spoken: [C1], places: { '1.1': { clip: C1, line: 0 } }, zh: false, kana: false,
    saved: [{ ...line('袋ご利用ですか？'), title: '早上', unit: '1.1', clip: C1, line: 0, time: 123 }, { ...line('x'), unit: '1.1', clip: '1.1-999', line: 0, time: 1 }],
  };
  it('只在第一次，旧的不动', async () => {
    data.set(OLD, JSON.stringify(old));
    const s = await open(), l = s.getLearn();
    expect(l).toMatchObject({ unit: '1.2', recent: ['1.2', '1.1'], units: {} });
    // 自评能说的只算开过口，不冒充「隔天还说得出」
    expect(l.clips).toEqual({ [C1]: { heard: 1, at: 0, spoke: 1, cued: true }, [C2]: { heard: 1, at: 0 } });
    expect(l.saved).toEqual([{ clip: C1, line: 0, ja: '袋ご利用ですか？', zh: '中', kana: 'か', isMe: false, recording: 'a.mp3', at: 123, why: 'saved' }]);
    expect(data.get(OLD)).toBe(JSON.stringify(old));
    s.clearAll();
    expect((await open()).getLearn().clips).toEqual({});
  });
  it('自测、题库答过的也搬过来：第一次、最近一次、对错几次', async () => {
    const r = (id: string, correct: unknown, time: number) => ({ id, unit: id.split('-')[0], kind: 'listen', correct, assisted: false, time });
    data.set(OLD, JSON.stringify({ ...old, results: [r('1.1-T1', true, 30), r('1.1-T1', false, 10), r('0.3-001', false, 5), r('0.3-001', true, 6), r('1.1-001', true, 6), r('9.9-T1', true, 1), r('1.1-T2', 'x', 1), null] }));
    const l = (await open()).getLearn();
    expect(l.tests).toEqual({ '1.1-T1': { first: false, last: true, at: 30 } });
    expect(l.bank).toEqual({ '0.3-001': { right: 1, wrong: 1, last: true, ms: 4000, at: 6 } });
  });
  it('上一版收藏的有「谁说的」、没有读音：一样补上', async () => {
    data.set(KEY, JSON.stringify({ v: 14, saved: [{ clip: C1, line: 0, ja: '袋', zh: '旧', kana: 'x', isMe: false, recording: '', at: 1, why: 'saved' }] }));
    const s = await open();
    s.completeSaved({ id: '1.1', clips: [{ id: C1, lines: [{ ...line('袋'), ruby: '{袋|ふくろ}' }] }] } as unknown as Unit);
    expect(s.getLearn().saved[0]).toMatchObject({ zh: '中', kana: 'か', ruby: '{袋|ふくろ}', isMe: false });
  });
  it('旧数据坏了就从头开始', async () => {
    data.set(OLD, '[1]');
    expect((await open()).getLearn().unit).toBeNull();
  });
});

describe('收藏和没做完的一组', () => {
  it('收藏、没听清分开记，再点一次取消', async () => {
    const s = await open();
    s.toggleSaved(C1, 0, line('一')); s.toggleSaved(C1, 1, line('二')); s.toggleSaved(C1, 0, line('一'), 'missed');
    expect(s.getLearn().saved.map((x) => [x.ja, x.why])).toEqual([['一', 'missed'], ['二', 'saved'], ['一', 'saved']]);
    s.toggleSaved(C1, 0, line('一'));
    expect([s.isSaved(s.getLearn(), C1, 0), s.isSaved(s.getLearn(), C1, 0, 'missed')]).toEqual([false, true]);
  });
  it('收藏时把读音、是谁说的一起存下来', async () => {
    const s = await open();
    s.toggleSaved(C1, 0, { ...line('袋'), ruby: '{袋|ふくろ}', isMe: true }); s.flush();
    expect((await open()).getLearn().saved[0]).toMatchObject({ ja: '袋', ruby: '{袋|ふくろ}', isMe: true });
  });
  it('以前收藏的，读到那一节的内容以后补上；对不上的不动', async () => {
    const old = (n: number, ja: string, clip = C1) => ({ clip, line: n, ja, zh: '', kana: '', recording: '', at: 1, why: 'saved' });
    data.set(KEY, JSON.stringify({ v: 14, saved: [old(0, '袋'), old(5, 'はい'), old(1, '改过的'), old(0, '袋', '1.2-01')] }));
    const s = await open(), before = s.getLearn();
    const unit = { id: '1.1', clips: [{ id: C1, lines: [{ ...line('袋'), ruby: '{袋|ふくろ}' }, { ...line('はい'), isMe: true }] }] } as unknown as Unit;
    s.completeSaved({ ...unit, id: '2.1' }); expect(s.getLearn()).toBe(before);
    s.completeSaved(unit);
    expect(s.getLearn().saved.map((x) => [x.ruby, x.isMe])).toEqual([['{袋|ふくろ}', false], [undefined, true], [undefined, undefined], [undefined, undefined]]);
    const done = s.getLearn(); s.completeSaved(unit); expect(s.getLearn()).toBe(done);
  });
  it('选了懂没懂、还没点下一步：留得住；坏的只丢这一项', async () => {
    const s = await open(), x: Session = { unit: '1.1', startedAt: 1, from: 1, done: [], pending: { clip: C1, feel: 0, aided: true, at: 9 } };
    s.saveSession(x); expect(s.loadSession()).toEqual(x);
    const { pending: _, ...rest } = x;
    for (const bad of [null, 3, { clip: C1, feel: 7, aided: true, at: 9 }, { clip: 5, feel: 1, aided: true, at: 9 }, { clip: C1, feel: 1, at: 9 }, { clip: C1, feel: 1, aided: false }]) {
      s.saveSession({ ...rest, pending: bad as never }); expect(s.loadSession()).toEqual(rest);
    }
  });
  it('一问一答、自测、题库做到一半：留得住；坏的只丢这一项', async () => {
    const s = await open(), base: Session = { unit: '1.1', startedAt: 1, from: 1, done: [] };
    const quick = { step: { kind: 'quick', unit: '1.1', items: [{ ask: '1.1-Q1', variant: 0, lv: 1 }, { ask: '1.1-Q2', variant: 1, lv: 1 }], why: '' }, at: 1, answers: [{ ask: '1.1-Q1', variant: 0, lv: 1, ok: true, ms: 900 }] };
    const check = { step: { kind: 'check', unit: '1.1', tests: ['1.1-T1', '1.1-T2'], why: '' }, at: 1, answers: [{ test: '1.1-T1', lv: 1, ok: false }] };
    // 看了原文的不在答案里
    const bank = { step: { kind: 'bank', unit: '0.1', items: ['0.1-001', '0.1-002'], why: '' }, at: 2, answers: [{ item: '0.1-002', ok: true, ms: 0 }] };
    for (const good of [quick, check, bank]) { const x = { ...base, pending: good as never }; s.saveSession(x); expect(s.loadSession()).toEqual(x); }
    for (const bad of [{ ...quick, at: 0 }, { ...quick, at: 3 }, { ...quick, at: 'x' }, { ...quick, answers: null }, { ...quick, answers: [3] }, { ...check, answers: [{ ok: true }] }, { ...bank, answers: [{ item: '0.1-001', ok: true }] },
      { ...check, at: 1, answers: [check.answers[0], check.answers[0]] }, { ...quick, step: null }, { ...quick, step: { ...quick.step, items: ['a'] } }, { ...bank, step: { ...bank.step, unit: '99.9' } }, { ...quick, step: { ...quick.step, kind: 'listen' } }]) {
      s.saveSession({ ...base, pending: bad as never }); expect(s.loadSession()).toEqual(base);
    }
  });
  it('一段说到一半：留得住；坏的只丢这一项', async () => {
    const s = await open(), base: Session = { unit: '1.1', startedAt: 1, from: 1, done: [] };
    const talk = { step: { kind: 'speak', unit: '1.1', clip: C1, from: 'fresh', why: '' }, at: 2, marks: { 1: true, 3: false }, looked: [3] };
    s.saveSession({ ...base, pending: talk as never }); expect(s.loadSession()).toEqual({ ...base, pending: talk });
    for (const bad of [{ ...talk, at: -1 }, { ...talk, marks: null }, { ...talk, marks: { a: true } }, { ...talk, marks: { 1: 'x' } }, { ...talk, step: { ...talk.step, from: '' } }, { ...talk, step: { ...talk.step, clip: 3 } }]) {
      s.saveSession({ ...base, pending: bad as never }); expect(s.loadSession()).toEqual(base);
    }
  });
  it('6 小时内能接着做，过了就不要了；坏的不要', async () => {
    const s = await open(), x: Session = { unit: '1.1', startedAt: 1, from: 2, done: [{ step: { kind: 'listen', unit: '1.1', clip: C1, lv: 1, why: '' }, result: { kind: 'listen', clip: C1, feel: 2, aided: false } }] };
    s.saveSession(x);
    vi.advanceTimersByTime(5 * 3600000); expect(s.loadSession()).toEqual(x);
    vi.advanceTimersByTime(2 * 3600000); expect(s.loadSession()).toBeNull();
    s.saveSession({ ...x, done: [{ ...x.done[0], result: { kind: 'bank', answers: [] } }] }); expect(s.loadSession()).toBeNull();
    s.saveSession(null); expect(data.has('kiwari.14.session')).toBe(false);
  });
  it('结果里新加的字段留得住，坏的整组不要', async () => {
    const s = await open(), x: Session = { unit: '1.1', startedAt: 1, from: 1, done: [
      { step: { kind: 'listen', unit: '1.1', clip: C1, lv: 1, why: '', slow: true }, result: { kind: 'listen', clip: C1, feel: 2, aided: false, slow: true } },
      { step: { kind: 'listen', unit: '1.1', clip: C2, lv: 1, why: '' }, result: { kind: 'listen', clip: C2, feel: 1, aided: true, skipped: true } },
      { step: { kind: 'speak', unit: '1.1', clip: C1, from: 'fresh', why: '' }, result: { kind: 'speak', clip: C1, spoke: 1, said: [1], total: 2 } },
    ] };
    s.saveSession(x); expect(s.loadSession()).toEqual(x);
    s.saveSession({ ...x, done: [{ ...x.done[2], result: { ...x.done[2].result, total: '两句' } as never }] }); expect(s.loadSession()).toBeNull();
  });
  it('练完一组：数一下，请浏览器留住记录；没有这个功能也不出错', async () => {
    const s = await open(), persist = vi.fn(() => Promise.reject(new Error('no')));
    vi.stubGlobal('navigator', { storage: { persist } });
    s.saveSession({ unit: '1.1', startedAt: 1, from: 1, done: [] });
    s.endSession();
    expect([s.groups(), s.loadSession(), persist.mock.calls.length]).toEqual([1, null, 1]);
    vi.stubGlobal('navigator', {}); s.endSession(); expect(s.groups()).toBe(2);
    expect(s.hintSeen()).toBe(false); s.closeHint(); expect(s.hintSeen()).toBe(true);
  });
});

describe('备份', () => {
  const file = (x: unknown) => new File([typeof x === 'string' ? x : JSON.stringify(x)], 'a.json');
  it('导出再读回来一样', async () => {
    const s = await open();
    s.chooseUnit('1.1'); s.toggleSaved(C1, 0, line('一'));
    s.update((l) => ({ ...l, units: { '1.1': { listen: 2, listens: 3, streak: 1, at: 5, run: [C1] } }, clips: { [C1]: { heard: 1, feel: 2, at: 5 }, '2.1-01': { heard: 1, at: 1 } }, asked: { q: { seen: [1], ok: [1] } } }));
    const before = s.getLearn(), b = await s.readBackup(new File([s.exportBackup()], 'b.json'));
    expect(b).toEqual({ learn: before, units: 2, clips: 2, saved: 1, at: Date.now() });
    s.saveSession({ unit: '1.1', startedAt: 1, from: 1, done: [] });
    s.clearAll();
    expect(s.getLearn()).toEqual(s.emptyLearn());
    expect(stored().clips).toEqual({});
    s.restoreBackup(b.learn);
    expect(stored()).toEqual(before);
    expect(s.loadSession()).toBeNull();
  });
  it('不合格的说清楚；上一版的也能读', async () => {
    const s = await open();
    await expect(s.readBackup(file('乱写'))).rejects.toThrow('这不是 Kiwari 的备份文件');
    await expect(s.readBackup(file({ app: 'kiwari', version: 15, learn: { v: 15 } }))).rejects.toThrow('更新的版本');
    await expect(s.readBackup(file({ app: 'kiwari', version: 14, learn: {} }))).rejects.toThrow('不完整');
    const v13 = await s.readBackup(file({ type: 'kiwari-learning', format: 1, created: 9, history: { last: '1.1', recent: [], heard: [C1], saved: [] }, rounds: {} }));
    expect(v13).toMatchObject({ units: 1, clips: 1, saved: 0, at: 9 });
  });
});

it('存进去什么，读出来还是什么：新加的字段别漏', () => {
  const clip = { heard: 2, feel: 1 as const, aided: true, slow: true, stuck: 5, won: 6, at: 7, spoke: 1 as const, cued: true, peeked: true, step: 2, spokeAt: 8, due: 9 };
  const unit = { listen: 3 as const, listens: 4, streak: -1, pinned: true, before: { listen: 2 as const, listens: 3 }, at: 5, placed: true, last: '1.1-01', run: ['1.1-02'], miss: 1, full: 2 };
  const l = { ...emptyLearn(), units: { '1.1': unit }, clips: { '1.1-01': clip } };
  const back = fixLearn(JSON.parse(JSON.stringify(l)));
  expect(back.clips['1.1-01']).toEqual(clip);
  expect(back.units['1.1']).toEqual(unit);
});
