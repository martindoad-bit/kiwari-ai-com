/** 他自己收来的：认哪几句、哪天来、错的选项站不站得住。整份内容（一万八千多句）离线跑过，这里只抽几件事 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Card, Clip, Learn, Note, Tried, Unit } from '../types';
import type { Grade, Mem, MemBox } from '../store';
import { emptyLearn } from '../store/shape';
import { next } from '../memory';
import { answer, lost, replyKey, reviewed, turnKey } from '../review';
import { again, ask } from './ask';
import type { Phrases } from './data';
import { FIRST, find, getOwn, keyOf, mineIn, ownCount, ready, sames, turn, type Read } from './own';
import { dues } from './plan';
import { BLANK } from './q';
import { CANT, SAID, TWIN } from './known';
import { apart, bare, beats, dice } from './text';
import { cutBy, far, meanings, rubyOf, spills, tidy, type Told } from './wrong';

// 几张大表要读、要理，机器忙的时候慢
vi.setConfig({ testTimeout: 60000 });
const kept = new Map<string, unknown>(), J = <T>(f: string): T => { if (!kept.has(f)) { const p = `../content/${f}.json`; if (!existsSync(p)) throw new Error(f); kept.set(f, JSON.parse(readFileSync(p, 'utf8'))); } return kept.get(f) as T; };
const read: Read = { unit: async (u) => J<Unit>(u), clip: async (id) => (/\.L\d+$/.test(id) ? J<Clip[]>('long') : J<Unit>(id.split('-')[0]).clips).find((c) => c.id === id) ?? null, words: async () => J('words'), vocab: async () => J('vocab') };
const all = J<Phrases>('phrases'), D = 20820, DAY = 86400000, T = D * DAY + 6 * 3600000;
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 3, n: 1, tries: [{ day: D - 3, g: 3, k: 'mean' }], ...x });
const note = (id: string, x: Partial<Note> = {}): Note => ({ id, kind: 'line', ja: '', zh: '', from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at: T - 5 * DAY, again: 0, ...x });
const from = (clip: string, line: number, ja = '', zh = '') => ({ clip, line, ja, zh, recording: 'x.mp3' });
const card = (x: Partial<Card> = {}): Card => ({ from: 'lost', at: T, step: 0, due: D, tried: [], ...x });
const miss = (day: number, x: Partial<Tried> = {}): Tried => ({ day, ok: false, how: 'self', kind: 'hear', pace: 'normal', ...x });
const learn = (book: Note[] = [], cards: Record<string, Card> = {}): Pick<Learn, 'book' | 'cards'> => ({ book, cards });
const line = async (at: string) => (await find(at, read))!;

describe('认哪几句', () => {
  it('收藏的一句、手动添加的、没听懂的；编号照门里写的', () => {
    const l = learn([note('l:1.1-01/0', { from: from('1.1-01', 0) }), note('o:17', { ja: 'お疲れ', zh: '辛苦' }), note('s:18', { ja: '行く', zh: '去' })], { 'm:1.1-02/3': card({ tried: [miss(D - 1)] }), 'q:1.1-Q1': card({ src: '1.1-03/0', tried: [miss(D - 2, { at: '1.1-03/0' }), miss(D - 1, { kind: 'intent', how: 'pick', v: 2 })] }) });
    expect(mineIn(l, box()).map((x) => x.id)).toEqual(['l:1.1-01/0', 'n:o:17', 'n:s:18', 'l:1.1-02/3', 'l:1.1-03/0', 'l:1.1-Q1/2']);
  });
  it('不要的：词和说法、只有中文的、收藏的整段对话、点了不再复习的、后来换一天听懂了的', () => {
    const l = learn([note('w:袋', { kind: 'word' }), note('g:teoku', { kind: 'say' }), note('z:19', { zh: '想说' }), note('l:1.1-01/0', { from: from('1.1-01', 0) })], {
      'n:l:1.1-01/0': card({ off: T }), 'm:1.1-01/0': card({ tried: [miss(D - 1)] }), 'c:1.1-01': card({ from: 'keep' }), 'm:1.1-02/3': card({ off: T, tried: [miss(D - 1)] }),
      'm:1.1-04/0': card({ tried: [miss(D - 9), { ...miss(D - 5), ok: true }] }) });
    expect(mineIn(l, box())).toEqual([]); const again = learn([], { 'm:1.1-04/0': card({ tried: [miss(D - 9), { ...miss(D - 5), ok: true }, miss(D - 2)] }), 'm:1.1-05/0': card({ tried: [miss(D - 2), { ...miss(D - 2), ok: true }] }) }); expect(mineIn(again, box()).map((x) => [x.id, x.miss])).toEqual([['l:1.1-04/0', D - 2], ['l:1.1-05/0', D - 2]]);
  });
  it('收藏了又没听懂的，是一句', () => { expect(mineIn(learn([note('l:1.1-02/3', { from: from('1.1-02', 3) })], { 'm:1.1-02/3': card({ tried: [miss(D - 1)] }) }), box())).toMatchObject([{ id: 'l:1.1-02/3', miss: D - 1 }]); });
  it('手动添加的就是对话里那句，又按了没听懂的，还是那一条', () => { expect(mineIn(learn([note('o:3', { ja: 'x', from: from('1.1-02', 3) })], { 'm:1.1-02/3': card({ tried: [miss(D - 1)] }) }), box())).toMatchObject([{ id: 'n:o:3', miss: D - 1 }]); });
});

describe('哪天来', () => {
  const lost = (day: number) => learn([], { 'm:1.1-02/3': card({ tried: [miss(day)] }) }), id = 'l:1.1-02/3', at = (l: Pick<Learn, 'book' | 'cards'>, b: MemBox) => { const t = turn(mineIn(l, b), b, D); return [...t.old, ...t.fresh].map((x) => x.id); };
  it('今天按的明天来；考过的照记忆曲线；考过以后又按了，第二天就来', () => {
    expect(at(lost(D), box())).toEqual([]); expect(at(lost(D - 1), box())).toEqual([id]); expect(at(lost(D - 9), box({ [id]: mem({ due: D + 4 }) }))).toEqual([]); expect(at(lost(D - 9), box({ [id]: mem() }))).toEqual([id]);
    expect(at(lost(D - 1), box({ [id]: mem({ due: D + 40 }) }))).toEqual([id]); expect(at(lost(D), box({ [id]: mem({ due: D + 40 }) }))).toEqual([]); expect(at(lost(D - 1), box({ [id]: mem({ last: D, due: D + 1 }) }))).toEqual([]); expect(at(lost(D - 9), box({ [id]: mem({ off: true }) }))).toEqual([]);
  });
  it('老记录里已经排到以后的，等到那天', () => { const l = learn([note('l:1.1-02/3', { from: from('1.1-02', 3) })], { 'n:l:1.1-02/3': card({ from: 'keep', due: D + 7 }) }); expect(at(l, box())).toEqual([]); });
  it('攒了一百句：一天最多先来十句，新收的在前；今天考过六句，还剩四句', async () => {
    const u = J<Unit>('1.1'), many = u.clips.flatMap((c) => c.lines.map((l, i) => ({ at: `${c.id}/${i}`, l, c, i }))).slice(0, 100).map(({ l, c, i }, n) => note(`l:${c.id}/${i}`, { ja: l.ja, zh: l.zh, at: T - (200 - n) * DAY, from: from(c.id, i, l.ja, l.zh) })), l = learn(many);
    const a = await getOwn(l, box(), D, all, read); expect(a.due).toHaveLength(FIRST); expect(ownCount(l, box(), D)).toBe(FIRST); expect(a.due[0]).toBe(many[99].id); expect(Object.keys(a.lines).sort()).toEqual([...a.due].sort()); expect(new Set(a.due.map((x) => a.lines[x].ja)).size).toBe(FIRST);
    const six = box(Object.fromEntries(a.due.slice(0, 6).map((x) => [x, mem({ from: D, last: D, due: D + 3 })]))), b = await getOwn(l, six, D, all, read); expect(b.due).toHaveLength(4); expect(dues(six, { ...all, own: b }, D)).toEqual(b.due);
  });
});

describe('没说出来的也进来（裁决 137）', () => {
  const say = (day: number, x: Partial<Tried> = {}) => miss(day, { kind: 'say', ...x }), pick = (day: number, x: Partial<Tried> = {}) => say(day, { how: 'pick', ...x }), ok = { ok: true }, one = (tried: Tried[], b = box(), key = 'm:1.1-01/1') => mineIn(learn([], { [key]: card({ tried }) }), b);
  const lanes = (xs: ReturnType<typeof mineIn>) => xs.map((x) => [x.id, [x.ear && 'ear', x.say && 'say'].filter(Boolean).join('+'), x.miss, x.of]);
  it('「换你说」选错的、口语没说出来的、V18 复习里「说」的卡，都是 l: 那一句，考说', () => {
    expect(lanes(mineIn(learn([], { 'm:1.1-01/1': card({ tried: [pick(D - 1)] }), 'm:1.1-Q1/r/2': card({ tried: [say(D - 2)] }), 'm:1.4-say/0': card({ tried: [{ ...say(D - 3), kind: undefined }] }), 'c:1.1-01': card({ tried: [say(D - 1, { kind: 'talk' })] }) }), box()))).toEqual([['l:1.1-01/1', 'say', D - 1, 'say'], ['l:1.1-Q1/r/2', 'say', D - 2, 'say'], ['l:1.4-say/0', 'say', D - 3, 'say']]);
    // 他自己写「想说没说出来」的，收藏了、在 V18 复习里没说出来的
    expect(lanes(mineIn(learn([note('s:18', { own: true, ja: '行く', zh: '去' }), note('l:1.1-01/1', { ja: '大丈夫です。', from: from('1.1-01', 1, '大丈夫です。') })], { 'n:l:1.1-01/1': card({ from: 'keep', tried: [say(D - 4)] }) }), box()))).toEqual([['n:s:18', 'say', undefined, undefined], ['l:1.1-01/1', 'ear+say', D - 4, 'say']]);
  });
  it('没过的才来：选错的，换一天选对就算过；自己没说出来的，要自己说出来', () => {
    expect(one([pick(D - 5), pick(D - 3, ok)])).toEqual([]); expect(one([say(D - 5), say(D - 3, ok)])).toEqual([]); expect(one([say(D - 5), pick(D - 3, ok)])).toHaveLength(1); expect(one([say(D - 5), say(D - 5, ok)])).toHaveLength(1); expect(one([pick(D - 5), say(D - 3, ok)])).toEqual([]); expect(one([say(D - 5), say(D - 4, ok), say(D - 2)])).toMatchObject([{ miss: D - 2 }]);
    // 听懂了不等于说得出，说出来了也不等于听得懂
    expect(lanes(one([say(D - 5), miss(D - 3, { ...ok, kind: 'intent' })]))).toEqual([['l:1.1-01/1', 'say', D - 5, 'say']]); expect(lanes(one([miss(D - 5), say(D - 3, ok)]))).toEqual([['l:1.1-01/1', 'ear', D - 5, 'ear']]);
  });
  it('新复习里考过的，记回卡上又过了，也接着来；没考过说的，只留考过的那样', () => {
    const b = (k: string) => box({ 'l:1.1-01/1': mem({ tries: [{ day: D - 3, g: 3, k }] }) }), xs = [say(D - 9), miss(D - 9), say(D - 3, ok), miss(D - 3, { ...ok, kind: 'intent' })]; expect(lanes(one(xs, b('say')))).toEqual([['l:1.1-01/1', 'say', undefined, undefined]]); expect(lanes(one(xs, b('mean')))).toEqual([['l:1.1-01/1', 'ear', undefined, undefined]]);
  });
  it('又没听懂又没说出来的，是一条；两处一字不差的，也是一条', () => {
    expect(lanes(one([miss(D - 3), say(D - 1)]))).toEqual([['l:1.1-01/1', 'ear+say', D - 1, 'say']]);
    const two = learn([], { 'm:1.1-01/1': card({ ja: '大丈夫です', tried: [miss(D - 3)] }), 'm:1.1-Q1/r/0': card({ ja: '大丈夫です', tried: [say(D - 2)] }) }); expect(lanes(mineIn(two, box()))).toEqual([['l:1.1-Q1/r/0', 'ear+say', D - 2, 'say']]); expect(lanes(mineIn(two, box({ 'l:1.1-01/1': mem() })))).toEqual([['l:1.1-01/1', 'ear+say', D - 2, 'say']]);
  });
  const run = async (l: Pick<Learn, 'book' | 'cards'>, b: MemBox, day = D) => { const own = await getOwn(l, b, day, all, read), a = { ...all, own }; return { own, a, ids: dues(b, a, day), ask: (id: string, quiet = false) => ask(id, a, b, 'x', { quiet }) }; };
  it('先问看中文选日文，对了下回就让他说；没说出来、说得不顺的照级走；不方便出声的只选', async () => {
    const at = 'l:1.1-Q1/r/0', l = learn([], { 'm:1.1-Q1/r/0': card({ tried: [say(D - 1)] }) }), step = async (...tries: [Grade, string][]) => { const b = box(tries.length ? { [at]: mem({ tries: tries.map(([g, k], i) => ({ day: D - 20 + i, g, k })), last: D - 1, due: D }) } : {}); return run(l, b); };
    const x = await step(), q = x.ask(at)!; expect(x.ids).toEqual([at]); expect(q).toMatchObject({ id: at, k: 'pick', form: 'pick' }); expect(q.zh).toBe(x.own.lines[at].zh); expect(q.hear).toBeUndefined(); expect(q.opts!.filter((o) => o.right).map((o) => o.ja)).toEqual([x.own.lines[at].ja]); expect(q.opts!.length).toBeGreaterThan(2); expect(q.where).toBeTruthy();
    const k = async (...t: [Grade, string][]) => (await step(...t)).ask(at)!.k; expect([await k([3, 'pick']), await k([3, 'pick'], [3, 'say']), await k([3, 'pick'], [3, 'say'], [3, 'say'], [3, 'say'])]).toEqual(['say', 'say', 'say']); expect([await k([1, 'pick']), await k([2, 'pick']), await k([3, 'pick'], [1, 'say']), await k([3, 'pick'], [2, 'say'])]).toEqual(['pick', 'pick', 'pick', 'say']);
    const y = await step([3, 'pick']), z = y.ask(at)!; expect(z.form).toBe('say'); expect(z.opts!.filter((o) => o.right)).toHaveLength(1); expect(y.ask(at, true)).toMatchObject({ form: 'pick', k: 'pick' }); expect(again(z, y.a, 'y')!.k).toBe('pick'); expect(again(q, x.a, 'y')!.k).toBe('pick');
  });
  it('两样都考的：先考刚没过的那样；过了换另一样，没过的还是它', async () => {
    const at = 'l:1.1-01/1', l = (d: number) => learn([], { 'm:1.1-01/1': card({ tried: [miss(D - 30), say(d)] }) }), k = async (d: number, ...t: [Grade, string][]) => { const b = box(t.length ? { [at]: mem({ tries: t.map(([g, x], i) => ({ day: D - 9 + i, g, k: x })), last: D - 10 + t.length, due: D }) } : {}); return (await run(l(d), b)).ask(at)!.k; };
    expect(await k(D - 1)).toBe('pick'); expect(await k(D - 20, [3, 'pick'])).toBe('mean'); expect(await k(D - 20, [3, 'pick'], [3, 'mean'])).toBe('say'); expect(await k(D - 20, [3, 'pick'], [1, 'mean'])).toBe('mean'); expect(await k(D - 20, [3, 'pick'], [3, 'mean'], [1, 'say'])).toBe('pick'); expect(await k(D - 1, [3, 'pick'], [3, 'say'])).toBe('say');
  });
  it('份额合着用：没听懂的、没说出来的一共十句；考过说的，首页的数跟着少', async () => {
    const rows = J<Unit>('2.6').clips.flatMap((c) => c.lines.map((l, i) => ({ l, at: `${c.id}/${i}` }))), cards = Object.fromEntries([...rows.filter((r) => r.l.isMe).slice(0, 12).map((r) => [`m:${r.at}`, card({ ja: r.l.ja, tried: [say(D - 1)] })]), ...rows.filter((r) => !r.l.isMe && !r.l.q).slice(0, 12).map((r) => [`m:${r.at}`, card({ ja: r.l.ja, tried: [miss(D - 2)] })])]), l = learn([], cards);
    const x = await run(l, box()); expect(x.ids).toHaveLength(FIRST); expect(ownCount(l, box(), D)).toBe(FIRST); const b = box(Object.fromEntries(x.ids.slice(0, 4).map((id) => [id, mem({ from: D, last: D, due: D + 3, tries: [{ day: D, g: 3, k: 'pick' }] })]))); expect(ownCount(l, b, D)).toBe(FIRST - 4); expect((await run(l, b)).ids).toHaveLength(FIRST - 4);
  });
  it('200 句里他要说的那句已经在学了，不重来；听的那样照来', async () => {
    const [at, s] = [...TWIN].find(([a, t]) => t.lane === 'say' && /^\d+\.\d+-\d+\//.test(a) && !CANT.has(a))!, l = learn([], { [`m:${at}`]: card({ tried: [say(D - 1)] }) }), both = learn([], { [`m:${at}`]: card({ tried: [miss(D - 3), say(D - 1)] }) }), b = box({ [s.id]: mem({ due: D + 9 }) });
    expect((await run(l, box())).own.due).toEqual([`l:${at}`]); expect((await run(l, b)).own.due).toEqual([]); expect(ownCount(l, b, D)).toBe(0); expect((await run(both, b)).ask(`l:${at}`)!.k).toBe('mean'); expect(ownCount(both, b, D)).toBe(1);
  });
  it('答对一回不会不见：一直说得出，隔得越来越远地来', async () => {
    const l = learn([], { 'm:1.1-Q1/r/0': card({ tried: [say(D)] }) }), seen: [number, string][] = []; let b = box(); for (let day = D; day < D + 200; day++) { const x = await run(l, b, day); for (const id of x.ids) { const q = x.ask(id)!; seen.push([day - D, q.k]); b = box({ [id]: next(b.items[id], 3, day, q.k) }); } } expect(seen.slice(0, 2).map((x) => x[1])).toEqual(['pick', 'say']); expect(seen[0][0]).toBe(1); expect(seen.length).toBeGreaterThan(3); expect(seen.at(-1)![0] - seen.at(-2)![0]).toBeGreaterThan(21);
  });
  it('「试 5 句」里没过的：题里放的那句，考听', async () => { const u = J<Unit>('1.1'), t = u.tests[0], x = await run(learn([], { [`m:${t.id}/0`]: card({ tried: [{ ...miss(D - 1), kind: undefined }] }) }), box()); expect(x.own.lines[`l:${t.id}/0`]).toMatchObject({ ja: t.listen.ja }); expect(x.ask(`l:${t.id}/0`)!.k).toBe('mean'); });
  it('抽几件事，他说的每一句都出一道选的：正好一个对，日文、中文都不重样，谁也不套着谁', async () => {
    const words = await read.words(), vocab = await read.vocab(), bad: string[] = []; let n = 0, only = 0;
    for (const u of ['1.1', '2.2', '3.4', '5.3', '7.4', '12.3']) { const x = J<Unit>(u), rows = [...x.clips.flatMap((c) => c.lines.flatMap((l, i) => (l.isMe ? [`${c.id}/${i}`] : []))), ...x.say.map((_, i) => `${u}-say/${i}`), ...x.asks.flatMap((a) => a.replies.map((_, i) => `${a.id}/r/${i}`))];
      for (const at of rows) { const h = ready(`l:${at}`, await line(at), all, words, vocab, at, { say: true })!, ja = [h.ja, ...h.said!.not.map((x) => x.ja)].map(bare), zh = [h.zh, ...h.said!.not.map((x) => x.zh)].map(bare); n++; if (ja.length === 1) { only++; continue; } if (ja.length < 3 || new Set(ja).size < ja.length || new Set(zh).size < zh.length || ja.some((a, i) => ja.some((b, j) => i !== j && a.includes(b)))) bad.push(`${at} ${ja.join('／')}`); } }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(200); expect(only / n).toBeLessThan(0.08);
  });
});

describe('新复习里答过，记回卡上以后（review/reviewed.ts）', () => {
  /** 过日子：到了那天，该来的都答一遍。答几分由 g 说 */
  const live = async (l: Learn, b: MemBox, days: number[], g: (id: string, day: number) => Grade, k = 'mean') => {
    const seen: [number, string][] = []; let learn = l, now = b;
    for (const day of days) for (const id of dues(now, { ...all, own: await getOwn(learn, now, day, all, read) }, day)) { seen.push([day - D, id]); const x = g(id, day); now = { ...now, items: { ...now.items, [id]: next(now.items[id], x, day, k) } }; learn = reviewed(learn, { id, k }, x, day * DAY + 12 * 3600000); }
    return { seen, learn, box: now };
  };
  const year = Array.from({ length: 200 }, (_, i) => D + i);
  it('没收藏的「没听懂」，答对了照记忆曲线接着来，不是答对一次就没了；对得上一问的、对不上的都一样', async () => {
    for (const [clip, n] of [['1.1-01', 0], ['1.1-01', 2]] as const) {
      const l = lost(emptyLearn(), clip, n, T, { ja: J<Unit>('1.1').clips[0].lines[n].ja }), id = `l:${clip}/${n}`, { seen } = await live(l, box(), year, () => 3); expect(new Set(seen.map((x) => x[1]))).toEqual(new Set([id]));
      expect(seen[0][0]).toBe(1); expect(seen.length).toBeGreaterThan(3); const gaps = seen.slice(1).map((x, i) => x[0] - seen[i][0]); expect(gaps).toEqual([...gaps].sort((a, b) => a - b)); expect(gaps.at(-1)).toBeGreaterThan(21);
    }
  });
  it('答错了第二天再来；又对了接着往后排；别处练对了的，日子不提前', async () => {
    const id = 'l:1.1-01/0', l = lost(emptyLearn(), '1.1-01', 0, T), days = year.slice(0, 30), r = await live(l, box(), days, (_, day) => (day === D + 1 ? 1 : 3)); expect(r.seen.slice(0, 2)).toEqual([[1, id], [2, id]]); expect(r.seen.length).toBeGreaterThan(2);
    const far = box({ [id]: mem({ last: D - 9, due: D + 20 }) }), won = learn([], { 'm:1.1-02/3': card({ tried: [miss(D - 5), { ...miss(D - 2), ok: true }] }) }); expect(turn(mineIn(won, { ...far, items: { 'l:1.1-02/3': far.items[id] } }), { ...far, items: { 'l:1.1-02/3': far.items[id] } }, D)).toMatchObject({ old: [], fresh: [] });
  });
  it('练一练里答错「该怎么回」「はい还是いえ」：第二天来对方问的那一句，考听；那天答对了照记忆曲线走，不再算没过（裁决 143）', async () => {
    const asked = J<Unit>('1.5').asks.find((a) => a.id === '1.5-Q3')!, id = 'l:1.5-Q3/6';
    for (const kind of ['reply', 'yes'] as const) {
      const l = answer(emptyLearn(), 'q:1.5-Q3', { ok: false, how: 'pick', kind, v: 6, pace: 'normal' }, T); expect(mineIn(l, box())).toMatchObject([{ id, ear: true, miss: D, of: 'ear' }]); expect(ownCount(l, box(), D)).toBe(0);
      const own = await getOwn(l, box(), D + 1, all, read); expect(own.due).toEqual([id]); expect(ownCount(l, box(), D + 1)).toBe(1); expect(own.lines[id].ja).toBe(asked.variants[6].ja); expect(ask(id, { ...all, own }, box(), 'x')!.k).toBe('mean');
      const r = await live(l, box(), [D + 1, D + 2], () => 3); expect(r.seen).toEqual([[1, id]]); const [x] = mineIn(r.learn, r.box); expect(x.id).toBe(id); expect(x.miss).toBeUndefined();
      const due = r.box.items[id].due; expect(due).toBeGreaterThan(D + 2); expect(ownCount(r.learn, r.box, due - 1)).toBe(0); expect(ownCount(r.learn, r.box, due)).toBe(1); expect((await getOwn(r.learn, r.box, due, all, read)).due).toEqual([id]);
    }
  });
  it('200 句里的答错了，记回去的那一笔不当成他收来的又来一遍；首页的数也不多', async () => {
    const b = box(Object.fromEntries(['s:2-01', 's:3-01', 's:9-08'].map((id) => [id, mem()]))), r = await live(emptyLearn(), b, [D], () => 1); expect(r.seen).toHaveLength(3); expect(mineIn(r.learn, r.box)).toHaveLength(2);
    expect(ownCount(r.learn, r.box, D + 1)).toBe(0); expect((await getOwn(r.learn, r.box, D + 1, all, read)).due).toEqual([]); expect(ownCount(lost(r.learn, '1.1-02', 3, T, { ja: 'Suicaで。' }), r.box, D + 1)).toBe(1);
  });
});

