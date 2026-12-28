/** 真的走一组：一样的题不出两遍；上次没过的，头一张就是那句。先是两回撞上的，再是几个人用上两个月 */
import fs from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { getClip, getUnit, LONGS, UNITS } from '../content';
import { addNote, dayNo, toggleLater } from '../engine';
import { lineNote, wordNote } from '../notes';
import { homeOf } from '../play/list';
import { groupFor, optionsFor } from '../steps/kinds';
import { speaksFor } from '../steps/walk';
import { wonIn } from '../pages/known-in';
import { emptyLearn, fixLearn } from '../store/shape';
import type { Learn, Line } from '../types';
import { answer, askKey, groupOf, knowsLine, lineKey, lost, mute, todayKeys, todayOf, turnKey } from './index';
import { homeHint } from './home';
import { bare, glance, isPlain, openOf, toldOf, topicOf, triesOf } from './cards';
import { deal, resultOf, wasMissed } from './deal';
import { homeUnit, howOf } from './group';
import { itemsIn } from './list';
import { begin, ending, laneOf, step, type Done, type Run } from './run';
import { lineOf, show, sigsOf, voiceAt, type Shown } from './show';
import { isEasy, isPhrase } from './small';

beforeAll(() => { vi.stubGlobal('fetch', async (url: string) => { const p = `site/content/${/([^/]+\.json)/.exec(url)![1]}`; return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; }); });
const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, pace = 'normal' as const;
/** 跟界面一样走完一组。right：这一张答得对不对 */
async function go(l: Learn, now: number, right: (x: Shown) => boolean, more = false, after?: (l: Learn, c: { key: string; ok: boolean; x: Shown }) => Promise<void>): Promise<{ l: Learn; run: Run; cards: (Done & { back: boolean })[] }> {
  let run = begin(groupOf(l, now, more), Object.keys(l.blooms)), prev: Shown['how'] | null = null; const cards: (Done & { back: boolean })[] = [];
  while (run.at < run.keys.length) {
    const got = await deal(run, l, now, prev); run = got.run; const x = got.x; if (!x) break;
    const ok = right(x), was = wasMissed(l, x, now), back = run.done.some((d) => d.key === x.key); prev = x.how; cards.push({ key: x.key, ok, x, was, back });
    l = answer(l, x.key, resultOf(x, { ok, how: x.how === 'pick' ? 'pick' : 'self', kind: x.how === 'pick' ? x.kind : x.how === 'ear' ? 'hear' : x.how, v: 'v' in x ? x.v : undefined, pace }), now); run = step(run, { key: x.key, ok, x, was }); await after?.(l, { key: x.key, ok, x });
  }
  return { l, run, cards };
}
/** 「不方便出声」走完今天这一组，跟界面一样：说的卡有三句就选，没有的、接话的，过一眼 */
async function hushed(l: Learn, now: number, right: (x: Shown) => boolean): Promise<{ l: Learn; run: Run; saw: string[] }> {
  let run = begin(todayKeys(l, now)), prev: Shown['how'] | null = null; const saw: string[] = [];
  while (run.at < run.keys.length) {
    const got = await deal(run, l, now, prev); run = got.run; const x = got.x; if (!x) break; prev = x.how;
    if (x.how === 'talk' || (x.how === 'say' && !x.opts)) { l = glance(l, x.key, now); saw.push(x.key); run = step(run, null); continue; }
    const ok = right(x), was = wasMissed(l, x, now), picked = x.how === 'say'; l = answer(l, x.key, resultOf(x, { ok, how: x.how === 'ear' || x.how === 'word' ? 'self' : 'pick', kind: x.how === 'pick' ? x.kind : x.how === 'ear' ? 'hear' : x.how, v: 'v' in x ? x.v : undefined, pace }), now); run = step(run, { key: x.key, ok, x, was, ...(picked ? { picked } : {}) });
  }
  return { l, run, saw };
}
/** 能出三句的几句，每件事一句 */
async function sayings(us: string[]): Promise<{ key: string; ja: string }[]> {
  const out: { key: string; ja: string }[] = []; for (const u of us) for (const [i, p] of (await getUnit(u)).say.entries()) { const key = lineKey(`${u}-say`, i), x = await show(key, {}, answer(emptyLearn(), key, { ok: false, how: 'self', kind: 'say', ja: p.ja, pace }, NOW)); if (x?.how === 'say' && x.opts && !isEasy(p.ja)) { out.push({ key, ja: x.said.ja }); break; } } return out;
}
const jaOf = (x: Shown) => (x.how === 'talk' ? '' : x.said?.ja ?? '');
/** 考的那一句，前面别的卡放过、说过的 */
const doubles = (cards: { key: string; x: Shown }[]) => { const by = new Map<string, string>(); return cards.flatMap(({ key, x }) => { const [main] = sigsOf(x), had = main && by.get(main); for (const s of sigsOf(x)) by.set(s, key); return had && had !== key ? [`${main} ${had} ${key}`] : []; }); };

