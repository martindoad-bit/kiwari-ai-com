import { describe, expect, it } from 'vitest';
import grammar from '../../site/content/grammar.json';
import words from '../../site/content/words.json';
import type { SearchRow } from '../content';
import type { Say, Word } from '../types';
import { filledOf, guess, keyFor, lineLike, lookUp } from './book-fill';

const W = words as Record<string, Word>, G = grammar as unknown as Record<string, Say>;
describe('加一条', () => {
  it('先查词典：写法一样的在前；只写假名的，读音一样的也给；说法带不带「〜」都行', () => {
    expect(lookUp('袋', W, G)[0]).toMatchObject({ kind: 'word', ja: '袋', read: 'ふくろ' });
    expect(lookUp('ふくろ', W, G).map((x) => x.ja)).toContain('袋');
    expect(lookUp(' 〜といて ', W, G)[0]).toMatchObject({ kind: 'say', ja: '〜といて' });
    expect(lookUp('といて', W, G)[0]).toMatchObject({ kind: 'say', ja: '〜といて' });
    expect(lookUp('レシート', W, G)[0].ja).toBe('レシート');
    expect(lookUp('ありえない組み合わせ', W, G)).toEqual([]); expect(lookUp('。', W, G)).toEqual([]);
  });
  it('对话里一模一样的一句：标点、汉字还是假名不管；太短的、问法里的不要', () => {
    const rows: SearchRow[] = [['1.1-Q1', 0, '袋はご利用ですか？', '要袋子吗？', '{袋|ふくろ}はご{利用|りよう}ですか？'], ['1.1-01', 2, '袋はご利用ですか？', '需要袋子吗？', '{袋|ふくろ}はご{利用|りよう}ですか？'], ['1.1-02', 0, 'はい。', '好。', 'はい。']];
    for (const q of ['袋はご利用ですか', 'ふくろはごりようですか']) expect(lineLike(q, rows)).toMatchObject({ line: { id: '1.1-01', i: 2 }, zh: '需要袋子吗？' });
    expect(lineLike('はい', rows)).toBeNull(); expect(lineLike('袋はご利用', rows)).toBeNull();
  });
  it('自己加的词、说法，跟对话里的对上', () => {
    const n = (id: string, ja: string, kind: 'word' | 'say' | 'line' = 'word') => keyFor({ id, ja, kind }, W, G);
    expect([n('w:x', 'x'), n('o:1', '袋'), n('o:2', 'といて', 'say'), n('o:3', 'なにこれ'), n('o:4', '袋', 'line')]).toEqual(['w:x', 'w:袋', 'g:toku', null, null]);
  });
  it('猜是哪一种', () => { expect(['袋', '〜といて', '袋はいりますか？', 'よろしかったでしょうか'].map(guess)).toEqual(['word', 'say', 'line', 'line']); });
  it('文桑填的：外面包着字也读得出来；缺一样、断在半截、有汉字没标读音，都不要', () => {
    const ok = { ok: true, kind: 'line', ja: '{黄色|きいろ}い{線|せん}の{内側|うちがわ}', zh: '黄线以内', use: '车站广播。' }, of = (x: object) => filledOf(JSON.stringify(x));
    expect(filledOf('```json\n' + JSON.stringify(ok) + '\n```')).toMatchObject({ kind: 'line', ja: '黄色い線の内側', read: 'きいろいせんのうちがわ', zh: '黄线以内', why: '车站广播。' });
    expect(of(ok)!.ruby!.replaceAll('\u200b', '')).toBe(ok.ja);
    expect(of({ ...ok, kind: 'word', ja: '{改札|かいさつ}' })).toMatchObject({ ja: '改札', read: 'かいさつ', ruby: '{改札|かいさつ}' });
    expect(of({ ...ok, ja: 'やばい', kind: '?' })).toEqual({ kind: 'word', ja: 'やばい', read: 'やばい', zh: '黄线以内', why: '车站广播。' });
    for (const bad of [{ ...ok, zh: '' }, { ...ok, use: undefined }, { ...ok, ja: '{黄色|きいろ}い線' }, { ...ok, ja: '改札' }, { ...ok, ja: '' }, { ok: false }]) expect(of(bad)).toBeNull();
    expect(filledOf(JSON.stringify(ok).slice(0, 40))).toBeNull(); expect(filledOf('不知道')).toBeNull();
  });
});
