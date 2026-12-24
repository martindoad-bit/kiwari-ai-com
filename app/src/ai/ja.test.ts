import { describe, expect, it } from 'vitest';
import { BREAK } from '../ui/text';
import { bare, breaks, fill, flat, knownIn, pieces, readJa, tidy, voiceOf } from './ja';

const cuts = (s: string) => breaks(s).split(BREAK);
describe('AI 写的一句日文', () => {
  it('拆成原文、读音、整句假名', () => { expect(readJa('{袋|ふくろ}は{要|い}りません。')).toEqual({ ja: '袋は要りません。', ruby: `{袋|ふくろ}は${BREAK}{要|い}りません。`, read: 'ふくろはいりません。' }); });
  it('有汉字没标的，不给整句假名', () => { expect(readJa('袋は{要|い}りません。')?.read).toBeUndefined(); });
  it('全角括号、写成「袋（ふくろ）」的也认', () => { expect(readJa('｛袋｜ふくろ｝、いいです')?.ja).toBe('袋、いいです'); expect(readJa('領収書（りょうしゅうしょ）ください')?.read).toBe('りょうしゅうしょください'); });
  it('读音不是假名的，只留汉字', () => { expect(readJa('{袋|fukuro}です')).toMatchObject({ ja: '袋です' }); expect(readJa('{袋|fukuro}です')?.read).toBeUndefined(); });
  it('送假名标了两遍，去掉多的；「母は」不动', () => { expect(readJa('{要|いらない}らないです')?.read).toBe('いらないです'); expect(readJa('{母|はは}は')?.read).toBe('ははは'); });
  it('外面套着引号的去掉', () => { expect(readJa('「はい、どうぞ。」')?.ja).toBe('はい、どうぞ。'); });
  it('整句只有汉字的也是日文：标着读音，或者一看就是', () => { for (const x of ['{大丈夫|だいじょうぶ}？', '{了解|りょうかい}！', '{3時|さんじ}？']) expect(readJa(x)?.read).toBeTruthy(); for (const x of ['大丈夫？', '了解！', '3時？', '{本当|ほんとう}？']) expect(readJa(x)?.ja).toBeTruthy(); expect(readJa('没问题')).toBeNull(); expect(readJa('可以')).toBeNull(); });
  it('数字连着单位一起标', () => { expect(readJa('7時（しちじ）です')).toMatchObject({ ja: '7時です', read: 'しちじです' }); expect(readJa('1時30分（いちじさんじゅっぷん）に')?.read).toBe('いちじさんじゅっぷんに'); });
  it('中文里的括号不动，「」里的才改', () => { expect(tidy('意思是袋子（ふくろ）')).toBe('意思是袋子（ふくろ）'); expect(tidy('说「袋（ふくろ）」')).toBe('说「{袋|ふくろ}」'); });
  it('标到一半断了、没有假名、把中文填进来的、不是字的，都不要', () => { for (const x of ['{袋|ふく', '{袋|ふくろ}は{要', '我不要袋子', '这个是コーヒー吗', '', 3, null, undefined, ['はい']]) expect(readJa(x)).toBeNull(); });
});
describe('换行点', () => {
  it('标点后面、新的词前面', () => { expect(cuts('すみません、{袋|ふくろ}を{一|ひと}つください。')).toEqual(['すみません、', '{袋|ふくろ}を', '{一|ひと}つください。']); });
  it('「お願い」「ご利用」不拆开', () => { expect(cuts('お{願|ねが}いします')).toEqual(['お{願|ねが}いします']); expect(cuts('{袋|ふくろ}のご{利用|りよう}は')).toEqual(['{袋|ふくろ}の', 'ご{利用|りよう}は']); expect(cuts('{手帳|てちょう}はお{持|も}ちですか')).toEqual(['{手帳|てちょう}は', 'お{持|も}ちですか']); });
  it('「今日お休みを」断在「お」前面、「を」后面', () => { expect(cuts('{今日|きょう}お{休|やす}みをいただけますか？')).toEqual(['{今日|きょう}', 'お{休|やす}みを', 'いただけますか？']); expect(cuts('とてもお{世話|せわ}に')).toEqual(['とても', 'お{世話|せわ}に']); expect(cuts('なお{検討|けんとう}します').length).toBe(2); });
  it('「……」「？」连着的不拆', () => { expect(cuts('え……？そうですか。')).toEqual(['え……？', 'そうですか。']); });
  it('去掉换行点就是原来的', () => { const s = '{今日|きょう}はエアコンの{調子|ちょうし}が{悪|わる}くて、{見|み}てもらえますか？'; expect(breaks(s).replaceAll(BREAK, '')).toBe(s); });
});
describe('回答里夹着的日文', () => {
  it('「」里有假名的挑出来，中文的引号不动', () => {
    const xs = pieces('・「お{箸|はし}は」是说「筷子」，原形{付|つ}ける。');
    expect(xs.map((x) => ('zh' in x ? x.zh : `<${x.ja.ja}>`))).toEqual(['・', '<お箸は>', '是说「筷子」，原形', '<付ける>', '。']);
  });
  it('没有日文，就是一整段中文；标坏的当普通字', () => { expect(pieces('拿不准。')).toEqual([{ zh: '拿不准。' }]); expect(pieces('原形 {付|tsu}')).toEqual([{ zh: '原形 付' }]); });
});
it('短的词念假名，有「は」的、整句的念原样', () => { expect(voiceOf(readJa('{承|うけたまわ}る')!)).toBe('うけたまわる'); expect(voiceOf(readJa('{私|わたし}は')!)).toBe('私は'); expect(voiceOf(readJa('{袋|ふくろ}、いいです。')!)).toBe('袋、いいです。'); });
it('比句子不看标点和读音', () => { expect(flat('{袋|ふくろ}、いいです。')).toBe(flat('袋いいです')); expect(bare('{袋|ふくろ}')).toBe('袋'); });
describe('原句里核对过的读音', () => {
  const known = knownIn('{袋|ふくろ}は\u200bお{持|も}ちですか？{大丈夫|だいじょうぶ}です。');
  it('忘了标的补上，标过的不动', () => { expect(fill('袋は{要|い}りません、お持ちです', known)).toBe('{袋|ふくろ}は{要|い}りません、お{持|も}ちです'); expect(fill('{袋|ぶくろ}', known)).toBe('{袋|ぶくろ}'); });
  it('连着别的汉字的不补', () => { expect(fill('手袋、支持する、持参', known)).toBe('手袋、支持する、持参'); expect(fill('持ち、持って、大丈夫です', known)).toBe('{持|も}ち、{持|も}って、{大丈夫|だいじょうぶ}です'); });
  it('没有就不动', () => { expect(fill('袋です', knownIn('はい'))).toBe('袋です'); expect(knownIn(undefined)).toEqual([]); });
});
