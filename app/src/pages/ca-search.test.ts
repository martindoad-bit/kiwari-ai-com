import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SearchRow } from '../content';
import { UNITS } from '../content';
import { AKA_UNITS } from '../data/aka';
import { dictOf, findAsks, findClips, findEntries, findLines, findNear, findUnits, goesTo, has, heard, heardIn, indexOf, placeOf, plain, show, spotIn, spotZh, terms } from './ca-search';
import { kanaOf } from './ca-sound';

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
  ['10.4-06', 1, 'もしもし？すみません、電波が悪くて。', '喂？不好意思，信号不好。', `もしもし？${B}すみません、${B}{電波|でんぱ}が${B}{悪|わる}くて。`],
  ['2.2-05', 1, 'かしこまりました。', '好的。', 'かしこまりました。'],
  ['4.6-02', 1, 'すみません、これはどこですか？', '不好意思，这是哪里？', 'すみません、これはどこですか？'],
  ['5.3-02', 1, 'すみません、遅れました。', '不好意思，迟到了。', `すみません、${B}{遅|おく}れました。`],
];
const ix = indexOf(rows);
const id = (r: SearchRow) => `${r[0]}:${r[1]}`;
const find = (q: string) => { const t = terms(q); return findLines(ix, t, findUnits(t)).map((h) => id(h.rows[0])); };
const near = (q: string) => { const t = terms(q); return findNear(ix, t, findLines(ix, t)).hits.map((h) => id(h.rows[0])); };

describe('搜句子：写法宽一点', () => {
  it('长音、促音、「う」少打了也找得到', () => {
    for (const q of ['だいじょうぶ', 'だいじょぶ', 'ダイジョブ', 'だいじょーぶ', '大丈夫']) expect(find(q)).toEqual(['1.1-01:1']);
    for (const q of ['ちょっと', 'ちょと', 'チョット']) expect(find(q)).toEqual(['4.2-01:0']);
    for (const q of ['コーヒー', 'こーひー', 'コヒー', 'ｺｰﾋｰ', '1000円', '１０００円']) expect(find(q)).toEqual(['2.4-01:0']);
  });
  it('助词写成听到的音也行：わ、お、え', () => {
    for (const q of ['これわどこですか', 'これはどこですか', 'korewa doko']) expect(find(q)).toEqual(['4.6-02:1']);
    expect(find('じかんおへんこう')).toEqual(['10.2-01:2']);
  });
  it('两个词挨着，不会把后一个的开头当成长音', () => { expect(find('ふくろおつけしますか')).toEqual(['1.1-02:0']); });
  it('不从一个词中间跨到下一个词', () => {
    expect(find('アポ')).toEqual(['14.5-01:2']);
    expect(find('ろお')).toEqual([]);
    expect(has(heard('じゃ、あ、ポテト'), plain('アポ'))).toBe(false);
  });
  it('两头是词的头尾，或者打得够长，可以跨', () => {
    expect(find('あポテト')).toEqual(['1.2-16:3']);
    expect(find('かいけいおねがいします')).toEqual(['1.1-02:3']);
    expect(find('会計お願いします')).toEqual(['1.1-02:3']);
    expect(find('袋お付けしますか')).toEqual(['1.1-02:0']);
  });
  it('几个词连着打，全对上的在前', () => {
    expect(find('预约改时间')[0]).toBe('10.2-01:2');
    expect(find('我想预约')).toEqual(expect.arrayContaining(['10.1-01:0', '10.2-01:2']));
  });
  it('只打一个假名、一个字母先不找', () => { for (const q of ['か', 'k', 'ka']) expect(find(q)).toEqual([]); });
});

describe('中文', () => {
  it('「电波不好」找到信号不好的那句，不带出「不好意思」', () => { for (const q of ['电波不好', '信号不好', '没信号']) expect(find(q)).toEqual(['10.4-06:1']); });
  it('「不好」不算在「不好意思」里；打「不好意思」照样找得到', () => {
    expect(find('不好')).toEqual(['10.4-06:1']);
    expect(find('不好意思')).toHaveLength(3);
  });
  it('简体字找得到日文的写法', () => { expect(find('电波')).toEqual(['10.4-06:1']); });
});

