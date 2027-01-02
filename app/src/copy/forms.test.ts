/** 变形的字：每种形都有名字，错在哪一种一句、说的是真的。代码和参数照 src/forms/ask.ts 的 Why */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canLine, judge, line } from '../forms/ask';
import { bookOf } from '../forms/book';
import type { FormsData } from '../forms/data';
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
    expect(forms.why({ code: 'rule', ends: [''], to: ['じゃない'] }, shizuka)).toBe('静か是な形容词：直接加じゃない'); expect(forms.why({ code: 'rule', ends: ['い'], to: ['くない'] }, takai)).toBe('い → くない');
  });
  it('就差那两点：写出对的是哪个、他点的是哪个，漏了和多了不写反', () => {
    const of = (end: string, to: string, more: boolean) => forms.why({ code: 'voice', ends: [end], to: [to], more }, yomu);
    expect([of('む', 'んで', false), of('ぐ', 'いで', false), of('ぐ', 'ぎます', false), of('ぐ', 'げば', false)]).toEqual(['是で，不是て：む → んで', '是で，不是て：ぐ → いで', '是ぎ，不是き：ぐ → ぎます', '是げ，不是け：ぐ → げば']);
    expect([of('く', 'いて', true), of('く', 'きます', true), of('く', 'け', true), of('く', 'けば', true)]).toEqual(['是て，不是で：く → いて', '是き，不是ぎ：く → きます', '是け，不是げ：く → け', '是け，不是げ：く → けば']);
  });
  it('乱粘「して」：说完不加する，还说该变什么；没带那一对的，只说前半句', () => expect([forms.why({ code: 'suru', word: '急ぐ', ends: ['ぐ'], to: ['いだ'] }, v('急ぐ', 'いそぐ', 1)), forms.why({ code: 'suru', word: '読む' }, yomu)]).toEqual(['急ぐ自己就是动词，不加する：ぐ → いだ', '読む自己就是动词，不加する']));
  it('乱粘「して」：る结尾的说是哪一类；す结尾的说是す自己变来的，别的地方也这么说', () => {
    const neru = v('寝る', 'ねる', 2), sagasu = v('探す', 'さがす', 1);
    expect([forms.why({ code: 'suru', word: '寝る', ends: ['る'], to: ['て'] }, neru), forms.why({ code: 'suru', word: '帰る', ends: ['る'], to: ['って'] }, kaeru), forms.why({ code: 'suru', word: '来る', ends: ['くる'], to: ['きて'] }, kuru)]).toEqual(['寝る是二类，不加する：る → て', '帰る是一类，不加する：る → って', '来る自己就是动词，不加する：くる → きて']);
    expect([forms.why({ code: 'rule', ends: ['す'], to: ['して'] }, sagasu), forms.why({ code: 'rule', ends: ['す'], to: ['します'] }, sagasu), forms.why({ code: 'suru', word: '探す', ends: ['す'], to: ['さない'] }, sagasu), forms.why({ code: 'suru', word: '探す', ends: ['します'], to: ['す'] }, sagasu)]).toEqual(['探す是把す变成して，不是加上去', '探す是把す变成します，不是加上去', '探す是把す变成さない，不加する', '探す自己就是动词，不加する：します → す']);
    expect(forms.why({ code: 'rule', ends: ['す'], to: ['さない'] }, sagasu)).toBe('す → さない');
  });
  it('认错了类、自己一套的、い的な的弄反了：后面都接着该变什么', () => {
    expect([forms.why({ code: 'as2', word: '帰る', like: true, ends: ['る'], to: ['って'] }, kaeru), forms.why({ code: 'as1', word: '食べる', ends: ['る'], to: ['て'] }, taberu), forms.why({ code: 'odd', word: '来る', base: 'くる', ends: ['くる'], to: ['きて'] }, kuru)]).toEqual(['帰る看着像二类，其实是一类：る → って', '食べる是二类，る前面的音是 e：る → て', '来る是三类，单独记：くる → きて']);
    expect([forms.why({ code: 'asI', word: '静か', ends: [''], to: ['じゃない'] }, shizuka), forms.why({ code: 'asNa', word: '高い', ends: ['い'], to: ['くない'] }, takai), forms.why({ code: 'asNa', word: '高い', ends: ['い'], to: ['い'] }, takai)]).toEqual(['静か是な形容词：直接加じゃない', '高い是い形容词：い → くない', '高い是い形容词：い不用变']);
  });
  it('认错了类：说得出凭什么', () => {
    expect([forms.why({ code: 'as2', word: '帰る', like: true }, kaeru), forms.why({ code: 'as2', word: '作る', like: false }, tsukuru), forms.why({ code: 'as2', word: '読む', like: false }, yomu)]).toEqual(['帰る看着像二类，其实是一类', '作る是一类，る前面的音不是 i、e', '読む是一类，结尾不是る']);
    expect([forms.why({ code: 'as1', word: '食べる' }, taberu), forms.why({ code: 'as1', word: '起きる' }, okiru)]).toEqual(['食べる是二类，る前面的音是 e', '起きる是二类，る前面的音是 i']);
  });
  it('分三类', () => {
    const of = (w: Word, got: number, like = false) => forms.why({ code: 'type', word: w.ja, type: w.type, got, like }, w);
    expect([of(kaeru, 2, true), of(yomu, 2), of(okiru, 1), of(yomu, 3)]).toEqual(['帰る看着像二类，其实是一类', '読む是一类，结尾不是る', '起きる是二类，る前面的音是 i', '読む是一类，三类只有来る和带する的']);
    expect([of(suru, 1), of(study, 1), of(kuru, 2)]).toEqual(['带する的都是三类', '带する的都是三类', '三类只有来る和带する的']);
  });
  it('自己一套的，按 base 分开说；不认识的也有一句', () => {
    const of = (base: string, w: Word) => forms.why({ code: 'odd', word: w.ja, base }, w), all = [of('いく', v('行く', 'いく', 1)), of('ある', v('ある', 'ある', 1)), of('いい', a('いい', 'いい', 1)), of('する', suru), of('する', study), of('くる', kuru), of('とう', v('問う', 'とう', 1))];
    expect(new Set(all).size).toBe(7); expect(all[0]).toMatch(/行く例外/); expect(all[1]).toMatch(/不说あらない/); expect(all[4]).toBe('勉強する是三类，跟着する变'); expect(all[6]).toBe('問う不照规则变，单独记');
  });
  it('形容词：い的、な的弄反了，多加了の', () => {
    expect([forms.why({ code: 'asI', word: 'きれい' }, a('きれい', 'きれい', 2)), forms.why({ code: 'asI', word: '静か' }, shizuka), forms.why({ code: 'asNa', word: '高い' }, takai)]).toEqual(['きれい看着像い形容词，其实是な形容词', '静か是な形容词', '高い是い形容词']);
    expect([forms.why({ code: 'no', word: '高い' }, takai), forms.why({ code: 'no', word: '静か' }, shizuka)]).toEqual(['高い直接接名词，不加の', '静か接名词加な，不加の']);
  });
  it('用错了形：两种都写出来，各说各的，看得出差别；320 宽、最大字号两行放得下；「…」不紧挨括号（ui/zh.ts 会挪出去）', () => {
    const use = (want: string, got: string) => forms.why({ code: 'use', want, got }, yomu);
    expect([use('te', 'masu'), use('ta', 'te'), use('a-ku', 'a-te')]).toEqual(['是て形（后面接着说），不是ます形（客气地说）', '是た形（做了、做过），不是て形（正在…）', '是接动词，不是て形（又…又…）']);
    for (const ids of [VERB.slice(1), ADJ]) for (const want of ids) for (const got of ids) if (want !== got) { const s = use(want, got), [x, y] = s.slice(1).split('，不是'); expect(x.startsWith(forms.name(want)) && y.startsWith(forms.name(got)), s).toBe(true); expect(x, s).not.toBe(y); expect(s.length, s).toBeLessThan(25); expect(s).not.toContain('（…'); }
  });
});
describe('也说得通的：说出两种差在哪', () => {
  const also = (right: string, made: string, want: string, got: string) => forms.also(right, { made, want, got });
  it('两个样子都写，各说各的；没写过的那几对，只说答案是什么', () => {
    expect([also('黙れ', '黙る', 'do', 'dic'), also('黙れ', '黙って', 'do', 'te'), also('行った', '行く', 'ta', 'dic'), also('降りる', '降りた', 'dic', 'ta')]).toEqual(['黙る也对，是大人训孩子的喊法；答案黙れ是命令', '黙って也对，口气软一点；答案黙れ是命令', '行く也对，意思一样；答案行った更常说', '降りた也对，是做完以后；答案降りる是正要做']);
    expect([also('読む', '読まれる', 'dic', 'pass'), forms.also('読む')]).toEqual(['也对，答案用的是読む', '也对，答案用的是読む']);
  });
  it('真的句子里他碰得到的，一对不少，都写了差在哪；320 宽两行放得下。红了：内容多了一对，在 ALSO 里补上', () => {
    const data = JSON.parse(readFileSync(new URL('../../../content/forms.json', import.meta.url), 'utf8')) as FormsData, words = new Map(data.words.map((w) => [w.id, w])), plain = new Set<string>(); let asked = 0;
    for (const { rows } of bookOf(data).forms) for (const row of rows) for (const l of row.lines) {
      const w = words.get(l.word)!; if (!canLine(w, l)) continue; const q = line(row, l, w); asked++;
      for (const k of q.keys.flat()) { const a = judge(q, k.key); if (!a.also) continue; const s = forms.also(q.right.ja, { ...a.also, made: a.made }); expect(s.length, s).toBeLessThan(28); if (!s.includes('；')) plain.add(`${a.also.want}/${a.also.got}`); }
    }
    // 「也对」的有几对查几对，内容改严了会变少；句子要真的过了一遍
    expect(asked).toBeGreaterThan(0); expect([...plain]).toEqual([]);
  });
});
it('练的时候顶上的标题：只练放进句子的，一开始就说里头有别的形，顶上一行放得下；只练一条规则的不写是哪一条，那是答案', () => {
  expect([forms.page.go('pass'), forms.page.go('pass', 'use'), forms.page.go('te', 'te.mu')]).toEqual(['练被动形', '被动形还是别的形？', '练て形']);
  for (const id of [...VERB, ...ADJ]) expect(forms.page.go(id, 'use').length, id).toBeLessThan(12);
});
it('一条规则：没有词尾的是直接加，不用变的说不用变', () => expect([forms.arrow(['む'], ['みます']), forms.arrow([''], ['な']), forms.arrow(['い'], ['い'])]).toEqual(['む → みます', '直接加な', 'い不用变']));
it('寺子屋里那两条：没练过的举例子，练过的写学到哪；不认识的形当没练过', () => {
  expect([forms.line('verb', null), forms.line('verb', 'te'), forms.line('adj', 'a-ku')]).toEqual(['把読む变成読んで、読んだ', '学到て形', '学到接动词']); expect(forms.line('adj', '没有')).toBe(forms.line('adj', null));
  expect(new Set(Object.values(place.groups)).size).toBe(4); expect(home.subs[0]).toContain(forms.title.verb);
});
it('一组做完的标题：一个都没对的不写 0，只有一个的不写「都」', () => {
  expect([[17, 20], [20, 20], [0, 3], [1, 1]].map(([ok, all]) => forms.over.title(ok, all))).toEqual(['这一组 20 题，17 题一次答对', '20 题都答对了', '这一组做完了', '答对了']);
  expect([[7, 10], [10, 10], [0, 10], [1, 1]].map(([ok, all]) => forms.say.over(ok, all))).toEqual(['这一组 10 个词，7 个五种形都说对了', '这一组 10 个词，五种形都说对了', '这一组做完了', '五种形都说对了']);
  // 结尾说的，就是他按的那个键
  for (const [ok, all] of [[7, 10], [10, 10], [1, 1]]) expect(forms.say.over(ok, all)).toContain(forms.say.all);
});
describe('需要再练，一条一行', () => {
  const V = forms.types.verb, A = forms.types.adj, m = (form: string, ends: string[], to: string[], ...kinds: string[]) => forms.over.missed(form, { ends, to, kinds });
  it('词尾一样、哪一类不一样的，写是哪一类', () => {
    expect([m('te', ['る'], ['て'], V[2]), m('te', ['う', 'つ', 'る'], ['って'], V[1]), m('masu', ['る'], ['ります'], V[1]), m('dic', ['ます'], ['る'], V[2])]).toEqual(['て形：二类，る → て', 'て形：一类，う、つ、る → って', 'ます形：一类，る → ります', '辞书形：二类，ます → る']);
    expect([m('a-ta', [''], ['だった'], A[2]), m('a-te', ['い'], ['くて'], A[1]), m('a-na', ['い'], ['い'], A[1])]).toEqual(['过去形：な形容词，直接加だった', 'て形：い形容词，い → くて', '接名词：い形容词，い不用变']);
  });
  it('几类都一样变的、一看词尾就知道的，不写', () => {
    expect([m('ba', ['る'], ['れば'], V[1], V[2], V[3]), m('pass', ['る'], ['られる'], V[1], V[2])]).toEqual(['ば形：る → れば', '被动形：る → られる']);
    expect([m('te', ['む', 'ぶ', 'ぬ'], ['んで'], V[1]), m('ta', ['する'], ['した'], V[3]), m('dic', ['ります'], ['る'], V[1]), m('a-te', ['いい'], ['よくて'], A[1])]).toEqual(['て形：む、ぶ、ぬ → んで', 'た形：する → した', '辞书形：ります → る', 'て形：いい → よくて']);
  });
  it('放进句子的、分类的，给什么写什么', () => expect([forms.over.missed('ta', forms.page.line), forms.over.missed('type', '帰る')]).toEqual(['た形：放进句子', '动词分类：帰る']));
});
it('怎么算已掌握：跟裁决 146 对得上；讲解和「我的」说的是同一个标准', () => {
  for (const x of [forms.page.about, forms.how]) for (const w of ['连着答对五次以上', '不全在同一天', common.names.known]) expect(x).toContain(w);
  for (const w of ['答错', common.names.learning]) expect(forms.page.about).toContain(w); expect(forms.page.ask).toContain(common.names.known); expect(forms.how.length).toBeLessThan(45); expect(forms.page.blame).toContain(forms.page.line);
});
it('寺子屋最下面那一条：去听的写听，只有题的写练', () => { expect(Object.values(place.low)).toEqual(['先听这个', '先练这个']); expect(place.begin).toBe('先学这个'); });
