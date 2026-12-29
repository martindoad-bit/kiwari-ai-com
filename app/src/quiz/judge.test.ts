import { describe, expect, it } from 'vitest';
import { built, exact, fits, judge, scramble, shape, stopwatch, unheard } from './judge';
import { sentences, vocab } from '../copy';
import { BLANK, type Q, type Saying } from './types';

const s = (ja: string): Saying => ({ ja, zh: '', kana: '' }), q = (o: Partial<Q>): Q => ({ id: 's:1-01', k: 'mean', form: 'pick', ask: '', right: s('袋はいりません。'), ...o });
const blocks = ['袋', 'は', 'いりません'];

describe('打几分', () => {
  it('选错、不知道是 1，不管多快；对了是 3；想了 8 秒以上、慢放过是 2', () => {
    expect([judge(false, 0, false), judge(false, 20, true), judge(true, 0, false), judge(true, 7.9, false), judge(true, 8, false), judge(true, 1, true)]).toEqual([1, 1, 3, 3, 2, 2]);
  });
});

describe('想了几秒', () => {
  const at = () => { let t = 0; const w = stopwatch(() => t); return { w, to: (x: number) => { t = x * 1000; } }; };
  it('声音没放完就答了，不算想过', () => { const { w, to } = at(); to(5); expect(w.secs()).toBe(0); });
  it('从题面的声音放完算起；再放一遍不重新数', () => { const { w, to } = at(); to(3); w.go(); to(6); w.go(); to(10); expect(w.secs()).toBe(7); });
  it('切到别的 App 的那一会儿不算', () => { const { w, to } = at(); w.go(); to(2); w.rest(); to(300); w.go(); to(303); expect(w.secs()).toBe(5); });
  it('拼句：放一块重新数，记最长的一口气。慢慢放完十块不算想得久，卡在一块上九秒才算', () => {
    const { w, to } = at(); w.go(); for (let i = 1; i <= 10; i++) { to(i * 2); w.lap(); } expect(w.secs()).toBe(2);
    to(29); w.lap(); to(30); expect(w.secs()).toBe(9);
  });
});

describe('拼句', () => {
  it('标点不算；一样的两块换个位置也算对；先后不对就是不对', () => {
    expect(built(blocks, q({}))).toBe(true); expect(built(['は', '袋', 'いりません'], q({}))).toBe(false);
    const two = { right: s('これとこれ、ください') }; expect(built(['これ', 'と', 'これ', 'ください'], two)).toBe(true);
  });
  it('拼不拼得出：可以多几块，不能少', () => {
    expect(fits(blocks, q({}))).toBe(true); expect(fits([...blocks, 'を'], q({}))).toBe(true);
    expect(fits(['袋', 'いりません'], q({}))).toBe(false); expect(fits(['袋はいりません'], q({}))).toBe(false); expect(fits(undefined, q({}))).toBe(false);
  });
  it('分得出有没有用不上的块', () => { expect(exact(blocks, q({}))).toBe(true); expect(exact([...blocks, 'を'], q({}))).toBe(false); });
  it('打乱以后不会一上来就是对的，也不会丢；同一道题每次一个样', () => {
    for (let i = 0; i < 60; i++) { const x = q({ id: `s:${i}`, blocks }); const ys = scramble(x); expect(built(ys, x)).toBe(false); expect([...ys].sort()).toEqual([...blocks].sort()); expect(scramble(x)).toEqual(ys); }
  });
});

describe('这道题现在怎么出', () => {
  it('不方便出声：说的改成拼的，记的问法也跟着改；没有块、也没有选项的出不了；别的照旧', () => {
    const say = q({ form: 'say', k: 'say', blocks });
    expect(shape(say, false)).toBe(say); expect(shape(say, true)).toMatchObject({ form: 'build', k: 'build' });
    // 问的那句话也换：题都是拼句了，不能还写着「说出这句话」；能出声了，换回原来那句
    const asked = { ...say, ask: sentences.ask.say }; expect(shape(asked, true)!.ask).toBe(sentences.ask.build); expect(shape(asked, false)!.ask).toBe(sentences.ask.say);
    expect(shape(q({ form: 'say' }), true)).toBeNull();
    const pick = q({ opts: [{ zh: '一' }, { zh: '二', right: true }] }); expect(shape(pick, true)).toBe(pick);
  });
  it('不方便出声，没有块、有选项的（他自己没说出来的句子）：改成选，问的那句话跟着换；有块的还是先拼', () => {
    const opts = [{ ja: 'はい、お願いします。' }, { ja: '袋はいりません。', right: true as const }], say = q({ form: 'say', k: 'say', ask: sentences.ask.say, zh: '不要袋子。', where: '店员问要不要袋子', opts });
    expect(shape(say, false)).toBe(say); expect(shape(say, true)).toEqual({ ...say, form: 'pick', k: 'pick', ask: sentences.ask.pick });
    expect(shape({ ...say, blocks }, true)!.form).toBe('build'); expect(shape({ ...say, blocks: ['袋'] }, true)!.form).toBe('pick');
    // 选项凑不齐的，跟没有一样：跳过去
    expect(shape({ ...say, opts: opts.slice(1) }, true)).toBeNull(); expect(shape({ ...say, opts: opts.slice(0, 1) }, true)).toBeNull(); expect(shape({ ...say, opts: [] }, true)).toBeNull();
  });
  it('听不到声音：听着补空的，只给挖了空的句子和中文，问的那句话跟着换；别的听的题照旧', () => {
    const right = { ja: '袋はいりますか？', zh: '要袋子吗？', kana: 'ふくろはいりますか？' }, gap = q({ k: 'gap', ask: sentences.ask.gap, hear: right, text: { ...right, ja: `${BLANK}はいりますか？` }, right, opts: [{ ja: '袋', ruby: '{袋|ふくろ}', right: true }, { ja: 'お箸', full: { ja: 'お箸', ruby: 'お{箸|はし}' } }, { ja: 'カード' }] });
    // 有汉字的选项先写假名，揭晓再换回来：看着中文，认字就选得出
    expect(unheard(gap)).toEqual({ ...gap, zh: '要袋子吗？', ask: vocab.ask.gap, opts: [{ ja: 'ふくろ', full: { ja: '袋', ruby: '{袋|ふくろ}' }, right: true }, { ja: 'おはし', full: { ja: 'お箸', ruby: 'お{箸|はし}' } }, { ja: 'カード' }] }); expect(unheard({ ...gap, zh: '提示' }).zh).toBe('提示');
    for (const x of [q({ hear: right }), q({ k: 'zh', zh: '袋子' }), q({ k: 'gap', text: gap.text, zh: '要袋子吗？' })]) expect(unheard(x)).toBe(x);
  });
  it('缺东西的题不出，不把人卡在那儿', () => {
    expect(shape(q({}), false)).toBeNull(); expect(shape(q({ opts: [{ zh: '一' }, { zh: '二' }] }), false)).toBeNull(); expect(shape(q({ form: 'build', blocks: ['袋'] }), false)).toBeNull();
  });
});