describe('罗马字', () => {
  it('变成假名', () => {
    const all: Record<string, string> = { daijoubu: 'だいじょうぶ', shitsurei: 'しつれい', sityurei: 'しちゅれい', konnichiwa: 'こんにちわ', onna: 'おんな', "shin'ya": 'しんや', kitte: 'きって', matcha: 'まっちゃ', shimbun: 'しんぶん', 'kōhī': 'こーひー', 'ko-hi-': 'こーひー', fukuro: 'ふくろ', zyuu: 'じゅう', ryoushuusho: 'りょうしゅうしょ', san: 'さん', denp: 'でん' };
    for (const [a, b] of Object.entries(all)) expect(kanaOf(a), a).toBe(b);
    expect(kanaOf('wxyz')).toBe('');
  });
  it('整句、分开写、长音写不全都行', () => {
    for (const q of ['daijoubu', 'daijobu', 'Daijōbu']) expect(find(q)).toEqual(['1.1-01:1']);
    for (const q of ['denpa ga warukute', 'denpa warukute', 'denpagawarukute']) expect(find(q)).toEqual(['10.4-06:1']);
  });
});

describe('差一点也找得到', () => {
  it('记错一个音：でんわわるくて → 電波が悪くて', () => { for (const q of ['でんわわるくて', 'てんばがわるくて', 'でんぱわるくて', '電波わるくて', 'denwa warukute']) expect([...find(q), ...near(q)][0], q).toBe('10.4-06:1'); });
  it('少打一个：かしこまりした', () => { for (const q of ['かしこまりした', 'かしこまりまた', 'がしこまりました']) expect(near(q)[0], q).toBe('2.2-05:1'); });
  it('清浊、长短、拨音', () => {
    for (const q of ['ぶくろおつけしますか', 'ふくろおつけいたしますか', 'ふくろつけますか']) expect([...find(q), ...near(q)][0], q).toBe('1.1-02:0');
    expect(near('じょっとまってくたさい')[0]).toBe('4.2-01:0');
  });
  it('不像的不硬凑', () => { for (const q of ['おんせんにいきたい', 'ぴかちゅう', '火星语', 'xyzzy']) expect(near(q), q).toEqual([]); });
});

describe('听过的在前', () => {
  const t = terms('不好意思'), hits = findLines(ix, t);
  it('标出什么时候听过；听过长对话，里面那几段也算', () => {
    const at = heardIn({ '5.3-02': { heard: 1, at: 5000 } });
    expect(show(hits, at).map((x) => [x.row[0], x.at])[0]).toEqual(['5.3-02', 5000]);
    expect(heardIn({ '1.L1': { heard: 1, at: 7 } })('1.1-10')).toBe(7);
    expect(heardIn({ '1.1-10': { heard: 0, at: 0, passed: 9 } })('1.1-10')).toBeNull();
    expect(heardIn({ '1.1-10': { heard: 1, at: 0 } })('1.1-10')).toBe(0);
  });
  it('一样的话只列一句，挑听过的那一处', () => {
    const two = indexOf([...rows, ['1.1-05', 2, '大丈夫です！', '不要紧。', '{大丈夫|だいじょうぶ}です！']]), x = show(findLines(two, terms('大丈夫')), heardIn({ '1.1-05': { heard: 1, at: 3 } }));
    expect(x.map((y) => [y.row[0], y.more])).toEqual([['1.1-05', 1]]);
    expect(findLines(two, terms('不要紧'))).toHaveLength(1);
  });
});

describe('标出是哪几个字', () => {
  it('按文节标，读音放宽、听着像的也标得对', () => {
    const r = rows[10], bare = (x: ReturnType<typeof spotIn>) => x?.[1].replaceAll(B, '');
    expect(bare(spotIn(r, terms('電波')))).toBe('{電波|でんぱ}が');
    expect(bare(spotIn(r, terms('でんわわるくて'), ['でんわわるくて']))).toBe('{電波|でんぱ}が{悪|わる}くて。');
    expect(spotIn(rows[0], terms('大丈夫'))).toBeNull();
    expect(spotZh('喂？不好意思，信号不好。', terms('电波不好'))).toEqual(['喂？不好意思，', '信号不好', '。']);
  });
});

