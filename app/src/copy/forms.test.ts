/** 变形的字：每种形都有名字，错在哪一种一句、说的是真的。代码和参数照 src/forms/ask.ts 的 Why */
import { describe, expect, it } from 'vitest';
import { common, forms, home, place } from '.';

type Word = Parameters<typeof forms.why>[1];
const v = (ja: string, kana: string, type: Word['type']): Word => ({ ja, kana, of: 'verb', type }), a = (ja: string, kana: string, type: 1 | 2): Word => ({ ja, kana, of: 'adj', type });
const yomu = v('読む', 'よむ', 1), kaeru = v('帰る', 'かえる', 1), tsukuru = v('作る', 'つくる', 1), taberu = v('食べる', 'たべる', 2), okiru = v('起きる', 'おきる', 2), suru = v('する', 'する', 3), study = v('勉強する', 'べんきょうする', 3), kuru = v('来る', 'くる', 3), takai = a('高い', 'たかい', 1), shizuka = a('静か', 'しずか', 2);
const VERB = ['type', 'masu', 'te', 'ta', 'nai', 'dic', 'can', 'yo', 'ba', 'do', 'pass', 'make'], ADJ = ['a-nai', 'a-ta', 'a-te', 'a-ku', 'a-na'];

it('十七种形都有名字、有题面；动词、形容词各自里头不重名；没有的给空的', () => {
  for (const ids of [VERB, ADJ]) { const xs = ids.map(forms.name); expect(xs.every(Boolean)).toBe(true); expect(new Set(xs).size).toBe(ids.length); }
  expect(forms.name('没有')).toBe('');
  expect(['type', 'te', 'dic', 'a-nai', 'a-ku', 'a-na'].map(forms.ask)).toEqual(['这是哪一类？', '变成て形', '变回辞书形', '变成否定形', '后面要接动词', '后面要接名词']);
});
it('形容词的题面、按钮不露答案：名字里没有键上的字', () => { for (const id of ADJ) for (const s of [forms.ask(id), forms.page.go(id)]) expect(s).not.toMatch(/くない|じゃない|かった|だった|くて|よく|[くになで]/); });

