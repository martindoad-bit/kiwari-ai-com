import fs from 'node:fs';
import { expect, it } from 'vitest';
import type { Ask, Unit, Variant } from '../../types';
import { sideFor, waysFor } from './asks';

const v = (ja: string, o: Partial<Variant> = {}): Variant => ({ ja, zh: '', kana: ja, lv: 1, reply: null, recording: `${ja}.mp3`, ...o });
const asks = new Map<string, Ask>([['a', { id: 'a', intent: '', replies: [], variants: [v('ふくろは'), v('ふくろいりますか'), v('むおん', { recording: undefined }), v('よそ', { off: true })] }], ['b', { id: 'b', intent: '', replies: [], kind: 'diff', variants: [v('ひゃくえん'), v('にひゃくえん')] }]]);
const say = (l: object) => waysFor({ isMe: false, ja: 'ふくろは', kana: 'ふくろは', ...l }, asks).flatMap((x) => x.heaps.flatMap((h) => h.ways.map((w) => w.p.ja)));
it('同一问的别的说法；就是这一句的、没有录音的、不合适的不算', () => expect(say({ q: 'a' })).toEqual(['ふくろいりますか']));
it('一句一个样的（多少钱）不算换个说法；没在问的、你说的没有', () => expect([say({ q: 'b' }), say({}), say({ q: 'a', isMe: true })]).toEqual([[], [], []]));

/** 自己的例子，不看题库：一问三边，标的是什么字，这里不管 */
const three: Ask = { id: 'c', intent: '', replies: [], variants: [v('ふくろいりますか？', { yes: '甲' }), v('ふくろよろしいですか？', { yes: '乙' }), v('えこばっぐはおもちですか？', { yes: '丙' }), v('ふくろは？')] };
const heapsOf3 = (kana: string) => { const l = { ja: kana, kana, q: 'c', isMe: false }; return [sideFor(l, three), waysFor(l, new Map([['c', three]]))[0].heaps.map((h) => h.yes ?? (h.open ? 'open' : 'rest'))]; };
it('一问不止两边、标的是什么字都一样：像哪种说法就算哪一边，那一堆在最前面', () => {
  expect([heapsOf3('れじぶくろいりますか？'), heapsOf3('れじぶくろはだいじょうぶですか？'), heapsOf3('まいばっぐ、おもちですか？')]).toEqual([['甲', ['甲', '乙', '丙', 'open']], ['乙', ['乙', '甲', '丙', 'open']], ['丙', ['丙', '甲', '乙', 'open']]]);
});

const unit = (id: string) => JSON.parse(fs.readFileSync(`site/content/${id}.json`, 'utf8')) as Unit;
const askOf = (q: string) => unit(q.split('-')[0]).asks.find((a) => a.id === q)!;
/** 真的内容：哪段第几句，问的是哪一问 */
const side = (clip: string, line: number, q: string) => { const l = unit(clip.split('-')[0]).clips.find((c) => c.id === clip)!.lines[line], ask = askOf(q); return [sideFor(l, ask), waysFor({ ...l, q }, new Map([[q, ask]]))[0].heaps[0].yes]; };
/**
 * 哪一问的第几种说法（「1.1-Q1/6」），答「はい」等于什么。从内容里读，不在这里写死：
 * 标的字是题库的，题库改了标、退回上一版，这里跟着变，播放的测试不用跟着改。播放自己的规矩只有「像哪种说法，就跟哪种说法一边」
 */
const yesOf = (way: string) => { const [q, i] = way.split('/'), yes = askOf(q)?.variants[Number(i)]?.yes; if (!yes) throw new Error(`${way} 在内容里没有标答「はい」等于什么了：是这个例子过时了，换一句有标的，不是播放坏了`); return yes; };
it('跟说法差几个字的，也认得出答「はい」等于什么，那一堆在最前面', () => {
  // 哪段第几句 → 它像的是哪种说法
  const like: [string, number, string][] = [['1.1-01', 0, '1.1-Q1/0'], ['1.1-35', 2, '1.1-Q1/4'], ['1.1-34', 0, '1.1-Q1/6'], ['1.1-05', 4, '1.1-Q4/0'], ['5.2-04', 0, '5.2-Q1/1'], ['1.2-10', 0, '1.2-Q1/7']];
  expect(like.map(([clip, line, way]) => side(clip, line, way.split('/')[0]))).toEqual(like.map(([, , way]) => [yesOf(way), yesOf(way)]));
});
it('拿不准的不乱认：「お箸はお一つでよろしいですか」不是「お箸はよろしいですか」；在店里还是带走，两边都问了的', () => {
  expect([side('1.2-10', 2, '1.2-Q2')[0], side('2.5-08', 4, '1.2-Q2')[0], side('2.5-13', 0, '2.5-Q1')[0]]).toEqual([null, yesOf('1.2-Q2/6'), null]);
});
it('前面带着招呼的，刚才那句自己也不放', () => { const q = '1.1-Q1', ask = unit('1.1').asks.find((a) => a.id === q)!, l = unit('1.1').clips.find((c) => c.id === '1.1-01')!.lines[0]; expect(waysFor({ ...l, q }, new Map([[q, ask]]))[0].heaps.flatMap((h) => h.ways.map((w) => w.p.ja.replaceAll('\u200b', '')))).not.toContain('袋はご利用ですか？'); });
