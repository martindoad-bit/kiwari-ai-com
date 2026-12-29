/** 听后回答：一轮去哪几件事里拿、出哪八句、还能怎么答。每一组是几档、出不出，在 reply-table.test.ts */
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LONGS, SCENES, UNITS } from '../content';
import { dayNo } from '../engine/day';
import { STEPS, type Step } from '../grade';
import { answer, lineKey } from '../review/cards';
import type { Learn, Unit } from '../types';
import { repliesOf } from './ask';
import { bare } from './options';
import { fitRows, moreFor, offRows, repliesFrom, replyRound, resolve, rowsOf, stepFor, unitsFor, type Reply } from './reply';
import { sayStep } from './reply-steps';
import { TABLE } from './reply-table';
import { SIZE } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
/** 一问的第几种答法记在哪个键上，跟 reply.ts 一样拼 */
const wayKey = (ask: string, i: number) => lineKey(`${ask}/r`, i);
const NOW = Date.UTC(2026, 11, 28, 3), TODAY = dayNo(NOW), SEEDS = ['a', 'b', 'c', 'd', 'e'];
/** 听过哪几段，后写的后听 */
const heard = (...ids: string[]): Learn => ({ clips: Object.fromEntries(ids.map((id, i) => [id, { heard: 1, at: 1000 + i }])), cards: {}, blooms: {}, book: [], prefs: { pace: 'normal' } }) as unknown as Learn;
const NEW = heard(), LOTS = heard('1.1-01', '1.2-01', '2.1-01', '2.2-01', '3.1-01', '4.3-01', '5.3-01', '11.1-01');
const said = (l: Learn, x: Pick<Reply, 'key' | 'p'>, ok: boolean, ago = 0): Learn => answer(l, x.key, { ok, how: 'self', kind: 'say', ja: x.p.ja, pace: 'normal' }, NOW - ago * 864e5);
const place = (u: string) => UNITS[u].scene, places = (us: string[]) => new Set(us.map(place)).size;
const keys = (step: Step) => new Set(Object.keys(TABLE).flatMap((u) => rowsOf(u, step).map((x) => x.key)));

describe('他在第几档', () => { it('说的那档；没定过照听的；都没有，2 档', () => { const f = (p: object) => stepFor({ prefs: p } as Learn); expect([f({ sayGrade: 4, grade: 1 }), f({ grade: 3 }), f({})]).toEqual([4, 3, 2]); }); });

describe('去哪几件事里拿', () => {
  it('一件都没听过：四件，四个地方；一到三档都是每天用得上的地方', () => {
    for (const s of STEPS) for (const seed of SEEDS) { const us = unitsFor(NEW, s, seed); expect(us).toHaveLength(4); expect(places(us)).toBe(4); if (s < 4) for (const u of us) expect(SCENES.find((x) => x.no === place(u))!.shelf, u).toBe('每天用'); }
  });
  it('听过的先来，最近听的在前，最多三件；留一件给没听过的；同一个地方最多两件，一轮总有三个以上的地方', () => {
    const us = unitsFor(heard('5.3-01', '2.3-01', '2.2-01', '2.1-01'), 2); expect(us.slice(0, 3)).toEqual(['2.1', '2.2', '5.3']); expect(['5.3', '2.1', '2.2', '2.3']).not.toContain(us[3]); expect(place(us[3])).not.toBe(place('2.1'));
    for (const l of [heard('1.1-01'), heard('1.1-01', '1.2-01', '1.4-01'), LOTS]) for (const s of STEPS) for (const seed of SEEDS) { const xs = unitsFor(l, s, seed); expect(xs).toHaveLength(4); expect(places(xs), xs.join()).toBeGreaterThan(2); expect(xs.every((u) => rowsOf(u, s).length > 0)).toBe(true); }
  });
  it('长对话算它串着的那几件', () => { const l = LONGS.find((x) => x.units.filter((u) => rowsOf(u, 2).length).length > 1)!; expect(l.units).toContain(unitsFor(heard(l.id), 2)[0]); });
  it('这一档里上次有没说出来的先来；别的档没说出来的不算；刚练过的往后排', () => {
    const miss = (u: string, s: Step) => said(LOTS, resolve(at(u), rowsOf(u, s)[0])!, false, 2);
    expect(unitsFor(miss('11.1', 3), 3)[0]).toBe('11.1'); const only = rowsOf('2.2', 1).find((x) => ![2, 3, 4, 5].some((s) => keys(s as Step).has(x.key)))!; expect(unitsFor(said(LOTS, resolve(at('2.2'), only)!, false, 2), 3)[0]).not.toBe('2.2');
    let l = LOTS; for (const u of ['11.1', '5.3']) l = said(l, resolve(at(u), rowsOf(u, 2)[0])!, true); const us = unitsFor(l, 2); expect(us).not.toContain('11.1'); expect(us).not.toContain('5.3');
  });
});

