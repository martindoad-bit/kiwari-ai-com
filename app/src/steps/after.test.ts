import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sceneOf } from '../content';
import { askSaid } from '../copy/phrases';
import { NUMBER } from '../data/quiz';
import { dayNo } from '../engine/day';
import type { Clip, Learn, Line, Unit } from '../types';
import { afterOf, lineQuiz, NOT, SKIP, type After } from './after';
import { LOOSE } from './clash';
import { bare } from './options';
import { also, apart } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
/** 同一个地方别的事里的问，跟 mates.ts 拿的一样 */
const MATES = new Map(units.map((u) => { const near = new Set(sceneOf(u.id)?.units ?? []); return [u.id, units.filter((x) => x !== u && near.has(x.id)).flatMap((x) => x.asks.map(({ id, intent }) => ({ id, intent })))]; }));
const clips = units.flatMap((u) => u.clips.map((c) => ({ u, c }))), clip = (id: string) => clips.find((x) => x.c.id === id)!.c;
const TODAY = dayNo(Date.now());
type T = [ask: string, ago: number, ok: boolean, kind?: string, at?: string];
const learn = (...xs: T[]) => { const cards: Record<string, { tried: object[] }> = {}; for (const [ask, ago, ok, kind = 'intent', where] of xs) (cards[`q:${ask}`] ??= { tried: [] }).tried.push({ day: TODAY - ago, ok, how: 'pick', kind, pace: 'normal', ...(where ? { at: where } : {}) }); return { cards, blooms: {} } as unknown as Learn; };
const NEW = learn(), SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const ask = (l: Learn, u: string, c: Clip, seed = 'a', last?: string) => afterOf(l, c, at(u), seed, MATES.get(u)!, last);
/** 拿一句单独成一段 */
const one = (u: string, l: Partial<Line>): Clip => ({ ...at(u).clips[0], id: `${u}-99`, lines: [{ speaker: '店员', isMe: false, zh: '', kana: l.ja!, recording: 'x.mp3', ja: '', ...l }] });

describe('真的每一段', () => {
  const got: { u: Unit; c: Clip; r: After }[] = []; for (const { u, c } of clips) for (const s of SEEDS) { const r = afterOf(NEW, c, u, s + c.id, MATES.get(u.id)!); if (r) got.push({ u, c, r }); }
  it('三个选项，不重样，只有一个对，正解是那一问的名字；问的那句是对方的、有录音、只属于那一问', () => {
    for (const { u, c, r } of got) {
      const l = c.lines[r.line], a = u.asks.find((x) => x.id === r.ask)!, id = `${c.id}/${r.line}`;
      expect(r.quiz.kind, id).toBe('intent'); expect(r.quiz.opts, id).toHaveLength(3); expect(new Set(r.quiz.opts.map((o) => bare(o.text))).size, id).toBe(3);
      expect(r.quiz.opts.filter((o) => o.right).map((o) => o.text), id).toEqual([askSaid(a.intent)]);
      expect(!l.isMe && !!l.recording && !c.parts && !SKIP.has(id), id).toBe(true); expect([l.q].flat(), id).toEqual([r.ask]);
    }
  });
  it('错的那两个，这一问的哪种说法都不沾；一字不差的那种说法，单看它自己', () => {
    const bad: string[] = []; for (const { u, c, r } of got) {
      const a = u.asks.find((x) => x.id === r.ask)!, ja = bare(c.lines[r.line].ja), v = a.variants.findIndex((x) => !x.off && bare(x.ja) === ja); expect(v >= 0 && LOOSE.has(`${a.id}/${v}`)).toBe(false);
      // 去掉套话才对得上的，也算那一种：这里只查一字不差的，和一种都对不上的里面最宽的那条（整问写着「也说得通」的）
      for (const o of r.quiz.opts) if (!o.right) { const b = u.asks.find((x) => x.id === o.of), t = { ask: a.id, v: Math.max(0, v) }; if (NOT[a.id]?.includes(o.of!) || (v >= 0 ? (b ? also(u, t, b) : apart(t, o.of!)) : apart({ ask: a.id, v: -1 }, o.of!))) bad.push(`${c.id}/${r.line} ${o.text}`); }
    } expect(bad).toEqual([]);
  });
  it('别的说法：同一问的，有录音，跟刚才那句不一样，数字不会变', () => {
    let n = 0; const num = (s: string) => s.normalize('NFKC').match(/\d+/g) ?? [];
    for (const { u, c, r } of got) if (r.other) { n++; const p = u.asks.find((x) => x.id === r.ask)!.variants[r.other.v], ja = c.lines[r.line].ja; expect([p.ja, p.recording]).toEqual([r.other.ja, r.other.recording]); expect(!!p.recording && !p.off).toBe(true); expect(bare(ja)).not.toContain(bare(p.ja)); if (num(ja).length && num(p.ja).length && !/119|110/.test(ja + p.ja)) expect(num(p.ja), `${ja} → ${p.ja}`).toEqual(num(ja)); }
    expect(n / got.length).toBeGreaterThan(0.11);
  });
  // 原来是六成二、五成八。场合里写破了的不问了（told.ts），少了一百九十来段
  it('多少段问得了：容易的五成以上，难的四成七以上', () => {
    const ids = new Set(got.map((x) => x.c.id)), rate = (easy: boolean) => { const xs = clips.filter(({ c }) => c.lv < 3 === easy); return xs.filter(({ c }) => ids.has(c.id)).length / xs.length; };
    expect(rate(true)).toBeGreaterThan(0.5); expect(rate(false)).toBeGreaterThan(0.47);
  });
  it('同一个 seed 同一道题；正解三个位置都有', () => {
    const c = clip('1.1-03'); expect(ask(NEW, '1.1', c)).toEqual(ask(NEW, '1.1', c)); 
    for (const i of [0, 1, 2]) expect(got.filter((x) => x.r.quiz.opts[i].right).length / got.length).toBeGreaterThan(0.3);
  });
  it('都答对过以后，也一段都不出错；数字题正好是那句的三个数', () => {
    let n = 0; for (const { u, c } of clips) {
      const r = afterOf(learn(...u.asks.map((a): T => [a.id, 3, true])), c, u, c.id, MATES.get(u.id)!); if (r?.quiz.kind !== 'number') continue; n++;
      const a = u.asks.find((x) => x.id === r.ask)!, v = a.variants.findIndex((x) => !x.off && bare(x.ja) === bare(c.lines[r.line].ja)), [q, ok, ...no] = NUMBER[`${a.id}/${v}`].split('|');
      expect(r.quiz.q).toBe(q); expect(r.quiz.opts.find((o) => o.right)!.text).toBe(ok); expect(r.quiz.opts.filter((o) => !o.right).map((o) => o.text).sort()).toEqual(no.sort());
    } expect(n).toBeGreaterThan(0);
  });
});