describe('首页的数（ownCount）跟真来的一样多', () => {
  it('随手收一堆、按一堆没听懂、有的考过：没取内容先数，再真备；答掉几句，两边一起少', async () => {
    const units = ['0.1', '1.1', '3.4', '5.6', '10.1', '14.2'], rows = units.flatMap((u) => J<Unit>(u).clips.flatMap((c) => c.lines.map((l, i) => ({ c: c.id, i, l })))), his = units.flatMap((u) => J<Unit>(u).asks.flatMap((a) => a.replies.map((p, i) => ({ key: replyKey(a.id, i), ja: p.ja })))), r = dice('数'), any = <X,>(xs: readonly X[]) => xs[Math.floor(r() * xs.length)], them = Object.values(all.lines).filter((l) => l.side === 'them');
    for (let n = 0; n < 12; n++) {
      let l: Learn = emptyLearn(); const items: Record<string, Mem> = {}, m = () => mem({ last: D - 1 - Math.floor(r() * 5), due: D - 2 + Math.floor(r() * 5), from: D - 9, tries: [{ day: D - 9, g: 3, k: any(['mean', 'pick', 'say']) }] });
      for (let i = 0; i < 14; i++) { const { c, i: at, l: x } = any(rows), id = `l:${c}/${at}`; if (r() < 0.5) l = lost(l, c, at, T - Math.floor(r() * 9) * DAY, { q: x.q, ja: x.ja }); else if (!l.book.some((b) => b.id === id)) l = { ...l, book: [...l.book, note(id, { ja: x.ja, zh: x.zh, from: from(c, at, x.ja, x.zh) })] }; if (x.isMe && r() < 0.6) l = answer(l, turnKey(c, at), { ok: r() < 0.2, how: any(['pick', 'self'] as const), kind: 'say', ja: x.ja, pace: 'normal' }, T - Math.floor(r() * 9) * DAY); if (r() < 0.4) items[id] = m(); }
      for (let i = 0; i < 4; i++) { const x = any(his); l = answer(l, x.key, { ok: r() < 0.2, how: 'self', kind: 'say', ja: x.ja, pace: 'normal' }, T - Math.floor(r() * 9) * DAY); }
      l = { ...l, book: [...l.book, note('o:1', { ja: 'なんとかなるよ。' }), note('o:2', { ja: '行きたいなあ。', zh: '好想去啊。' })] }; for (let i = 0; i < 6; i++) { const s = any(them).id; items[s] = m(); if (r() < 0.5) l = reviewed(l, { id: s, k: 'mean' }, 1, T - DAY); }
      const b = box(items), many = ownCount(l, b, D), own = await getOwn(l, b, D, all, read); expect(many, `第 ${n} 回`).toBe(own.due.length); expect(ownCount(l, b, D)).toBe(many);
      // 答掉一半：早先备的那份照样数得对
      const half = own.due.filter((_, i) => i % 2), after = box({ ...items, ...Object.fromEntries(half.map((id) => [id, next(items[id], any([1, 3]), D, any(['mean', 'pick']))])) }), l2 = half.reduce((x, id) => reviewed(x, { id, k: 'mean' }, after.items[id].tries.at(-1)!.g, T), l);
      const left = dues(after, { ...all, own }, D).filter((id) => !id.startsWith('s:')); expect(left.sort()).toEqual(own.due.filter((id) => !half.includes(id)).sort()); expect(ownCount(l2, after, D)).toBe((await getOwn(l2, after, D, all, read)).due.length);
    }
  });
  it('考不了的、两处一字不差的，不多数；考过一处的，另一处不再当新的', async () => {
    const [c, i] = [...CANT].find((x) => /^\d+\.\d+-\d+\/\d+$/.test(x))!.split('/'), l = learn([note(`l:${c}/${i}`, { ja: 'x', zh: 'x', from: from(c, Number(i)) }), note('l:1.1-01/4', { ja: 'ありがとう。', zh: '谢谢', from: from('9.9-98', 1, 'テストの一言です。', '测试的一句。') }), note('l:9.9-97/1', { ja: 'ありがとう。', zh: '谢谢', from: from('9.9-97', 1, 'テストの一言です！', '测试的一句。') })]);
    expect(ownCount(l, box(), D)).toBe(1); expect(ownCount(l, box({ 'l:9.9-97/1': mem({ last: D, due: D + 3 }) }), D)).toBe(0); expect(ownCount(l, box({ 'l:9.9-97/1': mem({ due: D + 3 }) }), D)).toBe(0);
  });
});

