/** 词的排期（docs/底子与开口.md「词的复习」，裁决 121）：一条线怎么走，什么时候进来，一轮出哪些；最后几个人用上两三个月 */
import { describe, expect, it } from 'vitest';
import type { CourseHead, CourseWord } from '../course';
import { DAY, dayNo } from '../engine/day';
import type { Base } from '../store/base';
import { answerSay, answerWord, finishLesson, muteWord, nextLesson, ROUND, sift, wordsDue, wordState, type Due } from './words';

const NOW = new Date(2027, 0, 5, 20).getTime(), T = dayNo(NOW), on = (d: number) => NOW + d * DAY;
/** 原样冻上：哪个函数偷偷改了手上那份，当场报错 */
const ice = <V,>(x: V): V => { if (typeof x === 'object' && x) { Object.values(x).forEach(ice); Object.freeze(x); } return x; };
const none = (): Base => ice({ words: {}, says: {}, lessons: {}, topics: {} });
const make = (id: string, g: number, set: string, ear = false): CourseWord => ({ id, layer: g ? 1 : 2, g, set, ja: id, zh: `${id} 的意思`, kana: id, ...(ear ? { ear: true as const } : {}), ex: { ja: id, zh: '', kana: id } });
/** 一节六个词，第几节的第几个：2-03 的是 b13…b18 */
const LETTERS = 'abcde', idsOf = (lesson: string) => { const [g, n] = lesson.split('-').map(Number); return Array.from({ length: 6 }, (_, i) => `${LETTERS[g - 1]}${(n - 1) * 6 + i + 1}`); };
const lessonIds = [1, 2, 3, 4, 5].flatMap((g) => Array.from({ length: 16 }, (_, i) => `${g}-${String(i + 1).padStart(2, '0')}`));
const head: CourseHead = { sets: [], topics: [], lessons: lessonIds.map((id) => ({ id, g: Number(id[0]), title: id, point: '', words: idsOf(id) })) };
/** 第一层 480 个，第二层 1000 个 */
const W: Record<string, CourseWord> = Object.fromEntries([...head.lessons.flatMap((l) => l.words.map((id) => make(id, l.g, `${l.g}-1`))), ...Array.from({ length: 1000 }, (_, i) => make(`w${i + 1}`, 0, `w-${1 + Math.floor(i / 25)}`))].map((w) => [w.id, w]));
const lesson = (id: string) => ({ id, words: idsOf(id) });
const day = (l: { due: number } | undefined) => l && l.due - T, ids = (xs: Due[]) => xs.map((x) => x.id), due = (b: Base, d: number, more?: boolean) => wordsDue(b, W, on(d), more);
/** 照日子答一串听的：[第几天, 对不对] */
const ear = (b: Base, id: string, xs: [number, boolean][]) => xs.reduce((s, [d, ok]) => ice(answerWord(s, id, 'ear', ok, on(d))), b);
const first = () => ice(finishLesson(none(), lesson('1-01'), NOW));

