import { describe, expect, it } from 'vitest';
import type { SearchRow } from '../content';
import { findClips, findLines, findUnits, has, heard, indexOf, placeOf, plain, terms } from './ca-search';

const B = '\u200b';
const rows: SearchRow[] = [
  ['1.1-01', 1, '大丈夫です。', '不用。', '{大丈夫|だいじょうぶ}です。'],
  ['1.1-02', 0, '袋、お付けしますか？', '给您拿个袋子吗？', `{袋|ふくろ}、${B}お{付|つ}けしますか？`],
  ['1.1-02', 3, 'お会計お願いします。', '买单。', `お{会計|かいけい}${B}お{願|ねが}いします。`],
  ['1.2-16', 3, 'あ、ポテトですね。', '啊，薯条是吧。', 'あ、ぽてとですね。'],
  ['9.1-06', 4, 'じゃあポテト食べる？', '那吃薯条吗？', `じゃあポテト${B}{食|た}べる？`],
  ['14.5-01', 2, 'アポを変えたいんですが。', '想改一下约好的时间。', `アポを${B}{変|か}えたいんですが。`],
  ['10.2-01', 2, '予約の時間を変更したいんですが。', '想改预约的时间。', `{予約|よやく}の${B}{時間|じかん}を${B}{変更|へんこう}したいんですが。`],
  ['10.1-01', 0, '予約したいんですが。', '想预约。', `{予約|よやく}したいんですが。`],
  ['4.2-01', 0, 'ちょっと待ってください。', '请等一下。', `ちょっと${B}{待|ま}ってください。`],
  ['2.4-01', 0, 'コーヒー、1,000円です。', '咖啡，1000 日元。', `コーヒー、${B}{1,000円|せんえん}です。`],
];
const ix = indexOf(rows);
const find = (q: string) => { const t = terms(q); return findLines(ix, t, findUnits(t)).map((r) => `${r[0]}:${r[1]}`); };

describe('搜句子：写法宽一点', () => {
  it('长音、促音、「う」少打了也找得到', () => {
    for (const q of ['だいじょうぶ', 'だいじょぶ', 'ダイジョブ', 'だいじょーぶ', '大丈夫']) expect(find(q)).toEqual(['1.1-01:1']);
    for (const q of ['ちょっと', 'ちょと', 'チョット']) expect(find(q)).toEqual(['4.2-01:0']);
    for (const q of ['コーヒー', 'こーひー', 'コヒー', 'ｺｰﾋｰ', '1000円', '１０００円']) expect(find(q)).toEqual(['2.4-01:0']);
  });
  it('不从一个词中间跨到下一个词', () => {
    expect(find('アポ')).toEqual(['14.5-01:2']);
    expect(find('ろお')).toEqual([]);
    expect(has(heard('じゃ、あ、ポテト'), plain('アポ'))).toBe(false);
  });
  it('两头是词的头尾，或者打得够长，可以跨', () => {
    expect(find('あポテト')).toEqual(['1.2-16:3', '9.1-06:4'].slice(0, 1));
    expect(find('かいけいおねがいします')).toEqual(['1.1-02:3']);
    expect(find('会計お願いします')).toEqual(['1.1-02:3']);
    expect(find('袋お付けしますか')).toEqual(['1.1-02:0']);
  });
  it('几个词连着打，列对上最多的那些', () => {
    expect(find('预约改时间')).toEqual(['10.2-01:2']);
    expect(find('我想预约')).toEqual(expect.arrayContaining(['10.1-01:0', '10.2-01:2']));
  });
  it('只打一个假名先不找', () => { expect(find('か')).toEqual([]); });
});

describe('场景', () => {
  const top = (q: string, n = 1) => findUnits(terms(q)).slice(0, n).map((u) => u.head.name);
  it('名字和说明里对上的词越多越前', () => {
    expect(top('预约改时间')).toEqual(['改约和取消']);
    expect(top('便利店结账')).toEqual(['便利店和超市结账']);
    expect(top('手机丢了停机')).toEqual(['停卡停机']);
    expect(top('退货')).toEqual(['退换货']);
    expect(top('我想退货')).toEqual(['退换货']);
    expect(top('结账')).toEqual(['便利店和超市结账']);
  });
  it('对不上的不列', () => { expect(findUnits(terms('火星语'))).toEqual([]); });
  it('打「数字」，找得到价格、日期；打「价格」不会带出电话号码', () => {
    expect(top('数字', 4)).toEqual(expect.arrayContaining(['价格', '时间和日期', '数量和人数', '电话号码和地址']));
    expect(top('价格', 9)).not.toContain('电话号码和地址');
  });
});

describe('对话', () => {
  it('按标题找，长对话也在里面；两个词要对上一半', () => {
    const ids = (q: string) => findClips(terms(q)).map((c) => c.id);
    expect(ids('居酒屋')).toEqual(expect.arrayContaining(['2.L2', '2.L3']));
    expect(ids('三明治')[0]).toBe('1.1-02');
    expect(ids('火星语')).toEqual([]);
  });
});

describe('点了去哪', () => {
  it('对话、常用句、题', () => {
    expect(placeOf(['1.1-01', 3])).toEqual({ kind: 'clip', to: '/play/1.1-01/3' });
    expect(placeOf(['1.1-Q1', 3])).toEqual({ kind: 'phrase', to: '/unit/1.1/phrases?at=1.1-Q1%2F3' });
    expect(placeOf(['1.1-Q1/r', 0])).toEqual({ kind: 'phrase', to: '/unit/1.1/phrases?at=1.1-Q1%2Fr%2F0' });
    expect(placeOf(['3.9-say', 0]).kind).toBe('phrase');
    expect(placeOf(['1.1-T4', 0])).toEqual({ kind: 'test', to: '/unit/1.1/test?at=T4' });
    expect(placeOf(['0.3-001', 0])).toEqual({ kind: 'bank', to: '/unit/0.3/bank' });
    expect(placeOf(['5.L1', 2])).toEqual({ kind: 'clip', to: '/play/5.L1/2' });
  });
});