describe('同一句话在几处各收了一回，是一条', () => {
  const JA = 'よかったら、ご試着もできますので。', A = '1.5-04/0', B = '1.5-Q2/0', both = (a: number, b: number, more: Tried[] = []) => learn([], { 'q:1.5-Q2': card({ src: A, tried: [miss(a, { at: A }), miss(b, { how: 'pick', kind: 'intent', v: 0 }), ...more] }) }), come = async (l: Pick<Learn, 'book' | 'cards'>, b: MemBox, day = D) => { const n = ownCount(l, b, day), { due } = await getOwn(l, b, day, all, read); expect(n).toBe(due.length); return due; };
  it('对话里没听懂、同一问的同一种说法又选错了：只来一条，前一天刚答对，第二天不再考', async () => {
    expect(J<Unit>('1.5').clips.find((c) => c.id === '1.5-04')!.lines[0].ja).toBe(JA); expect(J<Unit>('1.5').asks.find((a) => a.id === '1.5-Q2')!.variants[0].ja).toBe(JA); expect(keyOf(A)).toBe(keyOf(B)); expect(keyOf(null, 'よかったらご試着もできますのでー')).toBe(keyOf(A)); expect(keyOf('1.5-04/1')).not.toBe(keyOf(A));
    const l = both(D - 3, D - 2), xs = mineIn(l, box()); expect(xs.map((x) => [x.id, x.places, x.miss])).toEqual([[`l:${B}`, [B, A], D - 2]]); expect(await come(l, box())).toEqual([`l:${B}`]);
    // 昨天考了哪一处，都照那一处的日子
    for (const at of [A, B]) { const b = box({ [`l:${at}`]: mem({ last: D - 1, due: D + 2 }) }); expect(await come(l, b)).toEqual([]); expect(await come(l, b, D + 2)).toEqual([`l:${at}`]); expect([...sames(l, b)]).toEqual([[keyOf(A), { id: `l:${at}`, places: expect.arrayContaining([A, B]) }]]); }
  });
  it('以前两处各考各的：照最近考的那处，另一处留着不看；后来又没听懂，还是那一条，明天来', async () => {
    const b = box({ [`l:${A}`]: mem({ last: D - 9, due: D - 6 }), [`l:${B}`]: mem({ last: D - 1, due: D + 5 }) }); expect(await come(both(D - 20, D - 19), b)).toEqual([]); expect(await come(both(D, D - 19), b, D + 1)).toEqual([`l:${B}`]);
  });
  it('没考过、一处换了一天听懂了，另一处的没听懂也算过了；点了不再复习的，别处以前没过的不冒出来，后来又没过的才来', () => {
    const won = { ...miss(D - 1, { at: A }), ok: true }; expect(mineIn(both(D - 3, D - 2, [won]), box())).toEqual([]); expect(mineIn(both(D - 3, D, [won]), box())).toHaveLength(1);
    const off = (l: Pick<Learn, 'book' | 'cards'>) => ({ ...l, book: [note(`l:${A}`, { ja: JA, zh: '可以试穿的。', from: from('1.5-04', 0, JA) })], cards: { ...l.cards, [`n:l:${A}`]: card({ from: 'keep', off: T - 2 * DAY }) } }); expect(mineIn(off(both(D - 9, D - 8)), box())).toEqual([]); expect(mineIn(off(both(D - 9, D - 1)), box()).map((x) => x.id)).toEqual([`l:${B}`]);
  });
  it('收藏在一处、没听懂在另一处，标点长音写得不一样，也是一条；意思不一样的两句，不并', () => {
    const l = { ...both(D - 3, D - 3), book: [note('o:9', { ja: 'よかったら ご試着も、できますのでー！', zh: '可以试穿' })] }, [x, ...rest] = mineIn(l, box()); expect(rest).toEqual([]); expect([x.id, x.key, x.miss]).toEqual(['n:o:9', keyOf(A), D - 3]); expect(x.places).toEqual(expect.arrayContaining([A, B]));
    expect(mineIn(learn([], { 'q:3.8-Q3': card({ tried: [miss(D - 2, { at: '3.8-01/0' }), miss(D - 1, { at: '3.L2/11' }), miss(D - 1, { at: '3.8-06/0' })] }) }), box()).map((y) => y.places.length).sort()).toEqual([1, 2]);
  });
  it('200 句里那句已经在学了：几处收的都跟着它，一处都不另外来；自己打的一句也认得出', async () => {
    const [a, b] = ['1.1-Q1/0', '1.1-42/0'], l = { ...learn([note('o:7', { ja: '袋はご利用ですか', zh: '要袋子吗' })], { 'q:1.1-Q1': card({ tried: [miss(D - 2, { at: a }), miss(D - 1, { at: b })] }) }) }, [x, ...rest] = mineIn(l, box()); expect(rest).toEqual([]); expect(x.places).toHaveLength(2); expect(sames(l, box()).get(x.key)!.twin).toEqual({ id: 's:2-01', lane: 'ear' });
    expect(await come(l, box())).toHaveLength(1); expect(await come(l, box({ 's:2-01': mem({ due: D + 9 }) }))).toEqual([]);
  });
});