describe('挑哪一句', () => {
  const two = clip('1.1-03'), asks = [...new Set(two.lines.flatMap((l) => (l.isMe ? [] : [l.q ?? []].flat())))], pick = (l: Learn, last?: string) => new Set(SEEDS.map((s) => ask(l, '1.1', two, s, last)!.ask));
  it('没答对过的先；都答对过的，最久没答的先', () => {
    const [a, b] = asks; expect([a, b]).toEqual(['1.1-Q1', '1.1-Q3']);
    expect(pick(NEW).size).toBe(2); expect([...pick(learn([a, 9, true]))]).toEqual([b]); expect([...pick(learn([a, 9, true], [b, 1, false]))]).toEqual([b]);
    expect([...pick(learn([a, 9, true], [b, 1, true]))]).toEqual([a]); expect([...pick(learn([a, 1, true], [b, 9, true]))]).toEqual([b]);
  });
  it('刚问过的那一问，有别的就不连着问；没有别的，还是问它', () => { expect([...pick(learn(['1.1-Q3', 1, true]), '1.1-Q1')]).toEqual(['1.1-Q3']); const c = one('1.1', { ja: '袋はご利用ですか？', q: '1.1-Q1' }); expect(ask(NEW, '1.1', c, 'a', '1.1-Q1')!.ask).toBe('1.1-Q1'); });
  it('不该问的：你说的、没录音的、两问一起的、别的事里的、只有套话的、听不出在说什么的、长对话', () => {
    const l = { ja: '袋はご利用ですか？', q: '1.1-Q1' }; expect(ask(NEW, '1.1', one('1.1', l))).not.toBeNull();
    for (const x of [{ isMe: true }, { recording: '' }, { q: ['1.1-Q1', '1.1-Q2'] }, { q: '1.2-Q1' }, { q: undefined }, { ja: 'いらっしゃいませー。' }, { ja: 'はい、少々お待ちください。……ありがとうございましたー。' }, { ja: 'はい、どうぞー。……ありがとうございましたー。', q: '1.1-Q5' }]) expect(ask(NEW, '1.1', one('1.1', { ...l, ...x })), JSON.stringify(x)).toBeNull();
    expect(ask(NEW, '1.1', { ...one('1.1', l), parts: [{ id: '1.1-01', from: 0 }] })).toBeNull();
  });
});