describe('一条线怎么走', () => {
  it('学完一节，明天来；一直答对：1、3、7、21、60 天，以后每 60 天', () => {
    let b = first(); expect(day(b.words.a1.ear)).toBe(1); expect(due(b, 0)).toEqual([]); expect(ids(due(b, 1)).sort()).toEqual(idsOf('1-01'));
    const got: number[] = []; for (const d of [1, 4, 11, 32, 92, 152]) { b = ear(b, 'a1', [[d, true]]); got.push(day(b.words.a1.ear)!); } expect(got).toEqual([4, 11, 32, 92, 152, 212]);
  });
  it('没过：退一步，明天来；第二天对了，先在退回去的那一关站稳', () => {
    const b = ear(first(), 'a1', [[1, true], [4, true], [11, false]]); expect(b.words.a1.ear).toMatchObject({ step: 1, due: T + 12 }); expect(ear(b, 'a1', [[12, true]]).words.a1.ear).toMatchObject({ step: 1, due: T + 15 });
    // 一直不会的，天天来，不往回退到负的
    expect(ear(first(), 'a1', [[1, false], [2, false], [3, false]]).words.a1.ear).toMatchObject({ step: 0, due: T + 4 });
  });
  it('一天只认头一回：再答，还是原来那一份，连存都不用存', () => {
    const b = ear(first(), 'a1', [[1, false]]); expect(answerWord(b, 'a1', 'ear', true, on(1))).toBe(b); const c = ear(first(), 'a1', [[1, true]]); expect(answerWord(c, 'a1', 'ear', false, on(1) + 3600000)).toBe(c);
    // 熬夜到一点还算今天
    expect(answerWord(c, 'a1', 'ear', false, new Date(2027, 0, 7, 1).getTime())).toBe(c); expect(answerWord(c, 'a1', 'ear', false, new Date(2027, 0, 7, 9).getTime())).not.toBe(c);
  });
  it('晚来了还对，照真的隔了几天算；一回都没答过的不算：三选一，头一回可能是蒙的', () => {
    expect(ear(first(), 'a1', [[1, true], [12, true]]).words.a1.ear).toMatchObject({ step: 3, due: T + 33 }); expect(ear(first(), 'a1', [[30, true]]).words.a1.ear).toMatchObject({ step: 1, due: T + 33 });
  });
  it('没到日子自己多练：对了不往后推，错了照样明天来', () => {
    const b = ear(first(), 'a1', [[1, true], [4, true]]); expect(ear(b, 'a1', [[6, true]]).words.a1.ear).toMatchObject({ step: 2, due: T + 11 }); expect(ear(b, 'a1', [[6, false]]).words.a1.ear).toMatchObject({ step: 1, due: T + 7 });
  });
  it('只留最近十二回；别的字段、别的词原样留着', () => {
    const b = ice({ ...first(), extra: 1, words: { ...first().words, a2: { ...first().words.a2, more: 'x' } } }) as unknown as Base, c = ear(b, 'a2', Array.from({ length: 20 }, (_, i) => [i + 1, i % 2 === 0])); expect(c.words.a2.ear!.tried).toHaveLength(12); expect(c.words.a2.ear!.tried.at(-1)).toEqual({ day: T + 20, ok: false }); expect(c).toMatchObject({ extra: 1, words: { a2: { more: 'x' } } }); expect(c.words.a1).toBe(b.words.a1);
  });
  it('手机的时间调快过，调回来以后当天就来，答了照今天算；差一天的（坐飞机）不动', () => {
    const b = ear(first(), 'a1', [[1, true], [400, true]]); expect(day(b.words.a1.ear)).toBeGreaterThan(400); expect(ids(due(b, 30))).toContain('a1'); expect(ear(b, 'a1', [[30, false]]).words.a1.ear).toMatchObject({ due: T + 31, tried: [{ day: T + 1 }, { day: T + 29 }, { day: T + 30, ok: false }] });
    const c = ear(first(), 'a1', [[1, true]]); expect(ids(due(c, 0))).toEqual([]); expect(answerWord(c, 'a1', 'ear', false, NOW)).toBe(c);
    // 没电重开，回到 1970 年：一点不动
    expect(wordsDue(b, W, 86400000)).toEqual([]);
  });
});

