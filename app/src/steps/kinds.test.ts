import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { emptyLearn } from '../store/shape';
import type { Ask, Learn, Unit } from '../types';
import { FITS, NUMBER, YES } from '../data/quiz';
import { answer } from '../review';
import { sceneOf } from '../content';
import NEAR from '../data/near.json';
import { askName } from '../copy/phrases';
import { repliesOf } from './ask';
import { ALONE, HARD, SAME, TWICE } from './clash';
import { groupFor, kindFor, kindsLeft, kindsOf, nearOf, optionsFor, softerOf, wayTo, wrongsOf, type Kind, type Quiz, type QuizOpt } from './kinds';
import { alike, bare } from './options';
import { also, apart } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
const ways = units.flatMap((u) => u.asks.flatMap((a) => a.variants.map((p, v) => ({ u, a, p, v })))), SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];
/** 同一个地方别的事里的问，跟 mates.ts 拿的一样 */
const MATES = new Map(units.map((u) => { const near = new Set(sceneOf(u.id)?.units ?? []); return [u.id, units.filter((x) => x !== u && near.has(x.id)).flatMap((x) => x.asks.map(({ id, intent }) => ({ id, intent })))]; }));
const tried = (x: Record<string, [v: number, ok: boolean, kind: Kind][]>) => ({ cards: Object.fromEntries(Object.entries(x).map(([k, xs]) => [k, { from: 'drill', at: 1, step: 0, due: 1, tried: xs.map(([v, ok, kind], i) => ({ day: i + 1, ok, how: 'pick', kind, v, pace: 'normal' })) }])), blooms: {} }) as unknown as Learn, NEW = tried({});
const ask = (u: string, a: string, v: number, kind: Kind, s = 'a') => optionsFor(at(u), a, v, kind, s)!, right = (u: string, a: string, v: number, kind: Kind, s?: string) => ask(u, a, v, kind, s).opts.find((o) => o.right)!.text;

describe('靠人写的几张表', () => {
  it('写到的问、句子，内容里都有', () => {
    const live = new Set(ways.flatMap(({ a, p, v }) => (p.off ? [] : [a.id, `${a.id}/${v}`]))), keys = [...Object.keys(NUMBER), ...Object.keys(YES), ...Object.keys(FITS), ...Object.values(FITS).flatMap((x) => (x === '*' ? [] : x.split(' ').map((y) => y.split('|')[0])))];
    expect(keys.filter((k) => !live.has(k))).toEqual([]);
  });
  it('答「はい」会答反的，都出得了题；题面两边都有，说的那边跟标的对得上', () => {
    const bad: string[] = [], quiet = ['1.1-Q4/8', '2.3-Q2/2', '6.4-Q4/3', '8.7-Q2/1', '8.7-Q2/2']; // 不是在问的；等示范录音的（docs/待重配.md）；怎么答都不该照着答的（私了）
    for (const { u, a, p, v } of ways) if (p.yes && !p.off && !kindsOf(u, a.id, v).includes('yes') && !quiet.includes(`${a.id}/${v}`)) bad.push(`${a.id}/${v} ${p.yes} ${p.ja}`);
    expect(bad).toEqual([]);
  });
  it('数字：正解真的是这句里的数，另外两个不是', () => {
    const D = '零一二三四五六七八九', cn = (s: string) => s.replace(/两/g, '二').replace(/[一二三四五六七八九]千[一二三四五六七八九]?|[零一二三四五六七八九十百]+/g, (x) => { const k = /^(.)千(.?)$/.exec(x); if (k) return `${D.indexOf(k[1])}${k[2] ? D.indexOf(k[2]) : 0}00`; const t = /^(.?)十(.?)$/.exec(x); return t ? String((t[1] ? D.indexOf(t[1]) : 1) * 10 + (t[2] ? D.indexOf(t[2]) : 0)) : [...x].map((c) => D.indexOf(c)).join(''); });
    const nums = (s: string): string[] => cn(s.replace(/周[一二三四五六日]/g, '')).match(/\d+/g) ?? [];
    for (const [k, row] of Object.entries(NUMBER)) { const [q, v] = k.split('/'), p = ways.find((x) => x.a.id === q && x.v === Number(v))!.p, [t, ok, ...ng] = row.split('|'); expect(t && ok && ng.length === 2, k).toBe(true); expect(new Set([ok, ...ng]).size).toBe(3); if (!/各|二つ|お一つ|半/.test(p.ja + p.zh)) expect(nums(ok).every((n) => nums(p.zh).includes(n)), `${k} ${p.zh} ${ok}`).toBe(true); }
  });
});