describe('挑几句', () => {
  const lines = (l: Learn, us: string[], s: string, step?: Step) => repliesFrom(l, us.map(at), s, false, SIZE, [], step);
  it('几件事平分，不挨着；对方那句不重，示范不重，同一段对话只来一句', () => {
    for (const s of SEEDS) for (const step of [1, 2, 3] as Step[]) {
      const xs = lines(NEW, ['1.1', '2.1', '3.1', '5.3'], s, step), us = xs.map((x) => x.unit); expect(xs).toHaveLength(SIZE); if (step === 2) for (const u of new Set(us)) expect(us.filter((x) => x === u), u).toHaveLength(2);
      if (step === 2) expect(us.every((u, i) => u !== us[i + 1]), us.join()).toBe(true); expect(new Set(xs.map((x) => bare(x.them.ja))).size).toBe(SIZE); expect(new Set(xs.map((x) => bare(x.p.ja))).size).toBe(SIZE);
      const clips = xs.filter((x) => !x.from.includes('-Q')).map((x) => x.from.split('/')[0]); expect(new Set(clips).size).toBe(clips.length);
    }
  });
  it('上次没说出来的在最前；说过的，等没说过的都说完了才再来', () => {
    const us = ['1.1', '2.1']; for (const s of SEEDS) {
      const bad = resolve(at('2.1'), rowsOf('2.1', 2)[1])!; expect(lines(said(NEW, bad, false, 1), us, s, 2)[0].key).toBe(bad.key);
      let l = NEW; const first = lines(l, us, s, 2); for (const x of first) l = said(l, x, true); const had = new Set(first.map((x) => bare(x.p.ja))), next = lines(l, us, s, 2); expect(next).toHaveLength(SIZE); expect(next.filter((x) => had.has(bare(x.p.ja)))).toEqual([]);
    }
  });
  it('都说过了，最久没说的先', () => {
    let l = NEW; const all = repliesFrom(NEW, [at('1.1')], 'a', false, 99); all.forEach((x, i) => { l = said(l, x, true, i + 2); });
    const old = Object.entries(l.cards).sort(([, a], [, b]) => a.tried[0].day - b.tried[0].day)[0][0]; expect(repliesFrom(l, [at('1.1')], 'b', false, 99).map((x) => x.key)).toContain(old); expect(TODAY).toBeGreaterThan(l.cards[old].tried[0].day);
  });
  it('「刷卡」在结账那儿说出来过了，吃饭那儿一字不差的那句往后放', () => { const l = said(NEW, { key: wayKey('1.1-Q3', 1), p: repliesOf(at('1.1').asks.find((a) => a.id === '1.1-Q3')!)[1].p }, true, 1); for (const s of SEEDS) expect(lines(l, ['2.8', '2.1'], s).map((x) => bare(x.p.ja))).not.toContain('カードで'); });
  it('同一句，下回换一种问法，还是这一档的', () => { const k = wayKey('2.2-Q3', 0), them = (l: Learn) => repliesFrom(l, [at('2.2')], 'a', false, 99, [], 2).find((x) => x.key === k)!; const a = them(NEW), b = them(said(NEW, a, false, 1)); expect(a.from).not.toBe(b.from); expect(rowsOf('2.2', 2).find((x) => x.key === k)!.from).toEqual(expect.arrayContaining([a.from, b.from])); });
});

