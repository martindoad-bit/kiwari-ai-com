/**
 * 假想的人天天来：每天学 10 个、20 个新词，学满 2000 个为止，到日子的当天全复习完。看每天要复习几个、几分钟，多久掌握多少。
 * 看表：SIM=1 npx vitest run --reporter=verbose src/memory/sim
 * 三种问法轮着来，跟单词那边一样（vocab/ask.ts）。答对率是定死的，每一次都一样，学的那天也算；对了都当「会」，没有算想得慢的。学的那天一个词问三样，最差的一回算数（裁决 138），三样各答各的。答错的这一组里再来，直到对，所以几分钟是照「几个 ÷ 答对率」算的，一道 5 秒。
 */
import { expect, it } from 'vitest';
import type { MemBox } from '../store';
import { count, due, next, stateOf } from './index';

const START = 20800, ALL = 2000, SECS = 5;
/** 固定的随机数：每回跑都一样 */
const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 上一回问的下一种 */
const turn = (k?: string) => ['ear', 'zh', 'read'][(['ear', 'zh', 'read'].indexOf(k ?? '') + 1) % 3];
/** 那天复习几个、掌握着几个、掌握过几个（后来又答错的也算） */
interface Day { olds: number; now: number; ever: number }
function live(news: number, right: number, days: number, /** 学的那天问几样。1 就是裁决 138 以前：只认头一样 */ ways = 3, seed = 0): Day[] {
  const rand = dice(news * 1000 + right * 100 + seed), box: MemBox = { items: {}, set: { words: news, lines: 0 } }, ever = new Set<string>(), out: Day[] = []; let made = 0;
  for (let i = 0; i < days; i++) {
    const day = START + i, olds = due(box, 'w:', day), fresh = Array.from({ length: Math.min(news, ALL - made) }, () => `w:${made++}`);
    for (const id of [...olds, ...fresh, ...Array.from({ length: ways - 1 }, () => fresh).flat()]) { const was = box.items[id], m = next(was, rand() < right ? 3 : 1, day, turn(was?.tries.at(-1)?.k)); box.items[id] = m; if (stateOf(m) === 'mastered') ever.add(id); }
    out.push({ olds: olds.length, now: count(box, 'w:').mastered, ever: ever.size });
  }
  return out;
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** 第几天做到，没做到是 0 */
const when = (days: Day[], f: (d: Day) => boolean) => days.findIndex(f) + 1;
const mins = (n: number, right: number) => Number((((n / right) * SECS) / 60).toFixed(1));

it.runIf(process.env.SIM)('看表：前 200 天，和一直到第 600 天', () => {
  console.table([10, 20].flatMap((news) => [0.85, 0.9].map((right) => {
    const days = live(news, right, 600), olds = days.slice(0, 200).map((d) => d.olds), avg = mean(olds), top = Math.max(...olds), around = (d: number) => Math.round(mean(olds.slice(d - 10, d + 10)));
    return { 每天新的: news, 答对率: right, 平均几个: Math.round(avg), 几分钟: mins(avg, right), 最多几个: top, 最多几分钟: mins(top, right), 第30天: around(30), 第100天: around(100), 第190天: around(190), 第200天掌握: days[199].now, 掌握500: when(days, (d) => d.now >= 500), 掌握1800: when(days, (d) => d.now >= 1800), 同时最多掌握: Math.max(...days.map((d) => d.now)), 都掌握过一回: when(days, (d) => d.ever >= ALL) };
  })));
}, 120000);
/** 每天十个新词，头两周（第 2 到第 14 天，第 1 天没有旧的）平均每天复习几个。五十个人平均 */
const early = (right: number, ways: number) => mean(Array.from({ length: 50 }, (_, i) => mean(live(10, right, 14, ways, i * 7919).slice(1).map((d) => d.olds))));
it.runIf(process.env.SIM)('看表：裁决 138，头两周每天多复习几个', () => {
  console.table([0.8, 0.85, 0.9, 0.95].map((right) => { const [was, now] = [1, 3].map((ways) => early(right, ways)); return { 答对率: right, 以前: Number(was.toFixed(1)), 现在: Number(now.toFixed(1)), 多几个: Number((now - was).toFixed(1)) }; }));
  console.table([0.85, 0.9].map((right) => { const day = (ways: number) => Array.from({ length: 14 }, (_, d) => mean(Array.from({ length: 50 }, (_, i) => live(10, right, 14, ways, i * 7919)[d].olds)).toFixed(1)).join(' '); return { 答对率: right, 以前: day(1), 现在: day(3) }; }));
}, 60000);
it.runIf(process.env.SIM)('看表：裁决 139，每天十个新词，已掌握怎么涨', () => {
  const at = [30, 60, 90, 180];
  console.table([0.9, 0.85].flatMap((right) => {
    const all = Array.from({ length: 20 }, (_, i) => live(10, right, 180, 3, i * 7919)), n = (f: (x: Day[]) => number) => Math.round(mean(all.map(f)));
    return [{ 答对率: right, 看什么: '已掌握', ...Object.fromEntries(at.map((d) => [`第${d}天`, n((x) => x[d - 1].now)])), 头一个: `第 ${Math.min(...all.map((x) => when(x, (d) => d.now > 0)))} 到 ${Math.max(...all.map((x) => when(x, (d) => d.now > 0)))} 天` }, { 答对率: right, 看什么: '到那天为止的十天，每天复习几个', ...Object.fromEntries(at.map((d) => [`第${d}天`, n((x) => mean(x.slice(d - 10, d).map((y) => y.olds)))])), 头一个: `180 天平均 ${n((x) => mean(x.map((y) => y.olds)))}，最多 ${n((x) => Math.max(...x.map((y) => y.olds)))}` }];
  }));
}, 120000);
// 二十个新词、对八成五的，最多那天十四五分钟；裁决 138 以前不到十三分钟
it('每天要复习的做得完，两三个月掌握五百个', () => {
  const easy = live(10, 0.9, 200), hard = live(20, 0.85, 110), olds = (xs: Day[]) => xs.map((d) => d.olds);
  expect(mean(olds(easy))).toBeGreaterThan(30); expect(mean(olds(easy))).toBeLessThan(50); expect(mins(Math.max(...olds(easy)), 0.9)).toBeLessThan(8); expect(mins(Math.max(...olds(hard)), 0.85)).toBeLessThan(16);
  expect(when(easy, (d) => d.now >= 500)).toBeGreaterThan(60); expect(when(easy, (d) => d.now >= 500)).toBeLessThan(90); expect(when(hard, (d) => d.now >= 500)).toBeLessThan(60);
}, 30000);
