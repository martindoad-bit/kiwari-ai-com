import { describe, expect, it } from 'vitest';
import { chunksOf, segsOf, lapOf, loose, plainOf, readingOf, readingStyle, rubyParts, seams, splitParts, splitSegs, type Marked, splitRead } from './text';

describe('标在汉字上的读音', () => {
  it('拆成汉字和读音，别的字原样留着', () => {
    expect(rubyParts('{袋|ふくろ}ご{利用|りよう}ですかー？')).toEqual([['袋', 'ふくろ'], 'ご', ['利用', 'りよう'], 'ですかー？']);
    expect(rubyParts('はい、{108円|ひゃくはちえん}でーす。')).toEqual(['はい、', ['108円', 'ひゃくはちえん'], 'でーす。']);
    expect(rubyParts('お願いします')).toEqual(['お願いします']);
    expect(rubyParts('')).toEqual([]);
  });
  it('写坏了也不丢字', () => { expect(rubyParts('{袋|}と{|ふ}{袋').join('')).toBe('{袋|}と{|ふ}{袋'); });
  it('搜索时取回整句假名', () => {
    expect(readingOf('{袋|ふくろ}ご{利用|りよう}ですか？')).toBe('ふくろごりようですか？');
    expect(readingOf('はい、これです。')).toBe('はい、これです。');
    expect(readingOf('はい、\u200b{袋|ふくろ}で。')).toBe('はい、ふくろで。');
  });
  it('关了读音，换行点还在', () => { expect(plainOf('はい、\u200b{袋|ふくろ}を\u200bお{願|ねが}いします。')).toBe('はい、\u200b袋を\u200bお願いします。'); });
});

describe('读音比字宽时，往旁边的假名上搭', () => {
  /** 每个有读音的块：左右能不能搭 */
  const sides = (s: string) => chunksOf(s).flat().filter((x): x is Marked => typeof x !== 'string').map((m) => `${m.base}${m.start ? '←' : ''}${m.end ? '→' : ''}`);
  it('按换行点切块', () => {
    expect(chunksOf('はい、\u200b{袋|ふくろ}を').map((c) => c.map((x) => (typeof x === 'string' ? x : x.base)).join(''))).toEqual(['はい、', '袋を']);
    expect(chunksOf('')).toEqual([]);
  });
  it('两边是假名、标点就搭；有读音的块不搭；一句的开头往留白里伸', () => {
    expect(sides('お{願|ねが}いします。')).toEqual(['願←→']);
    expect(sides('はい、{袋|ふくろ}、これ')).toEqual(['袋←→']);
    expect(sides('はい、\u200b{袋|ふくろ}\u200bこれ')).toEqual(['袋←']);
    // 只隔一个逗号：前一块搭，后一块不搭，两边的读音不碰头
    expect(sides('お{客様|きゃくさま}、{3番|さんばん}')).toEqual(['客様←→', '3番']);
    expect(sides('お{客様|きゃくさま}、\u200b{3番|さんばん}へ')).toEqual(['客様←→', '3番→']);
    expect(sides('この{券売機|けんばいき}{横|よこ}の')).toEqual(['券売機←', '横→']);
    expect(sides('これは\u200b{108円|ひゃくはちえん}です')).toEqual(['108円←→']);
    expect(sides('{電車|でんしゃ}\u200b{番号|ばんごう}')).toEqual(['電車←', '番号']);
    expect(sides('{大丈夫|だいじょうぶ}です')).toEqual(['大丈夫←→']);
    expect(sides('カード{番号|ばんごう}')).toEqual(['番号←']);
  });
  it('搭多出来的一半，最多半个字；读音不比字宽就不搭', () => {
    const [m] = chunksOf('{108円|ひゃくはちえん}').flat() as Marked[];
    expect([m.n, m.w]).toEqual([7, expect.closeTo(2.74)]);
    expect(lapOf(m, 19)).toBe(9.5);
    expect(lapOf({ n: 3, w: 1 }, 19)).toBe(8);
    expect(lapOf({ n: 3, w: 1 }, 26)).toBe(4.5);
    expect(lapOf({ n: 2, w: 2 }, 19)).toBe(0);
  });
});