it('挂号：按了没听懂，又收藏了这句、收藏了里面的词。第二天这句只放一遍，换来的是别的；没考到的不记', async () => {
  const c = (await getUnit('5.2')).clips.find((x) => x.id === '5.2-01')!, i = c.lines.findIndex((l) => l.ja.includes('資格確認書')), line = c.lines[i], w = line.w!.find((y) => line.ja.slice(y[0], y[1]).includes('資格'))!;
  let l = addNote(addNote(lost(emptyLearn(), c.id, i, NOW), lineNote(c.id, i, line), NOW), wordNote(c.id, i, line, w[2], { read: null, zh: '资格确认书' } as never), NOW); const keys = groupOf(l, on(1)); expect(keys.filter((k) => k[0] === 'n')).toHaveLength(2);
  const { l: after, cards } = await go(l, on(1), () => true); expect(doubles(cards)).toEqual([]); expect(cards.filter((y) => jaOf(y.x) === line.ja)).toHaveLength(1); expect(jaOf(cards[0].x)).toBe(line.ja);
  for (const k of keys) if (!cards.some((y) => y.key === k) && k[0] === 'n') expect(after.cards[k].tried.filter((t) => t.day === dayNo(on(1)))).toEqual([]);
});
it('约见面那回：同一句话，一回在「怎么答」里、一回在「你要怎么说」里。一组里只让他说一遍', async () => {
  let n = 0;
  for (const id of Object.keys(UNITS)) {
    const u = await getUnit(id), keys = [...u.say.map((p, i) => [p.ja, lineKey(`${id}-say`, i)] as const), ...u.asks.flatMap((a) => a.replies.map((p, i) => [p.ja, lineKey(`${a.id}/r`, i)] as const))].filter(([ja]) => !isEasy(ja)), by = new Map<string, string[]>(); for (const [ja, k] of keys) by.set(ja, [...by.get(ja) ?? [], k]);
    for (const [ja, ks] of by) if (ks.length > 1 && n < 40) { n++; const l = ks.reduce((s, k) => answer(s, k, { ok: true, how: 'self', kind: 'say', pace }, NOW), emptyLearn()), { cards } = await go(l, on(3), () => true); expect(doubles(cards), id).toEqual([]); expect(cards.filter((y) => jaOf(y.x) === ja), `${id} ${ja}`).toHaveLength(1); }
  }
  expect(n).toBeGreaterThan(5);
}, 60000);
it('没过的再来：上次没听懂的是哪一句，头一张就是它；补对了，写「上次没听懂，今天听懂了」的也是它', async () => {
  let l = answer(emptyLearn(), askKey('1.1-Q2'), { ok: true, how: 'pick', kind: 'intent', v: 0, pace }, NOW); l = answer(l, askKey('1.2-Q1'), { ok: false, how: 'pick', kind: 'intent', v: 1, pace }, NOW); l = lost(l, '2.1-02', 0, on(1)); for (const [i, u] of ['3.1', '4.1', '9.1'].entries()) { const c = (await getUnit(u)).clips[0]; l = addNote(l, lineNote(c.id, 0, c.lines[0]), NOW + i); }
  const first = await go(l, on(2), () => true); expect(jaOf(first.cards[0].x)).toBe((await voiceAt('2.1-02/0'))!.p.ja); const e = ending(first.run); expect(e.better.ear.map((d) => jaOf(d.x))).toEqual([(await voiceAt('2.1-02/0'))!.p.ja, (await voiceAt('1.2-Q1/1'))!.p.ja]); expect(e.all?.ear).toBe(true);
  // 今天没过、当组补对的：今天不写「上次」，明天才写
  const miss = await go(l, on(2), (() => { let n = 0; return () => n++ > 0; })()); expect(ending(miss.run).better.ear.map((d) => jaOf(d.x))).toEqual([(await voiceAt('1.2-Q1/1'))!.p.ja]); expect(ending(miss.run).weak.ear.map((d) => jaOf(d.x))).toEqual([(await voiceAt('2.1-02/0'))!.p.ja]);
  // 连着错了两回：第二天就来，来的是这一问的另一种说法，换着考
  const next = await go(miss.l, on(3), () => true), again = next.cards[0]; expect(again.key).toBe('q:2.1-Q1'); expect(jaOf(again.x)).not.toBe((await voiceAt('2.1-02/0'))!.p.ja); expect(again.x.how).toBe('pick'); expect(ending(next.run).better.ear).toEqual([]);
});
it('一字不差的几句算同一句：在「怎么答」里说过了，「你要怎么说」里、收藏的那句，不另外排一遍；没说出来的，换个地方说出来了也算', async () => {
  const u = await getUnit('1.1'), i = u.asks.findIndex((a) => a.id === '1.1-Q3'), k = lineKey('1.1-Q3/r', u.asks[i].replies.findIndex((p) => p.ja === '現金で。')), c = u.clips.flatMap((x) => x.lines.map((y, n) => ({ x, y, n }))).find(({ y }) => y.isMe && y.ja === '現金で。')!, say = { how: 'self' as const, kind: 'say' as const, pace, ja: '現金で。' };
  let l = answer(emptyLearn(), k, { ...say, ok: false }, NOW); l = addNote(l, lineNote(c.x.id, c.n, c.y), NOW); const n = `n:l:${c.x.id}/${c.n}`; expect(topicOf(l, n)).toBe(topicOf(l, k)); expect(groupOf(l, on(1)).filter((y) => y[0] !== 'c')).toEqual([n]);
  const { l: after, cards } = await go(l, on(1), () => true); expect(cards[0].was).toBe(true); expect(openOf(after, k)).toEqual([]); expect([after.cards[k].due, after.cards[k].step]).toEqual([after.cards[n].due, after.cards[n].step]);
  // 听没听懂，跟会不会说，还是两样
  const both = lost(answer(emptyLearn(), k, { ...say, ok: true }, NOW), c.x.id, c.n, NOW, c.y); expect([howOf(both, k), howOf(both, lineKey(c.x.id, c.n))]).toEqual(['say', 'ear']);
});
it('一句连着没听懂两回：换这一问的另一种说法、换一种考法，不再是同一句同一题；换过一回，再回来考它', async () => {
  const k = askKey('1.4-Q5'), u = await getUnit('1.4'), v = 0, no = { ok: false, how: 'pick' as const, kind: 'intent' as const, v, pace }; let l = answer(answer(emptyLearn(), k, no, NOW), k, no, on(1));
  const x = (await show(k, { now: on(4) }, l))!; expect(x.how).toBe('pick'); expect([(x as { v?: number }).v, (x as { kind?: string }).kind]).not.toEqual([v, 'intent']); expect(jaOf(x)).not.toBe(u.asks.find((a) => a.id === '1.4-Q5')!.variants[v].ja);
  l = answer(l, k, resultOf(x, { ok: true, how: 'pick', kind: (x as { kind: 'yes' }).kind, v: (x as { v: number }).v, pace }), on(4)); expect(lineOf((await show(k, { now: on(7) }, l))!)).toBe('1.4-Q5/0');
});
it('没有别的说法的：连着没听懂，先慢放再放平常的；一组里不再回来；1、7、21、60 天', async () => {
  const c = (await getUnit('1.1')).clips.find((x) => x.id === '1.1-03')!, i = c.lines.findIndex((y) => isPhrase(y.ja) && !y.isMe), plain = '2.1-08', key = lineKey(plain, 2), line = (await getUnit('2.1')).clips.find((x) => x.id === plain)!.lines[2]; expect(i).toBeGreaterThanOrEqual(0); expect(isPlain(lost(emptyLearn(), plain, 2, NOW, line), key)).toBe(true);
  let l = lost(emptyLearn(), plain, 2, NOW, line); expect(await show(key, { now: on(1) }, l)).not.toHaveProperty('slow'); const miss = await go(l, on(1), () => false); expect(miss.cards.filter((y) => y.key === key)).toHaveLength(1); expect(await show(key, { now: on(4) }, miss.l)).toHaveProperty('slow', true);
  const days: number[] = []; for (const d of [1, 8, 29, 89]) { l = answer(l, key, { ok: true, how: 'self', kind: 'hear', pace, ja: line.ja }, on(d)); days.push(l.cards[key].due - dayNo(on(d))); } expect(days).toEqual([7, 21, 60, 60]);
  // 店里的套话：陪一次，过了就到六十天
  const p = lineKey(c.id, i); l = lost(emptyLearn(), c.id, i, NOW, c.lines[i]); expect(l.cards[p].due).toBe(dayNo(on(1))); l = answer(l, p, { ok: true, how: 'self', kind: 'hear', pace }, on(1)); expect(l.cards[p].due).toBe(dayNo(on(61)));
});
it('收藏的、换不出样子的，一组里最多两张；「再来一组」不拿它们凑数；只剩它们的时候，点了也得有', async () => {
  let l = emptyLearn(); for (const id of ['1.1', '2.1', '4.2', '5.2']) for (const c of (await getUnit(id)).clips.slice(0, 6)) c.lines.forEach((y, i) => { if (!y.isMe && isPlain(lost(emptyLearn(), c.id, i, NOW, y), lineKey(c.id, i))) l = addNote(l, lineNote(c.id, i, y), NOW); });
  const many = Object.keys(l.cards).length, g = groupOf(l, on(1)); expect(many).toBeGreaterThan(6); expect(g.filter((k) => isPlain(l, k))).toHaveLength(2); for (const k of g) if (k[0] !== 'c') l = answer(l, k, { ok: true, how: 'self', kind: 'hear', pace }, on(1));
  l = { ...l, cards: Object.fromEntries(g.filter((k) => k[0] !== 'c').map((k) => [k, l.cards[k]])) }; expect(groupOf(l, on(1), true).length).toBeGreaterThan(0); l = answer(l, askKey('1.2-Q1'), { ok: true, how: 'pick', kind: 'intent', v: 0, pace }, NOW); expect(groupOf(l, on(1), true).filter((k) => k[0] !== 'c')).toEqual([askKey('1.2-Q1')]);
});
it('没懂过的一句，只有两个去处：答对了同一问的别的说法，它还在本子里；它自己过了、这一问开了花、换着说法两天没再错，离开本子的同时就在「会了的」里', async () => {
  const k = askKey('1.1-Q1'), pick = (v: number, ok: boolean, kind: 'intent' | 'yes' = 'yes') => ({ ok, how: 'pick' as const, kind, v, pace }), rows = (l: Learn) => itemsIn(l).map((x) => x.line), won = (l: Learn) => wonIn(l).map((x) => [x.at, x.how, x.day - dayNo(NOW)]);
  const l = answer(lost(emptyLearn(), '1.1-03', 0, NOW), k, pick(5, true), NOW); expect([rows(l), won(l)]).toEqual([['1.1-03/0'], []]); expect(itemsIn(l)[0]).toMatchObject({ missed: 'ear' }); expect(itemsIn(l)[0].mended).toBeUndefined();
  // 第二天又答对了别的说法，还在；它自己听懂了，拿走，进「会了的」
  const next = answer(l, k, pick(6, true), on(1)); expect([rows(next), won(next)]).toEqual([['1.1-03/0'], []]); const own = answer(next, k, { ok: true, how: 'self', kind: 'hear', at: '1.1-03/0', pace }, on(4)); expect([rows(own), won(own)]).toEqual([[], [['1.1-03/0', 'ear', 4]]]);
  // 别处拿走的也一样：两天没再错；开了花
  const two = answer(next, k, pick(4, true), on(4)); expect([rows(two), won(two)]).toEqual([[], [['1.1-03/0', 'ear', 4]]]); const bloomed = { ...next, blooms: { '1.1-Q1': dayNo(on(3)) } }; expect([rows(bloomed), won(bloomed)]).toEqual([[], [['1.1-03/0', 'ear', 3]]]);
  // 当天就是这一句又对了：还在本子里，小签换掉；没答对的，后来写「答对了」
  const same = answer(lost(emptyLearn(), '1.1-03', 0, NOW), k, { ok: true, how: 'self', kind: 'hear', at: '1.1-03/0', pace }, NOW); expect(itemsIn(same)[0]).toMatchObject({ line: '1.1-03/0', mended: true }); const wrong = answer(answer(emptyLearn(), k, pick(4, false), NOW), k, pick(4, true), on(1)); expect(won(wrong)).toEqual([['1.1-Q1/4', 'wrong', 1]]);
  // 练得再多，早先没懂的那句也不会因为记录太长丢了
  let many = lost(emptyLearn(), '1.1-03', 0, NOW); for (let i = 0; i < 90; i++) many = answer(many, k, pick(4 + (i % 3), i % 2 === 0), on(1 + Math.floor(i / 3))); expect(many.cards[k].tried.length).toBeLessThan(50); expect(rows(many)).toContain('1.1-03/0');
  // 自己点「不再复习」的，不摆了
  expect(rows(mute(l, k, NOW))).toEqual([]);
});
/** 试用里真的走过的两回（隔天、复习两遍）。tags：这会儿本子里各是什么小签 */
const heardAll = async () => { const c = (await getUnit('1.1')).clips.find((x) => x.id === '1.1-01')!; return { ...[0, 2, 4].reduce((l, i) => lost(l, '1.1-01', i, NOW, c.lines[i]), emptyLearn()), clips: { '1.1-01': { heard: 1, at: NOW } } }; };
const tags = (l: Learn, now: number) => itemsIn(l, now).map((x) => [x.line, x.missed, !!x.mended]).sort();
it('隔天：昨天按过「没听懂」的三句，今天在复习里都过了，回到本子，三句还在，小签都是「听懂了」；明天才拿走', async () => {
  const l = await heardAll(), three = ['1.1-01/0', '1.1-01/2', '1.1-01/4']; expect(tags(l, on(1))).toEqual(three.map((x) => [x, 'ear', false]));
  const { l: after, cards } = await go(l, on(1), () => true); expect(cards.filter((c) => c.x.how === 'pick').map((c) => lineOf(c.x)).sort()).toEqual(three); expect(tags(after, on(1))).toEqual(three.map((x) => [x, 'ear', true])); expect(tags(after, on(2))).toEqual([]); expect(wonIn(after).map((x) => x.at).sort()).toEqual(three);
  expect(todayOf(after, on(1))).toMatchObject({ state: 'done' });
});
it('复习两遍：当天复习还是没听懂，「再来一组」先换个说法，再来一组就轮回那一句；那一句对了，小签才换', async () => {
  const start = { ...await heardAll() }, { ['q:1.1-Q5']: _, ...cards } = start.cards, l = { ...start, cards }; const own = ['1.1-01/0', '1.1-01/2'];
  const one = await go(l, NOW, () => false, true); expect(one.cards.flatMap((c) => lineOf(c.x) ?? []).sort()).toEqual(own); expect(tags(one.l, NOW)).toEqual(own.map((x) => [x, 'ear', false]));
  // 考的是别的说法、别处的价：那一句没再考过，不说他听懂了
  const two = await go(one.l, NOW, () => true, true); for (const c of two.cards) expect(own).not.toContain(lineOf(c.x)); expect(tags(two.l, NOW)).toEqual(own.map((x) => [x, 'ear', false]));
  const three = await go(two.l, NOW, () => true, true); expect(three.cards.flatMap((c) => lineOf(c.x) ?? []).sort()).toEqual(own); expect(tags(three.l, NOW)).toEqual(own.map((x) => [x, 'ear', true]));
  // 哪天再来，不因为当天补对了就往后推
  for (const k of Object.keys(cards)) expect(three.l.cards[k].due).toBe(dayNo(on(1)));
});
it('说的一组里最多一半；别的不够了，才拿说的补满', async () => {
  let l = emptyLearn(); for (const u of ['1.1', '2.1', '3.1', '4.3', '5.2', '9.1']) { const c = (await getUnit(u)).clips.slice(0, 3); for (const x of c) for (const [i, y] of x.lines.entries()) if (y.isMe && !isEasy(y.ja)) l = answer(l, turnKey(x.id, i), { ok: false, how: 'pick', kind: 'say', ja: y.ja, pace }, NOW); }
  const says = (x: Learn) => groupOf(x, on(2)).filter((k) => howOf(x, k) === 'say').length, many = says(l); expect(many).toBeGreaterThan(4);
  for (const u of ['1.2', '2.2', '3.2', '4.2', '5.3', '6.1']) l = lost(l, ...await (async () => { const c = (await getUnit(u)).clips.find((x) => x.lines.some((y) => !y.isMe && typeof y.q === 'string'))!; return [c.id, c.lines.findIndex((y) => !y.isMe && typeof y.q === 'string')] as const; })(), on(1));
  // 昨天按了「没听懂」的六句先占一半，说的拿剩下的三个，最后一段接话
  expect([groupOf(l, on(2)).length, says(l)]).toEqual([8, 3]);
});
it('词按了「不认识」，后来听懂了、认识了，小签和首页都照最后一回', async () => {
  const c = (await getUnit('1.1')).clips[0], key = 'n:w:袋', word = (ok: boolean) => ({ ok, how: 'self' as const, kind: 'word' as const, pace }), hear = { ok: true, how: 'self' as const, kind: 'hear' as const, pace }, tag = (l: Learn) => { const x = itemsIn(l).find((y) => y.key === key)!; return [x.missed, !!x.mended]; };
  const no = answer(addNote(emptyLearn(), wordNote(c.id, 0, c.lines[0], '袋', { read: 'ふくろ', zh: '袋子' } as never), NOW), key, word(false), on(1)); expect([tag(no), homeHint(no, on(2))]).toMatchObject([['word', false], { what: 'word' }]);
  for (const yes of [word(true), hear]) { const same = answer(no, key, yes, on(1)); expect([tag(same), homeHint(same, on(2))]).toMatchObject([['word', true], { what: 'did' }]); const later = answer(no, key, yes, on(2)); expect(tag(later)).toEqual([undefined, false]); expect(openOf(later, key)).toEqual([]); }
});
it('去看那段对话、回来接着，和「不再复习」撤销：刚才那一张还是刚才那一张', async () => {
  const l = [0, 1, 2].reduce((s, i) => lost(s, '1.1-0' + (i + 2), 2, NOW), emptyLearn()), run = begin(groupOf(l, on(1))), a = await deal(run, l, on(1), null), b = await deal(a.run, l, on(1), null); expect(jaOf(b.x!)).toBe(jaOf(a.x!)); expect(b.run.keys).toBe(a.run.keys);
});

