/** 口语几页要算的：看中文说挑哪几句，「没听懂」记在哪，词换进去对不对，话题怎么排 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Lesson, Saying, Topic } from '../course';
import { repliesFrom } from '../steps/reply';
import { SIZE } from '../steps/walk';
import type { Base } from '../store/base';
import type { Learn, Unit } from '../types';
import { plainOf } from '../ui/text';
import { askedAt, cutAt, dayOf, putIn, saidAs, swapsFrom, topicsFor, unsaidBefore } from './SpeakKit';

const read = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T, TODAY = 20815;
const say = (ja: string, recording?: string): Saying => ({ ja, zh: ja, kana: ja, ...(recording ? { recording } : {}) });
const lesson = (id: string, ...xs: string[]): Pick<Lesson, 'id' | 'say'> => ({ id, say: xs.map((x) => say(x, `${x}.mp3`)) });
const base = (says: Record<string, [day: number, ok: boolean][]> = {}): Base => ({ words: {}, lessons: {}, topics: {}, says: Object.fromEntries(Object.entries(says).map(([k, ts]) => [k, { step: 0, due: 0, tried: ts.map(([day, ok]) => ({ day, ok })) }])) });
const A = lesson('1-01', 'あ', 'い', 'う', 'え'), B = lesson('1-02', 'か', 'き', 'く', 'け'), C = lesson('1-03', 'さ', 'し', 'す', 'せ');
const ids = (b: Base, ls = [A, B, C], seed = 'x', can = false) => swapsFrom(b, ls, seed, can).map((x) => x.id);

describe('看中文说', () => {
  it('一轮八句，不重；键是哪一节的第几句；种子一样就一样，换了就换', () => {
    const xs = ids(base()); expect(xs).toHaveLength(SIZE); expect(new Set(xs).size).toBe(SIZE); expect(xs.every((x) => /^1-0[123]\/[0-3]$/.test(x))).toBe(true);
    expect(ids(base())).toEqual(xs); expect(ids(base(), [A, B, C], 'y')).not.toEqual(xs);
  });
  it('只学过一节的，就那四句', () => { expect(ids(base(), [A]).sort()).toEqual(['1-01/0', '1-01/1', '1-01/2', '1-01/3']); });
  it('上次没说出来的一定在，最多先来四句；没说过的先于说过的，说过的最久没说的先', () => {
    expect(ids(base({ '1-02/3': [[TODAY - 1, false]] }))).toContain('1-02/3');
    const all = Object.fromEntries([A, B, C].flatMap((l) => l.say.map((_, i) => [`${l.id}/${i}`, [[TODAY - 1, l.id === '1-01']]] as [string, [number, boolean][]])));
    // 八句都没说出来过：四句先来，剩下的四个位子按哪天说的排，都一样久
    expect(ids(base(all)).filter((x) => !x.startsWith('1-01')).length).toBeGreaterThanOrEqual(4);
    const old = ids(base({ ...Object.fromEntries(B.say.map((_, i) => [`1-02/${i}`, [[TODAY - 9, true]] as [number, boolean][]])), ...Object.fromEntries(C.say.map((_, i) => [`1-03/${i}`, [[TODAY - 1, true]] as [number, boolean][]])) }));
    expect(old.some((x) => x.startsWith('1-03'))).toBe(false); expect(old.filter((x) => x.startsWith('1-01'))).toHaveLength(4);
  });
  it('一字不差的只来一句；没有录音的不出，手机念得出来就出，全都没有录音也照出', () => {
    expect(ids(base(), [A, lesson('1-02', 'あ。', 'い')])).toHaveLength(4);
    const mute = { id: '1-04', say: [say('な'), say('に', 'に.mp3')] }; expect(ids(base(), [mute])).toEqual(['1-04/1']); expect(ids(base(), [mute], 'x', true)).toHaveLength(2); expect(ids(base(), [{ id: '1-04', say: [say('な')] }])).toEqual(['1-04/0']);
  });
  it('到日子的先来，全来，照给的先后；不够一轮才拿别的补；读不到的跳过去', () => {
    const due = ['1-03/1', '1-01/2', '1-02/0', '1-03/3', '1-01/0', '9-99/0'], xs = swapsFrom(base(), [A, B, C], 'x', false, due).map((x) => x.id); expect(xs).toHaveLength(SIZE); expect(xs).toEqual(expect.arrayContaining(due.slice(0, 5)));
    const many = [A, B, C].flatMap((l) => l.say.map((_, i) => `${l.id}/${i}`)); for (const s of ['a', 'b']) expect(swapsFrom(base(), [A, B, C], s, false, many).map((x) => x.id).sort()).toEqual(many.slice(0, SIZE).sort());
    // 今天刚没说出来的不到日子，排在到日子的后面
    const b = base({ '1-02/3': [[TODAY, false]] }); expect(swapsFrom(b, [A, B, C], 'x', false, many.filter((x) => x !== '1-02/3')).map((x) => x.id)).not.toContain('1-02/3');
  });
  it('以前哪天没说出来、今天还没说的，才算「上次没说出来」', () => {
    const f = (...ts: [number, boolean][]) => unsaidBefore(base({ k: ts }), 'k', TODAY);
    expect(f([TODAY - 2, false])).toBe(true); expect(f([TODAY - 2, false], [TODAY - 1, true])).toBe(false); expect(f([TODAY, false])).toBe(false); expect(unsaidBefore(base(), 'k', TODAY)).toBe(false);
  });
});

describe('听后回答：「没听懂」记在哪一问的第几种问法', () => {
  it('真的题，每一句都对得上那一问的那句录音；对话里的一句，说不上来就不记', () => {
    const unit = read<Unit>('1.1.json'), learn = { clips: {}, cards: {}, blooms: {}, book: [], prefs: { pace: 'normal' } } as unknown as Learn;
    for (const seed of ['a', 'b', 'c']) for (const x of repliesFrom(learn, [unit], seed)) { const at = askedAt(unit, x); if (!at) continue; expect(x.key).toContain(at.ask); expect(unit.asks.find((a) => a.id === at.ask)!.variants[at.v].ja).toBe(x.them.ja); }
    expect(askedAt(unit, { key: `m:${unit.asks[0].id}/r/0`, them: say('ない', 'x.mp3') })).toBeNull(); expect(askedAt(unit, { key: 'm:9.9-Q1/r/0', them: say('ない') })).toBeNull();
  });
});

describe('连说三句：词换成自己的', () => {
  const p: Saying = { ja: '今度はお寿司が食べたいです。', zh: '下次想吃寿司。', kana: 'こんどはおすしがたべたいです。', ruby: '{今度|こんど}は\u200bお{寿司|すし}が\u200b{食|た}べたいです。', recording: 'a.mp3' };
  it('在词的两头切开，读音跟着字；切在一块读音中间的不给换，找不到的也不给', () => {
    expect(cutAt(p, 'お寿司')).toEqual(['{今度|こんど}は\u200b', 'お{寿司|すし}', 'が\u200b{食|た}べたいです。']); expect(cutAt(p, '今度は')).toEqual(['', '{今度|こんど}は', '\u200bお{寿司|すし}が\u200b{食|た}べたいです。']);
    expect(cutAt(p, '司')).toBeNull(); expect(cutAt(p, '魚')).toBeNull(); expect(cutAt(p, '')).toBeNull(); expect(cutAt({ ja: 'うどんです。' }, 'うどん')).toEqual(['', 'うどん', 'です。']);
  });
  it('换进去以后：字、读音都对；没有录音；整句的中文对不上了，不给', () => {
    const x = putIn(p, 'お寿司', { ja: '肉', zh: '肉', kana: 'にく', ruby: '{肉|にく}' });
    expect(x).toEqual({ ja: '今度は肉が食べたいです。', zh: '', kana: 'こんどはにくがたべたいです。', ruby: '{今度|こんど}は\u200b{肉|にく}が\u200b{食|た}べたいです。' }); expect(putIn(p, '魚', say('肉'))).toBe(p);
  });
  it('内容里每一个能换的词都切得开，换进去以后字和标读音的写法对得上', () => {
    const bad: string[] = [];
    for (const t of read<Topic[]>('topics.json')) for (const s of t.swaps) { const m = t.model[s.at]; if (!m || !cutAt(m, s.from)) { bad.push(`${t.id}/${s.at} ${s.from}`); continue; } s.to.forEach((to, k) => { const x = saidAs(t, { [s.at]: k })[s.at]; if (!x.ja.includes(to.ja) || plainOf(x.ruby!).replaceAll('\u200b', '') !== x.ja || /[一-鿿]/.test(x.kana)) bad.push(`${t.id}/${s.at} → ${to.ja}`); }); }
    expect(bad).toEqual([]);
  });
  it('没换的几句原样不动', () => { const [t] = read<Topic[]>('topics.json'); expect(saidAs(t, {})).toEqual(t.model); expect(saidAs(t, { [t.swaps[0].at]: 99 })).toEqual(t.model); });
});

it('话题：没说过的先，照原来的先后；说过的在后面，最久没说的先', () => {
  const xs = ['a', 'b', 'c', 'd'].map((id) => ({ id })); expect(topicsFor({ topics: { a: TODAY, c: TODAY - 3 } }, xs).map((x) => x.id)).toEqual(['b', 'd', 'c', 'a']);
});
it('哪天说过的', () => { expect([0, 1, 2, 5].map((n) => dayOf(TODAY - n, TODAY))).toEqual(['今天', '昨天', '前天', '5 天前']); expect(dayOf(TODAY - 30, TODAY)).toMatch(/^\d+ 月 \d+ 日$/); expect(dayOf(TODAY - 400, TODAY)).toMatch(/年/); });
it('看中文说用得上的小节，读得到的都凑得出一轮', () => {
  const dir = new URL('../../site/content/', import.meta.url); if (!existsSync(dir)) return;
  for (const f of readdirSync(dir).filter((x) => /^lessons-\d\.json$/.test(x))) for (const l of read<Lesson[]>(f)) expect(swapsFrom(base(), [l], 's').length, l.id).toBeGreaterThan(0);
});