describe('错在哪', () => {
  it('这个词尾该变什么。る结尾的一类、二类不一样，先说是哪一类；别的词不说', () => {
    expect(forms.why({ code: 'rule', ends: ['む', 'ぶ', 'ぬ'], to: ['んで'] }, yomu)).toBe('む、ぶ、ぬ → んで');
    expect(forms.why({ code: 'rule', ends: ['る'], to: ['て'] }, taberu)).toBe('食べる是二类：る → て'); expect(forms.why({ code: 'rule', ends: ['う', 'つ', 'る'], to: ['って'] }, kaeru)).toBe('帰る是一类：う、つ、る → って');
    expect(forms.why({ code: 'rule', ends: ['る'], to: ['れば'], any: true }, taberu)).toBe('る → れば');
    expect(forms.why({ code: 'rule', ends: [''], to: ['じゃない'] }, shizuka)).toBe('直接加じゃない'); expect(forms.why({ code: 'rule', ends: ['い'], to: ['くない'] }, takai)).toBe('い → くない');
  });
  it('就差那两点：写出对的是哪个、他点的是哪个，漏了和多了不写反', () => {
    const of = (end: string, to: string, more: boolean) => forms.why({ code: 'voice', ends: [end], to: [to], more }, yomu);
    expect([of('む', 'んで', false), of('ぐ', 'いで', false), of('ぐ', 'ぎます', false), of('ぐ', 'げば', false)]).toEqual(['是で，不是て：む → んで', '是で，不是て：ぐ → いで', '是ぎ，不是き：ぐ → ぎます', '是げ，不是け：ぐ → げば']);
    expect([of('く', 'いて', true), of('く', 'きます', true), of('く', 'け', true), of('く', 'けば', true)]).toEqual(['是て，不是で：く → いて', '是き，不是ぎ：く → きます', '是け，不是げ：く → け', '是け，不是げ：く → けば']);
  });
  it('乱粘「して」', () => expect(forms.why({ code: 'suru', word: '読む' }, yomu)).toBe('読む自己就是动词，不加する'));
  it('认错了类：说得出凭什么', () => {
    expect([forms.why({ code: 'as2', word: '帰る', like: true }, kaeru), forms.why({ code: 'as2', word: '作る', like: false }, tsukuru), forms.why({ code: 'as2', word: '読む', like: false }, yomu)]).toEqual(['帰る看着像二类，其实是一类', '作る是一类：る前面的音不是 i、e', '読む是一类：结尾不是る']);
    expect([forms.why({ code: 'as1', word: '食べる' }, taberu), forms.why({ code: 'as1', word: '起きる' }, okiru)]).toEqual(['食べる是二类：る前面的音是 e', '起きる是二类：る前面的音是 i']);
  });
  it('分三类', () => {
    const of = (w: Word, got: number, like = false) => forms.why({ code: 'type', word: w.ja, type: w.type, got, like }, w);
    expect([of(kaeru, 2, true), of(yomu, 2), of(okiru, 1), of(yomu, 3)]).toEqual(['帰る看着像二类，其实是一类', '読む是一类：结尾不是る', '起きる是二类：る前面的音是 i', '読む是一类，三类只有来る和带する的']);
    expect([of(suru, 1), of(study, 1), of(kuru, 2)]).toEqual(['带する的都是三类', '带する的都是三类', '三类只有来る和带する的']);
  });
  it('自己一套的，按 base 分开说；不认识的也有一句', () => {
    const of = (base: string, w: Word) => forms.why({ code: 'odd', word: w.ja, base }, w), all = [of('いく', v('行く', 'いく', 1)), of('ある', v('ある', 'ある', 1)), of('いい', a('いい', 'いい', 1)), of('する', suru), of('する', study), of('くる', kuru), of('とう', v('問う', 'とう', 1))];
    expect(new Set(all).size).toBe(7); expect(all[0]).toMatch(/行って、行った/); expect(all[1]).toMatch(/就是ない/); expect(all[4]).toBe('勉強する是三类，跟着する变'); expect(all[6]).toBe('問う不照规则变，单独记');
  });
  it('形容词：い的、な的弄反了，多加了の', () => {
    expect([forms.why({ code: 'asI', word: 'きれい' }, a('きれい', 'きれい', 2)), forms.why({ code: 'asI', word: '静か' }, shizuka), forms.why({ code: 'asNa', word: '高い' }, takai)]).toEqual(['きれい看着像い形容词，其实是な形容词', '静か是な形容词，不照い形容词变', '高い是い形容词，不照な形容词变']);
    expect([forms.why({ code: 'no', word: '高い' }, takai), forms.why({ code: 'no', word: '静か' }, shizuka)]).toEqual(['高い直接接名词，不加の', '静か接名词加な，不加の']);
  });
  it('用错了形：两种都写出来，各说各的，看得出差别；320 宽、最大字号两行放得下；「…」不紧挨括号（ui/zh.ts 会挪出去）', () => {
    const use = (want: string, got: string) => forms.why({ code: 'use', want, got }, yomu);
    expect([use('te', 'masu'), use('ta', 'te'), use('a-ku', 'a-te')]).toEqual(['是て形（后面接着说），不是ます形（客气地收尾）', '是た形（做了、做过），不是て形（正在…）', '是接动词，不是て形（又…又…）']);
    for (const ids of [VERB.slice(1), ADJ]) for (const want of ids) for (const got of ids) if (want !== got) { const s = use(want, got), [x, y] = s.slice(1).split('，不是'); expect(x.startsWith(forms.name(want)) && y.startsWith(forms.name(got)), s).toBe(true); expect(x, s).not.toBe(y); expect(s.length, s).toBeLessThan(25); expect(s).not.toContain('（…'); }
  });
  it('也说得通的：写原句里的那个字', () => expect(forms.also('帰ります')).toBe('也对，原句用的是帰ります'));
});
it('一条规则：没有词尾的是直接加，不用变的说不用变', () => expect([forms.arrow(['む'], ['みます']), forms.arrow([''], ['な']), forms.arrow(['い'], ['い'])]).toEqual(['む → みます', '直接加な', 'い不用变']));
it('寺子屋里那两条：没练过的举例子，练过的写学到哪；不认识的形当没练过', () => {
  expect([forms.line('verb', null), forms.line('verb', 'te'), forms.line('adj', 'a-ku')]).toEqual(['把読む变成読んで、読んだ', '学到て形', '学到接动词']); expect(forms.line('adj', '没有')).toBe(forms.line('adj', null));
  expect(new Set(Object.values(place.groups)).size).toBe(4); expect(home.subs[0]).toContain(forms.title.verb);
});
it('一组做完的标题：一个都没对的不写 0，只有一个的不写「都」', () => {
  expect([[17, 20], [20, 20], [0, 3], [1, 1]].map(([ok, all]) => forms.over.title(ok, all))).toEqual(['这一组 20 题，17 题一次答对', '20 题都答对了', '这一组做完了', '答对了']);
  expect([[7, 10], [10, 10], [0, 10], [1, 1]].map(([ok, all]) => forms.say.over(ok, all))).toEqual(['这一组 10 个词，7 个五种形都说对了', '10 个词都说对了', '这一组做完了', '说对了']);
});
it('怎么算已掌握：跟裁决 146 对得上，小签是同一个叫法', () => { for (const w of ['五次', '不全在同一天', '答错', common.names.known, common.names.learning]) expect(forms.page.about).toContain(w); expect(Object.values(forms.state)).toEqual([common.names.learning, common.names.known]); });