describe('怎么进来', () => {
  it('学完一节：头一回是哪天只记一次；划掉的词不进；再学一遍，日子不动', () => {
    const b = ice(finishLesson(sift(none(), 'a2', true, NOW), lesson('1-01'), NOW)); expect(b.lessons).toEqual({ '1-01': T }); expect(b.words.a2.ear).toBeUndefined(); expect(ids(due(b, 1)).sort()).toEqual(['a1', 'a3', 'a4', 'a5', 'a6']);
    const c = ear(b, 'a1', [[1, true]]); expect(finishLesson(c, lesson('1-01'), on(5))).toBe(c);
  });
  it('筛的时候说不认识：第一层等小节教过再来；第二层没有小节，明天就来', () => {
    const b = ice(['a1', 'w1'].reduce((s, id) => sift(s, id, false, NOW), none())); expect(ids(due(b, 0))).toEqual([]); expect(due(b, 1)).toEqual([{ id: 'w1', lane: 'ear' }]); expect(ids(due(b, 40))).toEqual(['w1']); expect(ids(due(finishLesson(b, lesson('1-01'), on(40)), 41))).toContain('a1');
  });
  it('筛的时候说认识：21 天后听一次。对了 60 天后；错了回来学：明天来，从头一关走，不再算划掉的', () => {
    const b = ice(sift(sift(none(), 'a1', true, NOW), 'w1', true, NOW)); expect([wordState(b, W.a1).known, due(b, 20), ids(due(b, 21)).sort()]).toEqual([true, [], ['a1', 'w1']]);
    const yes = ear(b, 'a1', [[21, true]]), no = ear(b, 'a1', [[21, false]]); expect([day(yes.words.a1.ear), wordState(yes, W.a1).known]).toEqual([81, true]); expect(no.words.a1.ear).toMatchObject({ step: 0, due: T + 22 }); expect(wordState(no, W.a1).known).toBe(false);
    // 小节还没学到，也先来着；学到那一节，日子不重排
    const learnt = finishLesson(ear(no, 'a1', [[22, true]]), lesson('1-01'), on(23)); expect(day(learnt.words.a1.ear)).toBe(25);
  });
  it('学过的词，在表上划掉：不再天天来，21 天后听一次；又说不认识：明天来', () => {
    const b = ice(sift(ear(first(), 'a1', [[1, true]]), 'a1', true, on(2))); expect(day(b.words.a1.ear)).toBe(23); expect(b.words.a1.ear!.tried).toHaveLength(1); expect(wordState(b, W.a1).known).toBe(true);
    const back = sift(b, 'a1', false, on(3)); expect(day(back.words.a1.ear)).toBe(4); expect(wordState(back, W.a1).known).toBe(false); expect(sift(back, 'a1', false, on(3))).toBe(back);
  });
  it('点了「不再复习」：听的说的都不来；放回来还照原来的日子', () => { const b = ice(muteWord(first(), 'a1')); expect(ids(due(b, 9))).not.toContain('a1'); expect(ids(due(b, 9, true))).not.toContain('a1'); expect(muteWord(b, 'a1', false)).toEqual(first()); expect(muteWord(b, 'a1')).toBe(b); });
  it('课程里撤掉的词，不来', () => expect(wordsDue(first(), { a2: W.a2 }, on(1))).toEqual([{ id: 'a2', lane: 'ear' }]));
});

describe('说', () => {
  const only = (b: Base, d: number, id: string) => due(b, d).filter((x) => x.id === id).map((x) => x.lane);
  it('听过了一关，隔天才考说；同一轮里不会又听又说', () => {
    let b = first(); expect(only(b, 1, 'a1')).toEqual(['ear']); expect(only(ear(b, 'a1', [[1, false]]), 2, 'a1')).toEqual(['ear']); b = ear(b, 'a1', [[1, true]]); expect([only(b, 1, 'a1'), only(b, 2, 'a1'), only(b, 4, 'a1')]).toEqual([[], ['say'], ['ear']]);
    // 听过了的那天，说的明天再来：刚听见的，说得出不算
    b = ear(b, 'a1', [[4, true]]); expect([only(b, 4, 'a1'), only(b, 5, 'a1')]).toEqual([[], ['say']]);
    b = ice(answerWord(b, 'a1', 'say', true, on(5))); expect(b.words.a1.say).toEqual({ step: 1, due: T + 8, tried: [{ day: T + 5, ok: true }] }); expect(b.words.a1.ear).toMatchObject({ step: 2, due: T + 11 });
  });
  it('第 ③ 组、只要求听得出的、第二层，不考说', () => {
    const words = { ...W, a2: { ...W.a2, ear: true as const } }, ask = ['a1', 'a2', 'c1', 'w1'], b = ask.reduce((s, id) => ear(s, id, [[1, true]]), [lesson('1-01'), lesson('3-01')].reduce((s, l) => finishLesson(s, l, NOW), sift(none(), 'w1', false, NOW)));
    expect(wordsDue(b, words, on(2)).filter((x) => ask.includes(x.id))).toEqual([{ id: 'a1', lane: 'say' }]);
  });
  it('小节的「换着说」：头一回记下来，明天来；日子跟词一样；没过退一步。出来的时候写着 line', () => {
    const b = ice(answerSay(none(), '1-03/2', true, NOW)); expect(b.says['1-03/2']).toEqual({ step: 0, due: T + 1, tried: [{ day: T, ok: true }] }); expect(answerSay(b, '1-03/2', false, NOW)).toBe(b); expect(due(b, 1)).toEqual([{ id: '1-03/2', lane: 'say', line: true }]);
    const c = answerSay(b, '1-03/2', true, on(1)); expect(day(c.says['1-03/2'])).toBe(4); expect(day(answerSay(c, '1-03/2', false, on(4)).says['1-03/2'])).toBe(5);
  });
});

