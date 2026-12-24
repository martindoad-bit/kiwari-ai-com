import { describe, expect, it } from 'vitest';
import { answerOf, feedbackOf, hintOf, jsonIn, replyOf, reviewOf, waysOf } from './read';

const s = JSON.stringify;
/** 每一种回答都要扛得住的坏东西 */
const BAD = ['', '   ', '听的人能明白。', '```', '{', '{}', '[]', 'null', '<html>502</html>', '{"answer":"中文', '{"reached":"yes","got":"明', s({ error: { message: 'x' } }), s({ answer: 3, ways: 3, fixes: 3, ja: 3, reached: 3 })];

describe('坏的回答，一律不算', () => {
  for (const raw of BAD) it(raw.slice(0, 24) || '空的', () => {
    expect([answerOf(raw), waysOf(raw), replyOf(raw), hintOf(raw), reviewOf(raw, ['はい']), feedbackOf(raw, 'はい')]).toEqual([null, null, null, null, null, null]);
  });
  it('外面包着别的字、代码框，也读得出来', () => { expect(jsonIn('好的：\n```json\n{"a":1}\n```')).toEqual({ a: 1 }); });
});
describe('问文桑', () => {
  const good = { answer: '・「お{付|つ}けしますか」：要附上吗\n\n**整句**：要吗', examples: [{ ja: '{袋|ふくろ}、お{願|ねが}いします。', zh: '要袋子。' }, { ja: '我要袋子', zh: '坏的' }] };
  it('中文、例句都读出来，坏的例句扔掉', () => { const a = answerOf(s(good))!; expect(a.text).toBe('・「お{付|つ}けしますか」：要附上吗\n整句：要吗'); expect(a.egs).toHaveLength(1); expect(a.egs[0]).toMatchObject({ ja: '袋、お願いします。', zh: '要袋子。', read: 'ふくろ、おねがいします。' }); });
  it('没写例句也行；没有中文回答不行', () => { expect(answerOf(s({ answer: '拿不准，两种都有人说' }))?.egs).toEqual([]); expect(answerOf(s({ answer: 'OK', examples: good.examples }))).toBeNull(); });
  it('断在一半：读不出来', () => { const raw = s(good); for (const n of [0.3, 0.6, 0.9]) expect(answerOf(raw.slice(0, raw.length * n))).toBeNull(); });
});
describe('日语怎么说', () => {
  const w = (ja: string, to = 'staff') => ({ ja, to, when: '对店员' });
  it('一样的只留一个，对象不认识的写成都行，最多三种', () => { const x = waysOf(s({ ways: [w('{袋|ふくろ}はいりません。'), w('袋は、いりません'), w('いらない。', '朋友'), w('いいです。'), w('{大丈夫|だいじょうぶ}です。')], note: '' }))!; expect(x.ways.map((y) => [y.ja, y.to])).toEqual([['袋はいりません。', 'staff'], ['いらない。', null], ['いいです。', 'staff']]); });
  it('看不懂他写的：没有说法，但说了为什么，算答了；什么都没说不算', () => { expect(waysOf(s({ ways: [], note: '看不出想说什么' }))).toEqual({ ways: [], note: '看不出想说什么' }); expect(waysOf(s({ ways: [], note: '' }))).toBeNull(); });
  it('给了几种，一种都读不懂：不算', () => { expect(waysOf(s({ ways: [w('不用袋子')], note: '注意' }))).toBeNull(); });
});
describe('和文桑聊', () => {
  it('一句日文、一句中文、完没完', () => { expect(replyOf(s({ ja: '{保険証|ほけんしょう}はお{持|も}ちですか？', zh: '带保险证了吗？', end: false }))).toMatchObject({ ja: '保険証はお持ちですか？', end: false }); expect(replyOf(s({ ja: 'お{大事|だいじ}に。', zh: '保重。', end: true }))?.end).toBe(true); });
  it('说了中文、没给中文意思、长得不像一句话的，不要', () => { for (const x of [{ ja: '你好，请坐', zh: '你好' }, { ja: 'はい。' }, { ja: 'はい。'.repeat(80), zh: '好' }]) expect(replyOf(s(x))).toBeNull(); });
});
describe('看看哪几句能更自然', () => {
  const mine = ['袋がいりません', '一枚ください'], fix = { n: 1, better: '{袋|ふくろ}はいりません。', zh: '袋子不用。', why: '「不要这个」用「は」' };
  it('编号对上他说的那句', () => { expect(reviewOf(s({ fixes: [fix] }), mine)).toMatchObject([{ n: 0, said: '袋がいりません', hard: false }]); });
  it('明写着没有，就是没有；写了几条一条都对不上，是没答好', () => { expect(reviewOf(s({ fixes: [] }), mine)).toEqual([]); expect(reviewOf(s({ fixes: [{ ...fix, n: 9 }] }), mine)).toBeNull(); expect(reviewOf(s({ fixes: [{ ...fix, n: 2, better: '一枚、ください。' }] }), mine)).toBeNull(); });
  it('同一句只要一次，没说为什么的不要', () => { expect(reviewOf(s({ fixes: [fix, fix, { ...fix, n: 2, better: '一枚お願いします', why: '' }] }), mine)).toHaveLength(1); });
});
describe('复述', () => {
  const text = '昨日、病院に行きました。喉が痛いから薬をくれました。', fix = { said: '薬をくれました', hard: true, better: '{薬|くすり}をもらいました', zh: '拿了药', why: '「くれる」要说谁给的' };
  const good = { reached: 'part', got: '昨天去医院，有人给了药', fixes: [{ ...fix, said: '喉が痛いから', better: '{喉|のど}が{痛|いた}くて', hard: false }, fix], better: { ja: '{昨日|きのう}、{病院|びょういん}に{行|い}きました。', zh: '昨天去了医院。' } };
  it('会听不懂的排在前面', () => { const f = feedbackOf(s(good), text)!; expect(f.reached).toBe('part'); expect(f.fixes.map((x) => x.said)).toEqual(['薬をくれました', '喉が痛いから']); expect(f.better?.ja).toBe('昨日、病院に行きました。'); });
  it('没说听成什么、没写到没到：绝不说「能明白」', () => { expect(feedbackOf(s({ ...good, got: '' }), text)).toBeNull(); expect(feedbackOf(s({ ...good, reached: '能' }), text)).toBeNull(); expect(feedbackOf(s({ reached: 'yes', got: '去了医院' }), text)).toBeNull(); });
  it('他没讲过的话，不算他的错', () => { expect(feedbackOf(s({ ...good, fixes: [fix, { ...fix, said: '電話が飛びました' }] }), text)?.fixes).toHaveLength(1); expect(feedbackOf(s({ ...good, fixes: [{ ...fix, said: '電話' }] }), text)).toBeNull(); });
  it('每一处断开都不给结论', () => { const raw = s(good); for (let i = 1; i < raw.length; i++) expect(feedbackOf(raw.slice(0, i), text)).toBeNull(); });
});
