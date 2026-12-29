import { expect, it } from 'vitest';
import { common, progress as words, sentences } from '../copy';
import { dayNo } from '../engine/day';
import { BUILD, build, type Today } from '../progress';
import { answer, lost } from '../review';
import { emptyLearn } from '../store/shape';
import { summary } from '../time';
import { TOWNS } from '../world/atlas';
import { columnsOf, evenOf, KINDS, lotOf, oldIn, rowsOf, saidOn } from './MeKit';

const NOW = new Date(2026, 11, 24, 12).getTime(), D = dayNo(NOW), { names } = common;
const week = (days: Record<number, number>) => summary({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([d, quiz]) => [d, { a: { quiz } }])) }, NOW).week;
const did = (fresh = 0, again = 0, knew = 0) => ({ fresh, again, knew });
const today = (x: Partial<Today> = {}): Today => ({ clips: [], words: did(), lines: did(), topics: [], none: false, ...x });
const TIME = { hear: 0, say: 0, quiz: 0, all: 0 }, nameOf = { clip: (id: string) => ({ a: '结账', b: '结账', c: '问路', d: '点菜', e: '买票' })[id], unit: (id: string) => ({ '1.1': '结账', '4.2': '坐电车' })[id], topic: (id: string) => ({ weather: '天气' })[id] };

it('七根柱子：跟这周最多的一天比；都不到十分钟的，跟十分钟比；没练的没有数，不满一分钟写 <1', () => {
  const a = columnsOf(week({ [D - 3]: 1200, [D - 1]: 30, [D]: 2400 }), D);
  expect(a.map((c) => c.on)).toEqual(['20', '', '<1', '40', '', '', '']); expect(a.map((c) => c.at)).toEqual(['past', 'past', 'past', 'today', 'later', 'later', 'later']); expect([a[0].tall, a[3].tall]).toEqual([0.5, 1]);
  expect(columnsOf(week({ [D]: 60 }), D)[3].tall).toBe(0.1);
});
it('配哪栋：平常是下一栋，走了几成从上一栋算；今天刚盖好的先给他看；都盖好了，没有下一栋', () => {
  expect(lotOf(build(0))).toMatchObject({ house: { id: 'tram' }, town: { id: 'snow' }, up: false, fresh: null, next: { secs: 1800, done: 0 } });
  expect(lotOf(build(45 * 60))).toMatchObject({ house: { id: 'hotel' }, up: false, next: { secs: 900, done: 0.5 } });
  expect(lotOf(build(45 * 60, 45 * 60))).toMatchObject({ house: { id: 'tram' }, up: true, fresh: 'tram', next: { secs: 900 } });
  expect(lotOf(build(BUILD[4] * 60))).toMatchObject({ house: { id: 'onsen' }, town: { id: 'fuji' }, up: false });
  expect(lotOf(build(99 * 3600))).toMatchObject({ house: { id: TOWNS[1].spots.at(-1)!.id }, up: true, fresh: null, next: null });
});
it('今天练了什么：是 0 的不出；对话写是哪几件事，不重样，最多三件；话题的名字没读到，先不写那一行', () => {
  expect(rowsOf(today({ words: did(10, 3), lines: did(0, 2), clips: ['a', 'b', 'c', 'd', 'e'], topics: ['weather'] }), [], TIME, nameOf)).toEqual([
    { k: 'words', name: names.vocab, did: words.today.words(10, 3) }, { k: 'lines', name: names.sentences, did: words.today.lines(0, 2) },
    { k: 'clips', name: words.things.name, did: words.today.clips(5), sub: '结账、问路、点菜' }, { k: 'topics', name: names.topic, did: '天气' },
  ]);
  expect(rowsOf(today({ topics: ['新的'], words: did(1) }), [], TIME, nameOf).map((r) => r.k)).toEqual(['words']);
});
it('只记了时间的（和文桑聊、练一练）、只点了认识的：写练了多久，不空着', () => {
  expect(rowsOf(today(), [], { ...TIME, say: 240, all: 240 }, nameOf)).toEqual([{ k: 'say', name: names.speak, did: words.spent(240) }]);
  expect(rowsOf(today({ words: did(0, 0, 5) }), [], { ...TIME, quiz: 90, all: 90 }, nameOf).map((r) => r.k)).toEqual(['quiz']);
});

