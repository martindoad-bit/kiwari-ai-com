import { expect, it } from 'vitest';
// @ts-expect-error 工具是 mjs，没有类型
import { audioOf, load } from '../build-course.mjs';
// @ts-expect-error 工具是 mjs，没有类型
import { check, checkTopics, hasWord } from './check.mjs';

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
type Say = { ja: string; zh: string }; type T = { id: string; title: string; lv: number; turns: { them: Say; tip: string; me: Say; alt: Say[] }[]; swaps: { at: number; from: string; to: Say[] }[]; whole: Say[]; back?: Say };
/** 改第一个话题，再只查话题 */
const topic = (f: (t: T, all: T[]) => void) => { const all = structuredClone(data.topics) as T[]; f(all[0], all); return checkTopics(all) as { bad: string[]; warn: string[] }; }, wrong = (f: (t: T, all: T[]) => void) => topic(f).bad.join('\n');
it('话题的反问：要是问话，不带称呼', () => {
  const back = (ja: string) => wrong((t) => { t.back = { ja, zh: '？' }; });
  expect(back('{何|なに}を {食|た}べましたか？')).toBe(''); expect(back('おいしいです。')).toMatch(/反问要是一句问话/); expect(back('{田中|たなか}さんは？')).toMatch(/不带称呼/);
});
it('话题：轮数、难度的先后、提示、别的答法不对，查得出来', () => {
  expect(wrong((t) => { t.turns = t.turns.slice(0, 1); })).toMatch(/有 1 轮，要 2 到 5 轮/); expect(wrong((t) => { t.lv = 3; })).toMatch(/要由易到难排/);
  expect(wrong((t) => { t.turns[0].tip = 'とても'; })).toMatch(/不露日文/); expect(wrong((t) => { t.turns[0].tip = t.turns[0].me.zh; })).toMatch(/等于给了答案/);
  expect(wrong((t) => { t.turns[0].alt = []; })).toMatch(/别的答法 0 种/); expect(wrong((t) => { t.turns[0].them.ja = '{寒|さむ}かったです。'; })).toMatch(/对方要用问话收尾/);
  expect(wrong((t) => { t.swaps[0].from = '海'; })).toMatch(/第 1 轮的示范里没有「海」/); expect(wrong((t) => { t.swaps.push(t.swaps[0]); })).toMatch(/有两处能换/);
});
it('话题：连起来的那段要有接头，不能是几句答案原样拼的', () => {
  expect(wrong((t) => { t.whole[2].ja = 'もう やみました。'; })).toMatch(/没有「それで」「でも」这样的接头/); expect(wrong((t) => { t.whole = t.whole.slice(0, 2); })).toMatch(/有 2 句，要 3 到 5 句/);
  expect(wrong((t) => { t.whole = t.turns.map((r) => r.me); })).toMatch(/等于没连/);
});
it('话题：口气、不碰的事、中文里的「我」，查得出来；「大丈夫」不是「夫」', () => {
  const me = (ja: string, zh = '嗯。') => wrong((t) => { t.turns[0].me = { ja, zh }; t.swaps = []; });
  expect(me('{寒|さむ}かった。')).toMatch(/不是です、ます/); expect(me('はい、 {仕事|しごと}でした。')).toMatch(/不碰的事/); expect(me('はい、 {大丈夫|だいじょうぶ}です。')).toBe(''); expect(me('はい、 {寒|さむ}いです。', '我冷。')).toMatch(/不写「我」/);
  expect(me('はい、とても {寒|さむ}いです。')).toMatch(/标点后面要空半格/);
});
it('话题：对方和自己说了同一句是错（录音只有一条）；两个话题里撞了只提醒', () => {
  expect(wrong((t) => { t.back = t.turns[1].them; })).toMatch(/声音会串/);
  const r = topic((_, all) => { all[1].back = all[0].back; }); expect(r.bad).toEqual([]); expect(r.warn.join('\n')).toMatch(/声音会串/);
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
