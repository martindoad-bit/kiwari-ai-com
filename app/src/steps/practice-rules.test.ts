import { describe, expect, it } from 'vitest';
import type { ClipHead, ClipState, Feel, Half, SavedLine, Unit, UnitHead, Talk } from '../types';
import { emptyLearn } from '../store/shape';
import { clipName, halfFits, levelText, nothingDone, savedRound, saidTitle, shownFor, speakAgain, sumText, talkFits, turnsOf, wonText } from './practice-rules';

const at = (month: number, day: number, hour = 12, year = 2026) => new Date(year, month - 1, day, hour).getTime();
const NOW = at(12, 23);

describe('以前没听懂，今天听懂了', () => {
  const was = (c: Partial<ClipState>): ClipState => ({ heard: 1, feel: 0, at: c.stuck ?? 0, ...c });
  it('写明哪一天没听懂', () => {
    expect(wonText(was({ stuck: at(12, 20) }), NOW)).toBe('3 天前没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 21) }), NOW)).toBe('两天前没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 16) }), NOW)).toBe('7 天前没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 15) }), NOW)).toBe('12 月 15 日没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 22) }), NOW)).toBe('昨天没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 30, 12, 2025) }), NOW)).toBe('2025 年 12 月 30 日没听懂，今天听懂了');
  });
  it('没听过、没有没听懂过、今天才没听懂的，不说', () => {
    expect(wonText(undefined, NOW)).toBeNull();
    expect(wonText(was({ feel: 2 }), NOW)).toBeNull();
    expect(wonText(was({ stuck: at(12, 23, 9) }), NOW)).toBeNull();
  });
  it('一天从早上 4 点算起', () => {
    expect(wonText(was({ stuck: at(12, 22, 23) }), at(12, 23, 1))).toBeNull();
    expect(wonText(was({ stuck: at(12, 23, 2) }), at(12, 23, 8))).toBe('昨天没听懂，今天听懂了');
  });
  it('后来已经听懂过的不再说；又没听懂、再听懂的可以说', () => {
    expect(wonText(was({ stuck: at(12, 20), won: at(12, 21), feel: 2 }), NOW)).toBeNull();
    expect(wonText(was({ stuck: at(12, 22), won: at(12, 21), feel: 0 }), NOW)).toBe('昨天没听懂，今天听懂了');
    // 放慢才懂的那次不算
    expect(wonText(was({ stuck: at(12, 22), won: at(12, 21), feel: 2, slow: true }), NOW)).toBe('昨天放慢才听懂，今天一遍就懂了');
  });
  it('上次是大概懂、放慢、看了原文的，照实写', () => {
    expect(wonText(was({ stuck: at(12, 22), feel: 1 }), NOW)).toBe('昨天大概懂，今天全懂了');
    expect(wonText(was({ stuck: at(12, 22), feel: 2, aided: true }), NOW)).toBe('昨天看了原文才懂，今天一遍就懂了');
    // 放慢了还是没听懂、大概懂，写的是听懂多少
    expect(wonText(was({ stuck: at(12, 22), feel: 0, slow: true }), NOW)).toBe('昨天没听懂，今天听懂了');
    expect(wonText(was({ stuck: at(12, 22), feel: 1, slow: true }), NOW)).toBe('昨天大概懂，今天全懂了');
  });
  it('今天听了不止一遍，不说「一遍就懂了」', () => {
    expect(wonText(was({ stuck: at(12, 22), feel: 2, slow: true }), NOW, 'again')).toBe('昨天放慢才听懂，今天不放慢也懂了');
    expect(wonText(was({ stuck: at(12, 22), feel: 2, aided: true }), NOW, 'again')).toBe('昨天看了原文才懂，今天不看也懂了');
    // 听完打开原文对过的，不说「不看也懂了」
    expect(wonText(was({ stuck: at(12, 22), feel: 2, aided: true }), NOW, 'read')).toBe('昨天没全懂，今天全懂了');
    expect(wonText(was({ stuck: at(12, 22), feel: 0 }), NOW, 'read')).toBe('昨天没全懂，今天全懂了');
  });
  it('没听懂的当天又全懂了，不猜当时是哪一种', () => {
    expect(wonText(was({ stuck: at(12, 22), feel: 2 }), NOW)).toBe('昨天没全懂，今天全懂了');
  });
});

describe('说完一段的标题', () => {
  it('不说「都说得出」；有没说好的写几句', () => {
    expect([saidTitle(3, 0), saidTitle(3, 1), saidTitle(3, 3), saidTitle(1, 0), saidTitle(1, 1)]).toEqual(['3 句说完了', '3 句，1 句没说好', '这 3 句都没说好', '这一句说完了', '这一句没说好']);
  });
});