describe('备题', () => {
  it('手动添加的：没有原来的对话，错的意思从 200 句里拿；中文是他写的；没有中文的考不了，照实说', async () => {
    const l = learn([note('o:1', { ja: 'コピー機が動かないんですけど。', zh: '复印机不动了。', read: 'こぴーきがうごかないんですけど。' }), note('o:2', { ja: 'なんとかなるよ。' }), note('o:3', { ja: 'x', zh: '便利店那句，我自己写的', from: from('1.1-01', 0, J<Unit>('1.1').clips[0].lines[0].ja) })]);
    const o = await getOwn(l, box(), D, all, read); expect(o.cant).toEqual(['n:o:2']); expect(o.lines['n:o:1']).toMatchObject({ zh: '复印机不动了。', kana: 'こぴーきがうごかないんですけど。' }); expect(o.lines['n:o:1'].not).toHaveLength(3); expect(o.lines['n:o:3'].zh).toBe('便利店那句，我自己写的');
    const q = ask('n:o:1', { ...all, own: o }, box(), 'x')!; expect(q).toMatchObject({ id: 'n:o:1', k: 'mean', form: 'pick' }); expect(q.opts!.filter((x) => x.right)).toEqual([{ zh: '复印机不动了。', right: true }]);
  });
  it('没网：进 away，不说考不了；词典没取到也一样', async () => {
    const l = learn([note('l:1.1-01/0', { from: from('1.1-01', 0) }), note('l:1.2-01/0', { from: from('1.2-01', 0) })]), off = async () => { throw new Error('off'); };
    expect(await getOwn(l, box(), D, all, { ...read, unit: async (u) => (u === '1.2' ? off() : read.unit(u)) })).toMatchObject({ due: ['l:1.1-01/0'], cant: [], away: ['l:1.2-01/0'] }); expect(await getOwn(l, box(), D, all, { ...read, words: off })).toMatchObject({ due: [], cant: [], away: ['l:1.1-01/0', 'l:1.2-01/0'] });
  });
  it('200 句里对方说的，已经在学了：一字不差的那句不重来', async () => {
    const s = Object.values(all.lines).find((x) => x.side === 'them' && x.id === 's:3-01')!, l = learn([note('o:1', { ja: s.ja, zh: s.zh })]); expect((await getOwn(l, box(), D, all, read)).due).toEqual(['n:o:1']); expect((await getOwn(l, box({ 's:3-01': mem() }), D, all, read)).due).toEqual([]);
  });
  it('场合把意思说破了的，不给看', () => { expect(spills('你发烧了，嗓子疼，来看内科。', '我发烧了，嗓子疼。', ['我想改时间。', '我第一次来。'])).toBe(true); expect(spills('晚上，你在便利店。', '要几双筷子？', ['便当要热一下吗？', '有积分卡吗？'])).toBe(false); });
  it('说破了：错的里头有碰巧重的字，也认得出；都提到了的，不算', () => { expect(spills('你要寄一份文件，在公司附近找邮局。', '不好意思，邮局在哪儿？', ['好。到公园要走多久？', '不好意思，这附近有药店吗？'])).toBe(true); expect(spills('你住 201。', '樱花公寓 201 的，我姓王。', ['我看到联络单，打电话过来的。', '八点能到家。'])).toBe(true); expect(spills('你买一个便当和一瓶茶。', '便当要热一下吗？', ['便当的筷子要几双？', '有积分卡吗？'])).toBe(false); });
  const pose = async (at: string, k: 'mean' | 'gap') => { const h = ready(`l:${at}`, await line(at), all, await read.words(), await read.vocab())!, own = { ...all, own: { lines: { [h.id]: h }, due: [h.id], cant: [], away: [] } }; return again({ id: h.id, k: k === 'mean' ? 'gap' : 'mean' }, own, 'x')!; };
  it('「要一个袋子」问的正是袋子：只写在哪儿，揭晓以后才给场合；没说破的，照样先给', async () => {
    const scene = J<Unit>('1.1').clips.find((c) => c.id === '1.1-15')!.scene, q = await pose('1.1-15/0', 'mean'); expect(q.k).toBe('mean'); expect(q.where).toBe('便利店和超市结账'); expect(q.note).toBe(scene);
    const free = await pose('1.1-01/0', 'mean'); expect(free.where).toBe(J<Unit>('1.1').clips[0].scene); expect(free.note).toBeUndefined();
    const gap = await pose('1.1-15/0', 'gap'); expect(gap.k).toBe('gap'); expect(gap.where).toBe('便利店和超市结账'); expect(gap.note).toBe(scene);
  });
  it('补空：地方的名字说破了那个词的（打电话预约，挖的是「予約」），也不写', async () => { const q = await pose('10.1-01/1', 'gap'); expect(q.opts!.find((o) => o.right)!.ja).toBe('予約'); expect(q.where).toBeUndefined(); expect(q.note).toBeTruthy(); });
  it('抽几件事，场合写着这一句在说的那件事的，一句都不先给；长对话看是哪一段接来的', async () => {
    const words = await read.words(), vocab = await read.vocab(), bad: string[] = []; let hid = 0, shown = 0;
    for (const c of [...['1.1', '2.4', '5.3', '8.2', '12.1'].flatMap((u) => J<Unit>(u).clips), ...J<Clip[]>('long').slice(0, 8)]) for (let i = 0; i < c.lines.length; i++) {
      const from = c.parts?.filter((p) => p.from <= i).at(-1)?.id ?? c.id, l = c.lines[i], told = [l.q ?? [], l.r ?? []].flat().some((q) => SAID.has(`${from} ${q}`)), h = ready(`l:${c.id}/${i}`, await line(`${c.id}/${i}`), all, words, vocab); if (!h?.not.length) continue;
      if (h.where === c.scene) shown++; else hid++; if (told && h.where === c.scene) bad.push(`${c.id}/${i}`); if (h.scene !== c.scene) bad.push(`${c.id}/${i} 场合丢了`);
    }
    expect(bad).toEqual([]); expect(hid).toBeGreaterThan(200); expect(shown).toBeGreaterThan(hid);
  });
});

