import { describe, expect, it } from 'vitest';
import { UNITS } from '../content';
import { addNote, dayNo, dropNote, toggleLater } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { answer, askKey, askKnown, bloomed, clipKey, keysOf, lineKey, lost, mute, pass, put, replyKey, take, unitState } from './index';
import { lackOf, onTime, openOf, topicOf } from './cards';
import { howOf } from './group';
import { catchUp, moveIn } from './move';
import { askAt, mineAt } from './turns';

const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, T = dayNo(NOW);
const ok = { ok: true, how: 'pick' as const, pace: 'normal' as const }, bad = { ...ok, ok: false }, right = (v: number, pace: 'slow' | 'normal' | 'fast' = 'normal', kind: 'intent' | 'yes' = 'intent') => ({ ok: true, how: 'pick' as const, kind, v, pace }), say = (yes: boolean, v?: number) => ({ ok: yes, how: 'self' as const, kind: 'say' as const, pace: 'normal' as const, ...(v === undefined ? {} : { v }) });
const note = (id: string, clip = '', line = 0, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id, kind: id[0] === 'w' ? 'word' : 'line', ja: id, zh: '', from: { clip, line, ja: id, zh: '', recording: clip ? 'a.mp3' : '' }, ...x });
const keep = (l: Learn, clip: string, line: number, now = NOW) => addNote(l, note(`l:${clip}/${line}`, clip, line), now);
const at = (l: Learn, key: string) => { const c = l.cards[key]; return [c.step, c.due - T]; };
/** 照日子答一串：[第几天, 对不对] */
const run = (key: string, xs: [number, boolean][], l = put(emptyLearn(), key, 'keep', NOW)) => xs.reduce((s, [d, yes]) => answer(s, key, yes ? ok : bad, on(d)), l);
const K = askKey('1.1-Q1');

