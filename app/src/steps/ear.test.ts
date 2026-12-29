import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { common } from '../copy';
import { spoken, tellWhy } from './ear';

describe('没有录音，手机照哪一种写法念', () => {
  const at = (ja: string, kana?: string) => spoken({ ja, kana });
  it('整句照原文念：写成假名，助词 は、へ 会念成 ha、he', () => { for (const [ja, kana] of [['袋は要りません。', 'ふくろはいりません。'], ['駅へ行きます。', 'えきへいきます。'], ['現金で。', 'げんきんで。'], ['お弁当を温めますか', 'おべんとうをあたためますか']]) expect(at(ja, kana)).toBe(ja); });
  it('没有标点的短句，有助词的也照原文', () => { for (const [ja, kana] of [['今日は', 'きょうは'], ['下へ', 'したへ'], ['歯が痛い', 'はがいたい'], ['お会計は', 'おかいけいは']]) expect(at(ja, kana)).toBe(ja); });
  it('一个词念假名，汉字才不会念错；没有假名的念原文', () => { expect(at('入れる', 'はいれる')).toBe('はいれる'); expect(at('方', 'かた')).toBe('かた'); expect(at('歯医者', 'はいしゃ')).toBe('はいしゃ'); expect(at('はい', 'はい')).toBe('はい'); expect(at('トイレ')).toBe('トイレ'); });
  it('别处先挑好了再给过来的，这里不会又改回去', () => { expect(at('私は中国人です。', '私は中国人です。')).toBe('私は中国人です。'); });
  const file = new URL('../../site/content/vocab.json', import.meta.url);
  it.runIf(existsSync(file))('词库里的例句，没有一句念成假名', () => { const { words } = JSON.parse(readFileSync(file, 'utf8')) as { words: Record<string, { ex: { ja: string; kana?: string } }> }; for (const { ex } of Object.values(words)) if (/[。、？！]/.test(ex.ja)) expect(spoken(ex)).toBe(ex.ja); });
});

describe('放不出来，说哪一句', () => {
  const { blocked, cut, failed, off } = common.sound;
  /** kept：手机里存着这条 */
  const at = (why: string, onLine: boolean, kept = false) => { vi.stubGlobal('navigator', { onLine }); vi.stubGlobal('document', { baseURI: 'https://x.test/' }); vi.stubGlobal('caches', { match: async (url: string) => (kept && url === 'https://x.test/audio/items/a.mp3' ? {} : undefined) }); return tellWhy(why, 'items/a.mp3'); };
  afterEach(() => { vi.unstubAllGlobals(); });
  it('有网：播放怎么说就怎么说', async () => { for (const why of [blocked, cut, failed]) expect(await at(why, true)).toBe(why); });
  it('没网，手机里也没有：不叫他看网络，也不叫他再点', async () => { for (const why of [blocked, failed]) expect(await at(why, false)).toBe(off); });
  it('没网，可是存着的：没让放的，再点一次就有', async () => { expect(await at(blocked, false, true)).toBe(blocked); });
  it('没网时来电话断的，还说断了', async () => { expect(await at(cut, false)).toBe(cut); });
});