describe('错的选项', () => {
  const t = (ja: string, zh: string, x: Partial<Told> = {}): Told => ({ ja, zh, kana: ja, ...x });
  it('意思挨着的，不摆在一起', () => {
    const near: [Told, Told][] = [[t('大丈夫です。', '不用了。'), t('いいですよ。', '可以的。')], [t('はい、止まります。', '停的。'), t('はい。', '对。')], [t('お疲れさまでした。', '辛苦了。'), t('また明日。', '那明天见。')], [t('いくらですか？', '多少钱？'), t('お値段は？', '什么价格？')], [t('袋いりますか？', '要袋子吗？'), t('袋は一枚ですか？', '袋子要一个吗？')], [t('要ります。', '要。', { q: ['1.1-Q1'] }), t('お箸で。', '筷子。', { q: ['1.1-Q1'] })]];
    for (const [a, b] of near) expect(far(a, b), `${a.zh}／${b.zh}`).toBe(false); expect(far(t('袋いりますか？', '要袋子吗？'), t('何名様ですか？', '几位？'))).toBe(true);
  });
  it('问的配问的，凑不齐两个就不要', () => { const a = t('何名様ですか？', '您几位？'); expect(meanings(a, [t('はい。', '好的。'), t('現金で。', '付现金。'), t('袋です。', '这是袋子。')], 'x')).toEqual([]); expect(meanings(a, [t('お箸は？', '要筷子吗？'), t('温めますか？', '加热吗？')], 'x')).toHaveLength(2); });
  it('省略号、括号里的说明，不留给人认', () => { expect(tidy('……好。')).toBe('好。'); expect(tidy('不好意思。（叫店员）')).toBe('不好意思。'); expect(tidy('……')).toBe('……'); });
  it('读音标在汉字上，词尾留在外面', () => { expect(rubyOf('行く', 'いく')).toBe('{行|い}く'); expect(rubyOf('カード', 'かーど')).toBe('カード'); expect(rubyOf('番号', 'ばんごう')).toBe('{番号|ばんごう}'); });
  it('没切过词的，照词典切：断在词中间的、读音对不上的不算', () => { const ws = J<Record<string, { read: string; zh: string }>>('words'), cut = (ja: string, ruby: string) => cutBy(t(ja, 'x', { ruby }), ws, null).map((x) => x[2]); expect(cut('番号は？', '{番号|ばんごう}は？')).toEqual(['番号']); expect(cut('受付番号は？', '{受付番号|うけつけばんごう}は？')).not.toContain('番号'); });
  it('抽五件事，每一句：四个或三个，都不一样；挖的空填得回去，四个听起来分得开', async () => {
    const words = J<Record<string, { read: string; zh: string }>>('words'), vocab = await read.vocab(), bad: string[] = []; let n = 0, cant = 0;
    for (const u of ['1.1', '3.4', '5.3', '7.4', '12.3']) for (const c of J<Unit>(u).clips) for (let i = 0; i < c.lines.length; i++) {
      const at = `${c.id}/${i}`, h = ready(`l:${at}`, await line(at), all, words, vocab); n++; if (!h) { cant++; continue; }
      const zh = [tidy(h.zh), ...h.not]; if (h.not.length && (h.not.length < 2 || new Set(zh).size < zh.length || h.not.some((x) => /[？?]$/.test(x) !== /[？?]$/.test(h.zh)))) bad.push(`${at} 意思 ${zh.join('／')}`);
      if (h.gap) { const { ja, opts, ruby } = h.gap, rd = ruby.map((r) => r.replace(/\{[^|]*\|([^}]*)\}/g, '$1')); if (h.ja.split(ja).length !== 2 || opts[0] !== ja || opts.length < 3 || rd.some((a, x) => rd.some((b, y) => x < y && apart(beats(a), beats(b)) < 0.5))) bad.push(`${at} 空 ${opts.join('／')}`); }
      const q = ask(h.id, { ...all, own: { lines: { [h.id]: h }, due: [h.id], cant: [], away: [] } }, box({ [h.id]: mem() }), 'x')!; if (q.opts!.filter((o) => o.right).length !== 1 || (q.k === 'gap' && q.text!.ja.split(BLANK).length !== 2)) bad.push(`${at} 题`);
    }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(350); expect(cant / n).toBeLessThan(0.03);
  });
});