describe('还可以怎么答', () => {
  const ja = (id: string) => { const [ask, v] = id.split('/'), u = at(ask.split('-')[0]), a = u.asks.find((x) => x.id === ask)!; return moreFor(u, a, Number(v), a.variants[Number(v)].reply!).map((p) => p.ja); };
  it('接得上的给，接不上的不给', () => {
    expect(ja('1.1-Q1/0')).toEqual(['一枚お願いします。', '持ってます。']);
    expect(ja('1.1-Q1/6')).toEqual([]);
    // 答「はい」等于要的，和等于不要的，不换着用
    expect(ja('1.1-Q2/1')).not.toContain('はい、これで。');
    // 问哪一个的，不能答「いえ」
    expect(ja('1.2-Q3/0')).toEqual(['アイスで。']); expect(ja('1.2-Q3/1')).toEqual(['いえ、アイスで。']);
    // 示范是单独写的，通用的几句接不上
    expect(ja('1.2-Q1/7')).toEqual([]);
  });
  it('不要的那张表，写的每一句都真有（改了问法、答法，回来念一遍）', () => {
    for (const [ask, i, more] of fitRows()) { const a = at(ask.split('-')[0]).asks.find((x) => x.id === ask)!; for (const n of [i, ...more]) expect(repliesOf(a).some((x) => x.i === n), `${ask}/${i}:${n}`).toBe(true); expect(rowsOf(ask.split('-')[0]).map((x) => x.key), `${ask}/${i}`).toContain(wayKey(ask, i)); }
    for (const [ask, v, r] of offRows()) { const a = at(ask.split('-')[0]).asks.find((x) => x.id === ask); expect(a?.variants[v], `${ask}/${v}`).toBeDefined(); if (r !== '*') expect(a!.replies[Number(r)], `${ask}/${v}:${r}`).toBeDefined(); }
  });
  it('跟场合对不上的不给：一个人走进店里的，不给「二人です。」；这一档答不出来的长句也不给', () => {
    const all = Object.keys(TABLE).flatMap((u) => STEPS.flatMap((s) => rowsOf(u, s).flatMap((r) => r.from.map((_, n) => ({ s, x: resolve(at(u), r, n, s)! })))));
    const one = all.filter(({ x }) => x.key === 'm:2.1-Q1/r/0'); expect(one.length).toBeGreaterThan(0); expect(one.flatMap(({ x }) => x.more)).toEqual([]);
    expect(all.some(({ x }) => x.more.length)).toBe(true); for (const { s, x } of all) for (const p of x.more) { expect(sayStep(p), p.ja).toBeLessThanOrEqual(s); expect(p.recording && bare(p.ja) !== bare(x.p.ja)).toBeTruthy(); }
  });
});

