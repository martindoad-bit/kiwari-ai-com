import { expect, it } from 'vitest';
// @ts-expect-error 工具是 mjs，没有类型
import { load } from '../build-course.mjs';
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
it('句子里有没有这个词：变了形的也认得', () => {
  for (const [ja, w] of [['寒くなりましたね。', 'なる'], ['電気がつきません。', 'つく'], ['来週も来ますね。', '来る'], ['もう少し静かに。', '静か'], ['食べました。', '食べる']]) expect(hasWord(ja, w), `${ja} ${w}`).toBe(true);
  expect(hasWord('どこですか？', '駅')).toBe(false);
});