it('听得出、说得出：三个不同的日子头一回都对；错一回就不算了，再对三天', () => {
  const at = (...xs: [number, boolean][]) => wordState(ear(first(), 'a1', xs), W.a1).ear; expect([at(), at([1, true], [4, true]), at([1, true], [1, true], [1, true]), at([1, true], [4, true], [11, true])]).toEqual([false, false, false, true]);
  expect([at([1, true], [4, false], [5, true], [8, true]), at([1, true], [4, false], [5, true], [8, true], [11, true]), at([1, true], [4, true], [11, true], [32, false])]).toEqual([false, true, false]);
  const said = (b: Base) => [2, 5, 12].reduce((s, d) => answerWord(s, 'a1', 'say', true, on(d)), b); expect(wordState(said(first()), W.a1)).toEqual({ ear: false, say: true, known: false }); expect(wordState(none(), W.a1)).toEqual({ ear: false, say: false, known: false });
});
it('接下来学哪一节：照先后头一节没学过的；跳着学过后面的，还是回到前面；都学完了是 null', () => {
  const did = (...xs: string[]): Base => ({ ...none(), lessons: Object.fromEntries(xs.map((x) => [x, T])) }); expect([nextLesson(none(), head), nextLesson(did('1-01', '1-02'), head), nextLesson(did('1-01', '3-05'), head), nextLesson(did(...lessonIds), head)]).toEqual(['1-01', '1-03', '1-02', null]);
});

/** 一轮里头各有几个：听、说（词）、整句；上次没过的、一回没答过的 */
const count = (b: Base, xs: Due[]) => { const at = (x: Due) => (x.line ? b.says[x.id] : b.words[x.id][x.lane])?.tried.at(-1); return { ear: xs.filter((x) => x.lane === 'ear').length, say: xs.filter((x) => x.lane === 'say' && !x.line).length, line: xs.filter((x) => x.line).length, miss: xs.filter((x) => at(x)?.ok === false).length, new: xs.filter((x) => !at(x)).length }; };
/** 听的说的，一样最多连着几个 */
const longest = (xs: Due[]) => xs.reduce((s, x) => { const n = s.lane === x.lane ? s.n + 1 : 1; return { lane: x.lane, n, most: Math.max(s.most, n) }; }, { lane: '', n: 0, most: 0 }).most;
const answerDue = (b: Base, x: Due, ok: boolean, now: number) => (x.line ? answerSay(b, x.id, ok, now) : answerWord(b, x.id, x.lane, ok, now));
/** 一个人用上好些天。skill：每样答得对的机会；lessons、rounds：那天学几节、做几轮 */
function live(b: Base, days: number, { lessons, rounds, skill = 0.75, seed = 7, from = 0 }: { lessons(d: number): number; rounds(d: number): number; skill?: number; seed?: number; from?: number }) {
  let r = seed; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }, log: { d: number; xs: Due[]; b: Base }[] = [], learnt = new Map<string, number>(), seen = new Map<string, number>();
  for (let d = from; d < from + days; d++) {
    for (let k = 0; k < rounds(d); k++) { const xs = wordsDue(b, W, on(d)); if (!xs.length) break; log.push({ d, xs, b }); for (const x of xs) { if (x.lane === 'ear' && !seen.has(x.id)) seen.set(x.id, d); b = answerDue(b, x, rnd() < skill, on(d)); } }
    for (let k = 0; k < lessons(d); k++) { const id = nextLesson(b, head); if (!id) break; for (let i = 0; i < 4; i++) b = answerSay(b, `${id}/${i}`, rnd() < skill, on(d)); const was = b; b = finishLesson(b, lesson(id), on(d)); for (const w of idsOf(id)) if (!was.words[w]?.ear && b.words[w]?.ear) learnt.set(w, d); }
  }
  return { b: ice(b), log, learnt, seen };
}
const siftAll = (b: Base, words: string[], yes: (i: number) => boolean, d = 0) => ice(words.reduce((s, id, i) => sift(s, id, yes(i), on(d)), b));

