import { describe, expect, it } from 'vitest';
import { canLine, judge, line, tail, type LineQ, type TailQ } from './ask';
import { bookOf, keyOf } from './book';
import { data, wordOf } from './forms.fixture';
import { ADJ, BASE, keysOf, LINE, ORDER, tailOf } from './tails';

const book = bookOf(data);
const q = (word: string, form: string): TailQ => tail(book.row.get(keyOf(word, form))!, wordOf(word));
/** 拼出来的、代码、参数。rule、voice 以外的 ends、to 另外查（toOf） */
const say = (word: string, form: string, key: string) => { const a = judge(q(word, form), key), { code, ...x } = a.why ?? { code: 'ok' as const }; if (code !== 'rule' && code !== 'voice') { delete (x as { ends?: string[] }).ends; delete (x as { to?: string[] }).to; } return [a.made, code, x] as const; };
const toOf = (word: string, form: string, key: string) => { const w = judge(q(word, form), key).why as { code: string; ends: string[]; to: string[] }; return `${w.code} ${w.ends.join('、')} → ${w.to.join('、')}`; }, rubyOf = (word: string, form: string, key: string) => judge(q(word, form), key).madeRuby;
const verbs = data.words.filter((w) => w.of === 'verb'), adjs = data.words.filter((w) => w.of === 'adj');

