/** 难度算得对不对：跟先标好的那六十段比（怎么标的写在 grade/ruler.json 的说明里）；表是不是最新的 */
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
// @ts-expect-error 没有类型的脚本
import * as tool from './build-grade.mjs';
import ruler from './grade/ruler.json';

let G: any; beforeAll(() => { G = tool.gradeAll(); }, 60000);
const say = (xs: unknown[][]) => xs.map(([id, a, b]) => `${id} 标 ${a} 算 ${b}`).join('、');

it('标尺：六十段，每档十来段，跨十个以上的地方，一段说得出一个为什么', () => {
  const xs = Object.entries(ruler.ruler); expect(xs.length).toBe(60);
  for (const s of [1, 2, 3, 4, 5]) expect(xs.filter(([, x]) => x.step === s).length).toBeGreaterThanOrEqual(10);
  expect(new Set(xs.map(([id]) => id.split('.')[0])).size).toBeGreaterThan(10); expect(xs.filter(([, x]) => !x.why)).toEqual([]);
});
it('算的跟标的：差两档以上的一段都没有，差一档的不超过四分之一。改公式改到这条过，别去改标尺', () => {
  const r = tool.against(G.clips, ruler.ruler); expect(say(r.more)).toBe(''); expect(r.one.length, say(r.one)).toBeLessThanOrEqual(15);
});
it('另外标的四十四段：差两档的不超过一段，差一档的不超过四成', () => {
  const r = tool.against(G.clips, ruler.spare); expect(r.more.length, say(r.more)).toBeLessThanOrEqual(1); expect(r.one.length, say(r.one)).toBeLessThanOrEqual(17);
});
it('表是最新的：重算一遍一字不差。不对就跑 node tools/build-grade.mjs（台词、问法、词表改过以后都要跑）', () => {
  const now = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8'), S = tool.said(G);
  expect(S.bad).toEqual([]);
  expect(now('../src/grade/table.ts') === tool.tableOf(G), 'src/grade/table.ts').toBe(true);
  for (const f of ['eg', 'air', 'quiz']) expect(now(`./grade/${f}.json`) === tool.textOf(S[f]), `tools/grade/${f}.json`).toBe(true);
  expect(now('../src/grade/table.ts').length + now('./grade/eg.json').length).toBeLessThan(15 * 1024);
});
it('几拍、换个样子的词', () => {
  expect(tool.beats('きゃっしゅ')).toBe(3); expect(tool.beats('スーパー')).toBe(4); expect(tool.beats('ふくろ、')).toBe(3);
  const w = (ja: string, kana: string, ...xs: string[]) => tool.lineLoad({ ja, kana, w: xs.map((x) => [0, 1, x]) }, new Set(['使う', '名前', '受け取る']));
  expect(w('使えます', 'つかえます', '使える').words).toBe(0); expect(w('お名前', 'おなまえ', 'お名前').words).toBe(0); expect(w('受け取り', 'うけとり', '受け取り').words).toBe(0); expect(w('処方箋', 'しょほうせん', '処方箋').words).toBe(1); expect(w('3番です', 'さんばんです', '3番').nums).toBe(1);
  // 套话只算三成；刚说过一遍的也是
  expect(w('かしこまりました。', 'かしこまりました。').sum).toBeCloseTo(8 * 0.3); expect(w('渋谷、渋谷。', 'しぶや、しぶや。').sum).toBeCloseTo(3 + 0.9);
});
