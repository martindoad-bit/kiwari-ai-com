import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sceneOf } from '../content';
import TRIES from '../data/tries.json';
import type { Learn, Unit } from '../types';
import { bankCard, did, dueFirst, failing, passed, testCard, triesFor } from './cards';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((x) => x.id === id)!;
const mates = (u: Unit) => { const near = new Set(sceneOf(u.id)?.units ?? []); return units.filter((x) => x !== u && near.has(x.id)).flatMap((x) => x.asks.map(({ id, intent }) => ({ id, intent }))); };
const NEW = { tests: {}, bank: {}, cards: {} } as unknown as Learn;

describe('题变成卡片', () => {
  it('每一题都做得了：听的有录音，选的正好一个对，选项不重样，说的有示范', () => {
    const cards = units.flatMap((u) => [...u.tests.map((t) => testCard(t, u, 'a')), ...u.bank.map((b) => bankCard(b, 'a'))]), bad: string[] = [];
    for (const c of cards) {
      const n = c.opts.filter((o) => o.right).length;
      if (!c.p.recording) bad.push(`${c.id} 没有录音`);
      if (c.how === 'say' ? c.opts.length || !c.show : n !== 1 || c.opts.length < 2 || new Set(c.opts.map((o) => o.text)).size !== c.opts.length) bad.push(`${c.id} 选项`);
      if (c.how === 'read' && !c.show) bad.push(`${c.id} 没东西看`);
      if (!c.why) bad.push(`${c.id} 没有说明`);
    }
    expect(bad).toEqual([]);
    expect(cards.length).toBeGreaterThan(1400);
  });
  it('同一个 seed 同一个顺序', () => { const t = at('1.1').tests[0]; expect(testCard(t, at('1.1'), 'x')).toEqual(testCard(t, at('1.1'), 'x')); });
});

describe('没听过的题，错的两个', () => {
  const real = (u: Unit) => new Set([...u.tests.map((t) => t.correct.ja), ...u.asks.flatMap((a) => [...a.replies.map((r) => r.ja), ...a.variants.flatMap((v) => (v.reply ? [v.reply.ja] : []))])]);
  it('表里写的都还是别的题的正解：同一件事里的，或者同一个地方借的；没有正解自己', () => {
    const all = new Map(units.map((u) => [u.id, real(u)])), bad: string[] = [];
    for (const [id, xs] of Object.entries(TRIES.wrong)) {
      const u = at(id.split('-T')[0]), t = u.tests.find((x) => x.id === id), near = sceneOf(u.id)!.units; if (!t || xs.length < 2) { bad.push(id); continue; }
      for (const ja of xs) if (ja === t.correct.ja || !(all.get(u.id)!.has(ja) || near.some((n) => all.get(n)?.has(ja))) || !(u.tests.some((x) => x.correct.ja === ja) || Object.hasOwn(TRIES.lend, ja))) bad.push(`${id} ${ja}`);
    }
    expect(bad).toEqual([]);
  });
  it('选怎么答的，听岔了的笑话一句都不出；没写的只有差一个号码、一个钟点的', () => {
    for (const u of units) for (const t of u.tests) for (const s of ['a', 'b', 'c']) { const c = testCard(t, u, s), wrong = c.opts.filter((o) => !o.right).map((o) => o.text), listed = (TRIES.wrong as Record<string, string[]>)[t.id]; expect(wrong, t.id).toHaveLength(2); expect(new Set(c.opts.map((o) => o.text)).size, t.id).toBe(3); if (listed) expect(wrong.every((x) => listed.includes(x)), t.id).toBe(true); else expect(t.correct.recording, t.id).toBeFalsy(); }
  });
  it('不听，光挑最长的、最短的，对不到四成', () => {
    let n = 0, long = 0, short = 0; const hit = (o: { text: string; right: boolean }[], by: (x: string) => number) => { const top = Math.max(...o.map((x) => by(x.text))), xs = o.filter((x) => by(x.text) === top); return xs.some((x) => x.right) ? 1 / xs.length : 0; };
    for (const u of units) for (const t of u.tests) for (const s of ['a', 'b', 'c', 'd']) { const o = testCard(t, u, s).opts; n++; long += hit(o, (x) => x.length); short += hit(o, (x) => -x.length); } expect(long / n).toBeLessThan(0.4); expect(short / n).toBeLessThan(0.4);
  });
});