describe('词和说法', () => {
  const dict = dictOf({ 電波: { read: 'でんぱ', zh: '（手机）信号' }, 悪い: { read: 'わるい', zh: '不好；不方便' }, 箸: { read: 'はし', zh: '筷子' } }, { toku: { ja: '〜といて', zh: '先……好放着', note: '' } }, { 'w:悪い': ['10.4-06/1'] });
  const top = (q: string) => findEntries(terms(q), dict, ix).map((e) => e.ja);
  it('日文、读音、罗马字、中文意思、变形都查得到', () => {
    for (const q of ['電波', 'でんぱ', 'denpa', '信号', '电波']) expect(top(q), q).toEqual(['電波']);
    for (const q of ['悪い', 'わるい', '悪くて', '不方便']) expect(top(q), q).toEqual(['悪い']);
    expect(top('おはし')).toEqual(['箸']); expect(top('といて')).toEqual(['〜といて']); expect(top('とけい')).toEqual([]);
  });
  it('打原形，变了形的句子也找得到；反查表里没有的，自己找一句', () => {
    const t = terms('悪い'); expect(findLines(ix, t, [], dict).map((h) => id(h.rows[0]))).toEqual(['10.4-06:1']);
    expect(findEntries(terms('電波'), dict, ix)[0].refs).toEqual(['10.4-06/1']);
  });
});

