/** 口语几页要算的：没听懂记在哪，对方是谁，话题先摆哪个，词换进去对不对，连起来说给多少秒，停在半路的接不接得上 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Saying, Topic } from '../course';
import { STEPS } from '../grade';
import { resolve, rowsOf } from '../steps/reply';
import { beats } from '../steps/reply-steps';
import { TABLE } from '../steps/reply-table';
import type { Unit } from '../types';
import { plainOf } from '../ui/text';
import { V } from '../version';
import { fixHalf, roundLeft } from './SpeakHalf';
import { byPlace, clock, cutAt, dayOf, fromOf, lastTopic, LIKE, lookSecs, mineOf, nextTopic, putIn, secsOf, speakerOf, spoke, swapIn, wholeOf } from './SpeakKit';

const read = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T, TODAY = 20815;
const say = (ja: string, recording?: string): Saying => ({ ja, zh: ja, kana: ja, ...(recording ? { recording } : {}) });
const topics = read<Topic[]>('topics.json'), units = new Map<string, Unit>(), unit = (id: string) => { const u = units.get(id) ?? read<Unit>(`${id}.json`); units.set(id, u); return u; };

describe('听后回答', () => {
  it('没听懂记在哪：问法记那一问的第几种，对话里的记那一段的第几句', () => {
    expect(fromOf('1.1-Q1/3')).toEqual({ ask: '1.1-Q1', v: 3 }); expect(fromOf('5.3-07/2')).toEqual({ clip: '5.3-07', line: 2 });
  });
  it('对方是谁：对话里的照那一句；一种问法照场合，不止一个人的不写', () => {
    const l = (speaker: string, isMe = false) => ({ speaker, isMe }) as Unit['clips'][number]['lines'][number], u = { clips: [{ id: '1.1-01', lines: [l('店员'), l('王', true), l('店员')] }, { id: '1.1-02', lines: [l('店员'), l('旁边的人')] }] } as Pick<Unit, 'clips'>;
    expect(speakerOf(u, { from: '1.1-02/1', at: '1.1-02' })).toBe('旁边的人'); expect(speakerOf(u, { from: '1.1-Q1/0', at: '1.1-01' })).toBe('店员'); expect(speakerOf(u, { from: '1.1-Q1/0', at: '1.1-02' })).toBeUndefined(); expect(speakerOf(u, { from: '1.1-Q1/0', at: '9.9-99' })).toBeUndefined();
  });
  it('表里的每一组：编号拆得开；对方不会写成他自己；十组里九组说得出对方是谁', () => {
    let all = 0, known = 0;
    for (const id of Object.keys(TABLE)) for (const s of STEPS) for (const r of rowsOf(id, s)) { const x = resolve(unit(id), r, 0, s)!, f = fromOf(x.from), who = speakerOf(unit(id), x); all++; known += Number(!!who); expect('ask' in f ? unit(id).asks.some((a) => a.id === f.ask && a.variants[f.v]) : !unit(id).clips.find((c) => c.id === f.clip)!.lines[f.line].isMe, x.from).toBe(true); if (who) expect(unit(id).clips.some((c) => c.lines.some((l) => l.isMe && l.speaker === who)), `${x.from} ${who}`).toBe(false); }
    expect(known / all).toBeGreaterThan(0.9);
  });
  it('每档一句例子：是表里那一档的真题，字和录音跟内容一样；对方那句、他答的，长短都在那一档的中间一半', () => {
    const mid = (n: number, xs: number[]) => { const ys = [...xs].sort((a, b) => a - b), at = (p: number) => ys[Math.floor(ys.length * p)]; return n >= at(0.25) && n <= at(0.75); };
    for (const s of STEPS) {
      const all = Object.keys(TABLE).flatMap((id) => rowsOf(id, s).flatMap((r) => r.from.map((_, i) => resolve(unit(id), r, i, s)!))), { at, ...p } = LIKE[s], x = all.find((y) => y.from === at)!;
      expect(x, `${s} 档 ${at}`).toBeTruthy(); expect(x.them).toMatchObject(p); expect(p.recording).toMatch(/^items\/.+\.mp3$/);
      expect(mid(beats(p.kana), all.map((y) => beats(y.them.kana))), `${s} 档 对方`).toBe(true); expect(mid(beats(x.p.kana), all.map((y) => beats(y.p.kana))), `${s} 档 他答的`).toBe(true);
    }
  });
  it('一轮的先后：同一个地方的挨着，里头同一件事的挨着；先出来的地方还在前；一句不多一句不少；同一问的隔开', () => {
    const x = (unit: string, key: string) => ({ unit, key }), xs = [x('2.1', 'm:2.1-Q1/r/0'), x('1.1', 'm:1.1-Q1/r/0'), x('3.1', 'm:3.1-01/2'), x('2.2', 'm:2.2-Q1/r/0'), x('1.1', 'm:1.1-Q1/r/1'), x('2.1', 'm:2.1-02/1'), x('1.1', 'm:1.1-Q2/r/0')], ys = byPlace(xs);
    expect(ys.map((y) => y.key)).toEqual(['m:2.1-Q1/r/0', 'm:2.1-02/1', 'm:2.2-Q1/r/0', 'm:1.1-Q1/r/0', 'm:1.1-Q2/r/0', 'm:1.1-Q1/r/1', 'm:3.1-01/2']); expect(byPlace([])).toEqual([]); expect(byPlace(ys)).toEqual(ys);
  });
  it('先看场合：短的不等，长的也不过两秒多', () => { expect(lookSecs('')).toBeLessThan(0.6); expect(lookSecs('工作日早上八点，你赶时间，只买一瓶水。')).toBeGreaterThan(1.5); expect(lookSecs('很'.repeat(99))).toBeLessThan(2.5); });
});

describe('话题先摆哪个', () => {
  const xs = ([['a', 1], ['b', 1], ['c', 2], ['d', 3]] as const).map(([id, lv]) => ({ id, lv }));
  it('聊到一半的先，最近的那个', () => { expect(nextTopic(xs, { a: 1 }, { b: 5, d: 9 }, 2)!.id).toBe('d'); });
  it('没聊过的，从他那一档配得上的起；那一等都聊过了，回头找容易的', () => {
    expect([1, 2, 3, 4, 5].map((s) => nextTopic(xs, {}, {}, s as 1)!.id)).toEqual(['a', 'a', 'c', 'd', 'd']); expect(nextTopic(xs, { a: 1 }, {}, 1)!.id).toBe('b'); expect(nextTopic(xs, { d: 1 }, {}, 5)!.id).toBe('a');
  });
  it('都聊过了，最久没聊的；上次聊的是最近那个；一个都没有的不出', () => {
    const said = { a: 5, b: 3, c: 9, d: 4 }; expect(nextTopic(xs, said, {}, 2)!.id).toBe('b'); expect(lastTopic(xs, said)!.id).toBe('c'); expect(lastTopic(xs, {})).toBeUndefined(); expect(nextTopic([], {}, {}, 2)).toBeUndefined();
  });
});

describe('换成他自己的说法', () => {
  const p: Saying = { ja: '今度はお寿司が食べたいです。', zh: '下次想吃寿司。', kana: 'こんどはおすしがたべたいです。', ruby: '{今度|こんど}は\u200bお{寿司|すし}が\u200b{食|た}べたいです。' };
  it('在那个词两头切开，标读音的写法、换行点跟着；半个词的切不开', () => {
    expect(cutAt(p, 'お寿司')).toEqual(['{今度|こんど}は\u200b', 'お{寿司|すし}', 'が\u200b{食|た}べたいです。']); expect(cutAt(p, '今度は')).toEqual(['', '{今度|こんど}は', '\u200bお{寿司|すし}が\u200b{食|た}べたいです。']);
    expect(cutAt(p, '司')).toBeNull(); expect(cutAt(p, '魚')).toBeNull(); expect(cutAt(p, '')).toBeNull(); expect(cutAt({ ja: 'うどんです。' }, 'うどん')).toEqual(['', 'うどん', 'です。']);
  });
  it('换进去以后：字、读音都对；没有录音；整句的中文对不上了，不给', () => {
    const x = putIn(p, 'お寿司', { ja: '肉', zh: '肉', kana: 'にく', ruby: '{肉|にく}' });
    expect(x).toEqual({ ja: '今度は肉が食べたいです。', zh: '', kana: 'こんどはにくがたべたいです。', ruby: '{今度|こんど}は\u200b{肉|にく}が\u200b{食|た}べたいです。' }); expect(putIn(p, '魚', say('肉'))).toBe(p);
  });
  it('内容里每一个能换的词都切得开，换进去以后字和标读音的写法对得上', () => {
    const bad: string[] = [], fine = (x: Saying) => plainOf(x.ruby!).replaceAll('\u200b', '') === x.ja && !/[一-鿿]/.test(x.kana);
    for (const t of topics) for (const s of t.swaps) {
      if (!swapIn(t, s.at)) bad.push(`${t.id}/${s.at} ${s.from}`);
      s.to.forEach((to, k) => { const x = mineOf(t, s.at, { swap: k }); if (!x.ja.includes(to.ja) || !fine(x) || !wholeOf(t, { [s.at]: { swap: k } }).every((w) => !w.to || (w.p.ja.includes(to.ja) && fine(w.p)))) bad.push(`${t.id}/${s.at} → ${to.ja}`); });
    }
    expect(bad).toEqual([]);
  });
  it('没换的、存着的对不上了的，用示范；挑了别的说法的，用那一句，换过的词先放着', () => {
    const t = topics.find((x) => x.id === 'dinner')!, { me, alt } = t.turns[0]; expect(mineOf(t, 0)).toBe(me); expect(mineOf(t, 0, { swap: 99 })).toBe(me); expect(mineOf(t, 0, { alt: 99 })).toBe(me); expect(mineOf(t, 1, { swap: 0 })).toBe(t.turns[1].me);
    expect(mineOf(t, 0, { swap: 0, alt: 1 })).toBe(alt[1]); expect(wholeOf(t, { 0: { swap: 0, alt: 1 } }).some((x) => x.to)).toBe(false); expect(wholeOf(t, {}).map((x) => x.p)).toEqual(t.whole);
  });
  it('两轮都换了，连起来那一段两处都跟着；念着不通的那几种不跟', () => {
    const t = topics.find((x) => x.id === 'dinner')!, ja = wholeOf(t, { 0: { swap: 0 }, 2: { swap: 1 } }).map((x) => x.p.ja); expect(ja).toEqual(['昨日、友達とカレーを食べました。', 'とてもおいしかったです。', 'でも、今日はうどんが食べたいです。']);
    expect(wholeOf(topics.find((x) => x.id === 'hobby')!, { 0: { swap: 0 } }).some((x) => x.to)).toBe(false);
  });
  /**
   * 换进去以后的每一段，都有人连着念过。话题的稿改了，这里会报是哪个：把那个话题每一种换法的整段再念一遍，念着不通的写进 SpeakKit.ts 的 APART，再把印改成新的。
   */
  it('连起来那一段：每一种换法都念过', () => {
    const now = Object.fromEntries(topics.map((t) => [t.id, createHash('sha256').update(t.swaps.flatMap((s) => s.to.map((_, k) => wholeOf(t, { [s.at]: { swap: k } }).map((x) => x.p.ja).join(''))).join('\n')).digest('hex').slice(0, 6)]));
    expect(now).toMatchInlineSnapshot(`
      {
        "been-to": "92d9d5",
        "bought": "d74308",
        "breakfast": "4c19b3",
        "came-by": "1e7d22",
        "cooking": "f35d64",
        "dinner": "3b66f9",
        "drink": "65a7c5",
        "exercise": "2fddec",
        "favourite-shop": "694b46",
        "festival": "a0087d",
        "gift": "320f1d",
        "hobby": "ebbf10",
        "invite": "a480a9",
        "last-weekend": "fc211d",
        "left-behind": "bc9d3f",
        "likes": "b782e2",
        "music": "b3976c",
        "near-home": "83519f",
        "rainy-day": "ec9b9d",
        "season": "e1ef1a",
        "shop-or-online": "dc9889",
        "spring-festival": "4c7951",
        "this-weekend": "d7ca68",
        "tired": "d792bb",
        "tomorrow": "5d837b",
        "try-learning": "82fd53",
        "unwell": "d55f60",
        "walk-or-ride": "7ad913",
        "watching": "afe839",
        "weather": "b1bb0d",
      }
    `);
  });
});