describe('没听过的，试 5 句', () => {
  it('每件事都试得了，都是 5 句', () => { for (const u of units) { const xs = triesFor(NEW, u, 'a', mates(u)); expect(xs.length, u.id).toBe(5); expect(xs.every((c) => c.how === 'ear' && c.opts.length > 1 && c.opts.filter((o) => o.right).length === 1)).toBe(true); expect(new Set(xs.map((c) => `${c.id}/${c.v}`)).size).toBe(xs.length); } });
  it('做过的不再出；题不够，拿没听过的说法补，绕的先，考该怎么回、答はい还是いえ', () => {
    let l = NEW; const u = at('1.1'), first = triesFor(l, u, 'a').map((c) => c.id); for (const id of first) l = did(l, id, true, 5);
    const next = triesFor(l, u, 'a'), old = next.filter((c) => !c.id.startsWith('q:')); expect(next).toHaveLength(5); expect(old).toHaveLength(3); expect(old.some((x) => first.includes(x.id))).toBe(false);
    for (const { id } of old) l = did(l, id, false, 9); const more = triesFor(l, u, 'a'); expect(more).toHaveLength(5); expect(more.every((c) => c.id.startsWith('q:') && c.kind !== 'intent' && (c.p as { lv?: number }).lv! >= 2)).toBe(true);
const heard = { ...l, cards: Object.fromEntries(u.asks.map((a) => [`q:${a.id}`, { tried: a.variants.map((_, v) => ({ v, day: 1, ok: true, how: 'pick' })) }])) } as unknown as Learn, again = triesFor(heard, u, 'a'); expect(again).toHaveLength(5); expect(new Set(again.map((c) => `${c.id}/${c.v}`)).size).toBe(5);
  });
  it('第二回、第三回……也总是 5 句，不会只剩一两句；没做过的先，再是最久没见的', () => {
    for (const u of units) { let l = NEW; for (let n = 1; n <= 12; n++) { const xs = triesFor(l, u, `s${n}`, mates(u)); expect(xs.length, `${u.id} 第 ${n} 回`).toBe(5); expect(new Set(xs.map((c) => `${c.id}/${c.v}`)).size).toBe(5); for (const c of xs) l = c.id.startsWith('q:') ? { ...l, cards: { ...l.cards, [c.id]: { ...l.cards[c.id], tried: [...l.cards[c.id]?.tried ?? [], { v: c.v, day: n, ok: true, how: 'pick' }] } } } as unknown as Learn : did(l, c.id, true, n * 86400000); } }
    const u = at('1.1'); let l = NEW; u.tests.forEach((t, i) => { l = did(l, t.id, true, (20 - i) * 86400000); }); l = { ...l, cards: Object.fromEntries(u.asks.map((a) => [`q:${a.id}`, { tried: a.variants.map((_, v) => ({ v, day: 40, ok: true, how: 'pick' })) }])) } as unknown as Learn;
    expect(triesFor(l, u, 'a').map((c) => c.id)).toEqual(u.tests.map((t) => t.id).reverse().slice(0, 5));
  });
  it('寺子屋要他开口的：对方先说一句，再给他看想要什么', () => { const xs = at('0.12').bank.filter((b) => b.mode === '说'); expect(xs).toHaveLength(18); for (const b of xs) { const c = bankCard(b, 'a'); expect(c.them?.ja, b.id).toBeTruthy(); expect(c.show, b.id).toBe(b.you); expect(c.show).not.toMatch(/问|「/); } });
  it('5 对 4；不够 5 句的要全对；错两句就过不了了', () => { expect([passed(4, 5), passed(3, 5), passed(3, 3), passed(2, 3), passed(0, 0)]).toEqual([true, false, true, false, false]); expect([failing(1, 5), failing(2, 5), failing(1, 3)]).toEqual([false, true, true]); });
});

it('没做过的在前，上次没对的其次，对过的里最久没做的先', () => {
  const xs = at('1.1').tests, [a, b, c] = xs.map((x) => x.id); let l = did(NEW, a, true, 9); l = did(l, b, true, 3); l = did(l, c, false, 9);
  expect(dueFirst(l, xs, 'a').map((x) => x.id).slice(-3)).toEqual([c, b, a]);
  expect(did(l, c, true, 10).tests[c]).toEqual({ first: false, last: true, at: 10 });
  expect(did(l, '0.3-001', true, 10).bank['0.3-001']).toMatchObject({ right: 1, wrong: 0, last: true });
});