describe('出的题', () => {
  const wrong = (u: string, l: Partial<Line>, n = 30) => { const xs = new Set<string>(); for (let i = 0; i < n; i++) for (const o of ask(NEW, u, one(u, l), `s${i}`)?.quiz.opts ?? []) if (!o.right) xs.add(o.of!); return xs; };
  it('一句里说了别的事，不拿那件事当错的', () => {
    expect(wrong('1.1', { ja: '……1242円です。お支払いはあちらの精算機でお願いします。', q: '1.1-Q6' })).not.toContain('1.1-Q3');
    expect(wrong('5.5', { ja: '3080円です。お支払い方法は？', zh: '3080 日元。怎么付？', q: '5.5-Q2' })).not.toContain('5.5-Q1');
    expect(wrong('3.1', { ja: '夕方、雨みたいですから。お気をつけて。', q: '3.1-Q3' })).not.toContain('3.1-Q1');
    expect(wrong('13.6', { ja: '来週、部長と相談しますので、金曜日にはご連絡できると思います。', q: '13.6-Q4' })).not.toContain('13.6-Q1');
    expect(wrong('7.8', { ja: 'いいっすよ。じゃあ代わりに日曜の昼、出てもらえます？', q: '7.8-Q4' })).not.toContain('7.5-Q1');
  });
  it('数字：答对过意思才考，刚答对过的不考；差一个字的也不考', () => {
    const [k] = Object.entries(NUMBER).find(([x]) => x.startsWith('10.1-Q5'))!, [id, v] = k.split('/'), l = { ja: at('10.1').asks.find((a) => a.id === id)!.variants[Number(v)].ja, q: id }, c = one('10.1', l), kind = (...xs: T[]) => ask(learn(...xs), '10.1', c)?.quiz.kind;
    expect(kind()).not.toBe('number'); expect(kind([id, 2, false])).not.toBe('number'); expect(kind([id, 2, true])).toBe('number'); expect(kind([id, 2, true], [id, 1, true, 'number', '10.1-99/0'])).not.toBe('number');
    expect(kind([id, 5, true], [id, 3, true, 'number', '10.1-99/0'], [id, 1, true])).not.toBe('number'); expect(kind([id, 50, true], [id, 40, true, 'number', '10.1-99/0'], [id, 1, true])).toBe('number');
    expect(ask(learn([id, 2, true]), '10.1', one('10.1', { ...l, ja: `ええと、${l.ja}` }))?.quiz.kind).not.toBe('number');
  });
  it('别的说法：答はい反过来的不给', () => {
    const o = (ja: string, kana: string) => ask(NEW, '1.1', one('1.1', { ja, kana, q: '1.1-Q1' }))?.other, side = (v: number) => at('1.1').asks[0].variants[v].yes;
    expect(side(o('いらっしゃいませー。袋ご利用ですかー？', 'いらっしゃいませー。ふくろごりようですかー？')!.v)).toBe('要'); expect(o('レジ袋は大丈夫ですか？', 'れじぶくろはだいじょうぶですか？')).toBeUndefined();
  });
});

describe('单拿一句来考（复习里考原句）', () => {
  const quiz = (u: string, id: string, i: number, a: string, l = NEW) => lineQuiz(l, at(u), clip(id).lines[i], a, `${id}/${i}`, 'a', MATES.get(u)!);
  it('跟一段放完问的那道一模一样', () => { for (const { u, c } of clips) { const r = afterOf(NEW, c, u, c.id, MATES.get(u.id)!); if (r) expect(lineQuiz(NEW, u, c.lines[r.line], r.ask, `${c.id}/${r.line}`, c.id, MATES.get(u.id)!), c.id).toEqual(r.quiz); } });
  it('考不了的是 null：你说的、问的不是这一问、听不出在说什么的', () => { expect(quiz('1.1', '1.1-03', 0, '1.1-Q1')!.opts).toHaveLength(3); expect(quiz('1.1', '1.1-03', 0, '1.1-Q3')).toBeNull(); expect(quiz('1.1', '1.1-03', 1, '1.1-Q1')).toBeNull(); expect(quiz('1.7', '1.7-04', 1, [clip('1.7-04').lines[1].q].flat()[0]!)).toBeNull(); });
});

describe('念出来的表', () => {
  it('「差 70 日元」不摆「卡为什么刷不了」；「还要做什么」跟「还要你做什么」一样太宽，不从别的事里拿', () => {
    for (const s of SEEDS) expect(lineQuiz(NEW, at('4.9'), clip('4.9-01').lines[3], '4.9-Q3', '4.9-01/3', s, MATES.get('4.9')!)!.opts.map((o) => o.of)).not.toContain('4.9-Q2');
    for (const name of ['还要你做什么', '告诉你还要做什么']) for (const u of [at('7.1'), at('7.2')]) for (const c of u.clips) for (const s of SEEDS) { const r = afterOf(NEW, c, u, s + c.id, MATES.get(u.id)!.map((m) => (m.id === '7.3-Q4' ? { ...m, intent: name } : m))); expect(r?.quiz.opts.map((o) => o.of) ?? [], c.id).not.toContain('7.3-Q4'); }
  });
  it('写的都还在：NOT 里的问，SKIP 里的句子（对话改了，回来再念一遍）', () => {
    const ids = new Set(units.flatMap((u) => u.asks.map((a) => a.id))); expect(Object.entries(NOT).flat(2).filter((x) => !ids.has(x) && !x.includes('/'))).toEqual([]);
    expect([...SKIP, ...Object.keys(NOT).filter((x) => x.includes('/'))].filter((x) => { const [c, i] = x.split('/'), l = clips.find((y) => y.c.id === c)?.c.lines[Number(i)]; return !l?.q || l.isMe; })).toEqual([]);
  });
});