it('一眼认得的外文名头上不标读音，缩写照标；念法别处还要用，数据里留着', () => {
  const of = (r: string) => chunksOf(r).flat().map((x) => (typeof x === 'string' ? x : `${x.base}|${x.read}`));
  expect([of('{Suica|すいか}で。'), of('{LINE|らいん}{交換|こうかん}'), of('{Wi-Fi|わいふぁい}の'), of('{ATM|えーてぃーえむ}の'), of('{JR|じぇいあーる}{線|せん}'), of('{1K|わんけー}の')]).toEqual([['Suica', 'で。'], ['LINE', '交換|こうかん'], ['Wi-Fi', 'の'], ['ATM|えーてぃーえむ', 'の'], ['JR|じぇいあーる', '線|せん'], ['1K|わんけー', 'の']]);
  expect(readingOf('{Suica|すいか}で。')).toBe('すいかで。');
});

describe('读音怎么给', () => {
  const p = { ja: '袋ご利用ですか？', kana: 'ふくろごりようですか？' }, ruby = '{袋|ふくろ}ご{利用|りよう}ですか？';
  it('关着不给；开着标在汉字上；没有标好的退回整句一行', () => {
    expect(readingStyle({ ...p, ruby }, false)).toBeNull();
    expect(readingStyle({ ...p, ruby }, true)).toBe('mark');
    expect(readingStyle(p, true)).toBe('line');
  });
  it('没有汉字和数字的句子，不用再写一遍', () => {
    expect(readingStyle({ ja: 'はい、ポイントカードです。', kana: 'はい、ぽいんとかーどです。' }, true)).toBeNull();
    expect(readingStyle({ ja: 'The next station is Ginza.', kana: 'The next station is Ginza.' }, true)).toBeNull();
    expect(readingStyle({ ja: '3つ', kana: 'みっつ' }, true)).toBe('line');
    expect(readingStyle({ ja: 'はい、タッチで。', kana: 'はい、たっちで。', ruby: 'はい、\u200bタッチで。' }, true)).toBeNull();
  });
  it('题库一直用整句一行，片假名也写；一样的不重复', () => {
    expect(readingStyle({ ...p, ruby }, 'line')).toBe('line');
    expect(readingStyle({ ja: 'レシート', kana: 'れしーと' }, 'line')).toBe('line');
    expect(readingStyle({ ja: 'はい。', kana: 'はい' }, 'line')).toBeNull();
  });
});