it('「提前复习」头一张是他碰过的：今天没听懂的那句先；没有就他说过的、收藏的那句。答对了的一问要换成没听过的说法，不放头一张', async () => {
  const u = await getUnit('1.1'), ears = u.clips.flatMap((c) => c.lines.flatMap((y, i) => (!y.isMe && typeof y.q === 'string' ? [{ c, y, i, q: y.q }] : []))), one = (q: string) => ears.find((x) => x.q === q)!, met = async (l: Learn, now: number) => { const { x } = await deal(begin(groupOf(l, now, true)), l, now, null); return jaOf(x!); };
  // 听了三段，答对两问，有一句按了没听懂
  const right = ['1.1-Q1', '1.1-Q2', '1.1-Q3'].reduce((l, q) => { const { c, i } = one(q); return answer(l, askKey(q), { ok: true, how: 'pick', kind: 'intent', at: `${c.id}/${i}`, pace }, NOW); }, emptyLearn()), { c, i, y } = one('1.1-Q5'), l = lost(right, c.id, i, NOW, y);
  expect(todayOf(l, NOW).state).toBe('later'); expect(await met(l, NOW)).toBe(y.ja);
  // 都答对了，说过一句、收藏了一句
  const [{ key, ja }] = await sayings(['1.4', '2.1', '3.2']); expect(await met(answer(right, key, { ok: true, how: 'self', kind: 'say', ja, pace }, NOW), NOW)).toBe(ja);
  const k = one('1.1-Q4'); expect(await met(addNote(right, lineNote(k.c.id, k.i, k.y), NOW), NOW)).toBe(k.y.ja);
  // 连着错两回的要换说法：也不放头一张
  const no = { ok: false, how: 'pick' as const, kind: 'intent' as const, at: `${c.id}/${i}`, pace }, two = answer(answer(emptyLearn(), askKey('1.1-Q5'), no, NOW), askKey('1.1-Q5'), no, NOW); expect(await met(answer(answer(two, askKey('1.1-Q1'), { ...no, at: `${one('1.1-Q1').c.id}/${one('1.1-Q1').i}` }, NOW), askKey('1.1-Q2'), { ...no, ok: true }, NOW), NOW)).toBe(one('1.1-Q1').y.ja);
  // 真到了日子的那一组不动
  expect(groupOf(l, on(1))[0]).toBe('q:1.1-Q5');
});

