import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { quiz as words } from '../copy';
import { APART, deal, fixed, hush, left, past, returns, step, tally, TIMES, type Log, type Round } from './line';
import { shape, SLOW, whyShaky } from './judge';
import { Over } from './Over';
import { onward, Verdict, type Result } from './parts';
import type { Sound } from './sound';
import { GROUP, type Grade, type Q } from './types';

const q = (id: string, k = 'ear', o: Partial<Q> = {}): Q => ({ id, k, form: 'pick', ask: '', right: { ja: id, zh: '', kana: '' }, opts: [{ zh: 'x' }, { zh: 'y', right: true }], ...o });
const many = (n: number) => Array.from({ length: n }, (_, i) => q(`w:${i}`)), turn = { ear: 'zh', zh: 'read', read: 'ear' } as Record<string, string>, again = (x: Q): Q => q(x.id, turn[x.k]);
const go = (r: Round, ...gs: Grade[]) => gs.reduce((x, g) => step(x, g, g, again, false), r), ids = (r: Round) => r.line.map((s) => `${s.q.id.slice(2)}${s.q.k}${s.nth}`);

describe('一组', () => {
  it('最多 20 题，多给的不出；缺东西的不出', () => { expect(deal(many(33), false).count).toBe(GROUP); expect(deal([q('w:0'), q('w:1', 'ear', { opts: [] })], false).count).toBe(1); });
  it('答对了走开，还剩的少一个；模糊也算对', () => { const r = go(deal(many(5), false), 3, 2); expect(left(r)).toBe(3); expect(r.log.map((l) => l.g)).toEqual([3, 2]); });
  it('答错了，隔三题换个问法再来，还剩几个不减', () => {
    const r = go(deal(many(6), false), 1); expect(ids(r)).toEqual(['1ear1', '2ear1', '3ear1', '0zh2', '4ear1', '5ear1']); expect(APART).toBe(3); expect(left(r)).toBe(6);
  });
  it('后面不够三题，排到最后；只剩它自己，接着就来', () => { expect(ids(go(deal(many(2), false), 1))).toEqual(['1ear1', '0zh2']); expect(ids(go(deal(many(1), false), 1))).toEqual(['0zh2']); });
  it('再来答对了就走开；一直错，最多问三回，每回换一种问法', () => {
    expect(go(deal(many(1), false), 1, 3).line).toEqual([]);
    const two = go(deal(many(1), false), 1, 1); expect(ids(two)).toEqual(['0read3']); expect(returns(two.line[0])).toBe(false); expect(TIMES).toBe(3); expect(go(two, 1).line).toEqual([]);
  });
  it('记的、最后数的，都是头一回的', () => { const r = go(deal(many(1), false), 1, 3); expect(r.log).toEqual([{ no: 0, q: q('w:0'), g: 1, days: 1 }]); });
  it('换出来的问法出不了，就用原来的再问', () => { const r = step(deal(many(1), false), 1, 1, (x) => ({ ...x, k: 'zh', opts: [] }), false); expect(ids(r)).toEqual(['0ear2']); });
  it('全错也走得完：20 题最多 60 回', () => { let r = deal(many(20), false), n = 0; while (r.line.length && n < 999) { r = go(r, 1); n++; } expect(n).toBe(60); expect(r.log.length).toBe(20); });
  it('做完了再叫一次，不出事', () => { const r = go(deal(many(1), false), 3); expect(go(r, 3)).toBe(r); });
});

describe('不方便出声', () => {
  const say = (id: string, blocks?: string[]) => q(id, 'say', { form: 'say', opts: undefined, blocks, right: { ja: '袋は', zh: '', kana: '' } });
  it('没有块的拿掉，这一组少一个；有块的、选的留着', () => { const r = hush(deal([say('s:1'), say('s:2', ['袋', 'は']), q('w:3')], false)); expect(r.line.map((s) => s.q.id)).toEqual(['s:2', 'w:3']); expect(r.count).toBe(2); expect(r.log).toEqual([]); });
  it('没有块、有选项的留着，改成选；答错了再来，还是选；能出声了，变回说', () => {
    const opts = [{ ja: '袋は' }, { ja: '箸は' }].map((o, i) => (i ? o : { ...o, right: true as const })), mine = { ...say('l:1.1-01/2'), opts }, r = hush(deal([mine, say('l:1.1-02/0'), q('w:3')], false));
    expect(r.line.map((s) => s.q.id)).toEqual(['l:1.1-01/2', 'w:3']); expect(r.count).toBe(2); expect(shape(r.line[0].q, true)!.form).toBe('pick'); expect(shape(r.line[0].q, false)).toBe(mine);
    const x = step(r, 1, 1, (y) => ({ ...y, form: 'pick', k: 'pick' }), true); expect(x.line.map((s) => [s.q.id, s.q.form, s.nth])).toEqual([['w:3', 'pick', 1], ['l:1.1-01/2', 'pick', 2]]);
    expect(deal([mine, say('l:1.1-02/0')], true).count).toBe(1);
  });
  it('答过一回、还要再来的拿掉，总数不减：它答过了', () => { const r = hush(step(deal([say('s:1'), q('w:3')], false), 1, 1, (x) => x, false)); expect(r.line.length).toBe(1); expect(r.count).toBe(2); expect(r.log.length).toBe(1); });
  it('示范都出来了才点：手上这道留着判完；判了没说出来、又改不成拼句的，不再来，也不卡住', () => {
    const r = hush(deal([say('s:1'), say('s:2'), q('w:3')], false), true); expect(r.line.map((s) => s.q.id)).toEqual(['s:1', 'w:3']); expect(r.count).toBe(2);
    const x = step(r, 1, 1, (y) => y, true); expect(x.line.map((s) => s.q.id)).toEqual(['w:3']); expect(x.log.map((l) => [l.q.id, l.g])).toEqual([['s:1', 1]]);
  });
  it('一开始就不方便出声，也一样；全拿掉了就是空的一组', () => { expect(deal([say('s:1'), say('s:2', ['袋', 'は'])], true).count).toBe(1); expect(deal([say('s:1')], true)).toEqual({ line: [], count: 0, log: [] }); });
});