describe('一轮出哪些', () => {
  it('筛完 480 个、学了十天、停了十天再来：不是一种占满；没过的、刚学的、该来的都有，先听，听的说的几个一换', () => {
    const { b } = live(siftAll(none(), head.lessons.flatMap((l) => l.words), (i) => i % 5 < 2), 11, { lessons: () => 1, rounds: () => 1 }), xs = due(b, 21), c = count(b, xs);
    expect(Object.values({ ...b.words, ...b.says }).length).toBeGreaterThan(400); expect(xs).toHaveLength(ROUND); expect(xs[0].lane).toBe('ear'); expect(longest(xs)).toBeLessThanOrEqual(4);
    expect(c.ear).toBeGreaterThanOrEqual(16); expect(c.say).toBeGreaterThanOrEqual(6); expect(c.line).toBeGreaterThan(0); expect(c.line).toBeLessThanOrEqual(7); expect(c.miss).toBeLessThanOrEqual(8); expect(c.new).toBeLessThanOrEqual(12); expect(ROUND - c.miss - c.new).toBeGreaterThanOrEqual(ROUND / 2);
    // 停之前最后学的那一节，在
    const last = Object.keys(b.lessons).sort().at(-1)!; expect(idsOf(last).filter((id) => b.words[id].ear && !b.words[id].ear!.tried.length).every((id) => ids(xs).includes(id))).toBe(true);
  });
  it('一个词一轮只来一样；同一天再问还是这一轮，换一天先后就换了', () => {
    const { b } = live(none(), 30, { lessons: () => 1, rounds: () => 1 }), xs = due(b, 30); expect(new Set(ids(xs)).size).toBe(xs.length); expect(due(b, 30)).toEqual(xs);
    const one = first(), orders = [1, 2, 3, 4].map((d) => ids(due(one, d)).join()); expect(new Set(orders).size).toBeGreaterThan(2); expect(orders.every((o) => o.split(',').length === 6)).toBe(true);
  });
  it('答完一轮，再叫一次是下一轮，不重样；到日子的都答完了，是空的', () => {
    let { b } = live(none(), 20, { lessons: () => 1, rounds: () => 1 }); const seen: string[] = []; for (let xs = due(b, 20), n = 0; xs.length; xs = due(b, 20)) { expect(n++).toBeLessThan(30); for (const x of xs) { seen.push(x.id); b = answerDue(b, x, true, on(20)); } } expect(new Set(seen).size).toBe(seen.length); expect(seen.length).toBeGreaterThan(40);
  });
  it('没教过的词（第二层筛出来的）：让着小节教过的，一口气最多十个；没站稳的攒到三十个，先不添新的', () => {
    const wide = siftAll(none(), Object.keys(W).filter((id) => id[0] === 'w'), () => false), xs = due(wide, 11); expect(ids(xs).sort()).toEqual(Array.from({ length: 10 }, (_, i) => `w${i + 1}`).sort());
    const both = due(finishLesson(wide, lesson('1-01'), NOW), 1); expect(idsOf('1-01').every((id) => ids(both).includes(id))).toBe(true); expect(both).toHaveLength(16);
    // 天天来两轮、都没认出来：在学的一直是那三十个
    let b = wide; for (let d = 1; d < 9; d++) for (let k = 0; k < 2; k++) for (const x of due(b, d)) b = answerDue(b, x, false, on(d)); expect(Object.values(b.words).filter((m) => m.ear).length).toBe(30);
    // 到日子的够一轮了，第二层的一个都不来
    const busy = live(wide, 40, { lessons: () => 1, rounds: () => 1 }); expect(due(busy.b, 40)).toHaveLength(ROUND); expect(ids(due(busy.b, 40)).filter((id) => id[0] === 'w')).toEqual([]);
  });
  it('抽查的：别的多，一轮只夹三个；只剩抽查，才整轮都是', () => {
    const known = siftAll(none(), Object.keys(W).filter((id) => id[0] === 'e'), () => true), only = due(known, 21); expect(only).toHaveLength(ROUND);
    const { b } = live(known, 21, { lessons: () => 2, rounds: () => 1 }), xs = due(b, 21); expect(xs).toHaveLength(ROUND); expect(xs.filter((x) => x.id[0] === 'e')).toHaveLength(3);
  });
  it('整句：跟着词来，一轮最多七句；只剩整句，最多二十句', () => {
    const some = lessonIds.slice(0, 7), says = ice(some.reduce((s, id) => [0, 1, 2, 3].reduce((x, i) => answerSay(x, `${id}/${i}`, true, NOW), s), none())); expect(due(says, 1)).toHaveLength(20);
    const b = some.reduce((s, id) => finishLesson(s, lesson(id), NOW), says), xs = due(b, 1); expect(count(b, xs)).toMatchObject({ ear: 33, line: 7 }); expect(xs.findIndex((x) => x.line)).toBeGreaterThan(0);
  });
  it('没到日子也想练：到了的先，再拿最久没见的；今天都见过了也给一轮；一样都没有，才是空的', () => {
    const b = ['1-01', '1-02'].reduce((s, id) => finishLesson(s, lesson(id), NOW), none()), some = ear(ear(ear(b, 'a1', [[1, true], [4, true]]), 'a7', [[1, true]]), 'a8', [[5, true]]); expect(due(b, 0)).toEqual([]); expect(due(b, 0, true)).toHaveLength(12);
    const xs = ids(due(some, 6, true)); expect(xs).toEqual(expect.arrayContaining(['a1', 'a7', 'a8', 'a2'])); const all = idsOf('1-01').reduce((s, id) => ear(s, id, [[1, true]]), first()); expect(due(all, 1)).toEqual([]); expect(ids(due(all, 1, true)).sort()).toEqual(idsOf('1-01')); expect(due(none(), 1, true)).toEqual([]);
    // 筛的时候说认识的一大堆，还没到抽查的日子：别的先
    const known = siftAll(b, Object.keys(W).filter((id) => id[0] === 'e'), () => true); expect(ids(due(known, 1, true)).filter((id) => id[0] === 'a')).toHaveLength(12); expect(ids(due(known, 0, true)).filter((id) => id[0] === 'e')).toEqual([]);
    // 今天才筛的，今天不考
    expect(due(sift(sift(none(), 'a1', true, NOW), 'w1', false, NOW), 0, true)).toEqual([]);
  });
});

