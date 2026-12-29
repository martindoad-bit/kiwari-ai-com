import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sceneOf } from '../content';
import type { Clip, Learn, Unit } from '../types';
import { afterOf, lineQuiz } from './after';
import { bare } from './options';
import { guessed, saidIn, toldRows } from './told';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
const MATES = new Map(units.map((u) => { const near = new Set(sceneOf(u.id)?.units ?? []); return [u.id, units.filter((x) => x !== u && near.has(x.id)).flatMap((x) => x.asks.map(({ id, intent }) => ({ id, intent })))]; }));
const clips = units.flatMap((u) => u.clips.map((c) => ({ u, c }))), clip = (id: string) => clips.find((x) => x.c.id === id)!.c;
const NEW = { cards: {}, blooms: {} } as unknown as Learn, SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const ask = (c: Clip, seed = 'a', l = NEW) => { const u = c.id.split('-')[0]; return afterOf(l, c, at(u), seed, MATES.get(u)!); };

describe('场合写破了的，不问', () => {
  it('每一段：问的那一问场合写着的，错的里至少有一个场合也写着，不听分不出', () => {
    const bad: string[] = []; for (const { c } of clips) for (const s of SEEDS) { const r = ask(c, s + c.id), said = saidIn(c.id); if (r && said.includes(r.ask) && !r.quiz.opts.some((o) => o.of && said.includes(o.of))) bad.push(`${c.id}/${r.line}`); } expect(bad).toEqual([]);
  });
  it('「要一个袋子」：换这一段里别的句子问', () => { for (const s of SEEDS) expect(ask(clip('1.1-15'), s)!.ask).toBe('1.1-Q5'); for (const s of SEEDS) expect(ask(clip('1.1-27'), s)!.ask).not.toBe('1.1-Q2'); });
  it('只有写破了的那一句，这一段就不问', () => { for (const id of ['1.1-23', '2.6-01', '4.2-03']) for (const s of SEEDS) expect(ask(clip(id), s), id).toBeNull(); });
  it('「一杯中杯热拿铁，在店里喝」：三样都写着，拿它们互相当错的', () => { for (const s of SEEDS) { const r = ask(clip('2.4-02'), s)!; expect(r.quiz.opts.filter((o) => !o.right).every((o) => saidIn('2.4-02').includes(o.of!)), s).toBe(true); } });
  it('猜得到的，没答对过的里头排在后面；只有它的，照样问', () => {
    for (const s of SEEDS) { expect(ask(clip('2.1-02'), s)!.ask).toBe('2.1-Q3'); expect(ask(clip('2.1-01'), s)!.ask).toBe('2.1-Q1'); }
    const l = { cards: { 'q:2.1-Q3': { tried: [{ day: 1, ok: true, how: 'pick', kind: 'intent' }] } }, blooms: {} } as unknown as Learn; expect(ask(clip('2.1-02'), 'a', l)!.ask).toBe('2.1-Q1');
  });
});

it('错的挑沾边的：这一段里别的句子在问的，有就用上', () => {
  let n = 0, near = 0; for (const { u, c } of clips) { const r = ask(c, c.id); if (!r || r.quiz.kind !== 'intent' || saidIn(c.id).includes(r.ask)) continue; const here = new Set(c.lines.flatMap((l) => (l.isMe ? [] : l.q ?? [])).filter((x) => x !== r.ask && u.asks.some((a) => a.id === x))); if (!here.size) continue; n++; near += Number(r.quiz.opts.some((o) => here.has(o.of!))); }
  expect(near / n).toBeGreaterThan(0.6);
});

describe('念出来的表', () => {
  it('写的都还在：哪一段、哪一问', () => { const ids = new Set(units.flatMap((u) => u.asks.map((a) => a.id))); expect(toldRows().filter(([c, a]) => !clips.some((x) => x.c.id === c) || !ids.has(a))).toEqual([]); expect(new Set(toldRows().map(String)).size).toBe(toldRows().length); });
  /** 场合跟题目有两个字一样，念过了，还是说不准的：「在柜台前」不等于「让你去哪个窗口」。左边哪一问，右边哪几段 */
  const FINE: Record<string, string> = {
    '1.5-Q1': '01 02 05 06 11 13', '2.1-Q3': '26', '2.3-Q4': '07', '3.4-Q4': '08', '4.2-Q1': '07 12', '5.1-Q3': '03', '5.1-Q5': '09 10', '7.1-Q2': '08', '8.2-Q4': '04', '8.6-Q4': '09', '8.7-Q2': '08', '10.1-Q4': '02 27',
    '10.3-Q2': '04 07', '10.3-Q3': '04', '10.5-Q3': '01', '10.5-Q4': '08 16', '11.1-Q3': '13 20 21', '11.8-Q3': '04', '12.1-Q6': '04', '13.5-Q4': '05', '14.3-Q2': '08 11', '14.4-Q2': '08', '15.3-Q4': '05',
  };
  it('场合里有题目那两个字的，不在表里就在上面（改了场合、加了对话，念一遍再写进来）', () => {
    const DULL = /^(告诉|诉你|让你|你要|你在|你的|要不|不要|你有|有没|没有|什么|时候|你叫|哪里|多少|一下|你想|要你|你去|怎么|他们|你来|跟你|是不|不是|你做|你家|来的|你先)$/, two = (s: string) => { const b = [...bare(s)]; return new Set(b.slice(1).map((x, i) => b[i] + x).filter((x) => !DULL.test(x))); };
    const hit: string[] = []; for (const { u, c } of clips) { const s = two(c.scene); for (const id of new Set(c.lines.flatMap((l, i) => (typeof l.q === 'string' && lineQuiz(NEW, u, l, l.q, `${c.id}/${i}`, 'a', MATES.get(u.id)!) ? [l.q] : [])))) if (!saidIn(c.id).includes(id) && !guessed(c.id, id) && [...two(u.asks.find((a) => a.id === id)!.intent)].some((x) => s.has(x))) hit.push(`${id} ${c.id.split('-')[1]}`); }
    expect(hit.sort()).toEqual(Object.entries(FINE).flatMap(([a, xs]) => xs.split(' ').map((x) => `${a} ${x}`)).sort());
  });
});