it('做完怎么数：同一个词一组里问了几样，单子上只算一个；有一样没答对就算没答对，哪天再来拿最早的', () => {
  const l = (no: number, id: string, g: Grade, days: number) => ({ no, q: q(id, `k${no}`), g, days });
  const seen = (...xs: Log[]) => tally(xs).map((x) => [x.no, x.q.id, x.g, x.days]);
  // 头一样对了、后面错了：明天来，不是「3 天后」。头一样就错了的，后面对了也还是明天
  expect(seen(l(0, 'w:a', 3, 3), l(1, 'w:b', 1, 1), l(2, 'w:a', 1, 1), l(3, 'w:b', 3, 1), l(4, 'w:a', 3, 1))).toEqual([[0, 'w:a', 1, 1], [1, 'w:b', 1, 1]]);
  // 后面点了「蒙对的」：后天。都对的照旧
  expect(seen(l(0, 'w:a', 3, 3), l(1, 'w:b', 3, 3), l(2, 'w:a', 2, 2), l(3, 'w:b', 3, 3))).toEqual([[0, 'w:a', 2, 2], [1, 'w:b', 3, 3]]);
  expect(tally([])).toEqual([]);
});

it('点了「蒙对的」（1 分，裁决 139）：隔几题再问，再答对也还在「需要再练」，明天来', () => {
  const r = go(deal(many(5), false), 1); expect(ids(r)[3]).toBe('0zh2'); expect(left(r)).toBe(5);
  const end = go(r, 3, 3, 3, 3, 3); expect(end.line).toEqual([]); expect(tally(end.log).filter((l) => l.g === 1).map((l) => [l.q.id, l.days])).toEqual([['w:0', 1]]);
});

it('开始之前就错过一回的（说「认识」、当场考没对）：三样都答对了，也列进「需要再练」，明天来，总数不变', () => {
  const l = (no: number, id: string, g: Grade, days: number) => ({ no, q: q(id, `k${no}`), g, days }), log = [l(0, 'w:a', 3, 1), l(1, 'w:b', 3, 3), l(2, 'w:a', 3, 1), l(3, 'w:b', 3, 3)], seen = (...m: string[]) => tally(log, m).map((x) => [x.q.id, x.g, x.days]);
  expect(seen('w:a')).toEqual([['w:a', 1, 1], ['w:b', 3, 3]]); expect(seen()).toEqual([['w:a', 3, 1], ['w:b', 3, 3]]);
  // 不在这一组里的不列，也不多数一个；账本身不改
  expect(seen('w:c')).toEqual(seen()); expect(log.map((x) => x.g)).toEqual([3, 3, 3, 3]);
});

it('做完那页写的：考错过一回的列在「需要再练」，上面不写「都答对了」', () => {
  const log = ['箸', '袋', '箸', '袋'].map((ja, no) => ({ no, q: q(`w:${ja}`, `k${no}`), g: 3 as Grade, days: ja === '箸' ? 1 : 3 })).map((l) => ({ ...l, q: { ...l.q, right: { ja: l.q.id.slice(2), zh: '', kana: '' } } }));
  const page = (missed?: string[]) => renderToStaticMarkup(createElement(Over, { log, missed, left: 0, sound: {} as Sound, kana: true, quiet: true, busy: false, onLeave: () => {} })).replace(/<wbr\/?>/g, '');
  const x = page(['w:箸']); expect(x).toContain(words.over.title(1, 2)); expect(x).toContain(words.over.wrong); expect(x).toContain('箸'); expect(x).toContain(words.day(1)); expect(x).not.toContain('袋');
  expect(page()).toContain(words.over.title(2, 2)); expect(page()).not.toContain(words.over.wrong);
});