describe('出题', () => {
  it('每一句、每一种：正好一个对，不重样，同一个 seed 同一个顺序', () => {
    const n: Record<string, number> = {};
    for (const { u, a, v } of ways) for (const kind of kindsOf(u, a.id, v)) { const q = optionsFor(u, a.id, v, kind, 'a', MATES.get(u.id))!; expect(q, `${a.id}/${v} ${kind}`).not.toBeNull(); expect(q.kind).toBe(kind); expect(q.opts.filter((o) => o.right)).toHaveLength(1); expect(new Set(q.opts.map((o) => o.text)).size).toBe(q.opts.length); expect(!!q.q).toBe(kind !== 'intent'); expect(optionsFor(u, a.id, v, kind, 'a', MATES.get(u.id))).toEqual(q); if (kind === 'yes') expect(q.opts).toHaveLength(2); else expect(q.opts, `${a.id}/${v} ${kind}`).toHaveLength(3); n[kind] = (n[kind] ?? 0) + 1; }
    expect(n.yes).toBeGreaterThan(130); expect(n.number).toBeGreaterThan(130); expect(n.reply).toBeGreaterThan(900);
  }, 30000);
  it('袋子：不要的，「お持ちですか」答いえ，「よろしいですか」答はい', () => {
    for (const s of SEEDS) { const no = ask('1.1', '1.1-Q1', 4, 'yes', s); expect(no.opts.find((o) => o.right)!.text).toBe(no.q === '你不要袋子' ? 'はい' : 'いえ'); const yes = ask('1.1', '1.1-Q1', 0, 'yes', s); expect(yes.opts.find((o) => o.right)!.text).toBe(yes.q === '你不要袋子' ? 'いえ' : 'はい'); }
  });
  it('答完放的那句，不会跟正解反着', () => { for (const { u, a, v } of ways) if (kindsOf(u, a.id, v).includes('yes')) for (const s of SEEDS) { const q = optionsFor(u, a.id, v, 'yes', s)!, ok = q.opts.find((o) => o.right)!.text; if (q.say && /^(はい|いえ|いいえ)、/.test(q.say.ja)) expect(q.say.ja.startsWith(ok === 'はい' ? 'はい' : 'い'), `${a.id}/${v} ${q.q} ${q.say.ja}`).toBe(true); } });
  it('跟朋友说うん', () => { expect(['うん', 'ううん']).toContain(right('3.6', '3.6-Q1', 0, 'yes')); });
  it('7時はいっぱい、6時なら：几点有位', () => { const q = ask('10.1', '10.1-Q5', 2, 'number'); expect([q.q, right('10.1', '10.1-Q5', 2, 'number')]).toEqual(['几点有位？', '6 点']); });
  it('该怎么回：别的问拿来的错选项，跟这一问的任何一句答法都不像', () => {
    const bad: string[] = []; for (const { u, a, p, v } of ways) if (kindsOf(u, a.id, v).includes('reply')) for (const w of wrongsOf(u, a.id, v)) if ([p.reply!, ...repliesOf(a).map((r) => r.p)].some((r) => alike(r.zh, w.zh))) bad.push(`${a.id}/${v} ${w.zh}`); expect(bad).toEqual([]);
  });
  it('同一问里拿来的错选项（near.json）：每句都还是这一问的答法，不是对的那句；有的话，三个里至少有一个', () => {
    for (const [k, xs] of Object.entries(NEAR)) {
      const [id, v] = k.split('/'), w = ways.find((x) => x.a.id === id && x.v === Number(v))!; expect(nearOf(w.u, id, w.v).map((x) => x.ja), k).toEqual(xs); expect(xs.map(bare), k).not.toContain(bare(w.p.reply!.ja));
      if (kindsOf(w.u, id, w.v).includes('reply')) for (const s of SEEDS) expect(optionsFor(w.u, id, w.v, 'reply', s)!.opts.some((o) => !o.right && xs.includes(o.text)), k).toBe(true);
    }
  });
  it('不听，光挑这件事里最常当正解的那句，对不到 45%；挑最长的、最短的，都不到四成', () => {
    let n = 0, common = 0, long = 0, short = 0;
    for (const u of units) {
      const qs = u.asks.flatMap((a) => a.variants.flatMap((_, v) => (kindsOf(u, a.id, v).includes('reply') ? SEEDS.map((s) => optionsFor(u, a.id, v, 'reply', `${s}${a.id}${v}`)!.opts) : []))), c = new Map<string, number>(); for (const o of qs) { const k = bare(o.find((x) => x.right)!.text); c.set(k, (c.get(k) ?? 0) + 1); }
      const hit = (o: (typeof qs)[number], by: (t: string) => number) => { const top = Math.max(...o.map((x) => by(x.text))), xs = o.filter((x) => by(x.text) === top); return xs.some((x) => x.right) ? 1 / xs.length : 0; };
      for (const o of qs) { n++; common += hit(o, (t) => c.get(bare(t)) ?? 0); long += hit(o, (t) => t.length); short += hit(o, (t) => -t.length); }
    }
    expect(common / n).toBeLessThan(0.45); expect(long / n).toBeLessThan(0.4); expect(short / n).toBeLessThan(0.4);
  }, 30000);
  it('没有录音的、听不出在问什么的不出题；出不了要的那种，退回「他在说什么」', () => { expect(optionsFor(at('1.7'), '1.7-Q4', 0, 'intent', 'a')).toBeNull(); expect(ask('1.1', '1.1-Q5', 0, 'reply').kind).toBe('intent'); });
  it('三个选项凑不齐的，不出题', () => { expect(optionsFor(at('9.3'), '9.3-Q1', 4, 'intent', 'a')).toBeNull(); expect(optionsFor(at('9.3'), '9.3-Q1', 4, 'intent', 'a', MATES.get('9.3'))!.opts).toHaveLength(3); });
  it('正解不总在同一个位置', () => { for (const kind of ['intent', 'yes', 'reply'] as const) expect(new Set('abcdefghijklmnop'.split('').map((s) => ask('1.2', '1.2-Q3', 1, kind, s).opts.findIndex((o) => o.right))).size).toBe(kind === 'yes' ? 2 : 3); });
});