describe('哪天再来', () => {
  it('放进来，明天来；一直答对：1、3、7、21、60 天，以后每 60 天抽查', () => {
    expect(at(run(K, []), K)).toEqual([0, 1]);
    const days = [1, 4, 11, 32, 92, 152], due = [4, 11, 32, 92, 152, 212];
    days.forEach((_, i) => expect(at(run(K, days.slice(0, i + 1).map((d) => [d, true])), K)).toEqual([Math.min(4, i + 1), due[i]]));
  });
  it('晚来了照真的过了几天算：该 3 天，第 10 天才来还对，直接 21 天', () => {
    expect(at(run(K, [[1, true], [11, true]]), K)).toEqual([3, 32]);
    expect(at(run(K, [[1, true], [6, true]]), K)).toEqual([2, 13]);
    // 头一回就隔了很久：再久也只到 21 天
    expect(at(run(K, [[60, true]]), K)).toEqual([3, 81]);
  });
  it('没过：明天来，退一步，不回到头；第二天对了，先站稳，不马上往前', () => {
    const l = run(K, [[1, true], [4, true], [11, true], [32, false]]);
    expect(at(l, K)).toEqual([2, 33]); expect(at(run(K, [[33, true]], l), K)).toEqual([2, 40]);
    expect(at(run(K, [[1, false]]), K)).toEqual([0, 2]); expect(at(run(K, [[1, false], [2, true]]), K)).toEqual([1, 5]);
  });
  it('连着两天没过，还是第二天就来；连着三天没过才歇三天，再没过歇七天、十四天（裁决 122）', () => {
    const miss = (...ds: number[]) => at(run(K, ds.map((d) => [d, false])), K);
    expect([miss(1), miss(1, 2), miss(1, 2, 3), miss(1, 2, 3, 6), miss(1, 2, 3, 6, 13), miss(1, 2, 3, 6, 13, 27)]).toEqual([[0, 2], [0, 3], [0, 6], [0, 13], [0, 27], [0, 41]]);
    // 中间过了一天的，从头数
    expect(at(run(K, [[1, false], [2, false], [3, true], [6, false]]), K)).toEqual([0, 7]);
    // 一天里错几回，算一天
    expect(miss(1, 1, 1, 2, 2)).toEqual([0, 3]);
  });
  it('说的、换不出样子的词，也照 1、3、7、21、60 天走；头一回错、当组补对的那天，不算过', () => {
    const k = lineKey('1.4-say', 0), go = (xs: [number, boolean][]) => xs.reduce((l, [d, yes]) => answer(l, k, say(yes), on(d)), put(emptyLearn(), k, 'keep', NOW));
    expect([1, 4, 11, 32].map((_, i, ds) => at(go(ds.slice(0, i + 1).map((d) => [d, true])), k))).toEqual([[1, 4], [2, 11], [3, 32], [4, 92]]);
    expect(at(go([[1, false], [1, true]]), k)).toEqual([0, 2]); expect(at(go([[1, false], [1, true], [2, true]]), k)).toEqual([1, 5]); expect(at(go([[1, true], [4, false], [4, true], [5, true]]), k)).toEqual([1, 8]);
  });
  it('一天里头一次答的算数：没过的，后来对了还是明天来；对了又错，也明天来；对了又对，不多算', () => {
    expect(at(run(K, [[1, false], [1, true], [1, true]]), K)).toEqual([0, 2]);
    expect(at(run(K, [[1, true], [1, false]]), K)).toEqual([0, 2]);
    expect(at(run(K, [[1, true], [1, true]]), K)).toEqual([1, 4]);
    expect(at(run(K, [[1, true], [4, false], [4, false], [4, false]]), K)).toEqual([0, 5]);
  });
  it('没到日子自己多练的，对了不往后推、不算过关；快到日子的算；错了照样明天来', () => {
    const l = run(K, [[1, true], [4, true]]);
    expect(at(run(K, [[6, true]], l), K)).toEqual([2, 11]); expect(at(run(K, [[9, true]], l), K)).toEqual([3, 30]); expect(at(run(K, [[6, false]], l), K)).toEqual([1, 7]);
  });
  it('练一练里答的，没在里面的自己放进来：对的三天后，错的明天', () => {
    const a = answer(emptyLearn(), K, right(0), NOW), b = answer(emptyLearn(), K, { ...right(0), ok: false }, NOW);
    expect([a.cards[K].from, at(a, K), at(b, K)]).toEqual(['drill', [1, 3], [0, 1]]);
    expect(b.cards[K].tried).toEqual([{ day: T, ok: false, how: 'pick', kind: 'intent', v: 0, pace: 'normal' }]);
  });
  it('换不出样子的一句：1、7、21、60 天；店里的套话陪一次，过了就到六十天', () => {
    const go = (clip: string, line: number, ja: string) => { const k = lineKey(clip, line); let l = lost(emptyLearn(), clip, line, NOW, { ja }); const out: number[] = []; for (let i = 0, d = 1; i < 4; i++) { expect(l.cards[k].due).toBe(T + d); l = answer(l, k, { ok: true, how: 'self', kind: 'hear', pace: 'normal', ja }, on(d)); out.push(l.cards[k].due - T - d); d = l.cards[k].due - T; } return out; };
    expect(askAt('2.1-08', 2)).toBeUndefined(); expect(go('2.1-08', 2, 'こちらの席でお待ちください')).toEqual([7, 21, 60, 60]); expect(go('2.1-08', 2, 'いらっしゃいませー')).toEqual([60, 60, 60, 60]);
  });
  it('只留最近四十次', () => expect(run(K, Array.from({ length: 60 }, (_, i) => [i + 1, true])).cards[K].tried).toHaveLength(40));
});