it('学新的，一个词问三样：还剩几个数的是词，三样都答完才减，跟做完那页对得上；那条线照题走', () => {
  let r = deal(['ear', 'zh', 'read'].flatMap((k) => [q('w:a', k), q('w:b', k)]), false); const seen: number[][] = [];
  while (r.line.length) { seen.push([left(r), past(r)]); r = go(r, 3); }
  expect(seen).toEqual([[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [1, 5]]); expect(tally(r.log)).toHaveLength(2); expect([left(r), past(r)]).toEqual([0, 6]);
  // 复习的，一个词一道，两样是一个数
  expect([left(deal(many(20), false)), left(go(deal(many(20), false), 1)), left(go(deal(many(20), false), 3))]).toEqual([20, 20, 19]);
});

it('揭晓写不写哪天再来：同一个词还有别的样要问的，先不写；最后一样、错过一回的才写', () => {
  // 两个词各问三样：a b a b a b
  const r = deal(['ear', 'zh', 'read'].flatMap((k) => [q('w:a', k), q('w:b', k)]), false), at = (...gs: Grade[]) => go(r, ...gs);
  expect([3, 2, 1].map((g) => fixed(r, g as Grade))).toEqual([false, false, true]);
  // 一直对：第二样也不写，第三样写
  expect([fixed(at(3, 3), 3), fixed(at(3, 3, 3, 3), 3), fixed(at(3, 3, 3, 3), 2)]).toEqual([false, true, true]);
  // a 头一样错了：再来的、第二样，都是明天，写；b 不受它牵连
  const x = at(1); expect(fixed(x, 3)).toBe(false); expect(ids(go(x, 3))[0]).toBe('azh1'); expect(fixed(go(x, 3), 3)).toBe(true);
  // 复习的，一个词一样：都写。点了「不方便出声」拿掉的，不算还要问
  expect(fixed(deal(many(3), false), 3)).toBe(true); expect(fixed(hush(deal([q('s:1'), q('s:1', 'say', { form: 'say', opts: undefined })], false), true), 3)).toBe(true);
});

it('揭晓那一行：蒙对的写不算答对、还会再问；想得久、慢放过的说清为什么；都对的不多写', () => {
  const see = (x: Partial<Result>, soon = true) => renderToStaticMarkup(createElement(Verdict, { ask: '', soon, res: { ok: true, g: 3, days: 3, ...x } })).replace(/<wbr\/?>/g, ''), { told } = words;
  const guessed = see({ g: 1, days: 1 }); expect(guessed).toContain(told.guessed); expect(guessed).toContain(words.back(1)); expect(guessed).toContain(words.soon); expect(guessed).not.toContain(words.right); expect(guessed).toContain('class="no"');
  expect(see({ g: 2, why: whyShaky(2, false) })).toContain(told.long(SLOW)); expect(see({ g: 2, why: whyShaky(2, true) })).toContain(told.slowed);
  expect(see({})).not.toContain('<small'); expect(whyShaky(3, true)).toBeNull(); expect(see({ ok: false, g: 1, days: 1 }, false)).not.toContain('<small');
});

describe('答对了自己往下走', () => {
  /** 放一秒的声音；at 是第几毫秒做什么。返回什么时候开始走、走完、停住 */
  const walk = async (at: Record<number, 'touch' | 'away'>, last = 9000) => {
    vi.useFakeTimers(); const doc = Object.assign(new EventTarget(), { hidden: false }), seen: Record<string, number> = {}, note = (k: string) => () => { seen[k] ??= performance.now() - t0; }, t0 = performance.now();
    const off = onward(doc as unknown as Document, new Promise((ok) => { setTimeout(ok, 1000); }), { onRun: note('run'), onNext: note('next'), onHalt: () => { note('halt')(); off(); } });
    for (const [ms, how] of Object.entries(at)) { await vi.advanceTimersByTimeAsync(Number(ms) - (performance.now() - t0)); doc.hidden = how === 'away'; doc.dispatchEvent(new Event(how === 'away' ? 'visibilitychange' : 'pointerdown')); }
    await vi.advanceTimersByTimeAsync(last); off(); vi.useRealTimers(); return seen;
  };
  it('声音放完再走四秒', async () => { expect(await walk({})).toEqual({ run: 1000, next: 5000 }); });
  it('刚答完 0.4 秒里碰的（点「继续」没接住的那一下）不算，照样往下走', async () => { expect(await walk({ 350: 'touch' })).toEqual({ run: 1000, next: 5000 }); expect(await walk({ 100: 'touch', 399: 'touch' })).toEqual({ run: 1000, next: 5000 }); });
  it('过了那一会儿再碰、切出去的，停下来等他', async () => { expect(await walk({ 400: 'touch' })).toEqual({ halt: 400 }); expect(await walk({ 350: 'touch', 3000: 'touch' })).toEqual({ run: 1000, halt: 3000 }); expect(await walk({ 200: 'away' })).toEqual({ halt: 200 }); });
});