describe('键', () => {
  it('每种形都有一套，一行三到五个（最后一行可以少），没有重的', () => {
    for (const f of [...ORDER.verb, ...ORDER.adj]) { const rows = keysOf(f), flat = rows.flat(); expect(new Set(flat).size, f).toBe(flat.length); expect(rows.every((r, i) => r.length <= 5 && (r.length >= 3 || i === rows.length - 1)), f).toBe(true); expect(rows.length, f).toBeLessThan(4); }
    expect(keysOf('没有')).toEqual([]); expect(keysOf('toString')).toEqual([]);
  });
  it('て形：有「して」，有漏了浊点的，位置不因为题变', () => {
    expect(keysOf('te')).toEqual([['いて', 'いで', 'して', 'って'], ['んて', 'んで', 'て']]);
    for (const w of verbs) expect(q(w.id, 'te').keys).toEqual(keysOf('te'));
  });
  it('每个词每种形，对的键都在上面；点了它就对，揭晓的是变形库的样子', () => {
    for (const w of data.words) for (const f of ORDER[w.of]) { if (f !== 'type' && f !== 'dic' && !w.shapes[f]) continue; const x = q(w.id, f); expect(x.keys.flat(), x.id).toContain(x.key); expect(judge(x, x.key), x.id).toEqual({ ok: true, made: x.right.ja, madeRuby: x.right.ruby }); if (f !== 'type') expect(x.right.ja).toBe(w.shapes[f]!.ja); }
  });
  it('别的键全是错的，都说得出为什么', () => { for (const w of data.words) for (const f of ORDER[w.of]) { if (!book.row.has(keyOf(w.id, f))) continue; const x = q(w.id, f); for (const k of x.keys.flat()) if (k !== x.key) { const a = judge(x, k); expect(a.ok, `${x.id} ${k}`).toBe(false); expect(a.why, `${x.id} ${k}`).toBeTruthy(); expect(a.made, `${x.id} ${k}`).not.toBe(x.right.ja === w.ja ? '' : x.right.ja); } } });
  it('没有的形不出：わかる没有命令形', () => { expect(book.row.has('わかる/do')).toBe(false); expect(tailOf(wordOf('わかる'), 'do')).toBeUndefined(); });
});
describe('题面不露答案', () => {
  it('留着的一截加上对的键，就是对的样子；拼不出来的整个词空着：ある → ない，不能留着「あ」', () => {
    for (const w of data.words) for (const f of ORDER[w.of]) { if (!book.row.has(keyOf(w.id, f))) continue; const x = q(w.id, f); if (x.stem) expect(x.stem + x.key, x.id).toBe(x.right.ja); }
    expect([q('ある', 'nai').stem, q('ある', 'nai').right.ja, judge(q('ある', 'nai'), 'らない').made]).toEqual(['', 'ない', 'あらない']);
  });
  it('留着的那一截：一类二类都只去掉最后一个音', () => { expect([q('読む', 'te').stem, q('食べる', 'te').stem, q('帰る', 'te').stem, q('ある', 'te').stem, q('勉強する', 'te').stem, q('来る', 'nai').stem, q('する', 'te').stem]).toEqual(['読', '食べ', '帰', 'あ', '勉強', '来', '']); });
  it('变回辞书形的，题面是ます形，整个词空着：留着「起き」就看得出是二类', () => { const x = q('起きる', 'dic'); expect([x.from.ja, x.stem, x.key, x.right.ja]).toEqual(['起きます', '', 'る', '起きる']); });
  it('形容词整个词空着：留着「高」就看得出い要换掉', () => { expect([q('高い', 'a-nai').stem, q('きれい', 'a-nai').stem]).toEqual(['', '']); });
});
it('注音都带上：题面、揭晓的、句子的键', () => {
  const x = q('読む', 'dic'); expect([x.from.ruby, x.right.ruby]).toEqual(['{読|よ}みます', '{読|よ}む']); const l = data.lines.find((y) => y.word === '待つ' && y.form === 'te')!; expect(line(book.row.get('待つ/te')!, l, wordOf('待つ')).keys.flat().every((k) => k.ruby?.includes('{'))).toBe(true);
});
describe('错在哪', () => {
  it('这个词尾该变什么', () => { expect(say('読む', 'te', 'いて')).toEqual(['読いて', 'rule', { ends: ['む', 'ぶ', 'ぬ'], to: ['んで'] }]); expect(say('会う', 'nai', 'あない').slice(0, 2)).toEqual(['会あない', 'rule']); expect(say('読む', 'te', 'て').slice(0, 2)).toEqual(['読て', 'rule']); });
  it('一个对一个的规则，只说他这个词的那一对', () => { expect(say('読む', 'masu', 'ります')[2]).toEqual({ ends: ['む'], to: ['みます'] }); expect(say('帰る', 'dic', 'う')[2]).toEqual({ ends: ['ります'], to: ['る'] }); expect(say('静か', 'a-nai', 'よくない')[2]).toEqual({ ends: [''], to: ['じゃない'] }); });
  it('乱粘「して」：自己就是动词。できる、させる 看不出是する变的，照规则说', () => {
    expect(say('読む', 'te', 'して')).toEqual(['読して', 'suru', { word: '読む' }]); expect(say('食べる', 'te', 'して')[1]).toBe('suru'); expect(say('読む', 'ta', 'した')[1]).toBe('suru'); expect(say('書く', 'masu', 'します')[1]).toBe('suru');
    expect(say('読む', 'nai', 'しない')[1]).toBe('suru'); expect(say('話す', 'dic', 'する')).toEqual(['話する', 'suru', { word: '話す' }]); expect([say('読む', 'can', 'できる')[1], say('読む', 'make', 'させる')[1]]).toEqual(['rule', 'rule']); expect(say('読む', 'yo', 'しよう')[1]).toBe('suru'); expect(say('読む', 'do', 'しろ')[1]).toBe('suru');
    expect([say('行く', 'te', 'して')[1], say('来る', 'te', 'して')[1], say('ある', 'nai', 'しない')[1]]).toEqual(['suru', 'suru', 'suru']); expect(judge(q('話す', 'te'), 'して').ok).toBe(true); expect(judge(q('勉強する', 'te'), 'して').ok).toBe(true);
  });
  it('一类当成了二类，二类当成了一类', () => {
    expect(say('帰る', 'te', 'て')).toEqual(['帰て', 'as2', { word: '帰る', like: true }]); expect(say('ある', 'te', 'て')).toEqual(['あて', 'as2', { word: 'ある', like: false }]); expect(say('帰る', 'nai', 'ない')[1]).toBe('as2'); expect(say('帰る', 'make', 'させる')[1]).toBe('as2');
    expect(say('食べる', 'te', 'って')).toEqual(['食べって', 'as1', { word: '食べる' }]); expect(say('見る', 'nai', 'らない')[1]).toBe('as1'); expect(say('食べる', 'can', 'れる').slice(0, 2)).toEqual(['食べれる', 'as1']);
    });
  it('变回辞书形的，不说是几类，说 みます → む', () => {
    expect(say('読む', 'dic', 'る')).toEqual(['読みる', 'rule', { ends: ['みます'], to: ['む'] }]); expect(say('起きる', 'dic', 'く')).toEqual(['起く', 'rule', { ends: ['ます'], to: ['る'] }]); expect(say('見る', 'dic', 'う')[0]).toBe('見う'); expect(say('泳ぐ', 'dic', 'く')[1]).toBe('voice');
  });
  it('する、来る 的ば形是照规则变的（る → れば），不是例外；る结尾的，ば形、被动形哪一类都一样（any）', () => {
    expect(say('来る', 'ba', 'えば')).toEqual(['来えば', 'rule', { ends: ['る'], to: ['れば'], any: true }]); expect(say('勉強する', 'ba', 'れば')).toEqual(['勉強れば', 'rule', { ends: ['する'], to: ['すれば'], any: true }]); expect(say('来る', 'ba', 'すれば')[1]).toBe('suru');
    expect(say('食べる', 'ba', 'えば')[2]).toMatchObject({ any: true }); expect(say('帰る', 'pass', 'あれる')[2]).toMatchObject({ any: true }); expect(say('食べる', 'can', 'える')[2]).not.toHaveProperty('any'); expect(say('読む', 'ba', 'えば')[2]).not.toHaveProperty('any');
    for (const f of BASE.verb) for (const w of ['する', '来る']) expect(say(w, f, keysOf(f).flat().find((k) => ![q(w, f).key, 'する', 'します', 'して', 'した', 'しない'].includes(k))!)[1], `${w} ${f}`).toBe('odd');
  });
  it('就差那两点：漏了，多了', () => {
    expect(say('読む', 'te', 'んて')).toEqual(['読んて', 'voice', { ends: ['む', 'ぶ', 'ぬ'], to: ['んで'], more: false }]); expect(say('泳ぐ', 'te', 'いて')).toEqual(['泳いて', 'voice', { ends: ['ぐ'], to: ['いで'], more: false }]);
    expect(say('書く', 'te', 'いで')[2]).toMatchObject({ more: true }); expect(say('泳ぐ', 'masu', 'きます')[1]).toBe('voice'); expect(say('書く', 'do', 'げ')[2]).toMatchObject({ more: true }); expect(say('遊ぶ', 'ta', 'んた')[1]).toBe('voice');
  });
  it('例外：行く、ある、来る、する、いい。照规矩变的，也先说它是例外', () => {
    expect(say('行く', 'te', 'いて')).toEqual(['行いて', 'odd', { word: '行く', base: 'いく' }]); expect(say('ある', 'nai', 'らない')).toEqual(['あらない', 'odd', { word: 'ある', base: 'ある' }]); expect(say('来る', 'te', 'って')[2]).toEqual({ word: '来る', base: 'くる' }); expect(say('来る', 'do', 'ろ')[1]).toBe('odd');
    expect(say('勉強する', 'te', 'て')).toEqual(['勉強て', 'odd', { word: '勉強する', base: 'する' }]); expect(say('いい', 'a-nai', 'くない')).toEqual(['いくない', 'odd', { word: 'いい', base: 'いい' }]);
    // 它们不例外的那几种形，照平常说
    expect(say('行く', 'masu', 'ぎます')[1]).toBe('voice'); expect(say('ある', 'te', 'んで')[1]).toBe('rule'); expect(judge(q('ある', 'nai'), 'ない')).toMatchObject({ ok: true, made: 'ない' });
  });
  it('形容词：い的、な的弄反了；多加了の', () => {
    expect(say('きれい', 'a-nai', 'くない')).toEqual(['きれくない', 'asI', { word: 'きれい' }]); expect(say('静か', 'a-ku', 'く')).toEqual(['静かく', 'asI', { word: '静か' }]); expect(say('高い', 'a-nai', 'じゃない')).toEqual(['高いじゃない', 'asNa', { word: '高い' }]); expect(say('高い', 'a-te', 'で').slice(0, 2)).toEqual(['高いで', 'asNa']);
    expect(say('高い', 'a-na', 'の')).toEqual(['高いの', 'no', { word: '高い' }]); expect(say('静か', 'a-na', 'の')[1]).toBe('no'); expect(say('高い', 'a-na', 'な')[1]).toBe('asNa');
  });
  it('说完错在哪，还说得出这个词该变什么：只给它自己的那一对', () => {
    expect([toOf('泳ぐ', 'ta', 'した'), toOf('買う', 'te', 'して'), toOf('行く', 'te', 'して'), toOf('食べる', 'te', 'して'), toOf('話す', 'dic', 'する')]).toEqual(['suru ぐ → いだ', 'suru う → って', 'suru いく → いって', 'suru る → て', 'suru します → す']);
    expect([toOf('帰る', 'te', 'て'), toOf('帰る', 'masu', 'ます'), toOf('食べる', 'te', 'って')]).toEqual(['as2 る → って', 'as2 る → ります', 'as1 る → て']);
    expect([toOf('きれい', 'a-nai', 'くない'), toOf('高い', 'a-nai', 'じゃない'), toOf('いい', 'a-te', 'くて'), toOf('来る', 'te', 'って'), toOf('する', 'nai', 'ない')]).toEqual(['asI  → じゃない', 'asNa い → くない', 'odd いい → よくて', 'odd くる → きて', 'odd する → しない']);
    for (const w of data.words) for (const f of ORDER[w.of]) { if (f === 'type' || !book.row.has(keyOf(w.id, f))) continue; const x = q(w.id, f); for (const k of x.keys.flat()) { const y = judge(x, k).why; if (y && y.code !== 'rule' && y.code !== 'voice' && 'ends' in y) expect([y.ends.length, y.to.length], `${x.id} ${k}`).toEqual([1, 1]); } }
  });
  it('拼错的词也带注音：词干的读音，加他点的键', () => {
    expect([rubyOf('泳ぐ', 'te', 'して'), rubyOf('帰る', 'te', 'て'), rubyOf('勉強する', 'te', 'て'), rubyOf('ある', 'nai', 'らない'), rubyOf('高い', 'a-nai', 'じゃない'), rubyOf('静か', 'a-ku', 'く')]).toEqual(['{泳|およ}して', '{帰|かえ}て', '{勉強|べんきょう}て', 'あらない', '{高|たか}いじゃない', '{静|しず}かく']);
    expect([rubyOf('読む', 'dic', 'る'), rubyOf('起きる', 'dic', 'く'), rubyOf('見る', 'dic', 'う'), rubyOf('来る', 'te', 'って'), rubyOf('来る', 'nai', 'らない')]).toEqual(['{読|よ}みる', '{起|お}く', '{見|み}う', '{来|き}って', '{来|こ}らない']);
    for (const w of data.words) for (const f of ORDER[w.of]) { if (!book.row.has(keyOf(w.id, f))) continue; const x = q(w.id, f); for (const k of x.keys.flat()) { const a = judge(x, k); expect(a.madeRuby!.replace(/\{([^|]+)\|[^}]+\}/g, '$1'), `${x.id} ${k}`).toBe(a.made); } }
  });
  it('分三类', () => { expect(say('帰る', 'type', '2')).toEqual(['帰る', 'type', { word: '帰る', type: 1, got: 2, like: true }]); expect(say('読む', 'type', '3')[2]).toMatchObject({ type: 1, got: 3, like: false }); });
});
describe('放进句子', () => {
  const l = (word: string, form: string): LineQ => line(book.row.get(keyOf(word, form))!, data.lines.find((x) => x.word === word && x.form === form) ?? { ...data.lines[0], word, form, also: undefined }, wordOf(word));
  it('键是这个词的几种形（打乱在 group 里）；要的是基本的就摆基本的，要的是往上的就摆往上的', () => {
    expect(l('待つ', 'te').keys.map((r) => r.map((x) => x.ja))).toEqual([['待つ', '待ちます', '待って'], ['待った', '待たない']]); expect(l('待つ', 'nai').keys).toEqual(l('待つ', 'te').keys);
    expect(l('読む', 'yo').keys.map((r) => r.map((x) => x.key))).toEqual(LINE.verb[1]); expect(l('高い', 'a-ku').keys.flat().map((x) => x.ja)).toEqual(['高くない', '高かった', '高くて', '高く', '高い']);
  });
  it('变得对，用错了形：说要哪种、点了哪种', () => { expect(judge(l('待つ', 'te'), 'nai')).toEqual({ ok: false, made: '待たない', madeRuby: '{待|ま}たない', why: { code: 'use', want: 'te', got: 'nai' }, blame: '待つ/nai' }); });
  it('错点成的那种形，也记一笔错（blame）；也对的、点了「不知道」的没有', () => { expect(judge(l('読む', 'ta'), 'te').blame).toBe('読む/te'); expect(judge(l('待つ', 'te'), 'ta')).not.toHaveProperty('blame'); expect(judge(l('読む', 'ta'), '')).toMatchObject({ ok: false }); expect(judge(l('読む', 'ta'), '')).not.toHaveProperty('blame'); expect(judge(q('読む', 'te'), 'して')).not.toHaveProperty('blame'); });
  it('也说得通的：算对，告诉他原句用的是哪个', () => { expect(judge(l('待つ', 'te'), 'ta')).toMatchObject({ ok: true, made: '待った', also: { want: 'te', got: 'ta' } }); expect(judge(l('待つ', 'te'), 'te')).toEqual({ ok: true, made: '待って', madeRuby: '{待|ま}って' }); });
  it('一样的字只有一个键，点了就对：食べられる 又是能吃又是被吃', () => { const x = l('食べる', 'pass'); expect(x.keys.flat().filter((k) => k.ja === '食べられる')).toHaveLength(1); expect(judge(x, x.key)).toMatchObject({ ok: true, made: '食べられる' }); });
  it('再往上的形只有一种的（ある → あれば），连基本的一起摆', () => { expect(l('ある', 'ba').keys.map((r) => r.map((x) => x.ja))).toEqual([['ある', 'あります', 'あって'], ['あった', 'ない'], ['あれば']]); });
  it('键少于三个的不出', () => { const w = { ...wordOf('ある'), shapes: { ba: wordOf('ある').shapes.ba } }; expect(canLine(w, { ...data.lines[0], word: 'ある', form: 'ba' })).toBe(false); });
});
it('规则管着哪些词，听变形库的（eg）；动词按词尾轮着来，死ぬ 这种独一个的往后站', () => {
  expect(book.row.get('読む/te')!.words.map((w) => w.id)).toEqual(['読む', '飲む', '遊ぶ', '死ぬ']);
  for (const [f, xs] of Object.entries({ te: ['会う u', '帰る u', '遊ぶ mu', '死ぬ mu', '聞く ku', '行く iku', '起きる 2', '勉強する 3', '来る 3'], nai: ['会う u', 'ある aru', 'わかる 1', '起きる 2'], dic: ['帰る 1', '起きる 2', '見る 2', '勉強する 3', '来る 3'], type: ['会う u', 'わかる ru', '起きる 2', '入る odd', '勉強する 3'], 'a-nai': ['新しい i', 'いい ii', 'きれい na', '楽しい i'] })) for (const x of xs) { const [w, r] = x.split(' '); expect(`${w} ${book.row.get(keyOf(w, f))?.rule.id}`).toBe(`${w} ${f}.${r}`); }
  for (const w of [...verbs, ...adjs]) for (const f of BASE[w.of]) expect(book.row.get(keyOf(w.id, f)), `${w.id} ${f}`).toBeTruthy();
  expect(Object.keys(ADJ[1])).toEqual([...ORDER.adj]);
});
