import { describe, expect, it } from 'vitest';
import type { Clip, Line } from '../types';
import { readJa } from './ja';
import { askMsgs, hintMsgs, reviewMsgs, sayMsgs, spoken, talkMsgs, tellMsgs, type Msg, type Said, type TalkSet } from './prompts';
import { answerOf, hintOf, jsonIn, replyOf, waysOf } from './read';

const line = (speaker: string, ja: string, zh: string): Line => ({ speaker, isMe: speaker === '王', ja, zh, kana: '', recording: '' });
const clip = { id: '5.3-01', scene: '你嗓子疼，去内科。', lv: 2, lines: [line('护士', 'どうぞ。', '请进。'), line('医生', '今日はどうされました？', '今天怎么了？'), line('王', '喉が痛いです。', '嗓子疼。'), line('医生', '熱は？', '发烧吗？'), line('医生', 'お薬、出しときますね。', '给你开点药。')] } as unknown as Clip;
const set: TalkSet = { clip, role: { name: '医生' }, way: 'on', lv: 2, grave: true }, text = (ms: Msg[]) => ms.map((m) => m.content).join('\n'), last = (ms: Msg[]) => ms.at(-1)!.content;
const egs = [{ ...readJa('{薬|くすり}です。')!, zh: '是药。' }];