describe('这一回考什么', () => {
  it('头一回他在说什么，往后轮着换', () => { expect([0, 1, 2, 3].map((n) => kindFor(at('1.2'), '1.2-Q3', 1, n))).toEqual(['intent', 'yes', 'reply', 'yes']); expect(kindFor(at('1.1'), '1.1-Q5', 0, 3)).toBe('intent'); });
  it('一组里：头一回来的考听不听得出，第二回换', () => { for (const s of SEEDS) { const seen = new Set<string>(); for (const t of groupFor(NEW, at('1.2'), s)) { expect(t.kind === 'intent').toBe(!seen.has(t.ask)); seen.add(t.ask); } } });
  it('上次没过的，头两题先来，还考那种，换个说法', () => {
    const l = tried({ 'q:10.1-Q2': [[0, true, 'intent'], [3, false, 'number']], 'q:10.1-Q4': [[1, false, 'intent']], 'q:10.1-Q1': [[0, true, 'intent']] });
    for (const s of SEEDS) { const [a, b] = groupFor(l, at('10.1'), s); expect([a.ask, b.ask].sort()).toEqual(['10.1-Q2', '10.1-Q4']); const x = [a, b].find((t) => t.ask === '10.1-Q2')!; expect(x.kind).toBe('number'); expect(x.v).not.toBe(3); }
  });
  it('只考得了「他在说什么」的说法，也轮得到：每天三组，一个月，没有一句从来没放过', () => {
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, never: string[] = [];
    for (const u of units.filter((x) => x.asks.length)) {
      let l = emptyLearn(); const seen = new Set<string>();
      for (let d = 0; d < 30; d++) for (let g = 0; g < 3; g++) for (const t of groupFor(l, u, `${d}/${g}`)) { seen.add(`${t.ask}/${t.v}`); l = answer(l, `q:${t.ask}`, { ok: rnd() < 0.85, how: 'pick', kind: t.kind, v: t.v, pace: 'normal' }, Date.UTC(2026, 0, 1 + d, 3) + g * 6e5); }
      for (const a of u.asks) a.variants.forEach((_, v) => { if (kindsOf(u, a.id, v).length && !seen.has(`${a.id}/${v}`)) never.push(`${a.id}/${v}`); });
    }
    expect(never).toEqual([]);
  }, 60000);
  it('一句数字答对过，那句 21 天里不再考数字：练一练换别的句子、别的考法，复习也是；没答对的还考', () => {
    const u = at('10.1'), done = tried({ 'q:10.1-Q5': [[2, true, 'number']] }).cards['q:10.1-Q5'].tried, day = done[0].day, not = tried({ 'q:10.1-Q5': [[2, false, 'number']] }).cards['q:10.1-Q5'].tried;
    expect([kindsLeft(u, '10.1-Q5', 2).includes('number'), kindsLeft(u, '10.1-Q5', 2, done, day + 20).includes('number'), kindsLeft(u, '10.1-Q5', 2, done, day + 21).includes('number'), kindsLeft(u, '10.1-Q5', 2, not, day + 1).includes('number')]).toEqual([true, false, true, true]); expect([1, 2, 3].map((n) => kindFor(u, '10.1-Q5', 2, n, done, day + n))).not.toContain('number');
    let again = 0, n = 0;
    for (const x of units.filter((y) => y.asks.length)) { let l = emptyLearn(); const ok = new Set<string>(); for (let d = 0; d < 12; d++) { vi.setSystemTime(Date.UTC(2026, 0, 1 + d, 3)); for (const t of groupFor(l, x, `${d}`)) { const k = `${t.ask}/${t.v}`; if (t.kind === 'number') { n++; if (ok.has(k)) again++; ok.add(k); } l = answer(l, `q:${t.ask}`, { ok: true, how: 'pick', kind: t.kind, v: t.v, pace: 'normal' }, Date.now()); } } }
    vi.useRealTimers(); expect(n).toBeGreaterThan(100); expect(again).toBe(0);
  }, 60000);
  it('答はい是要的、是不要的，轮着来', () => { const u = at('1.1'), side = (v: number) => u.asks[0].variants[v].yes; for (const s of SEEDS) { const a = wayTo(NEW, u, '1.1-Q1', 'yes', [], s), b = wayTo(NEW, u, '1.1-Q1', 'yes', [a.v], s); expect(side(b.v)).not.toBe(side(a.v)); } });
});