describe('连起来说', () => {
  it('一遍比一遍短四分之一，第三遍以后不再短；再短的一段也有十秒；照平常说话的快慢，头一遍怎么都说得完', () => {
    for (const t of topics) { const [a, b, c, d] = [1, 2, 3, 4].map((n) => secsOf(t.whole, n)); expect(b).toBe(Math.round(b)); expect(b / a).toBeCloseTo(0.75, 1); expect(c).toBeLessThan(b); expect(d).toBe(c); expect(a).toBeGreaterThanOrEqual(10); expect(a).toBeLessThan(60); }
    expect(secsOf([{ kana: 'はい。' }], 1)).toBe(10); expect(clock(9)).toBe('0:09'); expect(clock(75)).toBe('1:15');
  });
  it('点了开始马上点说完了，不算说过', () => { expect(spoke(1, 20)).toBe(false); expect(spoke(7, 20)).toBe(true); });
  it('哪天说过的', () => { expect([0, 1, 2, 5].map((n) => dayOf(TODAY - n, TODAY))).toEqual(['今天', '昨天', '前天', '5 天前']); expect(dayOf(TODAY - 30, TODAY)).toMatch(/^\d+ 月 \d+ 日$/); expect(dayOf(TODAY - 400, TODAY)).toMatch(/年/); });
});

