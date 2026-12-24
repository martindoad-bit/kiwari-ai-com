import { describe, expect, it } from 'vitest';
import type { Clip } from '../types';
import { cut, noteOf, picksAt, wordsIn } from './cut';

const B = '\u200b';
describe('切出一截', () => {
  const l = { ja: 'ここに書いといてください。', ruby: `ここに${B}{書|か}いといて${B}ください。` };
  it('读音跟着走，换行点留着', () => {
    expect(cut(l, 3, 8)).toEqual({ ja: '書いといて', ruby: '{書|か}いといて', read: 'かいといて' });
    expect(cut(l, 3, 12)).toEqual({ ja: '書いといてください', ruby: `{書|か}いといて${B}ください`, read: 'かいといてください' });
  });
  it('没有汉字的，不带 ruby', () => expect(cut(l, 0, 2)).toEqual({ ja: 'ここ', read: 'ここ' }));
  it('切在一块汉字中间，不知道怎么念', () => expect(cut({ ja: '今朝、38度でした。', ruby: '{今朝|けさ}、{38度|さんじゅうはちど}でした。' }, 5, 6)).toEqual({ ja: '度', read: null }));
  it('没有标读音的句子', () => expect(cut({ ja: 'はい、そうです。' }, 0, 2).read).toBe('はい'));
  it('编辑挑的，搭着才算', () => {
    const p = { line: 2, ja: '待っててください', base: '〜ててください', zh: '', why: '', s: 14 };
    expect(picksAt({ picks: [p] }, 2, 14, 17)).toEqual([p]);
    expect(picksAt({ picks: [p] }, 2, 10, 14)).toEqual([]);
    expect(picksAt({ picks: [p] }, 1, 14, 17)).toEqual([]);
  });
  it('记句子里的那一截：日文、读音、中文是同一处的，原形另外写', () => {
    const clip = { id: '8.6-02', lines: [{ ja: 'かばんは変わってません。', zh: '', ruby: 'かばんは{変|か}わってません。', recording: 'x' }], picks: [{ line: 0, ja: '変わってません', base: '変わる', zh: '没变', why: '', s: 4, w: '変わる' }] } as unknown as Clip;
    expect(noteOf(clip, clip.picks![0])).toMatchObject({ id: 'w:変わる', kind: 'word', ja: '変わってません', base: '変わる', read: 'かわってません', ruby: '{変|か}わってません', zh: '没变' });
  });});
describe('没有切好词的句子，从词典里找', () => {
  const w = (read: string) => ({ read, zh: '' }), dict = { 袋: w('ふくろ'), 利用: w('りよう'), 付ける: w('つける'), 付く: w('つく'), 願う: w('ねがう'), レジ: w('れじ'), カード: w('かーど'), 開く: w('ひらく'), 開ける: w('あける'), はい: w('はい'), 番: w('ばん') };
  const go = (l: { ja: string; ruby?: string }) => wordsIn(l, dict).map(([s, e, k]) => [l.ja.slice(s, e), k]);
  it('名词、变了形的动词', () => { expect(go({ ja: '袋、お付けしますか？', ruby: `{袋|ふくろ}、${B}お{付|つ}けしますか？` })).toEqual([['袋', '袋'], ['付け', '付ける']]); expect(go({ ja: 'お願いします', ruby: 'お{願|ねが}いします' })).toEqual([['願', '願う']]); });
  it('读音对不上的不给', () => { expect(go({ ja: 'レジ袋', ruby: 'レジ{袋|ぶくろ}' })).toEqual([['レジ', 'レジ']]); expect(go({ ja: '開きます', ruby: '{開|あ}きます' })).toEqual([]); });
  it('只是一个长词的头，不给；平假名不猜', () => { expect(go({ ja: 'レジスターと番号', ruby: 'レジスターと{番号|ばんごう}' })).toEqual([]); expect(go({ ja: 'はい、カードで' })).toEqual([['カード', 'カード']]); });
});
