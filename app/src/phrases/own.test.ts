/** 他自己收来的：认哪几句、哪天来、错的选项站不站得住。整份内容（一万八千多句）离线跑过，这里只抽几件事 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Card, Clip, Learn, Note, Tried, Unit } from '../types';
import type { Mem, MemBox } from '../store';
import { ask } from './ask';
import type { Phrases } from './data';
import { FIRST, find, getOwn, mineIn, ownCount, ready, turn, type Read } from './own';
import { dues } from './plan';
import { BLANK } from './q';
import { apart, beats } from './text';
import { cutBy, far, meanings, rubyOf, spills, tidy, type Told } from './wrong';

// 几张大表要读、要理，机器忙的时候慢
vi.setConfig({ testTimeout: 60000 });
const kept = new Map<string, unknown>(), J = <T>(f: string): T => { if (!kept.has(f)) { const p = `../content/${f}.json`; if (!existsSync(p)) throw new Error(f); kept.set(f, JSON.parse(readFileSync(p, 'utf8'))); } return kept.get(f) as T; };
const read: Read = { unit: async (u) => J<Unit>(u), clip: async (id) => (/\.L\d+$/.test(id) ? J<Clip[]>('long') : J<Unit>(id.split('-')[0]).clips).find((c) => c.id === id) ?? null, words: async () => J('words'), vocab: async () => J('vocab') };
const all = J<Phrases>('phrases'), D = 20820, DAY = 86400000, T = D * DAY + 6 * 3600000;
const box = (items: Record<string, Mem> = {}): MemBox => ({ items, set: { words: 10, lines: 5 } });
const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: D, last: D - 3, from: D - 3, n: 1, tries: [{ day: D - 3, g: 3, k: 'mean' }], ...x });
const note = (id: string, x: Partial<Note> = {}): Note => ({ id, kind: 'line', ja: '', zh: '', from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at: T - 5 * DAY, again: 0, ...x });
const from = (clip: string, line: number, ja = '', zh = '') => ({ clip, line, ja, zh, recording: 'x.mp3' });
const card = (x: Partial<Card> = {}): Card => ({ from: 'lost', at: T, step: 0, due: D, tried: [], ...x });
const miss = (day: number, x: Partial<Tried> = {}): Tried => ({ day, ok: false, how: 'self', kind: 'hear', pace: 'normal', ...x });
const learn = (book: Note[] = [], cards: Record<string, Card> = {}): Pick<Learn, 'book' | 'cards'> => ({ book, cards });
const line = async (at: string) => (await find(at, read))!;

describe('认哪几句', () => {
  it('收藏的一句、手动添加的、没听懂的；编号照门里写的', () => {
    const l = learn([note('l:1.1-01/0', { from: from('1.1-01', 0) }), note('o:17', { ja: 'お疲れ', zh: '辛苦' }), note('s:18', { ja: '行く', zh: '去' })], { 'm:1.1-02/3': card({ tried: [miss(D - 1)] }), 'q:1.1-Q1': card({ src: '1.1-03/0', tried: [miss(D - 2, { at: '1.1-03/0' }), miss(D - 1, { kind: 'intent', how: 'pick', v: 2 })] }) });
    expect(mineIn(l).map((x) => x.id)).toEqual(['l:1.1-01/0', 'n:o:17', 'n:s:18', 'l:1.1-02/3', 'l:1.1-03/0', 'l:1.1-Q1/2']);
  });
  it('不要的：词和说法、只有中文的、收藏的整段对话、点了不再复习的、没说出来的、答错「该怎么回」的、后来换一天听懂了的', () => {
    const l = learn([note('w:袋', { kind: 'word' }), note('g:teoku', { kind: 'say' }), note('z:19', { zh: '想说' }), note('l:1.1-01/0', { from: from('1.1-01', 0) })], {
      'n:l:1.1-01/0': card({ off: T }), 'm:1.1-01/0': card({ tried: [miss(D - 1)] }), 'c:1.1-01': card({ from: 'keep' }), 'm:1.1-02/3': card({ off: T, tried: [miss(D - 1)] }), 'm:1.4-say/0': card({ tried: [miss(D - 1, { kind: 'say' })] }), 'm:1.1-Q1/r/2': card({ tried: [miss(D - 1, { kind: 'say' })] }),
      'q:1.1-Q2': card({ tried: [miss(D - 1, { kind: 'reply', v: 1 })] }), 'm:1.1-04/0': card({ tried: [miss(D - 9), { ...miss(D - 5), ok: true }] }) });
    expect(mineIn(l)).toEqual([]); const again = learn([], { 'm:1.1-04/0': card({ tried: [miss(D - 9), { ...miss(D - 5), ok: true }, miss(D - 2)] }), 'm:1.1-05/0': card({ tried: [miss(D - 2), { ...miss(D - 2), ok: true }] }) }); expect(mineIn(again).map((x) => [x.id, x.miss])).toEqual([['l:1.1-04/0', D - 2], ['l:1.1-05/0', D - 2]]);
  });
  it('收藏了又没听懂的，是一句', () => { expect(mineIn(learn([note('l:1.1-02/3', { from: from('1.1-02', 3) })], { 'm:1.1-02/3': card({ tried: [miss(D - 1)] }) }))).toMatchObject([{ id: 'l:1.1-02/3', miss: D - 1 }]); });
});

describe('哪天来', () => {
  const lost = (day: number) => learn([], { 'm:1.1-02/3': card({ tried: [miss(day)] }) }), id = 'l:1.1-02/3', at = (l: Pick<Learn, 'book' | 'cards'>, b: MemBox) => { const t = turn(mineIn(l), b, D); return [...t.old, ...t.fresh].map((x) => x.id); };
  it('今天按的明天来；考过的照记忆曲线；考过以后又按了，第二天就来', () => {
    expect(at(lost(D), box())).toEqual([]); expect(at(lost(D - 1), box())).toEqual([id]); expect(at(lost(D - 9), box({ [id]: mem({ due: D + 4 }) }))).toEqual([]); expect(at(lost(D - 9), box({ [id]: mem() }))).toEqual([id]);
    expect(at(lost(D - 1), box({ [id]: mem({ due: D + 40 }) }))).toEqual([id]); expect(at(lost(D), box({ [id]: mem({ due: D + 40 }) }))).toEqual([]); expect(at(lost(D - 1), box({ [id]: mem({ last: D, due: D + 1 }) }))).toEqual([]); expect(at(lost(D - 9), box({ [id]: mem({ off: true }) }))).toEqual([]);
  });
  it('老记录里已经排到以后的，等到那天', () => { const l = learn([note('l:1.1-02/3', { from: from('1.1-02', 3) })], { 'n:l:1.1-02/3': card({ from: 'keep', due: D + 7 }) }); expect(at(l, box())).toEqual([]); });
  it('攒了一百句：一天最多先来十句，新收的在前；今天考过六句，还剩四句', async () => {
    const u = J<Unit>('1.1'), many = u.clips.flatMap((c) => c.lines.map((l, i) => ({ at: `${c.id}/${i}`, l, c, i }))).slice(0, 100).map(({ l, c, i }, n) => note(`l:${c.id}/${i}`, { ja: l.ja, zh: l.zh, at: T - (200 - n) * DAY, from: from(c.id, i, l.ja, l.zh) })), l = learn(many);
    const a = await getOwn(l, box(), D, all, read); expect(a.due).toHaveLength(FIRST); expect(ownCount(l, box(), D)).toBe(FIRST); expect(a.due[0]).toBe(many[99].id); expect(Object.keys(a.lines).sort()).toEqual([...a.due].sort()); expect(new Set(a.due.map((x) => a.lines[x].ja)).size).toBe(FIRST);
    const six = box(Object.fromEntries(a.due.slice(0, 6).map((x) => [x, mem({ from: D, last: D, due: D + 3 })]))), b = await getOwn(l, six, D, all, read); expect(b.due).toHaveLength(4); expect(dues(six, { ...all, own: b }, D)).toEqual(b.due);
  });
});

describe('备题', () => {
  it('手动添加的：没有原来的对话，错的意思从 200 句里拿；中文是他写的；没有中文的考不了，照实说', async () => {
    const l = learn([note('o:1', { ja: 'コピー機が動かないんですけど。', zh: '复印机不动了。', read: 'こぴーきがうごかないんですけど。' }), note('o:2', { ja: 'なんとかなるよ。' }), note('o:3', { ja: 'x', zh: '便利店那句，我自己写的', from: from('1.1-01', 0, J<Unit>('1.1').clips[0].lines[0].ja) })]);
    const o = await getOwn(l, box(), D, all, read); expect(o.cant).toEqual(['n:o:2']); expect(o.lines['n:o:1']).toMatchObject({ zh: '复印机不动了。', kana: 'こぴーきがうごかないんですけど。' }); expect(o.lines['n:o:1'].not).toHaveLength(3); expect(o.lines['n:o:3'].zh).toBe('便利店那句，我自己写的');
    const q = ask('n:o:1', { ...all, own: o }, box(), 'x')!; expect(q).toMatchObject({ id: 'n:o:1', k: 'mean', form: 'pick' }); expect(q.opts!.filter((x) => x.right)).toEqual([{ zh: '复印机不动了。', right: true }]);
  });
  it('没网：进 away，不说考不了；词典没取到也一样', async () => {
    const l = learn([note('l:1.1-01/0', { from: from('1.1-01', 0) }), note('l:1.2-01/0', { from: from('1.2-01', 0) })]), off = async () => { throw new Error('off'); };
    expect(await getOwn(l, box(), D, all, { ...read, unit: async (u) => (u === '1.2' ? off() : read.unit(u)) })).toMatchObject({ due: ['l:1.1-01/0'], cant: [], away: ['l:1.2-01/0'] }); expect(await getOwn(l, box(), D, all, { ...read, words: off })).toMatchObject({ due: [], cant: [], away: ['l:1.1-01/0', 'l:1.2-01/0'] });
  });
  it('200 句里对方说的，已经在学了：一字不差的那句不重来', async () => {
    const s = Object.values(all.lines).find((x) => x.side === 'them' && x.id === 's:3-01')!, l = learn([note('o:1', { ja: s.ja, zh: s.zh })]); expect((await getOwn(l, box(), D, all, read)).due).toEqual(['n:o:1']); expect((await getOwn(l, box({ 's:3-01': mem() }), D, all, read)).due).toEqual([]);
  });
  it('场合把意思说破了的，不给看', () => { expect(spills('你发烧了，嗓子疼，来看内科。', '我发烧了，嗓子疼。', ['我想改时间。', '我第一次来。'])).toBe(true); expect(spills('晚上，你在便利店。', '要几双筷子？', ['便当要热一下吗？', '有积分卡吗？'])).toBe(false); });
});

describe('错的选项', () => {
  const t = (ja: string, zh: string, x: Partial<Told> = {}): Told => ({ ja, zh, kana: ja, ...x });
  it('意思挨着的，不摆在一起', () => {
    const near: [Told, Told][] = [[t('大丈夫です。', '不用了。'), t('いいですよ。', '可以的。')], [t('はい、止まります。', '停的。'), t('はい。', '对。')], [t('お疲れさまでした。', '辛苦了。'), t('また明日。', '那明天见。')], [t('いくらですか？', '多少钱？'), t('お値段は？', '什么价格？')], [t('袋いりますか？', '要袋子吗？'), t('袋は一枚ですか？', '袋子要一个吗？')], [t('要ります。', '要。', { q: ['1.1-Q1'] }), t('お箸で。', '筷子。', { q: ['1.1-Q1'] })]];
    for (const [a, b] of near) expect(far(a, b), `${a.zh}／${b.zh}`).toBe(false); expect(far(t('袋いりますか？', '要袋子吗？'), t('何名様ですか？', '几位？'))).toBe(true);
  });
  it('问的配问的，凑不齐两个就不要', () => { const a = t('何名様ですか？', '您几位？'); expect(meanings(a, [t('はい。', '好的。'), t('現金で。', '付现金。'), t('袋です。', '这是袋子。')], 'x')).toEqual([]); expect(meanings(a, [t('お箸は？', '要筷子吗？'), t('温めますか？', '加热吗？')], 'x')).toHaveLength(2); });
  it('省略号、括号里的说明，不留给人认', () => { expect(tidy('……好。')).toBe('好。'); expect(tidy('不好意思。（叫店员）')).toBe('不好意思。'); expect(tidy('……')).toBe('……'); });
  it('读音标在汉字上，词尾留在外面', () => { expect(rubyOf('行く', 'いく')).toBe('{行|い}く'); expect(rubyOf('カード', 'かーど')).toBe('カード'); expect(rubyOf('番号', 'ばんごう')).toBe('{番号|ばんごう}'); });
  it('没切过词的，照词典切：断在词中间的、读音对不上的不算', () => { const ws = J<Record<string, { read: string; zh: string }>>('words'), cut = (ja: string, ruby: string) => cutBy(t(ja, 'x', { ruby }), ws, null).map((x) => x[2]); expect(cut('番号は？', '{番号|ばんごう}は？')).toEqual(['番号']); expect(cut('受付番号は？', '{受付番号|うけつけばんごう}は？')).not.toContain('番号'); });
  it('抽五件事，每一句：四个或三个，都不一样；挖的空填得回去，四个听起来分得开', async () => {
    const words = J<Record<string, { read: string; zh: string }>>('words'), vocab = await read.vocab(), bad: string[] = []; let n = 0, cant = 0;
    for (const u of ['1.1', '3.4', '5.3', '7.4', '12.3']) for (const c of J<Unit>(u).clips) for (let i = 0; i < c.lines.length; i++) {
      const at = `${c.id}/${i}`, h = ready(`l:${at}`, await line(at), all, words, vocab); n++; if (!h) { cant++; continue; }
      const zh = [tidy(h.zh), ...h.not]; if (h.not.length && (h.not.length < 2 || new Set(zh).size < zh.length || h.not.some((x) => /[？?]$/.test(x) !== /[？?]$/.test(h.zh)))) bad.push(`${at} 意思 ${zh.join('／')}`);
      if (h.gap) { const { ja, opts, ruby } = h.gap, rd = ruby.map((r) => r.replace(/\{[^|]*\|([^}]*)\}/g, '$1')); if (h.ja.split(ja).length !== 2 || opts[0] !== ja || opts.length < 3 || rd.some((a, x) => rd.some((b, y) => x < y && apart(beats(a), beats(b)) < 0.5))) bad.push(`${at} 空 ${opts.join('／')}`); }
      const q = ask(h.id, { ...all, own: { lines: { [h.id]: h }, due: [h.id], cant: [], away: [] } }, box({ [h.id]: mem() }), 'x')!; if (q.opts!.filter((o) => o.right).length !== 1 || (q.k === 'gap' && q.text!.ja.split(BLANK).length !== 2)) bad.push(`${at} 题`);
    }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(350); expect(cant / n).toBeLessThan(0.03);
  });
});