it('长对话（1.L1、1.L51）里的句子跟短的一样：没听懂的进本子、第二天来考；收藏的、没说出来的也认得出是哪件事', async () => {
  const at = async (id: string, f: (l: Line, i: number) => boolean) => { const c = (await getClip(id))!, i = c.lines.findIndex(f); expect(i, id).toBeGreaterThanOrEqual(0); return { id, i, l: c.lines[i], unit: homeOf(id), scene: UNITS[homeOf(id)].scene }; }, plain = (l: Line) => !l.isMe && !l.q && !isPhrase(l.ja);
  for (const id of ['1.L1', '1.L51', '7.L53']) {
    const x = await at(id, plain), l = lost(emptyLearn(), id, x.i, NOW, x.l), k = lineKey(id, x.i); expect(Object.keys(l.cards)).toEqual([k]);
    expect(itemsIn(l, NOW).map((y) => [y.line, y.unit, y.scene, y.missed]), id).toEqual([[`${id}/${x.i}`, x.unit, x.scene, 'ear']]); expect(todayOf(l, NOW)).toMatchObject({ state: 'later', next: 1 }); expect(groupOf(l, on(1)), id).toContain(k); expect(homeHint(l, on(1))).toMatchObject({ what: 'ear' });
    const { cards, l: after } = await go(l, on(1), () => true); expect([jaOf(cards[0].x), cards[0].x.unit, cards[0].x.scene], id).toEqual([x.l.ja, x.unit, x.scene]); expect(itemsIn(after, on(2))).toEqual([]); expect(wonIn(after).map((w) => w.at)).toEqual([`${id}/${x.i}`]);
    // 收藏的一句、一个词：归到那件事，不归「手动添加」
    const w = x.l.w!.at(-1)!, kept = addNote(addNote(emptyLearn(), lineNote(id, x.i, x.l), NOW), wordNote(id, x.i, x.l, w[2], { read: null, zh: '' } as never), NOW); expect(itemsIn(kept, NOW).map((y) => [y.unit, y.scene]), id).toEqual([[x.unit, x.scene], [x.unit, x.scene]]);
    for (const n of Object.keys(kept.cards)) { const y = (await show(n, { now: on(1) }, kept))!; expect([y.unit, y.scene], n).toEqual([x.unit, x.scene]); }
    // 他说的一句
    const m = await at(id, (y) => y.isMe && !isEasy(y.ja)), said = answer(emptyLearn(), turnKey(id, m.i), { ok: false, how: 'self', kind: 'say', ja: m.l.ja, pace }, NOW); expect(itemsIn(said, NOW).map((y) => [y.unit, y.missed]), id).toEqual([[m.unit, 'say']]); expect((await go(said, on(1), () => true)).cards[0].x).toMatchObject({ how: 'say', unit: m.unit, scene: m.scene });
  }
  // 对得上某一问的：记在那一问上，写的还是长对话那件事
  const q = await at('1.L1', (l) => !l.isMe && typeof l.q === 'string'), l = lost(emptyLearn(), q.id, q.i, NOW, q.l), k = askKey(q.l.q as string); expect(groupOf(l, on(1))).toContain(k); expect(itemsIn(l, NOW).map((y) => [y.unit, y.scene])).toEqual([[q.unit, q.scene]]); const { cards } = await go(l, on(1), () => true); expect([jaOf(cards[0].x), cards[0].x.unit]).toEqual([q.l.ja, q.unit]);
  // 长对话撤了：当没有；整段收藏的照旧只写地方
  expect(groupOf(lost(emptyLearn(), '1.L99', 1, NOW), on(1))).toEqual([]); expect(itemsIn(toggleLater(emptyLearn(), '1.L51', NOW), NOW).map((y) => [y.unit, y.scene, y.tab])).toEqual([[null, 1, 'talk']]);
});
it('长对话里每一句都做得出卡：听懂过一回、再来的（报价钱的换别处的价）也一样', async () => {
  for (const h of LONGS) {
    expect([homeUnit(h.id), UNITS[homeUnit(h.id)!].scene], h.id).toEqual([homeOf(h.id), h.scene]); const c = (await getClip(h.id))!;
    for (const [i, y] of c.lines.entries()) {
      const l = y.isMe ? answer(emptyLearn(), turnKey(h.id, i), { ok: true, how: 'self', kind: 'say', ja: y.ja, pace }, NOW) : lost(emptyLearn(), h.id, i, NOW, y), k = Object.keys(l.cards)[0], again = answer(l, k, { ok: true, how: 'self', kind: y.isMe ? 'say' : 'hear', at: `${h.id}/${i}`, pace }, on(1));
      for (const [s, d] of [[l, 1], [again, 8]] as const) { const x = await show(k, { now: on(d) }, s); expect(x, `${h.id}/${i} ${d}`).not.toBeNull(); expect(UNITS[x!.unit!], `${h.id}/${i} ${d}`).toBeTruthy(); }
    }
  }
}, 120000);