describe('事', () => {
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
  it('门口的招牌也认', () => { expect(findUnits(terms('不动产'), (n) => (n === 12 ? '不动产' : '')).map((u) => u.head.scene)).toContain(12); });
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

describe('对方会怎么说', () => {
  const asks = [{ id: '1.1-Q1', unit: '1.1', intent: '问你要不要袋子', n: 11, lv: 1, in: ['1.1-02/0'] }, { id: '1.1-Q2', unit: '1.1', intent: '问你有没有积分卡', n: 10, lv: 1, in: [] }];
  it('打事情、打听到的那句，都找得到', () => {
    for (const q of ['袋子', 'ふくろおつけしますか', '袋']) { const t = terms(q); expect(findAsks(asks, t, findLines(ix, t)).map((a) => a.id), q).toEqual(['1.1-Q1']); }
  });
});

describe('最上面三行：去哪儿', () => {
  const asks = [{ id: '1.1-Q1', unit: '1.1', intent: '问你要不要袋子', n: 11, lv: 1, in: ['1.1-02/0'] }, { id: '1.7-Q4', unit: '1.7', intent: '告诉你怎么退钱', n: 4, lv: 1, in: [] }], sign = (n: number) => (n === 1 ? '便利店' : '');
  const go = (q: string) => { const t = terms(q), u = findUnits(t, sign); return goesTo(t, asks, u, findLines(ix, t, u), sign).map((g) => ('ask' in g ? g.ask.id : 'unit' in g ? g.unit : g.scene)); };
  it('地方、名字就叫这个的事、正好问这个的那一问，在前', () => { expect(go('便利店')).toEqual([1]); expect(go('结账')[0]).toBe('1.1'); expect(go('袋子')).toEqual(['1.1-Q1']); expect(go('怎么退钱')).toEqual(['1.7-Q4', '1.7']); });
  it('生活里的词，对着该去的事', () => {
    const want: Record<string, string> = { 发烧: '5.3', 儿子发烧: '5.1', 快递没收到: '6.2', 续签: '11.5', 水管漏水: '6.10', 点错了: '2.7', 请病假: '7.4', 钥匙丢了: '6.10', 钱包丢了: '8.4', 隔壁太吵: '6.8', 剪头发: '15.1', 迷路了: '4.1', 我钱包丢了: '8.4',
      邮局: '6.3', 寄包裹: '6.3', 银行: '11.6', ATM: '11.6', 药店: '1.6', 机场: '4.7', 酒店: '4.8', 手机卡: '11.7', 手机坏了: '11.7', 洗衣店: '15.2', 健身房: '15.3', 打疫苗: '10.1', 退货: '1.7', 网购: '6.1', 签证: '11.5', 公交车: '4.2', 派出所: '8.6', 自行车被偷: '8.4', 物业: '6.4', 眼科: '5.3', 约会: '3.6' };
    for (const [q, u] of Object.entries(want)) expect(go(q)[0], q).toBe(u);
  });
  it('内容里没有的，不硬凑', () => { for (const q of ['蟑螂', '火星语', '少找钱了', '换驾照', '停车', '换钱', '幼儿园']) expect(go(q), q).toEqual([]); });
  it('写到的每一件事都真有', () => { for (const u of AKA_UNITS) expect(UNITS[u], u).toBeTruthy(); });
});

describe('点了去哪', () => {
  it('对话、问法和怎么答、你要怎么说、题库', () => {
    expect(placeOf(['1.1-01', 3])).toEqual({ kind: 'clip', to: '/play/1.1-01/3' });
    expect(placeOf(['1.1-Q1', 3])).toEqual({ kind: 'ask', to: '/ask/1.1-Q1' });
    expect(placeOf(['1.1-Q1/r', 0])).toEqual({ kind: 'ask', to: '/ask/1.1-Q1' });
    expect(placeOf(['3.9-say', 0])).toEqual({ kind: 'say', to: '/say/3.9' });
    expect(placeOf(['0.3-001', 0])).toEqual({ kind: 'bank', to: '/unit/0.3/bank?at=001' });
    expect(placeOf(['5.L1', 2])).toEqual({ kind: 'clip', to: '/play/5.L1/2' });
  });
});

/** 真的内容：有 site/ 时才跑 */
const REAL = 'site/content/search.json';
describe.skipIf(!fs.existsSync(REAL))('全部句子里找', () => {
  const read = (n: string) => JSON.parse(fs.readFileSync(`site/content/${n}.json`, 'utf8')), all = indexOf(read('search')), dict = dictOf(read('words'), read('grammar'), read('index'));
  const first = (q: string) => { const t = terms(q), l = findLines(all, t, findUnits(t), dict); return (l.length ? l : findNear(all, t).hits).slice(0, 3).map((h) => h.rows[0][2]).join('｜'); };
  it('只记得几个音、写不全、写中文，头三句里就有', () => {
    const want: [string, RegExp][] = [
      ['でんわわるくて', /電波が悪くて/], ['电波不好', /電波が悪くて/], ['denpa warukute', /電波が悪くて/], ['かしこまりした', /かしこまりました/], ['れじぶろ', /レジ袋/],
      ['あたたかめますか', /温めますか/], ['atatamemasuka', /温めますか/], ['せきおはずして', /席を外して/], ['おあづかりします', /お預かりします/], ['ポイントカードわおもちですか', /ポイントカードはお持ち/],
      ['しょしょおまちください', /少々お待ちください/], ['領収証', /領収書/], ['想退货', /返品/], ['听不见', /聞こえ/], ['ごちゅもんおきまりですか', /ご注文/], ['nanmeisama', /何名様/], ['転勤', /転勤/],
    ];
    for (const [q, re] of want) expect(first(q), q).toMatch(re);
  });
  it('中文没有一样的，退一步找有其中一截的', () => { const n = findNear(all, terms('没带钱')); expect(n.by).toBe('没带'); expect(n.hits.every((h) => /没带/.test(h.rows[0][3]))).toBe(true); });
  it('整句中文：按有内容的词找，「能不能」「我这边」不算', () => {
    const go = (q: string) => { const t = terms(q); return findLines(all, t, findUnits(t), dict).map((h) => `${h.rows[0][2]}｜${h.rows[0][3]}`); };
    const xs = go('我这边临时有点事，能不能改到周五下午'), top = xs.slice(0, 8).join('\n');
    expect(top).toMatch(/日程を変更して/); expect(top).toMatch(/仕事が入って/);
    for (const x of xs) expect(x, x).toMatch(/改|变更|変更|ずら|临时|突然|急/);
    expect(xs.join()).not.toMatch(/能不能减免|能不能早一点/);
    expect(go('我昨天买的这个充不了电，能退吗')[0]).toMatch(/返品できますか/);
    expect(go('我女儿发烧三天了，还咳嗽，想看一下医生').slice(0, 6).join()).toMatch(/熱があって、咳も出ます/);
  });
  it('「电波不好」不会出来几百句', () => { const t = terms('电波不好'); expect(findLines(all, t, [], dict).length).toBeLessThan(20); });
  it('够快', () => {
    // 量处理器用掉的时间，别的程序在忙也不会误报。手机大约慢四五倍
    const spent = (f: () => void) => { const a = process.cpuUsage(); f(); const x = process.cpuUsage(a); return (x.user + x.system) / 1000; };
    for (const q of ['でんわわるくて', '电波不好', 'だいじょうぶ', 'ふくろおつけいたしますか', '预约改时间']) {
      const t = terms(q), go = () => { const l = findLines(all, t, [], dict); if (l.length < 3) findNear(all, t, l); };
      go(); expect(spent(go), q).toBeLessThan(40);
    }
  });
});