describe('一句切成一个个能点的词', () => {
  const show = (l: Parameters<typeof segsOf>[0]) => segsOf(l).map((c) => c.map((x) => x.ja + (x.w ? `<${x.w}>` : '') + (x.g ? `(${x.g})` : '')).join('|'));
  it('词、说法、别的字分开，字一个不少', () => {
    const l = { ja: 'お名前を書いといてください。', ruby: 'お{名前|なまえ}を\u200b{書|か}いといて\u200bください。', w: [[0, 3, '名前'], [4, 9, '書く'], [9, 13, 'くださる']] as [number, number, string][], g: [[6, 9, 'teoku']] as [number, number, string][] };
    expect(show(l)).toEqual(['お名前<名前>|を', '書い<書く>|といて<書く>(teoku)', 'ください<くださる>|。']);
    expect(segsOf(l).flat().map((x) => x.ja).join('')).toBe(l.ja);
    expect(segsOf(l).flat().every((x) => l.ja.slice(x.s, x.e) === x.ja)).toBe(true);
  });
  it('词的边界落在一块汉字中间：整块归占得多的', () => {
    expect(show({ ja: '中央線です', ruby: '{中央線|ちゅうおうせん}です', w: [[0, 2, '中央'], [2, 3, '線']] })).toEqual(['中央線<中央>|です']);
  });
  it('没有读音、没有词的也不出错', () => { expect(show({ ja: 'はい。' })).toEqual(['はい。']); });
});
describe('读音特别长的分两行', () => {
  const of = (base: string, read: string) => splitRead({ read, n: [...read].length, w: [...base].reduce((n, c) => n + (/[!-~]/.test(c) ? 0.58 : 1), 0) });
  it('价钱、电话号码：在数字前面断', () => { expect(of('712', 'ななひゃくじゅうに')).toEqual(['ななひゃく', 'じゅうに']); expect(of('3690円', 'さんぜんろっぴゃくきゅうじゅうえん')).toEqual(['さんぜんろっぴゃく', 'きゅうじゅうえん']); expect(of('090-0482-3965', 'ぜろきゅうぜろぜろよんはちにさんきゅうろくご')).toEqual(['ぜろきゅうぜろぜろよん', 'はちにさんきゅうろくご']); });
  it('平常的词不分', () => { expect(of('救急車', 'きゅうきゅうしゃ')).toBeNull(); expect(of('108円', 'ひゃくはちえん')).toBeNull(); expect(of('大丈夫', 'だいじょうぶ')).toBeNull(); });
});
describe('太长的一块，从意思上能断的地方断', () => {
  const of = (ruby: string) => { const [c] = chunksOf(ruby); return splitParts(c, seams(c)).map((x) => x.map((p) => (typeof p === 'string' ? p : p.base)).join('')).join('｜'); };
  it('不断在词中间', () => {
    expect(of('お{待|ま}ちいただくかもしれません。')).toBe('お待ち｜いただく｜かもしれ｜ません。');
    expect(of('{確認|かくにん}していただけますか？')).toBe('確認して｜いただけ｜ますか？');
    expect(of('{読|よ}み{取|と}ってください。')).toBe('読み取って｜ください。');
    expect(of('お{一人様|ひとりさま}{1点|いってん}{限|かぎ}りです')).toBe('お一人様｜1点限り｜です');
    expect(of('{安|やす}くできますけどね')).toBe('安くでき｜ますけどね');
    expect(of('プレゼント{用|よう}ですか？')).toBe('プレゼント用｜ですか？');
    // 「いただけ」里的「だけ」、「おいしかった」里的「しか」不是那个词
    expect(of('お{気|き}に{召|め}していただけたら')).not.toContain('いた｜だけ'); expect(of('とてもおいしかったですね')).toBe('とてもおいしかった｜ですね');
    expect(of('パクチーですか？……')).toBe('パクチー｜ですか？……');
  });
  it('放得下的不动；切不开的长词原样留着', () => { expect(of('お{願|ねが}いします。')).toBe('お願いします。'); expect(of('インフォメーション')).toBe('インフォメーション'); expect(of('{090-0482-3965|ぜろきゅうぜろ}')).toBe('090-0482-3965'); });
  it('断开的地方，读音不再往右搭；词跨在两截上的，两半都还是它', () => {
    const [c] = chunksOf('ご{注文|ちゅうもん}お{決|き}まりでしょうか'), ps = splitParts(c, seams(c));
    expect(ps.length).toBeGreaterThan(1); for (const p of ps.slice(0, -1)) { const x = p.at(-1)!; expect(typeof x === 'string' || !x.end).toBe(true); }
    const l = { ja: 'お待ちいただくかもしれません。', ruby: 'お{待|ま}ちいただくかもしれません。', w: [[0, 7, '待つ']] as [number, number, string][] }, out = splitSegs(segsOf(l)[0]);
    expect(out.map((x) => x.map((y) => y.ja).join(''))).toEqual(['お待ち', 'いただく', 'かもしれ', 'ません。']);
    expect(out.flat().every((x) => l.ja.slice(x.s, x.e) === x.ja)).toBe(true); expect(out[1][0].w).toBe('待つ');
  });
  it('短的几截包在一起，长的各走各的', () => { expect(loose(chunksOf('お{待|ま}ちください。')[0])).toBe(false); expect(loose(chunksOf('お{待|ま}ちいただくかもしれません。')[0])).toBe(true); });
});