describe('一轮', () => {
  let down = (_: string) => false; const asked: string[] = [];
  beforeEach(() => { down = () => false; asked.length = 0; vi.stubGlobal('fetch', async (url: string) => { const id = /content\/(.+)\.json/.exec(url)![1]; asked.push(id); if (down(id)) throw new Error('offline'); return { ok: true, json: async () => at(id) }; }); });
  afterEach(() => vi.unstubAllGlobals());
  // 取过的内容会留着：取不到的这一条要在最前面
  it('有几件取不到：别的顶上，照样八句；一件都取不到才算失败，可以再来', async () => {
    down = () => true; await expect(replyRound(NEW, 'a', false, 2)).rejects.toThrow();
    const us = unitsFor(LOTS, 2, 'a'); down = (id) => us.slice(1).includes(id); const xs = await replyRound(LOTS, 'a', false, 2); expect(xs).toHaveLength(SIZE); expect(xs.some((x) => us.slice(1).includes(x.unit))).toBe(false);
  });
  it('每一档、听过多少都一样：八句，全是这一档的，跨三个以上的地方，每句都有场合和中文提示', async () => {
    for (const s of STEPS) for (const l of [NEW, heard('1.1-01'), heard('14.4-01', '1.3-01'), LOTS]) for (const seed of SEEDS) {
      const xs = await replyRound(l, seed, false, s), mine = keys(s); expect(xs, `${s} ${seed}`).toHaveLength(SIZE); expect(places(xs.map((x) => x.unit))).toBeGreaterThan(2);
      for (const x of xs) { expect(mine.has(x.key), x.key).toBe(true); expect(rowsOf(x.unit, s).find((r) => r.key === x.key)!.from).toContain(x.from); expect(x.scene && x.them.recording && x.p.recording).toBeTruthy(); expect(x.hint).toMatch(/[\u4e00-\u9fff\d]/); expect(x.hint).not.toMatch(/[ぁ-ゖァ-ヺ]/); }
      expect(new Set(xs.map((x) => bare(x.them.ja))).size).toBe(SIZE); expect(new Set(xs.map((x) => bare(x.p.ja))).size).toBe(SIZE); expect(xs.every((x, i) => x.unit !== xs[i + 1]?.unit || x.key.split('/')[0] !== xs[i + 1].key.split('/')[0])).toBe(true);
    }
  }, 60000);
  it('不写哪一档，照他现在的档', async () => { const l = { ...NEW, prefs: { ...NEW.prefs, sayGrade: 4 } } as Learn, mine = keys(4); expect((await replyRound(l, 'a')).every((x) => mine.has(x.key))).toBe(true); });
  it('听过的先来：只听过一件的，开头是它，三句是它；听过好几件的，六句是听过的', async () => {
    for (const s of SEEDS) { const xs = await replyRound(heard('1.1-01'), s, false, 2); expect(xs[0].unit).toBe('1.1'); expect(xs.filter((x) => x.unit === '1.1')).toHaveLength(3); const ys = await replyRound(LOTS, s, false, 2), known = new Set(Object.keys(LOTS.clips).map((c) => c.split('-')[0])); expect(ys.filter((x) => known.has(x.unit))).toHaveLength(6); }
  });
  it('上次没说出来的，下一轮在最前；说出来了的，下一轮不来；换了档，那几句也不跟过来', async () => {
    for (const s of SEEDS) {
      const a = await replyRound(LOTS, s, false, 2); let l = LOTS; a.forEach((x, i) => { l = said(l, x, i !== 3, 1); }); const b = await replyRound(l, `${s}2`, false, 2), had = new Set(a.map((x) => x.key));
      expect(b[0].key).toBe(a[3].key); expect(b.slice(1).filter((x) => had.has(x.key))).toEqual([]); const low = await replyRound(l, `${s}3`, false, 1), easy = keys(1); expect(low.every((x) => easy.has(x.key))).toBe(true);
    }
  });
  it('一档连练十五轮，都凑得齐八句，不会老是那几句', async () => {
    for (const s of STEPS) { let l = heard('1.1-01', '2.1-01'); const seen: string[] = []; for (let i = 0; i < 15; i++) { const xs = await replyRound(l, `r${i}`, false, s); expect(xs, `${s} 档第 ${i + 1} 轮`).toHaveLength(SIZE); for (const x of xs) { seen.push(x.key); l = said(l, x, true, 15 - i); } } expect(new Set(seen).size, `${s} 档`).toBeGreaterThan(90); }
  }, 60000);
});