describe('用上两三个月', () => {
  it('一天一节、一轮：刚学的第二天就来；一轮里听的不少于一半，说的天天有；答得对的越走越远', () => {
    const { b, log, learnt, seen } = live(none(), 60, { lessons: () => 1, rounds: () => 1 }); const next = [...learnt].filter(([, d]) => d < 58).map(([id, d]) => (seen.get(id) ?? 99) - d); expect(next.filter((x) => x === 1).length / next.length).toBeGreaterThan(0.95);
    for (const { d, xs, b: was } of log.filter((x) => x.d > 14)) { const c = count(was, xs); expect(xs, String(d)).toHaveLength(ROUND); expect(c.ear, String(d)).toBeGreaterThanOrEqual(ROUND / 2); expect(c.say + c.line, String(d)).toBeGreaterThanOrEqual(8); expect(longest(xs), String(d)).toBeLessThanOrEqual(4); }
    expect(Object.values(b.words).filter((m) => (m.ear?.step ?? 0) >= 3).length).toBeGreaterThan(20);
  });
  it('两天一节、一天两轮：学过的大半听得出；没有哪个词老在眼前', () => {
    const { b, log } = live(none(), 90, { lessons: (d) => (d + 1) % 2, rounds: () => 2 }), did = Object.keys(b.lessons).flatMap(idsOf), n = new Map<string, number>(); for (const x of log.flatMap((l) => l.xs)) n.set(`${x.id} ${x.lane}`, (n.get(`${x.id} ${x.lane}`) ?? 0) + 1);
    expect(did.length).toBe(270); expect(did.filter((id) => wordState(b, W[id]).ear).length / did.length).toBeGreaterThan(0.5); expect(Math.max(...n.values())).toBeLessThan(30);
  });
  it('第二层两天筛完一千个：小节的词照样第二天就来，没被淹掉', () => {
    const { log, learnt, seen } = live(siftAll(none(), Object.keys(W).filter((id) => id[0] === 'w'), (i) => i % 2 > 0), 30, { lessons: () => 1, rounds: () => 1 }); expect([...learnt].filter(([id, d]) => d < 29 && seen.get(id) !== d + 1)).toEqual([]); expect(log.every(({ xs }) => xs.length <= ROUND)).toBe(true);
  });
});