const spent = (hear: number, say: number, quiz: number) => summary({ me: 'a', days: { [D]: { a: { hear, say, quiz } } } }, NOW).today, wrote = (...x: [number, number, number]) => { const e = evenOf(spent(...x)); return KINDS.map((k) => words.spent(e[k])); };
it('三样加起来等于上面那个数：少的几分钟，从零头最大的补起；没练的写 0，练过没补到的写不到 1 分钟', () => {
  // 试用里头一天真的那三个数：合计 9 分钟，以前写的是 不到 1、不到 1、7
  expect(words.time.today(spent(46.623, 32.735, 465.451).all)).toBe('9 分钟'); expect(wrote(46.623, 32.735, 465.451)).toEqual(['1 分钟', '不到 1 分钟', '8 分钟']);
  expect(wrote(0, 119, 61)).toEqual(['0 分钟', '2 分钟', '1 分钟']); expect(wrote(540, 240, 300)).toEqual(['9 分钟', '4 分钟', '5 分钟']); expect(wrote(3590, 50, 0)).toEqual(['1 小时', '不到 1 分钟', '0 分钟']);
  // 总数也不到一分钟：谁都不补
  expect(wrote(20, 0, 30)).toEqual(['不到 1 分钟', '0 分钟', '不到 1 分钟']); expect(wrote(0, 0, 0)).toEqual(['0 分钟', '0 分钟', '0 分钟']);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const s = spent(...[0, 0, 0].map(() => (rnd() < 0.2 ? 0 : Math.round(rnd() ** 3 * 9e6) / 1000)) as [number, number, number]), e = evenOf(s), min = (x: number) => Math.floor(x / 60);
    expect(KINDS.reduce((n, k) => n + min(e[k]), 0), JSON.stringify(s)).toBe(min(s.all)); for (const k of KINDS) { expect(e[k] === 0).toBe(s[k] === 0); expect([0, 1]).toContain(min(e[k]) - min(s[k])); }
  }
});
it('今天开口说过几句：说出来没有都算，一句几遍算一句；昨天的、三个里选的、只是没听懂的不算', () => {
  const say = { how: 'self' as const, kind: 'say' as const, pace: 'normal' as const }; let l = emptyLearn(); expect(saidOn(l, D)).toEqual([]);
  l = answer(l, 'm:4.2-10/4', { ...say, ok: false }, NOW); l = answer(l, 'm:4.2-10/4', { ...say, ok: true }, NOW); l = answer(l, 'm:1.1-Q1/r/2', { ...say, ok: true }, NOW); l = answer(l, 'm:1.4-say/0', { ...say, ok: true }, NOW - 86400000);
  l = answer(l, 'm:1.1-01/1', { ...say, how: 'pick', ok: true }, NOW); l = lost(l, '2.1-01', 0, NOW); expect(saidOn(l, D)).toEqual(['4.2-10/4', '1.1-Q1/r/2']); expect(saidOn(l, D - 1)).toEqual(['1.4-say/0']);
});
it('口语有一行：几个、哪几件事；没记下哪一句的（文桑、跟读、聊到一半的话题），写练了多久；话题聊完了的不重写', () => {
  const time = { hear: 46.6, say: 32.7, quiz: 465.5, all: 544.8 }, some = today({ words: did(10) });
  expect(rowsOf(some, ['4.2-10/4', '1.1-Q1/r/2', '4.2-06/2'], time, nameOf).slice(1)).toEqual([{ k: 'say', name: names.speak, did: sentences.daily.each(3), sub: '坐电车、结账' }]);
  expect(rowsOf(some, [], time, nameOf).slice(1)).toEqual([{ k: 'say', name: names.speak, did: words.spent(32.7) }]);
  expect(rowsOf({ ...some, topics: ['weather'] }, [], time, nameOf).map((r) => r.k)).toEqual(['words', 'topics']); expect(rowsOf(some, [], { ...time, say: 0 }, nameOf).map((r) => r.k)).toEqual(['words']);
  // 一行记录都没有，三样都写多久：跟最上面写的一样
  expect(rowsOf(today(), [], time, nameOf).map((r) => r.did)).toEqual(['1 分钟', '不到 1 分钟', '8 分钟']);
});
it('以前只记了听对话的那一句：有老时间的才说，从新的头一天起说七天；新的早超过了，当天也还在', () => {
  const old = { [D - 1]: { 'a-old': { hear: 65 } } }, on = (days: Parameters<typeof oldIn>[0]['days'], d = D) => oldIn({ days }, d);
  expect(on(old)).toBe(true); expect(on(old, D + 90)).toBe(true); expect(on({ ...old, [D]: { a: { quiz: 640 } } })).toBe(true);
  expect(on({ ...old, [D - 6]: { a: { quiz: 9 } } })).toBe(true); expect(on({ ...old, [D - 7]: { b: { quiz: 9 } }, [D]: { a: { say: 9 } } })).toBe(false);
  // 同一天上午是老的、下午是新的
  expect(on({ [D]: { 'a-old': { hear: 65 }, a: { quiz: 9 } } })).toBe(true); expect(on({})).toBe(false); expect(on({ [D]: { a: { hear: 600 } } })).toBe(false);
});