describe('没听懂，对方换个说法', () => {
  it('手写的几组：问、句子都还在；SAME 是各说各事的问，ALONE 是同一个意思的问', () => {
    const find = (id: string) => ways.find((x) => x.a.id === id)?.a, bad: string[] = [];
    for (const [id, gs] of Object.entries(SAME)) { const a = find(id); if (!a?.kind || gs.flat().some((n) => !a.variants[Number(n)] || a.variants[Number(n)].off)) bad.push(id); }
    for (const [id, gs] of Object.entries(ALONE)) { const a = find(id); if (!a || a.kind || gs.length !== 1 || gs[0].some((n) => n !== '*' && !a.variants[Number(n)])) bad.push(id); }
    for (const k of HARD) if (!ways.some((x) => `${x.a.id}/${x.v}` === k && !x.p.off)) bad.push(k); expect(bad).toEqual([]);
  });
  it('换的那句不比原来绕，有录音，不是同一句；答「はい」等于的一样；题面和三个选项还是对的', () => {
    let n = 0, all = 0;
    for (const { u, a, p, v } of ways) for (const kind of kindsOf(u, a.id, v)) {
      const q = optionsFor(u, a.id, v, kind, 'a', MATES.get(u.id))!, s = softerOf(u, a.id, v, q); all++; if (s === null) continue; n++; const w = a.variants[s], at = `${a.id}/${v}→${s} ${kind}`;
      expect(s, at).not.toBe(v); expect(w.recording && !w.off, at).toBeTruthy(); expect(w.lv, at).toBeLessThanOrEqual(p.lv); expect(w.yes, at).toBe(p.yes); expect(bare(w.ja), at).not.toBe(bare(p.ja)); expect(HARD.has(`${a.id}/${s}`) || (TWICE.test(w.ja) && !TWICE.test(p.ja)), at).toBe(false);
      if (kind === 'reply') { expect(bare(w.reply!.ja), at).toBe(bare(p.reply!.ja)); const no = new Set([...nearOf(u, a.id, s), ...wrongsOf(u, a.id, s)].map((x) => x.ja)); expect(q.opts.every((o) => o.right || no.has(o.text)), at).toBe(true); }
      if (kind === 'number') expect(NUMBER[`${a.id}/${s}`], at).toBe(NUMBER[`${a.id}/${v}`]);
    }
    expect(n / all).toBeGreaterThan(0.3);
  }, 30000);
  /**
   * 正解跟着放的那一句走：基本功是那句的中文，数字是那句里的数，怎么答是那句的示范，はい、いえ看那句答「はい」等于什么。换了句子，就拿换过去的那句从头对一遍。
   * 三轮老师：書いたほうがいい → 漢字でわかりますか，三个选项里有「汉字看得懂吗」，点了却打叉。
   */
  const SIX = ['a', 'b', 'c', 'd', 'e', 'f'];
  /** 放的是第 i 种说法，这个选项算不算对。不看是从哪句换来的 */
  const fits = (u: Unit, a: Ask, i: number, q: Quiz, o: QuizOpt): boolean => {
    const w = a.variants[i];
    if (q.kind === 'yes') { const side = (YES[`${a.id}/${i}`] ?? YES[a.id]).find((x) => x[0] === q.q)?.[1]; return side !== undefined && /^(はい|うん)$/.test(o.text) === (side === w.yes); }
    if (q.kind === 'number') { const [stem, ok] = NUMBER[`${a.id}/${i}`]?.split('|') ?? []; return stem === q.q && ok === o.text; }
    if (q.kind === 'reply') return bare(w.reply?.ja ?? '') === bare(o.text) || (!o.right && ![...nearOf(u, a.id, i), ...wrongsOf(u, a.id, i)].some((x) => x.ja === o.text));
    if (u.asks.length < 2) return alike(o.text, w.zh);
    return askName(a.intent) === o.text || u.asks.some((b) => b !== a && askName(b.intent) === o.text && also(u, { ask: a.id, v: i }, b)) || (!!o.of && apart({ ask: a.id, v: i }, o.of));
  };
  it('换过去以后，正解还是那句的正解；意思就是那句的，不会算错', () => {
    const bad = new Set<string>(); let n = 0;
    for (const { u, a, v } of ways) for (const kind of kindsOf(u, a.id, v)) for (const seed of SIX) {
      const q = optionsFor(u, a.id, v, kind, seed, MATES.get(u.id)), s = q && softerOf(u, a.id, v, q); if (!q || s === null) continue; n++;
      for (const o of q.opts) if (fits(u, a, s, q, o) !== o.right) bad.add(`${a.id}/${v}→${s} ${q.kind}「${a.variants[s].ja}」${o.text} 算${o.right ? '对' : '错'}`);
    }
    expect([...bad]).toEqual([]); expect(n).toBeGreaterThan(3000);
  }, 60000);
  it('只有一问的，正解是那一句的中文：没写进 ALONE 也不换', () => {
    for (const x of units.filter((u) => u.asks.length === 1)) {
      const u = { ...x, asks: [{ ...x.asks[0], id: '99.9-Q1' }] };
      for (const v of u.asks[0].variants.keys()) for (const seed of SIX) { const q = optionsFor(u, '99.9-Q1', v, 'intent', seed); if (q) for (const id of ['99.9-Q1', x.asks[0].id]) expect(softerOf(id === x.asks[0].id ? x : u, id, v, q), `${x.id}/${v}`).toBeNull(); }
    }
  });
  it('ご飯とパン换成ライスかパン；问窗口几号的、只有一种说法的不换，慢放；对话里的原句，不分话题的问才换', () => {
    expect(softerOf(at('2.2'), '2.2-Q4', 1)).toBe(0); expect(softerOf(at('2.2'), '2.2-Q4', 2)).toBeNull(); expect(softerOf(at('11.1'), '11.1-Q3', 0)).toBeNull(); expect(softerOf(at('8.3'), '8.3-Q2', 0)).toBeNull();
    expect(softerOf(at('4.3'), '4.3-Q1')).not.toBeNull(); expect(softerOf(at('11.1'), '11.1-Q3')).toBeNull();
  });
});
