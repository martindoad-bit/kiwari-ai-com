import fs from 'node:fs';
import { expect, it } from 'vitest';
import type { Ask, Unit, Variant } from '../../types';
import { sideFor, waysFor } from './asks';

const v = (ja: string, o: Partial<Variant> = {}): Variant => ({ ja, zh: '', kana: ja, lv: 1, reply: null, recording: `${ja}.mp3`, ...o });
const asks = new Map<string, Ask>([['a', { id: 'a', intent: '', replies: [], variants: [v('ふくろは'), v('ふくろいりますか'), v('むおん', { recording: undefined }), v('よそ', { off: true })] }], ['b', { id: 'b', intent: '', replies: [], kind: 'diff', variants: [v('ひゃくえん'), v('にひゃくえん')] }]]);
const say = (l: object) => waysFor({ isMe: false, ja: 'ふくろは', kana: 'ふくろは', ...l }, asks).flatMap((x) => x.heaps.flatMap((h) => h.ways.map((w) => w.p.ja)));
it('同一问的别的说法；就是这一句的、没有录音的、不合适的不算', () => expect(say({ q: 'a' })).toEqual(['ふくろいりますか']));
it('一句一个样的（多少钱）不算换个说法；没在问的、你说的没有', () => expect([say({ q: 'b' }), say({}), say({ q: 'a', isMe: true })]).toEqual([[], [], []]));

const unit = (id: string) => JSON.parse(fs.readFileSync(`site/content/${id}.json`, 'utf8')) as Unit;
/** 真的内容：哪段第几句，问的是哪一问 */
const side = (clip: string, line: number, q: string) => { const l = unit(clip.split('-')[0]).clips.find((c) => c.id === clip)!.lines[line], ask = unit(q.split('-')[0]).asks.find((a) => a.id === q)!; return [sideFor(l, ask), waysFor({ ...l, q }, new Map([[q, ask]]))[0].heaps[0].yes]; };
it('跟说法差几个字的，也认得出答「はい」等于什么，那一堆在最前面', () => {
  expect([side('1.1-01', 0, '1.1-Q1'), side('1.1-35', 2, '1.1-Q1'), side('1.1-34', 0, '1.1-Q1'), side('1.1-05', 4, '1.1-Q4'), side('5.2-04', 0, '5.2-Q1'), side('1.2-10', 0, '1.2-Q1')]).toEqual([['要', '要'], ['不要', '不要'], ['不要', '不要'], ['要', '要'], ['第一次', '第一次'], ['不要', '不要']]);
});
it('拿不准的不乱认：「お箸はお一つでよろしいですか」不是「お箸はよろしいですか」；在店里还是带走，两边都问了的', () => {
  expect([side('1.2-10', 2, '1.2-Q2')[0], side('2.5-08', 4, '1.2-Q2')[0], side('2.5-13', 0, '2.5-Q1')[0]]).toEqual([null, '不要', null]);
});
it('前面带着招呼的，刚才那句自己也不放', () => { const q = '1.1-Q1', ask = unit('1.1').asks.find((a) => a.id === q)!, l = unit('1.1').clips.find((c) => c.id === '1.1-01')!.lines[0]; expect(waysFor({ ...l, q }, new Map([[q, ask]]))[0].heaps.flatMap((h) => h.ways.map((w) => w.p.ja.replaceAll('\u200b', '')))).not.toContain('袋はご利用ですか？'); });