describe('进来、拿掉、不用再问', () => {
  it('放两次还是一样；收藏拿掉就没了；不用再问的，再放一次就回来', () => {
    const l = run(K, [[1, true]]);
    expect(put(l, K, 'keep', on(2))).toBe(l); expect(take(l, K).cards).toEqual({}); expect(take(l, 'n:x')).toBe(l);
    const m = mute(l, K, on(2)); expect(keysOf(m)).toEqual([]);
    expect(put(m, K, 'keep', on(9)).cards[K]).toMatchObject({ step: 1, due: T + 10 }); expect(keysOf(mute(m, K, on(3), false))).toEqual([K]);
  });
  it('收藏、拿掉收藏，复习里跟着有、跟着没有', () => {
    let l = keep(emptyLearn(), '1.1-01', 0); l = toggleLater(l, '1.1-02', NOW);
    expect(Object.keys(l.cards)).toEqual(['n:l:1.1-01/0', 'c:1.1-02']); l = dropNote(l, 'l:1.1-01/0', NOW); expect(Object.keys(toggleLater(l, '1.1-02', NOW).cards)).toEqual([]);
  });
  it('没听懂：属于哪一问就记那一问，不属于就记这一句；按几次都算一次；再按退一步，明天来', () => {
    expect([askAt('1.1-01', 0), askAt('1.1-01', 2), mineAt('1.1-01', 1), mineAt('1.1-01', 0)]).toEqual(['1.1-Q1', undefined, true, false]);
    let l = lost(emptyLearn(), '1.1-01', 0, NOW); expect(l.cards[K]).toMatchObject({ from: 'lost', step: 0, due: T + 1, src: '1.1-01/0' });
    expect(lost(l, '1.1-01', 0, NOW + 5).cards).toEqual(l.cards); l = lost(l, '1.1-01', 2, NOW); expect(l.cards[lineKey('1.1-01', 2)]).toMatchObject({ from: 'lost', due: T + 1 });
    l = lost(run(K, [[1, true], [4, true], [11, true]]), '1.1-03', 0, on(12)); expect(at(l, K)).toEqual([2, 13]); expect(l.cards[K].from).toBe('keep');
    // 不用再问的，按了就回来；明天答对，先站稳
    expect(keysOf(lost(mute(l, K, on(12)), '1.1-03', 0, on(20)))).toEqual([K]); expect(at(answer(l, K, ok, on(13)), K)).toEqual([2, 20]);
  });
  it('拼起来的一批里按没听懂：照那一句本来在哪；认不出来的不记', () => {
    const e = emptyLearn(); expect(Object.keys(lost(e, 'ask/1.1-Q1', 3, NOW, { q: '1.1-Q1' }).cards)).toEqual([K]); expect(Object.keys(lost(e, 'hands/x', 3, NOW, { origin: { clip: '1.1-01', line: 2 } }).cards)).toEqual(['m:1.1-01/2']);
    expect(lost(e, 'hands/x', 3, NOW)).toBe(e); const l = keep(e, '1.1-01', 2); expect(Object.keys(lost(l, 'hands/x', 0, NOW, { note: 'l:1.1-01/2' }).cards)).toEqual(['n:l:1.1-01/2']);
    // 只听里放的是另一种说法：没听懂的是那一句，不是那段里的原句
    expect(openOf(lost(e, 'hands/x', 0, NOW, { origin: { clip: '1.1-01', line: 0, at: '1.1-Q1/3' } }), K).map((x) => x.line)).toEqual(['1.1-Q1/3']);
  });
  it('收藏的一句和练过的那一问是同一件事：一起排日子，一起不用再问；自己收藏的两句各排各的', () => {
    let l = keep(answer(emptyLearn(), K, right(0), NOW), '1.1-01', 0), n = 'n:l:1.1-01/0'; expect(topicOf(l, n)).toBe('1.1-Q1');
    l = answer(l, n, ok, on(1)); expect(at(l, K)).toEqual(at(l, n)); expect(keysOf(mute(l, n, on(4)))).toEqual([]);
    const two = answer(keep(l, '1.1-03', 0, on(1)), n, ok, on(4)); expect(at(two, 'n:l:1.1-03/0')).toEqual([0, 2]);
  });
});

it('收藏的那条删了、那段对话撤了，就当没有', () => { const l = keep(keep(emptyLearn(), '1.1-01', 0), '2.1-01', 0); expect(keysOf(l)).toHaveLength(2); expect(keysOf({ ...l, book: l.book.slice(1), cards: { ...l.cards, [clipKey('99.9-01')]: l.cards[keysOf(l)[0]] } })).toHaveLength(1); });