/**
 * 跟不跟得上（裁决 121）：第一层 500 个词、80 节，一天一节，开头一轮、学完一轮。
 * 假想的人：忘得多快照 FSRS-5 的公式和默认参数（公式和数凭记忆写的，没核过）；S 是还有九成把握的天数，D 是多难。听的没听出来，六回里蒙对一回。
 * 一张几秒，照词的复习页上的停顿估：听的 5 秒，错了多 3 秒；说一个词 6 秒；说一句 9 秒。
 */
describe('一天一节、一天两轮，跟得上', () => {
  const MEN = { 平常: { S: [2, 1, 1.5], D: [5, 7, 6] }, 差: { S: [1, 0.6, 0.8], D: [7, 8, 7.5] } }, SECS = [5, 6, 9];
  const keep = (t: number, S: number) => (1 + (19 / 81) * (t / S)) ** -0.5, grow = (S: number, D: number, p: number) => S * (1 + Math.exp(1.54575) * (11 - D) * S ** -0.1192 * (Math.exp(1.01925 * (1 - p)) - 1)), slip = (S: number, D: number, p: number) => Math.max(0.3, Math.min(S, 1.9395 * D ** -0.11 * ((S + 1) ** 0.29605 - 1) * Math.exp(2.2698 * (1 - p))));
  /** 五组，一组一百个：每节 6、6、6、7 个 */
  const plan = lessonIds.map((id, i) => ({ id, words: Array.from({ length: i % 4 === 3 ? 7 : 6 }, (_, k) => `${id}_${k}`) })), FIRST: Record<string, CourseWord> = Object.fromEntries(plan.flatMap((l) => l.words.map((id) => [id, make(id, Number(l.id[0]), `${l.id[0]}-1`)]))), V: Record<string, CourseWord> = { ...FIRST, ...Object.fromEntries(Object.entries(W).filter(([id]) => id[0] === 'w')) };
  function run(man: keyof typeof MEN, days: number, { off = () => false, rounds = () => 2, start = none(), seed = 11 }: { off?(d: number): boolean; rounds?(d: number): number; start?: Base; seed?: number } = {}) {
    let r = seed, b = start, li = 0; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }, { S, D } = MEN[man], mem = new Map<string, { S: number; t: number }>(), log: { d: number; n: number; secs: number; rounds: number; left: number }[] = [];
    // 第一层和整句，到了日子还没做的
    const left = (d: number) => { let c = b, n = 0; for (let xs = wordsDue(c, FIRST, on(d)); xs.length; xs = wordsDue(c, FIRST, on(d))) for (const x of xs) { n++; c = answerDue(c, x, true, on(d)); } return n; };
    for (let d = 0; d < days; d++) {
      const e = { d, n: 0, secs: 0, rounds: 0, left: 0 }, round = () => { const xs = wordsDue(b, V, on(d)); if (xs.length) e.rounds++; for (const x of xs) { const k = x.line ? 2 : x.lane === 'say' ? 1 : 0, key = `${x.id} ${x.lane}`, m = mem.get(key) ?? { S: x.id[0] === 'w' ? 0.05 : S[k], t: d - 1 }, p = keep(d - m.t, m.S), knows = rnd() < p, ok = knows || (!k && rnd() < 1 / 6); mem.set(key, { S: knows ? grow(m.S, D[k], p) : slip(m.S, D[k], p), t: d }); e.n++; e.secs += SECS[k] + (!k && !ok ? 3 : 0); b = answerDue(b, x, ok, on(d)); } };
      if (!off(d)) { round(); const l = plan[li++]; if (l) { for (const id of l.words) mem.set(`${id} ear`, { S: S[0], t: d }); for (let i = 0; i < 4; i++) { mem.set(`${l.id}/${i} say`, { S: S[2], t: d }); b = answerSay(b, `${l.id}/${i}`, rnd() < 0.75, on(d)); } b = finishLesson(b, l, on(d)); } for (let k = 1; k < rounds(d); k++) round(); }
      log.push({ ...e, left: left(d) });
    }
    const did = plan.slice(0, li).flatMap((l) => l.words), st = did.map((id) => wordState(b, V[id])); return { b, log, did: did.length, ear: st.filter((x) => x.ear).length, say: st.filter((x) => x.say).length };
  }
  const avg = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
  it.each(['平常', '差'] as const)('记性%s的人，三个月：500 个学完，九成听得出；不越积越多；一轮三分多钟', (man) => {
    const { log, did, ear, say } = run(man, 90), secs = log.filter((x) => x.rounds).map((x) => x.secs / x.rounds); expect(did).toBe(500); expect(ear).toBeGreaterThan(445); expect(say).toBeGreaterThan(330);
    expect(Math.max(...log.map((x) => x.left))).toBeLessThan(2 * ROUND); expect(log.at(-1)!.left).toBeLessThan(10); expect(avg(secs)).toBeLessThan(230); expect(avg(secs)).toBeGreaterThan(150);
  }, 60000);
  it('停十天再来：头几天一天三轮，一个星期里追平；不多做，照旧两轮，三个星期里也追平', () => {
    const off = (d: number) => d >= 45 && d < 55, at = (rounds: (d: number) => number) => run('平常', 78, { off, rounds }).log, fast = at((d) => (d >= 55 && d < 62 ? 3 : 2)), slow = at(() => 2); expect(fast[54].left).toBeGreaterThan(150); expect(Math.min(...fast.slice(55, 62).map((x) => x.left))).toBeLessThan(10); expect(Math.min(...slow.slice(55, 76).map((x) => x.left))).toBeLessThan(10);
  }, 60000);
  it('头一天就把第二层一千个筛了：小节的一点不耽误，第二层用剩下的位子', () => {
    const { log, b, ear } = run('平常', 90, { start: siftAll(none(), Object.keys(W).filter((id) => id[0] === 'w'), (i) => i % 5 < 2, -1) }); expect(ear).toBeGreaterThan(445); expect(Math.max(...log.map((x) => x.left))).toBeLessThan(ROUND); expect(Object.entries(b.words).filter(([id, m]) => id[0] === 'w' && !m.sift!.yes && m.ear).length).toBeGreaterThan(100);
  }, 60000);
});
