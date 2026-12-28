import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LONGS, UNITS } from '../content';
import { dayNo } from '../engine/day';
import { answer, replyKey } from '../review/cards';
import type { Learn, Unit } from '../types';
import { repliesOf } from './ask';
import { bare } from './options';
import { moreFor, offRows, repliesFrom, replyRound, unitsFor } from './reply';
import { SIZE } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
const NOW = Date.UTC(2026, 11, 28, 3), TODAY = dayNo(NOW), SEEDS = ['a', 'b', 'c', 'd', 'e'];
/** 听过哪几段，后写的后听 */
const heard = (...ids: string[]): Learn => ({ clips: Object.fromEntries(ids.map((id, i) => [id, { heard: 1, at: 1000 + i }])), cards: {}, blooms: {}, book: [], prefs: { pace: 'normal' } }) as unknown as Learn;
const NEW = heard();
const say = (l: Learn, ask: string, i: number, ok: boolean, ago = 0): Learn => { const p = repliesOf(at(ask.split('-')[0]).asks.find((a) => a.id === ask)!).find((x) => x.i === i)!.p; return answer(l, replyKey(ask, i), { ok, how: 'self', kind: 'say', ja: p.ja, pace: 'normal' }, NOW - ago * 864e5); };
const lines = (l: Learn, us: string[], s: string) => repliesFrom(l, us.map(at), s);

describe('从哪几件事里拿', () => {
  it('没听过的是空的；听过的，最近的在前，最多四件；只听、没有问答的不算', () => {
    expect(unitsFor(NEW)).toEqual([]);
    expect(unitsFor(heard('1.1-01', '1.3-01', '2.1-01', '2.2-01', '2.3-01', '5.1-01'))).toEqual(['5.1', '2.3', '2.2', '2.1']);
  });
  it('长对话算它串着的那几件', () => { const l = LONGS.find((x) => x.units.filter((u) => UNITS[u].asks).length > 1)!; expect(unitsFor(heard(l.id))).toEqual([...new Set(l.units)].filter((u) => UNITS[u].asks).slice(0, 4)); });
  it('上次有没说出来的先来，再是没练过的，刚练过的在最后', () => {
    let l = heard('1.1-01', '1.2-01', '2.1-01', '2.2-01'); l = say(l, '2.2-Q1', 0, true, 1); l = say(l, '2.1-Q1', 0, true, 9); l = say(l, '1.1-Q4', 0, false, 2);
    expect(unitsFor(l)).toEqual(['1.1', '1.2', '2.1', '2.2']);
  });
});