describe('下次什么时候再说', () => {
  it('刚听完就说的，明天不看中文再说', () => { for (const s of [0, 1, 2] as const) expect(speakAgain(true, s)).toBe('明天不看中文，再说一遍'); });
  it('以前说出来过的，不改原来的时间', () => {
    expect(speakAgain(true, 2, 1)).toContain('过几天');
    expect(speakAgain(true, 0, 1)).toContain('明天');
  });
  it('复习：说得出隔几天，不然明天', () => {
    expect(speakAgain(false, 2)).toContain('过几天');
    expect(speakAgain(false, 1)).toContain('明天');
    expect(speakAgain(false, 0)).toContain('明天');
    expect(speakAgain(false, 1, 0, 1)).toBe('有 1 句看了中文，明天再说一遍');
  });
});

describe('段落的名字', () => {
  const c = (id: string, lv: 1 | 2, use: ClipHead['use'] = 'main'): ClipHead => ({ id, title: `标题 ${id}`, lv, use });
  const head = (type: UnitHead['type']): UnitHead => ({ id: '4.5', scene: 4, name: '', type, canDo: '', art: '', asks: 0, tests: 0, bank: 0, clips: [c('a', 1), c('x', 1, 'exam'), c('b', 1, 'extra'), c('d', 2), c('y', 2, 'exam')] });
  const learn = { ...emptyLearn(), clips: { a: { heard: 1, at: 0 } } };
  const names = (type: UnitHead['type']) => head(type).clips.map((x) => clipName(learn, head(type), x));
  it('只听类没听过的只写第几段，每一档从 1 数起', () => { expect(names('只听')).toEqual(['标题 a', '另外的第 1 段', '第 2 段', '第 1 段', '另外的第 2 段']); });
  it('别的小节照常写标题', () => { expect(names('办事')).toEqual(['标题 a', '另外的第 1 段', '标题 b', '标题 d', '另外的第 2 段']); });
});

describe('小结里的档位', () => {
  it('档位变了才说', () => {
    expect(levelText(1, 1)).toBeNull();
    expect(levelText(1, 2)).toBe('能听「常见」这一档了');
    expect(levelText(2, 1)).toBe('下次先听几段「基础」的');
  });
});

describe('听一段：这一刻给看什么', () => {
  const at = (feel: Feel | null, x: { todo?: boolean; answer?: boolean; open?: boolean } = {}) => shownFor({ feel, todo: false, answer: false, open: false, ...x });
  it('没选之前什么都不给；点了「看原文」只给原文，标题还藏着', () => {
    expect(at(null)).toEqual({ told: false, text: null, missed: null });
    expect(at(null, { open: true })).toMatchObject({ told: false, text: { at: 'check', mark: 'saved' }, missed: null });
  });
  it('没听懂直接给中文；大概懂不给，右边标没听清；全懂了不摊开', () => {
    expect(at(0)).toEqual({ told: true, text: { at: 'lost', mark: 'saved', hint: '对着看一遍，点哪句放哪句' }, missed: 'mark' });
    expect(at(1)).toEqual({ told: true, text: { at: 'check', mark: 'missed', hint: '点一句听，没听清的点右边' }, missed: 'mark' });
    expect(at(2)).toEqual({ told: true, text: null, missed: 'list' });
    expect(at(2, { open: true })).toMatchObject({ text: { at: 'check', mark: 'saved' }, missed: 'list' });
  });
  it('先问「你该怎么做」的，看了答案才给；没听懂不用问', () => {
    expect(at(1, { todo: true })).toEqual({ told: false, text: null, missed: null });
    expect(at(1, { todo: true, answer: true }).text?.at).toBe('check');
    expect(at(2, { todo: true, answer: true })).toEqual({ told: true, text: null, missed: 'list' });
    expect(at(0, { todo: true }).text?.at).toBe('lost');
  });
});

describe('接着上次答题', () => {
  const unit = { id: '1.1', asks: [{ id: 'Q1', variants: [{}, {}] }, { id: 'Q2', variants: [{}, { off: true }] }], tests: [{ id: 'T1' }, { id: 'T2' }], bank: [{ id: 'b1' }] } as unknown as Unit;
  const quick = (items: [string, number][], at: number, done: [string, number][]) => ({ step: { kind: 'quick', unit: '1.1', items: items.map(([ask, variant]) => ({ ask, variant, lv: 1 })), why: '' }, at, answers: done.map(([ask, variant]) => ({ ask, variant, lv: 1, ok: true, ms: 1 })) }) as Half;
  const check = (tests: string[], at: number, done: string[], id = '1.1') => ({ step: { kind: 'check', unit: id, tests, why: '' }, at, answers: done.map((test) => ({ test, lv: 1, ok: true })) }) as Half;
  it('题都还在，就接着', () => {
    expect(halfFits(quick([['Q1', 0], ['Q2', 0], ['Q1', 1]], 2, [['Q2', 0]]), unit)).toBe(true);
    expect(halfFits(check(['T1', 'T2'], 1, ['T1']), unit)).toBe(true);
  });
  it('题没有了、不再出了、别的小节的、答的不是前面那几题，都不接', () => {
    expect(halfFits(quick([['Q1', 0], ['Q9', 0]], 1, []), unit)).toBe(false);
    expect(halfFits(quick([['Q1', 0], ['Q2', 1]], 1, []), unit)).toBe(false);
    expect(halfFits(quick([['Q1', 0], ['Q2', 0]], 1, [['Q2', 0]]), unit)).toBe(false);
    expect(halfFits(check(['T1', 'T3'], 1, ['T1']), unit)).toBe(false);
    expect(halfFits(check(['T1', 'T2'], 1, ['T1'], '1.2'), unit)).toBe(false);
  });
});