describe('听和说分开', () => {
  const R = replyKey('1.1-Q1', 100);
  it('说的记在这一问的答法上，不碰听的；各排各的日子', () => {
    const l = answer(answer(emptyLearn(), K, right(0), NOW), R, say(false, 0), NOW);
    expect([at(l, K), at(l, R)]).toEqual([[1, 3], [0, 1]]); expect(l.cards[R].tried[0]).toMatchObject({ kind: 'say', ok: false }); expect([howOf(l, K), howOf(l, R)]).toEqual(['ear', 'say']);
  });
  it('他自己那句按了没听懂：先考听，听懂了再让他说', () => {
    const l = lost(emptyLearn(), '1.1-01', 1, NOW), k = lineKey('1.1-01', 1); expect(howOf(l, k)).toBe('ear'); expect(howOf(answer(l, k, { ...ok, how: 'self', kind: 'hear' }, on(1)), k)).toBe('say');
  });
  it('谁都会的短答不来，也不顶别的；自己收藏的照来；真没说出来过的，来到说出来为止', () => {
    const SMALLEST = lineKey('1.1-Q2/r', 2), l = answer(emptyLearn(), SMALLEST, say(true), NOW), no = answer(l, SMALLEST, say(false), on(1)); expect(keysOf(l)).toEqual([]); expect(keysOf(no)).toEqual([SMALLEST]); expect(keysOf(answer(no, SMALLEST, say(true), on(2)))).toEqual([]); expect(l.cards[SMALLEST]).toBeDefined(); expect(keysOf(put(emptyLearn(), SMALLEST, 'keep', NOW))).toEqual([SMALLEST]);
  });
  it('小签照最后一回：当天在哪张卡上补上的都算，先后分得清；日子还是照头一回排', () => {
    const hear = (yes: boolean) => ({ ok: yes, how: 'self' as const, kind: 'hear' as const, pace: 'normal' as const }), n = 'n:l:1.1-01/0'; let l = lost(keep(emptyLearn(), '1.1-01', 0), '1.1-01', 0, NOW); expect(lackOf(l, n)).toHaveLength(1);
    // 收藏的那张上听懂了，又在练一练里没懂，最后又懂了
    l = answer(l, n, hear(true), NOW); expect([lackOf(l, n).length, lackOf(l, K).length, openOf(l, n).length]).toEqual([0, 0, 1]); expect(at(l, n)).toEqual([0, 1]);
    l = answer(l, K, { ...hear(false), v: 3 }, NOW); expect(lackOf(l, n).length).toBeGreaterThan(0); l = answer(l, n, hear(true), NOW); expect(lackOf(l, n)).toEqual([]);
    // 听懂了，不碍着「没说出来」
    const both = answer(answer(emptyLearn(), R, say(false, 0), NOW), K, right(0), NOW); expect(lackOf(both, R).map((x) => x.lane)).toEqual(['say']);
  });
});

