import fs from 'node:fs';
import { expect, it } from 'vitest';
import { UNITS } from '../content';
import { chunks, wordsOf } from './zh';

const show = (s: string) => chunks(s).join('/');
it('词不从中间断', () => {
  expect(show('便利店和超市结账')).toBe('便利店/和超市/结账');
  expect(show('听懂怎么问袋子、积分卡、付款，用一两个词答完')).toBe('听懂/怎么/问袋子、/积分卡、/付款，/用一两个/词答完');
  expect(show('改约和取消')).toBe('改约/和取消');
});
it('标点跟着前面，开引号跟着后面；短的引号里不断', () => {
  expect(show('递出账单说一句「付这个」；听懂只能付现金、已经过期')).toContain('「付这个」；/听懂');
  expect(show('介绍自己（正式）')).toMatch(/（正式）$/);
});
it('括号、引号一开头就是标点的：标点留在里面，不挪到外面去', () => {
  expect(show('不是ます形（…的）')).toMatch(/\/（…的）$/);
  for (const [text, want] of [['已经（……了）', '已经/（……了）'], ['（……的）地方、部分', '（……的）/地方、/部分'], ['叫（……）；说', '叫/（……）；说'], ['说「……」的时候', '说/「……」的时候']]) expect(show(text)).toBe(want);
});
it('切开再拼起来，一个字不多、不少、不挪：内容里带括号、引号的每一句', () => {
  const all = new Set<string>(), walk = (x: unknown): void => { if (typeof x === 'string') { if (/[（「『《〈“‘([{]/.test(x) && /[\u4e00-\u9fff]/.test(x)) all.add(x); } else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  for (const f of ['forms', 'vocab', 'words', 'grammar', 'phrases', 'topics', 'long', 'asks', 'catalog']) walk(JSON.parse(fs.readFileSync(`../content/${f}.json`, 'utf8')));
  expect(all.size).toBeGreaterThan(1000); for (const s of all) expect(chunks(s).join('')).toBe(s);
});
it('中文里夹的日语不从中间断：连着的假名、挨着的前面那个汉字；中文自己的词照旧断', () => {
  for (const [text, want] of [['寒かったでしょう＝很冷吧', '寒かったでしょう/＝很/冷吧'], ['ください前面，用て形', 'ください/前面，/用て形'], ['静かでした', '静かでした'], ['静かな店', '静かな店'], ['接着变：読めます', '接着变：/読めます'], ['電話を切る＝挂电话', '電話を切る/＝挂/电话'],
    ['「ない」，不是ない', '「ない」，/不是/ない'], ['变成て形', '变成/て形'], ['跟着する变', '跟着/する变']]) expect(show(text)).toBe(want);
  const all = new Set<string>(), walk = (x: unknown, k = ''): void => { if (typeof x === 'string') { if (['zh', 'note', 'hint', 'why', 'title'].includes(k)) all.add(x); } else if (x && typeof x === 'object') for (const [kk, v] of Object.entries(x)) walk(v, Array.isArray(x) ? k : kk); };
  for (const f of ['forms', 'vocab', 'words', 'grammar', 'phrases', 'long', '1.1', '5.3']) walk(JSON.parse(fs.readFileSync(`../content/${f}.json`, 'utf8')));
  expect(all.size).toBeGreaterThan(1000); for (const s of all) expect(chunks(s).join('|')).not.toMatch(/[ぁ-ゖァ-ヺー]\|[ぁ-ゖァ-ヺー]/);
});
it('最后不剩一个字，第一块也不是一个字', () => {
  for (const u of Object.values(UNITS)) for (const s of [u.name, u.canDo]) {
    const c = chunks(s);
    expect(c.join('')).toBe(s);
    if (s.length > 3) for (const x of [c[0], c[c.length - 1]]) expect(x.replace(/[\p{P}\s]/gu, '').length, s).toBeGreaterThan(1);
  }
});
it('搜索用的词', () => { expect(wordsOf('便利店结账')).toEqual(['便利店', '结账']); });
it('数字和单位不从中间断开', () => {
  for (const [text, whole] of [['加热要 7 日元。', '7 日元'], ['你打 110，说有人受伤', '打 110'], ['请到第 3 页看一下', '第 3 页'], ['约好 9 点左右来', '9 点']] as const) {
    expect(chunks(text).join('')).toBe(text);
    expect(chunks(text).some((c) => c.includes(whole)), chunks(text).join('|')).toBe(true);
  }
});