describe('停在半路的', () => {
  const turn = { key: 'm:1.1-Q1/r/0', unit: '1.1', scene: '早上', at: '1.1-01', hint: '不用', from: '1.1-Q1/0', more: [], them: say('あ', 'a.mp3'), p: say('い', 'b.mp3') }, round = { v: V, day: TODAY, step: 2, list: [turn, turn], at: 1, log: [{ id: turn.key, ok: true }], good: [] };
  it('今天、昨天停下的，还是这一档的，接着；早了、换了档、换了版本、一句没答的，重新来', () => {
    const { round: r } = fixHalf(JSON.parse(JSON.stringify({ round, topics: {} }))), at = (x: object, step: 1 | 2 = 2, today = TODAY) => roundLeft(step, today, { round: { ...r!, ...x } }); expect(at({})?.at).toBe(1); expect(at({}, 2, TODAY + 1)).not.toBeNull();
    expect([at({}, 2, TODAY + 2), at({}, 2, TODAY - 1), at({}, 1), at({ v: '1.0' }), at({ at: 0 })]).toEqual([null, null, null, null, null]);
  });
  it('读坏了的当没有，好的那几样留着', () => {
    for (const x of [null, 1, [], {}, { topics: 1, round: 1 }, { round: { ...round, at: 2 } }, { round: { ...round, list: [{ ...turn, them: { ja: 'あ' } }] } }]) expect(fixHalf(x)).toEqual({ topics: {} });
    expect(fixHalf({ topics: { a: { at: 1, day: 3, picks: { 0: { swap: 1 }, 1: { alt: -1 }, x: { swap: 0 } } }, b: { at: 'x' } } })).toEqual({ topics: { a: { at: 1, day: 3, picks: { 0: { swap: 1 }, 1: {} } } } });
  });
});