describe('核对过的读音一起发过去', () => {
  const l = (o: Partial<Line>) => ({ ja: '袋は1枚', kana: 'ふくろはいちまい', ...o });
  it('标在汉字上的；没有时写在后面；没有汉字、数字的不写', () => { expect(spoken(l({ ruby: '{袋|ふくろ}は\u200b{1枚|いちまい}' }))).toBe('{袋|ふくろ}は{1枚|いちまい}'); expect(spoken(l({}))).toBe('袋は1枚〔读作：ふくろはいちまい〕'); expect(spoken(l({ ja: 'はい', kana: 'はい' }))).toBe('はい'); });
  it('问、聊、讲，三样都带', () => { const c = { ...clip, lines: clip.lines.map((x) => ({ ...x, kana: 'よみ' })) }; for (const ms of [askMsgs({ clip: c, line: 4 }, ''), talkMsgs({ ...set, clip: c }, []), tellMsgs(c, 'x')]) expect(last(ms)).toContain('读作：よみ'); });
});
describe('问文桑', () => {
  it('停在哪一句、谁说的，最后单独写一遍；前后只给几句', () => { const m = last(askMsgs({ clip, line: 4 }, '拆开讲讲', [], 'open')); expect(m).toContain('他停在医生说的这一句：「お薬、出しときますね。」'); expect(m).not.toContain('どうぞ'); expect(m).toContain('他问：拆开讲讲\n（一块一块'); });
  it('自己要说的一句、其中一个词', () => { expect(last(askMsgs({ clip, line: 2 }, '自然吗'))).toContain('他停在自己要说的这一句'); expect(last(askMsgs({ clip, line: 4, word: { ja: '出しときます', base: '出す', zh: '先开好' } }, '怎么用'))).toContain('其中的「出しときます」（原形、套路：出す），这里的意思是「先开好」'); });
  it('没有对话，直接问一句：多要一个整句意思', () => { const ms = askMsgs({ text: '少々お待ちください' }, '什么意思'); expect(last(ms)).toContain('「少々お待ちください」'); expect(ms[0].content).toContain('"zh"'); expect(askMsgs({ clip, line: 1 }, 'x')[0].content).not.toContain('多写一个 "zh"'); });
  it('接着问：对话只说一遍，上次的回答照它自己的写法还给它', () => { const ms = askMsgs({ clip, line: 4 }, '那「とく」呢', [{ q: '拆开讲讲', a: { text: '「お{薬|くすり}」：药', egs } }]); expect(ms.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']); expect(text(ms).split('你嗓子疼，去内科').length).toBe(2); expect(answerOf(ms[2].content)?.egs[0].ja).toBe('薬です。'); expect(ms[2].content).not.toContain('\u200b'); });
});
describe('和文桑聊', () => {
  const log: Said[] = [{ by: 'wen', ja: 'お薬は食後に。', ruby: 'お{薬|くすり}は{食後|しょくご}に。', zh: '饭后吃。' }, { by: 'me', ja: '何日ですか' }];
  it('他先开口：先补一句，角色才不会反过来', () => { const ms = talkMsgs(set, log); expect(ms.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']); expect(last(ms)).toBe('何日ですか'); expect(ms[1].content).toContain('你先开口'); expect(replyOf(ms[2].content)).toMatchObject({ ja: 'お薬は食後に。', end: false }); });
  it('你先开口：不补', () => { const ms = talkMsgs(set, [log[1]]); expect(ms.map((m) => m.role)).toEqual(['system', 'user']); expect(last(ms)).toContain('他先开口：何日ですか'); });
  it('自己写的一件事：写给它听，但要它装作不知道，等他自己说', () => { const s = text(talkMsgs({ ...set, way: 'own', what: '咳嗽三天了' }, [])); expect(s).toContain('自己的一件事：咳嗽三天了'); expect(s).toContain('你不知道他要说什么'); expect(last(hintMsgs({ ...set, way: 'own', what: '咳嗽三天了' }, [], ''))).toContain('咳嗽三天了'); });
  it('场合里的「你」是谁，写明白：不然扮医生的会以为嗓子疼的是自己', () => { expect(text(talkMsgs(set, []))).toContain('是对面的他，不是你扮的医生）：你嗓子疼'); });
  it('看病的场合多一条；换个变化时写明是什么；难度跟着这段走', () => { expect(text(talkMsgs(set, []))).toContain('不开玩笑'); const s = text(talkMsgs({ ...set, way: 'twist', what: '没带保险证', grave: false }, [])); expect(s).toContain('没带保险证'); expect(s).not.toContain('不开玩笑'); expect(text(talkMsgs({ ...set, lv: 1 }, []))).toContain('15 个字上下'); });
  it('看哪几句能更自然：只给他说的编号', () => { const s = last(reviewMsgs(set, log)); expect(s).toContain('医生：お薬は食後に。'); expect(s).toContain('[1] 他：何日ですか'); });
  it('提示：带上打了一半的', () => { expect(last(hintMsgs(set, log, 'なんにち'))).toContain('他打了一半：「なんにち」'); expect(last(hintMsgs(set, [], ''))).not.toContain('打了一半'); });
  it('长对话只给他在的那一截：扮楼下邻居的，不给后面超市、便利店的话', () => {
    const long = { ...clip, lines: [line('楼下的人', 'おでかけ？', '出门呀？'), line('王', '行ってきます。', '我走了。'), line('店员', '袋は？', '袋子要吗？'), line('王', '大丈夫です。', '不用。')], parts: [{ id: '3.1-04', from: 0 }, { id: '1.1-37', from: 2, gap: '轮到你结账。' }] } as Clip, at = (name: string, way: TalkSet['way'], what?: string) => last(talkMsgs({ ...set, clip: long, role: { name }, way, what }, []));
    expect(at('楼下的人', 'scene')).toContain('楼下的人：おでかけ？'); expect(at('楼下的人', 'scene')).not.toMatch(/袋は|轮到你结账/);
    expect(at('店员', 'own', '想退货')).toContain('（轮到你结账。）\n店员：袋は？'); expect(at('店员', 'own', '想退货')).not.toContain('おでかけ');
  });
  it('长对话换了地方，过场也写上', () => { expect(text(talkMsgs({ ...set, clip: { ...clip, parts: [{ id: 'a', from: 0 }, { id: 'b', from: 3, gap: '叫到你了。' }] } }, []))).toContain('（叫到你了。）\n医生：熱は？'); });
});
it('复述：原来的对话和他讲的都带上', () => { const s = last(tellMsgs(clip, '喉が痛いです')); expect(s).toContain('自己：喉が痛いです。'); expect(s).toContain('他讲的：\n喉が痛いです'); });
it('在哪个地方问的，写明那里多半是谁', () => { const s = last(sayMsgs('能便宜点吗', null, [], '5.3')); expect(s).toContain('在哪儿：看病'); expect(s).toContain('医生、护士'); expect(last(sayMsgs('x', null, [], '11'))).toContain('窗口的职员'); expect(last(sayMsgs('x', null))).not.toContain('在哪儿'); });
it('对谁说：没选时先给最可能的，不硬凑', () => { expect(last(sayMsgs('我先走了', null))).toContain('不硬凑'); expect(last(sayMsgs('我先走了', 'boss'))).toContain('to 都写 boss'); });

describe('提示词里自己写的例子', () => {
  /** 每一行以 { 开头、读得出来的 JSON */
  const samples = (ms: Msg[]) => ms[0].content.split('\n').filter((l) => /^\{".*\}$/.test(l)).map((l) => jsonIn(l)).filter((x) => x !== null);
  it('说要先走时，提一句对店员、医生怎么说；别的话不提', () => { expect(last(sayMsgs('我先走了', null))).toContain('ありがとうございました'); expect(last(sayMsgs('不要袋子', null))).not.toContain('留神'); });
  it('例子自己先过得了关：不然它照着学，学出来的读不回来', () => {
    expect(samples(askMsgs({ clip, line: 0 }, '')).map((x) => answerOf(JSON.stringify(x))?.egs.length)).toEqual([1]);
    expect(samples(sayMsgs('', null)).map((x) => waysOf(JSON.stringify(x))?.ways.length)).toEqual([3]);
    expect(samples(talkMsgs(set, [])).map((x) => !!replyOf(JSON.stringify(x)))).toEqual([true]);
    expect(samples(hintMsgs(set, [], '')).map((x) => !!hintOf(JSON.stringify(x)))).toEqual([true]);
    expect(samples(reviewMsgs(set, []))).toHaveLength(1);
  });
  it('例子里的汉字都标了读音', () => { for (const ms of [askMsgs({ clip, line: 0 }, ''), sayMsgs('', null), talkMsgs(set, []), hintMsgs(set, [], ''), reviewMsgs(set, [])]) for (const m of ms[0].content.matchAll(/"(?:ja|better)":"([^"]+)"/g)) if (/[ぁ-ん]/.test(m[1])) expect(readJa(m[1])?.read, m[1]).toBeTruthy(); });
  it('每一种都要它回 JSON（服务规定要写明），都在 2,200 字以内', () => { for (const ms of [askMsgs({ clip, line: 0 }, ''), askMsgs({ text: 'x' }, ''), sayMsgs('', null), ...([1, 2, 3, 4] as const).map((lv) => talkMsgs({ ...set, lv }, [])), hintMsgs(set, [], ''), reviewMsgs(set, []), tellMsgs(clip, 'x')]) { expect(ms[0].content).toContain('JSON'); expect(ms[0].content.length).toBeLessThan(2200); } });
});
