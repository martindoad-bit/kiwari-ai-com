import { expect, it } from 'vitest';
// @ts-expect-error 工具是 mjs，没有类型
import { audioOf, load } from '../build-course.mjs';
// @ts-expect-error 工具是 mjs，没有类型
import { check, hasWord } from './check.mjs';

const data = load();
/** 改一份稿的副本再查 */
const after = (f: (d: typeof data) => void) => { const d = { ...data, src: structuredClone(data.src), lessons: structuredClone(data.lessons), topics: structuredClone(data.topics) }; f(d); return check(d) as { bad: string[]; warn: string[] }; };

it('现在的稿没有错', () => { expect(check(data).bad).toEqual([]); });
it('词重了、少了、分错了组，查得出来', () => {
  expect(after((d) => { d.src.sets[0].words[0] = 'これ'; }).bad.join('\n')).toMatch(/これ　1-1 和 1-2 都有/);
  expect(after((d) => { d.src.sets[59].words.pop(); }).bad.join('\n')).toMatch(/w-40　有 24 个词/);
  expect(after((d) => { d.lessons[0].words[0] = '買う'; }).bad.join('\n')).toMatch(/1-01　買う 不在这一组/);
  expect(after((d) => { d.dict = { ...d.dict }; delete d.dict['似合う']; }).bad.join('\n')).toMatch(/似合う 没有读音或中文/); // 词典里没有，稿里也没写
  expect(after((d) => { d.src.words['似合う'].ex = '1.1-01/1'; }).bad.join('\n')).toMatch(/似合う　例句里没有它/);
});
it('正文：题数、选项、长度、标记不对是错；没教过的词、后面才教的说法只提醒', () => {
  const body = (f: (l: { hear: { opts: string[]; say: { ja: string }; vs: { zh: string } }[]; say: { ja: string; zh: string }[]; note: string[] }) => void) => after((d) => f(d.lessons[0]));
  expect(body((l) => { l.hear.pop(); }).bad.join('\n')).toMatch(/听差别 2 题/);
  expect(body((l) => { l.hear[0].opts[0] = '要。'; }).bad.join('\n')).toMatch(/一字不差/);
  expect(body((l) => { l.hear[0].vs.zh = '别的'; }).bad.join('\n')).toMatch(/拿来比的那句/);
  expect(body((l) => { l.say[0].ja = '昨日です。'; }).bad.join('\n')).toMatch(/有字没标读音/);
  expect(body((l) => { l.say[0].ja = 'すみません、すみません、すみません、すみません。'; }).bad.join('\n')).toMatch(/太长/);
  const r = body((l) => { l.say[0].ja = '{映画|えいが}を ください。'; });
  expect(r.bad).toEqual([]); expect(r.warn.join('\n')).toMatch(/还没教过 映画/); expect(r.warn.join('\n')).toMatch(/用了后面才教的 〜をください/);
});
it('话题的反问：要是问话，不带称呼', () => {
  const back = (ja: string) => after((d) => { d.topics[0].back = { ja, zh: '？' }; }).bad.join('\n');
  expect(back('{何|なに}を {食|た}べましたか？')).toBe(''); expect(back('おいしいです。')).toMatch(/反问要是一句问话/); expect(back('{田中|たなか}さんは？')).toMatch(/反问不带称呼/);
});
it('「听差别」的两句可能不是一个人念的，提醒', () => {
  // 1-01：第 2 题两句对话里都有；第 3 题只有前一句有，后一句要自己配
  const tips = (has: string[], cast: object) => after((d) => { d.cast = cast; d.has = (f: string) => has.map(audioOf).includes(f); }).warn.filter((w) => /^1-01　听差别的两句/.test(w)).join('\n');
  const ask = 'お願いします。', fine = 'すみません、大丈夫です。', no7 = { also: [{ ja: ask, voice: 'No7' }] };
  expect(tips([], {})).toMatch(/都是对话里的录音.*大丈夫です。／お願いします。$/); // 第 3 题还没配齐，不说
  expect(tips([], no7)).toMatch(/「お願いします。」要另配，还没配/); expect(tips([ask], no7)).toBe('');
  expect(tips([ask, fine], no7)).toMatch(/一句另配、一句是对话里的，没写照谁的声音配：すみません、お願いします。／すみません、大丈夫です。$/);
  expect(tips([ask, fine], { ...no7, voices: { [fine]: { voice: 'WhiteCUL' } } })).toBe('');
  expect(tips([ask, '大丈夫です。'], no7)).toMatch(/另配的声音不一样（没写／No7）/);
});
it('句子里有没有这个词：变了形的也认得', () => {
  for (const [ja, w] of [['寒くなりましたね。', 'なる'], ['電気がつきません。', 'つく'], ['来週も来ますね。', '来る'], ['もう少し静かに。', '静か'], ['食べました。', '食べる']]) expect(hasWord(ja, w), `${ja} ${w}`).toBe(true);
  expect(hasWord('どこですか？', '駅')).toBe(false);
});