describe('一轮八句', () => {
  it('哪几件事凑一起都一样：八句，对方那句有录音、不重，示范不重，记在答法那一条', () => {
    const some = units.filter((u) => u.asks.length > 2).map((u) => u.id);
    for (const [i, u] of some.entries()) for (const s of SEEDS) {
      const us = [u, some[(i + 7) % some.length], some[(i + 23) % some.length], some[(i + 41) % some.length]], xs = lines(NEW, us, s);
      expect(xs, us.join()).toHaveLength(SIZE);
      expect(new Set(xs.map((x) => bare(x.them.ja))).size).toBe(SIZE); expect(new Set(xs.map((x) => bare(x.p.ja))).size).toBe(SIZE); expect(new Set(xs.map((x) => x.key.split('/')[0])).size).toBe(SIZE);
      for (const x of xs) { const m = /^m:((.+)-Q\d+)\/r\/(\d+)$/.exec(x.key)!; expect(us).toContain(x.unit); expect(m[2]).toBe(x.unit); expect(x.key).toBe(replyKey(m[1], Number(m[3]))); expect(!!x.them.recording && !!x.p.recording).toBe(true); expect(x.more.length).toBeLessThan(4); expect(x.more.every((p) => p.recording && bare(p.ja) !== bare(x.p.ja))).toBe(true); }
    }
  });
  it('四件事混着来，不会一件事连着问完', () => { for (const s of SEEDS) expect(new Set(lines(NEW, ['1.1', '2.1', '5.1', '11.1'], s).map((x) => x.unit)).size).toBeGreaterThan(2); });
  it('上次没说出来的在最前；说过的，等没说过的都说完了才再来', () => {
    const us = ['1.1', '2.1']; for (const s of SEEDS) {
      let l = say(NEW, '2.1-Q3', 0, false, 1); expect(lines(l, us, s)[0].key).toBe(replyKey('2.1-Q3', 0));
      l = NEW; const first = lines(l, us, s); for (const x of first) l = answer(l, x.key, { ok: true, how: 'self', kind: 'say', ja: x.p.ja, pace: 'normal' }, NOW);
      const had = new Set(first.map((x) => bare(x.p.ja))), next = lines(l, us, s); expect(next).toHaveLength(SIZE); expect(next.filter((x) => had.has(bare(x.p.ja)))).toEqual([]);
    }
  });
  it('都说过了，最久没说的先', () => {
    let l = NEW; const all = repliesFrom(NEW, [at('1.1')], 'a', false, 99); all.forEach((x, i) => { l = answer(l, x.key, { ok: true, how: 'self', kind: 'say', ja: x.p.ja, pace: 'normal' }, NOW - (i + 2) * 864e5); });
    const old = Object.entries(l.cards).sort(([, a], [, b]) => a.tried[0].day - b.tried[0].day)[0][0], said = new Set(all.map((x) => x.key)), xs = repliesFrom(l, [at('1.1')], 'b', false, 99).filter((x) => said.has(x.key)); expect(xs.map((x) => x.key)).toContain(old); expect(TODAY).toBeGreaterThan(l.cards[old].tried[0].day);
  });
  it('「刷卡」在结账那儿说出来过了，吃饭那儿一字不差的那句往后放', () => { const l = say(NEW, '1.1-Q3', 1, true, 1); for (const s of SEEDS) expect(lines(l, ['2.8', '2.1'], s).map((x) => bare(x.p.ja))).not.toContain('カードで'); });
  it('同一句，下回换一种问法', () => { const k = replyKey('2.1-Q1', 0), them = (l: Learn) => repliesFrom(l, [at('2.1')], 'a', false, 99).find((x) => x.key === k)?.them.ja; const a = them(NEW), b = them(say(NEW, '2.1-Q1', 0, false, 1)); expect(a && b).toBeTruthy(); expect(a).not.toBe(b); });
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
    for (const [ask, v, r] of offRows()) { const a = at(ask.split('-')[0]).asks.find((x) => x.id === ask); expect(a?.variants[v], `${ask}/${v}`).toBeDefined(); if (r !== '*') expect(a!.replies[Number(r)], `${ask}/${v}:${r}`).toBeDefined(); }
  });
});

describe('取内容', () => {
  let asked: string[] = [];
  beforeEach(() => { asked = []; vi.stubGlobal('fetch', async (url: string) => { const id = /content\/(.+)\.json/.exec(url)![1]; asked.push(id); return { ok: true, json: async () => at(id) }; }); });
  afterEach(() => vi.unstubAllGlobals());
  it('一件都没听过：便利店，八句', async () => { const xs = await replyRound(NEW, 'a'); expect(xs).toHaveLength(SIZE); expect(xs.every((x) => UNITS[x.unit].name.includes('便利店'))).toBe(true); });
  it('只听过一件、不够八句的：它先来，剩下的从便利店补', async () => { const xs = await replyRound(heard('14.4-01'), 'a'); expect(xs).toHaveLength(SIZE); expect(xs.some((x) => x.unit === '14.4')).toBe(true); });
  it('听过几件的，不去取别的', async () => { await replyRound(heard('4.1-01', '4.3-01', '5.6-01'), 'a'); expect(asked.sort()).toEqual(['4.1', '4.3', '5.6']); });
});