describe('会了、熟了', () => {
  const of = (...xs: [number, Parameters<typeof answer>[2]][]) => askKnown(xs.reduce((l, [d, r]) => answer(l, K, r, on(d)), emptyLearn()), '1.1-Q1');
  it('一问会了：三个不同的日子头一回都对，机器判的，至少一次不是「他在说什么」；开了就不谢', () => {
    const yes = right(1, 'normal', 'yes'), no = { ...yes, ok: false }; expect(of([0, right(0)], [3, yes], [10, right(2)])).toBe(true); expect(of([0, right(0)], [3, yes], [10, yes], [20, no])).toBe(true);
    // 两天的；三天都只考了「他在说什么」；慢着听的不算；自己说听懂的不算
    expect([of([0, right(0)], [3, yes]), of([0, right(0)], [3, right(1)], [10, right(2)]), of([0, right(0)], [3, yes], [10, right(1, 'slow')]), of([0, right(0)], [3, yes], [10, { ...yes, how: 'self', kind: 'hear' }]), of()]).toEqual([false, false, false, false, false]);
    // 慢着听的、自己说的，不算，也不用从头来
    expect(of([0, right(0)], [3, yes], [10, right(1, 'slow')], [17, yes])).toBe(true);
  });
  it('一天只认头一回：头一回错了，后来对了也不算；中间错了从头数', () => {
    const yes = right(1, 'normal', 'yes'), no = { ...yes, ok: false }; expect(of([0, yes], [0, yes], [0, yes], [3, yes])).toBe(false);
    expect(of([0, yes], [3, yes], [10, no], [10, yes], [11, yes])).toBe(false); expect(of([0, yes], [3, yes], [10, no], [11, yes], [14, yes])).toBe(false); expect(of([0, yes], [3, yes], [10, no], [11, yes], [14, yes], [21, yes])).toBe(true);
  });
  it('收藏的那句换着说法答对的，也算这一问的；同一天两样里有一样错了，那天不算', () => {
    const n = 'n:l:1.1-01/0', yes = right(4, 'fast', 'yes'), two = answer(answer(keep(emptyLearn(), '1.1-01', 0), n, right(2), on(1)), n, yes, on(4)); expect(askKnown(two, '1.1-Q1')).toBe(false); expect(askKnown(answer(two, K, yes, on(11)), '1.1-Q1')).toBe(true);
    expect(askKnown(answer(answer(two, K, { ...yes, ok: false }, on(11)), n, yes, on(11)), '1.1-Q1')).toBe(false);
  });
  it('一件事：六成的问开了花，就出「试 5 句」；过了就是熟了，不收回', () => {
    let l = emptyLearn(); const n = UNITS['1.1'].asks, need = Math.ceil(n * 0.6); expect(need).toBeLessThan(n); for (let i = 1; i <= need; i++) for (const d of [-4, 0, 3]) l = answer(l, askKey(`1.1-Q${i}`), right(1, 'normal', 'yes'), on(d));
    expect(unitState(l, '1.1', on(3))).toEqual({ asks: n, known: need, tryNow: true, done: false }); expect(unitState({ ...l, blooms: Object.fromEntries(Object.entries(l.blooms).slice(1)) }, '1.1', on(30)).tryNow).toBe(false); expect(unitState(l, '1.2', on(10))).toMatchObject({ known: 0, tryNow: false });
    // 试过没过的，隔七天再提
    const tried = { ...l, tries: { '1.1': on(10) } }; expect([unitState(tried, '1.1', on(16)).tryNow, unitState(tried, '1.1', on(17)).tryNow]).toEqual([false, true]);
    l = pass(l, '1.1', on(10)); expect(unitState(l, '1.1', on(10))).toMatchObject({ tryNow: false, done: true }); expect(pass(l, '1.1', on(20)).done['1.1']).toBe(on(10));
  });
  it('开了花的，最近开的在前；内容撤了的不算', () => expect(bloomed({ blooms: { '1.1-Q2': 5, '2.1-Q1': 9, '99.9-Q1': 10, '1.1-Q1': 9 } })).toEqual([{ scene: 1, unit: '1.1', ask: '1.1-Q1', at: 9 }, { scene: 2, unit: '2.1', ask: '2.1-Q1', at: 9 }, { scene: 1, unit: '1.1', ask: '1.1-Q2', at: 5 }]));
  it('没有人问话的几件事：听过八段，过了七天，可以试', () => {
    const l: Learn = { ...emptyLearn(), clips: Object.fromEntries(UNITS['1.3'].clips.slice(0, 8).map((c) => [c.id, { heard: 1, at: NOW }])) }; expect([unitState(l, '1.3', on(3)).tryNow, unitState(l, '1.3', on(7)).tryNow]).toEqual([false, true]);
    expect(unitState(emptyLearn(), '1.3', on(9)).tryNow).toBe(false); expect(unitState(emptyLearn(), '没有', NOW).asks).toBe(0);
  });
});

describe('手机的时间调快过', () => {
  const NOW = new Date(2027, 0, 5, 20).getTime(), T = dayNo(NOW), on = (d: number) => NOW + d * DAY, yes = right(1, 'normal', 'yes');
  it('那几天练的收回来：明天、三天后照旧来，花照旧能开', () => {
    let l = answer(emptyLearn(), K, yes, on(400)); expect(l.cards[K].due).toBe(T + 403); l = onTime(l, on(0)); expect(l.cards[K].tried[0].day).toBe(T); expect(l.cards[K].due).toBeLessThanOrEqual(T + 4);
    for (const d of [4, 11]) l = answer(l, K, yes, on(d)); expect(askKnown(l, '1.1-Q1')).toBe(true); expect(askKnown(onTime({ ...l, blooms: { '1.1-Q1': T + 400 } }, on(11)), '1.1-Q1')).toBe(true);
  });
  it('没调过的、差一天的（坐飞机）一点不动；手机没对时间（1970 年）也不动', () => { const l = answer(answer(emptyLearn(), K, yes, on(0)), K, yes, on(3)); expect(onTime(l, on(3))).toBe(l); expect(onTime(l, on(2))).toBe(l); expect(onTime(l, 86400000)).toBe(l); });
});

