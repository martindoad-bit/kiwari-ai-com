import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CourseWord } from '../course';
import { spoken } from './ear';

describe('没有录音，手机照哪一种写法念', () => {
  const at = (ja: string, kana?: string) => spoken({ ja, kana });
  it('整句照原文念：写成假名，助词 は、へ 会念成 ha、he', () => { for (const [ja, kana] of [['袋は要りません。', 'ふくろはいりません。'], ['駅へ行きます。', 'えきへいきます。'], ['現金で。', 'げんきんで。'], ['お弁当を温めますか', 'おべんとうをあたためますか']]) expect(at(ja, kana)).toBe(ja); });
  it('没有标点的短句，有助词的也照原文', () => { for (const [ja, kana] of [['今日は', 'きょうは'], ['下へ', 'したへ'], ['歯が痛い', 'はがいたい'], ['お会計は', 'おかいけいは']]) expect(at(ja, kana)).toBe(ja); });
  it('一个词念假名，汉字才不会念错；没有假名的念原文', () => { expect(at('入れる', 'はいれる')).toBe('はいれる'); expect(at('方', 'かた')).toBe('かた'); expect(at('歯医者', 'はいしゃ')).toBe('はいしゃ'); expect(at('はい', 'はい')).toBe('はい'); expect(at('トイレ')).toBe('トイレ'); });
  it('课程那边先挑好了再给过来的，这里不会又改回去', () => { expect(at('私は中国人です。', '私は中国人です。')).toBe('私は中国人です。'); });
  const file = new URL('../../site/content/course.json', import.meta.url);
  it.runIf(existsSync(file))('课程里的例句，没有一句念成假名', () => { const { words } = JSON.parse(readFileSync(file, 'utf8')) as { words: Record<string, CourseWord> }; for (const { ex } of Object.values(words)) if (/[。、？！]/.test(ex.ja)) expect(spoken(ex)).toBe(ex.ja); });
});
