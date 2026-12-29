import { expect, it } from 'vitest';
import { common, progress as words } from '../copy';
import { dayNo } from '../engine/day';
import { BUILD, build, type Today } from '../progress';
import { summary } from '../time';
import { TOWNS } from '../world/atlas';
import { columnsOf, lotOf, rowsOf } from './MeKit';

const NOW = new Date(2026, 11, 24, 12).getTime(), D = dayNo(NOW), { names } = common;
const week = (days: Record<number, number>) => summary({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([d, quiz]) => [d, { a: { quiz } }])) }, NOW).week;
const did = (fresh = 0, again = 0, knew = 0) => ({ fresh, again, knew });
const today = (x: Partial<Today> = {}): Today => ({ clips: [], words: did(), lines: did(), topics: [], none: false, ...x });
const TIME = { hear: 0, say: 0, quiz: 0, all: 0 }, nameOf = { clip: (id: string) => ({ a: '结账', b: '结账', c: '问路', d: '点菜', e: '买票' })[id], topic: (id: string) => ({ weather: '天气' })[id] };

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
  expect(rowsOf(today({ words: did(10, 3), lines: did(0, 2), clips: ['a', 'b', 'c', 'd', 'e'], topics: ['weather'] }), TIME, nameOf)).toEqual([
    { k: 'words', name: names.vocab, did: words.today.words(10, 3) }, { k: 'lines', name: names.sentences, did: words.today.lines(0, 2) },
    { k: 'clips', name: words.things.name, did: words.today.clips(5), sub: '结账、问路、点菜' }, { k: 'topics', name: names.topic, did: '天气' },
  ]);
  expect(rowsOf(today({ topics: ['新的'], words: did(1) }), TIME, nameOf).map((r) => r.k)).toEqual(['words']);
});
it('只记了时间的（和文桑聊、练一练）、只点了认识的：写练了多久，不空着', () => {
  expect(rowsOf(today(), { ...TIME, say: 240, all: 240 }, nameOf)).toEqual([{ k: 'say', name: names.speak, did: words.spent(240) }]);
  expect(rowsOf(today({ words: did(0, 0, 5) }), { ...TIME, quiz: 90, all: 90 }, nameOf).map((r) => r.k)).toEqual(['quiz']);
});