describe('说一段', () => {
  const L = (...xs: string[]) => xs.map((x) => ({ isMe: x.startsWith('你'), ja: x.slice(1) }));
  it('只应一声的不停下来等，跟对方的话一起放过去', () => {
    expect(turnsOf(L('他袋は？', '你はい。', '他5円です。', '你カードで。', '他どうぞ。'))).toEqual([{ them: [0, 1, 2], me: 3 }, { them: [4], me: null }]);
    expect(turnsOf(L('他いいですか？', '你はい、大丈夫です。'))).toEqual([{ them: [0], me: 1 }]);
  });
  it('整段只有应一声的，还是要说', () => { expect(turnsOf(L('他いいですか？', '你はい。'))).toEqual([{ them: [0], me: 1 }]); });
  it('说到一半，段落没变才接着', () => {
    const unit = { id: '1.1', clips: [{ id: '1.1-01', lines: L('他a', '你袋ください', '他b', '你カードで', '他c') }] } as unknown as Unit;
    const talk = (at: number, marks: Record<number, boolean>, clip = '1.1-01') => ({ step: { kind: 'speak', unit: '1.1', clip, from: 'fresh', why: '' }, at, marks, looked: [] }) as Talk;
    expect(talkFits(talk(1, { 1: true }), unit)).toBe(true);
    expect(talkFits(talk(3, { 1: true, 3: false }), unit)).toBe(true);
    expect(talkFits(talk(1, { 3: true }), unit)).toBe(false);
    expect(talkFits(talk(2, { 1: true }), unit)).toBe(false);
    expect(talkFits(talk(4, { 1: true, 3: false }), unit)).toBe(false);
    expect(talkFits(talk(1, { 1: true }, '1.1-02'), unit)).toBe(false);
  });
});

describe('练收藏的一轮', () => {
  const s = (line: number, isMe?: boolean, why: SavedLine['why'] = 'saved'): SavedLine => ({ clip: '1.1-01', line, ja: '', zh: '', kana: '', recording: '', at: line, why, ...(isMe === undefined ? {} : { isMe }) });
  const all = [s(1, true), s(2, false), s(3), s(4, true), s(5, true, 'missed')];
  const lines = (mine: boolean, done: number[] = [], n = 20) => savedRound(all, 'saved', mine, (x) => done.includes(x.line), n).map((x) => x.line);
  it('新的在前，练过的排到后面，最多 n 句', () => {
    expect(lines(false)).toEqual([4, 3, 2, 1]);
    expect(lines(false, [4])).toEqual([3, 2, 1, 4]);
    expect(lines(false, [], 2)).toEqual([4, 3]);
  });
  it('看中文说日语，只出自己那一方的话；还不知道是谁说的先不出', () => { expect(lines(true)).toEqual([4, 1]); });
});

it('一段都没听成、也没有别的成绩，才算没练成', () => {
  const none = { listened: 0, told: 0, unsaid: [], quick: [0, 0], check: [0, 0], bank: [0, 0] } as Parameters<typeof nothingDone>[0];
  expect(nothingDone(none)).toBe(true);
  expect(nothingDone({ ...none, listened: 1 })).toBe(false);
  expect(nothingDone({ ...none, told: 2 })).toBe(false);
  expect(nothingDone({ ...none, unsaid: [{ clip: '1.1-01', line: 1 }] })).toBe(false);
  expect(nothingDone({ ...none, quick: [0, 5] })).toBe(false);
  expect(nothingDone({ ...none, bank: [0, 1] })).toBe(false);
});

it('小结那一行：没有的不写', () => {
  expect(sumText({ minutes: 8, listened: 3, understood: 1, helped: 1, told: 5 }).join('，')).toBe('8 分钟，听了 3 段，全懂 1 段，放慢或看原文才懂 1 段，说出 5 句');
  expect(sumText({ minutes: 3, listened: 2, understood: 0, helped: 0, told: 0 }).join('，')).toBe('3 分钟，听了 2 段，全懂 0 段');
  expect(sumText({ minutes: 1, listened: 0, understood: 0, helped: 0, told: 2 }).join('，')).toBe('1 分钟，说出 2 句');
});