/** 复习里放过的一句：第几天，考听的（听、选、词在的那句）、说的示范、对方先开口的那句 */
interface Play { d: number; ja: string; kind: 'ear' | 'say' | 'them' }
/** 随便哪三十天里，同一句最多出现几次 */
function most(plays: Play[], kinds: Play['kind'][]): { n: number; ja: string; days: number[] } {
  const by = new Map<string, number[]>(); for (const p of plays) if (kinds.includes(p.kind)) by.set(p.ja, [...by.get(p.ja) ?? [], p.d]);
  return [...by].map(([ja, ds]) => { const best = ds.map((d) => ds.filter((x) => x >= d && x < d + 30)).sort((a, b) => b.length - a.length)[0]; return { n: best.length, ja, days: best }; }).sort((a, b) => b.n - a.n)[0] ?? { n: 0, ja: '', days: [] };
}
const texts = new Map<string, string>(), textAt = async (at: string) => { if (!texts.has(at)) texts.set(at, bare((await voiceAt(at))?.p.ja ?? '')); return texts.get(at)!; };
/** 没懂过的每一句：不在本子里，就在「会了的」里。owed 是另外记的一本账，不看复习自己的记录 */
async function nothingLost(l: Learn, owed: Set<string>, when: string) {
  const here = new Set<string>(); for (const x of itemsIn(l)) here.add(x.line ? await textAt(x.line) : bare(l.book.find((n) => `n:${n.id}` === x.key)?.from.ja ?? '')); for (const x of wonIn(l)) here.add(await textAt(x.at));
  expect([...owed].filter((ja) => !here.has(ja)), when).toEqual([]);
}
it('说的卡带着三句日文：一句对，就是要他说的那句；能出声的，还是「说」的卡', async () => {
  const xs = await sayings(['1.1', '1.4', '2.1', '3.2', '5.2']); expect(xs.length).toBeGreaterThan(2);
  for (const { key, ja } of xs) { const x = await show(key, {}, answer(emptyLearn(), key, { ok: false, how: 'self', kind: 'say', ja, pace }, NOW)); if (x?.how !== 'say') throw new Error(key); expect(x.opts).toHaveLength(3); expect(x.opts!.filter((o) => o.right).map((o) => o.text)).toEqual([ja]); expect(x.opts!.every((o) => o.ja && o.zh)).toBe(true); }
});
it('天天「不方便出声」，五天：选对的往后排，选错的明天来，不是天天同样几句；首页那行写的日子是真的', async () => {
  const xs = await sayings(['1.1', '1.2', '1.3', '1.4', '2.1', '2.2', '3.1', '3.2', '4.3', '5.2']), bad = xs[0].key, had = (x: { key: string }) => (x.key === bad ? -2 : 0); let l = xs.reduce((s, x) => answer(s, x.key, { ok: x.key === bad, how: 'self', kind: 'say', ja: x.ja, pace }, on(had(x))), emptyLearn());
  /** 另外记一本账：哪张卡哪天练过、过了一眼 */
  const last = new Map(xs.map((x) => [x.key, had(x)])), came = new Map<string, number[]>(), when = (gone: number) => (gone <= 2 ? gone : gone <= 7 ? 'days' : 'long');
  for (let d = 1; d <= 5; d++) {
    const now = on(d), hint = homeHint(l, now), want = todayKeys(l, now); if (hint?.to === 'review' && hint.what === 'did') expect(want.flatMap((k) => (last.has(k) ? [when(d - last.get(k)!)] : [])), `第 ${d} 天`).toContain(hint.when);
    // 头一天选错的，第二天就来：写「昨天练过的」，不写前几天，也不写没说出来
    if (d === 2) { expect(want).toContain(bad); expect(want.filter((k) => k !== bad && last.has(k))).toEqual([]); expect(hint).toEqual({ to: 'review', what: 'did', when: 1 }); }
    const { l: after, run, saw } = await hushed(l, now, (x) => !(x.key === bad && d < 2)); for (const x of run.done) { last.set(x.key, d); if (!came.get(x.key)?.includes(d)) came.set(x.key, [...came.get(x.key) ?? [], d]); } for (const k of saw) last.set(k, d);
    for (const { key } of xs) if (run.done.some((x) => x.key === key)) { const ok = run.done.find((x) => x.key === key)!.ok; const gone = after.cards[key].due - dayNo(now); if (ok) expect(gone, `第 ${d} 天 ${key}`).toBeGreaterThan(1); else expect(gone).toBe(1); }
    expect(ending(run).weak.say, `第 ${d} 天`).toEqual([]); expect(ending(run).better.say).toEqual([]); expect(ending(run).all?.say ?? false).toBe(false); if (d === 1) expect(ending(run).wrong?.map((x) => x.key)).toEqual([bad]);
    expect(todayOf(after, now).state).not.toBe('due'); l = after;
  }
  // 五天里，选对的只来了一两回，不是天天
  for (const { key } of xs) expect(came.get(key)!.length, key).toBeLessThanOrEqual(key === bad ? 3 : 2); expect(came.get(bad)!.slice(0, 2)).toEqual([1, 2]);
});
it('选对不等于说得出口：没说出来的那句，选对多少天都还是「没说出来」，自己说出来了才拿走；不开花；「换你说」照样认选对过', async () => {
  const [{ key, ja }] = await sayings(['1.4']), say = (l: Learn, ok: boolean, how: 'pick' | 'self', d: number) => answer(l, key, { ok, how, kind: 'say', ja, pace }, on(d)), tag = (l: Learn, d: number) => itemsIn(l, on(d)).map((x) => [x.missed, !!x.mended]);
  let l = say(emptyLearn(), false, 'self', 0); l = say(l, true, 'pick', 0); expect(tag(l, 0)).toEqual([['say', false]]); for (const d of [1, 4, 11, 32]) { l = say(l, true, 'pick', d); expect(tag(l, d), String(d)).toEqual([['say', false]]); } expect(wonIn(l)).toEqual([]); expect((await show(key, { now: on(92) }, l))!.how).toBe('say');
  expect(tag(say(l, false, 'pick', 33), 33)).toEqual([['say', false]]); const own = say(l, true, 'self', 92); expect(tag(own, 92)).toEqual([['say', true]]); expect(tag(own, 93)).toEqual([]);
  // 只是选错过的，选对了就算
  const w = say(emptyLearn(), false, 'pick', 0); expect(tag(w, 0)).toEqual([['wrong', false]]); expect(tag(say(w, true, 'pick', 1), 1)).toEqual([['wrong', true]]);
  const q = askKey('1.1-Q1'); expect([1, 4, 11, 32].reduce((s, d) => answer(s, q, { ok: true, how: 'pick', kind: 'say', v: 1, pace }, on(d)), emptyLearn()).blooms).toEqual({});
  const k = turnKey('1.1-01', 1); expect(knowsLine(answer(emptyLearn(), k, { ok: true, how: 'pick', kind: 'say', ja: '大丈夫です。', pace }, NOW), '1.1-01', 1, on(1))).toBe(true);
});
it('不方便出声、又凑不齐三句的，过了一眼：日子不动，今天这一组里算一张，首页写的是过了一眼的那天', async () => {
  let plain: { key: string; ja: string } | null = null; for (const u of ['1.1', '1.4', '2.1', '3.2']) for (const [i, p] of (await getUnit(u)).say.entries()) { const key = lineKey(`${u}-say`, i), x = plain || isEasy(p.ja) ? null : await show(key, {}, answer(emptyLearn(), key, { ok: true, how: 'self', kind: 'say', ja: p.ja, pace }, NOW)); if (x?.how === 'say' && !x.opts) plain = { key, ja: p.ja }; }
  const l = answer(emptyLearn(), plain!.key, { ok: true, how: 'self', kind: 'say', ja: plain!.ja, pace }, NOW), d = 3; expect(todayKeys(l, on(d))).toContain(plain!.key); const { l: after, saw } = await hushed(l, on(d), () => true); expect(saw).toContain(plain!.key); expect(after.cards[plain!.key].due).toBe(l.cards[plain!.key].due);
  expect(todayOf(after, on(d))).toMatchObject({ state: 'done', next: 1 }); expect(homeHint(after, on(d + 1))).toEqual({ to: 'review', what: 'did', when: 1 });
});
/** 一个人用两个月：每天听、收藏、练，再做一组复习。seed 决定他哪句没听懂、哪句没说出来 */
async function live(units: string[], days: number, seed: number, skill: number, turns = false) {
  let l = emptyLearn(), n = seed; const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, talks = new Map<string, number>(), numbers = new Map<string, number>(), firsts: string[] = [], plays: Play[] = [], owed = new Set<string>();
  let m = seed; const luck = () => { m = (m * 48271) % 2147483647; return m / 2147483647; }, says = { say: 0, all: 0 };
  const missed = async (ja: string, when: string) => { owed.add(bare(ja)); await nothingLost(l, owed, when); };
  for (let d = 0; d < days; d++) {
    const now = on(d); vi.setSystemTime(now); const today = dayNo(now), want = groupOf(l, now), start = l;
    const { cards, run, l: after } = await go(l, now, () => rnd() < skill, false, async (y, c) => { if (!c.ok && c.x.how !== 'talk' && c.x.how !== 'word' && c.x.said) owed.add(bare(c.x.said.ja)); await nothingLost(y, owed, `第 ${d} 天复习 ${c.key}`); }); l = after;
    expect(doubles(cards.filter((c) => !c.back)), `第 ${d} 天`).toEqual([]);
    for (const c of cards) if (!c.back) { says.all++; if (c.x.how === 'say') says.say++; }
    // 头一张：最近没过的那一句本身
    const due = cards.filter((c) => !c.back && want.includes(c.key) && openOf(start, c.key).length); if (due.length) { expect(openOf(start, cards[0].key).length, `第 ${d} 天 ${cards[0].key}`).toBeGreaterThan(0); firsts.push(cards[0].key); }
    for (const c of cards) {
      const { x } = c; if (c.key[0] === 'c') { expect(d - (talks.get(c.key) ?? -99), c.key).toBeGreaterThanOrEqual(7); talks.set(c.key, d); continue; }
      if (c.key[0] === 'm' && /(-say|\/r)\//.test(c.key)) { expect(isEasy(jaOf(x)) && !openOf(start, c.key).length, jaOf(x)).toBe(false); expect(jaOf(x)).toBe((await voiceAt(c.key.slice(2)))!.p.ja); }
      if (x.how === 'pick' && x.kind === 'number' && x.ask) { const id = `${x.ask}/${x.v}`; if (!c.back && !openOf(start, c.key).some((o) => o.line === id)) expect(d - (numbers.get(id) ?? -99), id).toBeGreaterThanOrEqual(21); if (!c.ok) numbers.delete(id); else if (!c.back) numbers.set(id, d); }
    }
    for (const { x } of cards) if (x.how === 'say') { plays.push({ d, ja: bare(x.said.ja), kind: 'say' }); if (x.them) plays.push({ d, ja: bare(x.them.ja), kind: 'them' }); } else if (x.how !== 'talk' && x.said) plays.push({ d, ja: bare(x.said.ja), kind: 'ear' });
    // 好消息：真的在以前哪天没过过这一句
    for (const w of Object.values(ending(run, Object.keys(l.blooms)).better).flat()) expect(toldOf(start, w.key).some((t) => !t.ok && t.day < today && (t.lane === 'word' ? t.at === w.key : t.lane === laneOf(w.x)) && (t.lane === 'word' || t.at === topicOf(start, w.key) || t.line === (lineOf(w.x) ?? t.line))), `${d} ${w.key}`).toBe(true);
    // 白天听两段，收一句、收一个词；晚上练一件事的听、说
    const u = await getUnit(units[d % units.length]); for (let i = 0; i < 2; i++) { const c = u.clips[(d * 2 + i) % u.clips.length]; for (const [k, y] of c.lines.entries()) if (!y.isMe && rnd() > skill + 0.05) { l = lost(l, c.id, k, now, y); await missed(y.ja, `第 ${d} 天听 ${c.id}/${k}`); } if (i) { const k = Math.floor(rnd() * c.lines.length); l = addNote(l, lineNote(c.id, k, c.lines[k]), now); }
      // 听完换他说，三句里选
      if (turns) for (const [k, y] of c.lines.entries()) if (y.isMe && !isEasy(y.ja)) { const ok = luck() < skill; l = answer(l, turnKey(c.id, k), { ok, how: 'pick', kind: 'say', ja: y.ja, pace }, now); if (!ok) await missed(y.ja, `第 ${d} 天换你说 ${c.id}/${k}`); } }
    if (d % 2 === 0) for (const [i, p] of groupFor(l, u, `${seed}${d}`, null).entries()) { if (optionsFor(u, p.ask, p.v, p.kind, `${d}${i}`, [])) { const ok = rnd() < skill; l = answer(l, askKey(p.ask), { ok, how: 'pick', kind: p.kind, v: p.v, pace }, now); if (!ok) await missed(u.asks.find((a) => a.id === p.ask)!.variants[p.v].ja, `第 ${d} 天练 ${p.ask}/${p.v}`); } }
    if (d % 3 === 0) for (const x of speaksFor(l, u, `${seed}${d}`, true)) { const ok = rnd() < skill; l = answer(l, x.key, { ok, how: 'self', kind: 'say', ja: x.p.ja, pace }, now); if (!ok) await missed(x.p.ja, `第 ${d} 天说 ${x.key}`); }
    // 关了再打开
    l = fixLearn(JSON.parse(JSON.stringify(l))); await nothingLost(l, owed, `第 ${d} 天存了再读`);
    // 练一练里考过的数字也算
    for (const [k, c] of Object.entries(l.cards)) if (k[0] === 'q') for (const t of c.tried) if (t.day === today && t.kind === 'number') { const id = `${k.slice(2)}/${t.v}`; if (triesOf(l, k, k.slice(2)).some((y) => y.day === today && !y.ok && y.v === t.v)) numbers.delete(id); else numbers.set(id, d); }
  }
  vi.useRealTimers(); return { l, firsts, plays, says };
}
for (const [name, units, seed, skill] of [['便利店、餐厅来回跑，错得不多', ['1.1', '1.2', '2.1', '2.6'], 11, 0.85], ['看病、约人、车站，常常听不懂', ['5.2', '3.6', '4.3', '5.3'], 77, 0.6], ['到处都去', Object.keys(UNITS).filter((u) => UNITS[u].asks > 1).slice(0, 20), 5, 0.75]] as const)
  it(`用两个月：${name}；同一段录音，随便哪三十天里最多来五次`, async () => { const { firsts, plays } = await live([...units], 45, seed, skill); expect(firsts.length).toBeGreaterThan(10); for (const k of ['ear', 'say'] as const) { const m = most(plays, [k]); expect(m.n, `${k} ${m.ja} ${m.days}`).toBeLessThanOrEqual(5); } }, 120000);
for (const [name, units, seed, skill] of [['看病、约人、车站', ['5.2', '3.6', '4.3', '5.3'], 77, 0.6], ['便利店、餐厅', ['1.1', '1.2', '2.1', '2.6'], 11, 0.85]] as const)
  it(`天天都「换你说」：${name}；说的不把一组占满，同一句也不来太多次`, async () => { const { plays, says } = await live([...units], 45, seed, skill, true); expect(says.say / says.all).toBeLessThanOrEqual(0.5); expect(most(plays, ['say']).n).toBeLessThanOrEqual(5); }, 120000);
it('每一张都做得出来，或者明明白白没有', async () => { expect(await show('q:1.1-Q1', { heard: [] }, emptyLearn())).not.toBeNull(); });