describe('从 V16 搬过来', () => {
  it('退回 V16 再回来：走过的那段对话还记得；他收藏过、在那边拿掉的才拿掉', () => {
    let l = toggleLater(answer(emptyLearn(), 'c:1.1-02', { ok: true, how: 'self', kind: 'talk', pace: 'normal' }, NOW), '1.1-05', NOW); expect(Object.keys(catchUp(l, l, on(1)).cards).sort()).toEqual(['c:1.1-02', 'c:1.1-05']);
    const gone = { ...l, clips: { '1.1-05': { heard: 1, at: 1 } } }; l = catchUp(gone, l, on(1)); expect(Object.keys(l.cards)).toEqual(['c:1.1-02']);
  });
  const old = (): Learn => ({
    ...emptyLearn(), book: Array.from({ length: 80 }, (_, i) => ({ ...note(`w:${i}`, '1.1-01', 0), at: on(-i), again: 0, ...(i % 4 ? {} : { known: on(-1) }) })),
    clips: { '1.1-02': { heard: 1, at: NOW, later: on(-2) }, '1.1-03': { heard: 1, at: NOW, sure: on(-3) }, '1.1-04': { heard: 1, at: NOW } }, asks: { '1.2-Q1/0': { lv: 1, right: 2, wrong: 0, streak: 2, at: on(-1) }, '1.2-Q1/3': { lv: 1, right: 0, wrong: 1, streak: -1, at: on(-1) }, '1.2-Q2/0': { lv: 1, right: 2, wrong: 0, streak: 2, at: on(-1) } },
  });
  it('停在哪也接过来：每件事最近的一处；最近听完的那段也算', () => {
    const c = (x: object) => ({ heard: 0, at: 0, ...x }), of = (clips: Learn['clips']) => moveIn({ ...emptyLearn(), clips }, NOW).stays;
    expect(of({ '1.1-02': c({ stop: 3, stopAt: 50 }), '1.1-05': c({ stop: 1, stopAt: 90 }), '5.3-01': c({ stop: 2, stopAt: 70 }), '1.2-01': c({ heard: 2, at: 60 }), '2.1-01': c({ heard: 1, at: 99 }) })).toEqual({ '1.1': { clip: '1.1-05', line: 1, at: 90 }, '5.3': { clip: '5.3-01', line: 2, at: 70 }, '2.1': { clip: '2.1-01', line: 0, at: 99 } });
    expect([of({}), of({ '1.1-02': c({ heard: 1 }) })]).toEqual([{}, { '1.1': { clip: '1.1-02', line: 0, at: 1 } }]);
  });
  it('一样都不少；今天就有一组，不会第一天全涌出来；比较熟的摊在后面两周', () => {
    const l = moveIn(old(), NOW); expect(keysOf(l)).toHaveLength(80 + 1 + 2); expect(moveIn(l, on(1))).toEqual(l);
    /* 点过「会了」的对话不拿来问 */ expect([l.cards['c:1.1-03'], l.cards['c:1.1-04']]).toEqual([undefined, undefined]); expect([l.cards['c:1.1-02'].step, l.cards['q:1.2-Q1'].step, l.cards['q:1.2-Q2'].step, l.cards['n:w:0'].step, l.cards['n:w:1'].step]).toEqual([0, 0, 2, 2, 0]);
    const per = new Map<number, number>(); for (const c of Object.values(l.cards)) per.set(c.due - T, (per.get(c.due - T) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(8); expect(Math.min(...per.keys())).toBe(0); expect(Math.max(...per.keys())).toBeLessThanOrEqual(14);
    for (const c of Object.values(l.cards)) if (c.step === 2) expect(c.due).toBeGreaterThan(T);
  });
});
