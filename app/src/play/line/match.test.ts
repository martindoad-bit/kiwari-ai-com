import { describe, expect, it } from 'vitest';
import { match, readingsFrom } from './match';

const B = '\u200b';
const read = readingsFrom([['袋', 'ふくろ'], ['利用', 'りよう'], ['理由', 'りゆう'], ['理容', 'りよう'], ['願う', 'ねがう'], ['橋', 'はし'], ['服', 'ふく'], ['腹', 'はら'], ['下さる', 'くださる'], ['温める', 'あたためる'], ['暖める', 'あたためる'], ['ありがとう', 'ありがとう']]);
const fukuro = { ja: '袋はご利用ですか？', kana: 'ふくろはごりようですか？', ruby: `{袋|ふくろ}はご{利用|りよう}ですか？` };
const yen = { ja: 'はい、108円でーす。', kana: 'はい、ひゃくはちえんでーす。', ruby: `はい、${B}{108円|ひゃくはちえん}でーす。` };
const suica = { ja: 'Suicaで。', kana: 'すいかで。', ruby: '{Suica|すいか}で。' };
const kana = (ja: string) => ({ ja, kana: ja });
const go = (l: { ja: string; kana: string; ruby?: string }, s: string) => match(l, s, read);
const ok = (l: { ja: string; kana: string; ruby?: string }, ...xs: string[]) => xs.forEach((x) => expect(go(l, x), x).toMatchObject({ ok: true, missed: [], extra: [], odd: [] }));

describe('听写对答案：都算对的', () => {
  it('照原样打', () => ok(fukuro, '袋はご利用ですか？', '袋はご利用ですか'));
  it('全用假名', () => ok(fukuro, 'ふくろはごりようですか'));
  it('全用片假名，半角也行', () => ok(fukuro, 'フクロハゴリヨウデスカ', 'ﾌｸﾛﾊｺﾞﾘﾖｳﾃﾞｽｶ'));
  it('汉字假名混着，中间有空格', () => ok(fukuro, 'ふくろは ご利用 ですか', '袋はごりようですか'));
  it('没有日文键盘，用罗马字', () => ok(fukuro, 'fukuro wa goriyou desuka', 'fukurohagoriyoudesuka'));
  it('助词照念的写：は写成わ', () => ok(fukuro, 'ふくろわごりようですか'));
  it('同音的别的汉字', () => ok(fukuro, '袋はご理容ですか'));
  it('汉字写法不一样、意思一样', () => ok({ ja: '温めますか？', kana: 'あたためますか？', ruby: '{温|あたた}めますか？' }, '暖めますか', 'あたためますか'));
  it('原句是假名，打成汉字', () => ok({ ja: 'お待ちください。', kana: 'おまちください。', ruby: 'お{待|ま}ちください。' }, 'お待ち下さい'));
  it('数字：阿拉伯数字、全角、汉字、假名、混着', () => ok(yen, 'はい、108円です', 'はい１０８円でーす', 'はい、百八円です', 'はいひゃくはちえんです', 'はい、108えんです', 'はいひゃくはち円です'));
  it('大数字带逗号，「3万」写成「30000」', () => { ok({ ja: '3000円です', kana: 'さんぜんえんです', ruby: '{3000円|さんぜんえん}です' }, '3,000円です', '三千円です'); ok({ ja: '3万円です', kana: 'さんまんえんです', ruby: '{3万円|さんまんえん}です' }, '30,000円です', '三万円です', 'さんまんえんです'); });
  it('时间', () => ok({ ja: '14時です', kana: 'じゅうよじです', ruby: '{14時|じゅうよじ}です' }, '14じです', '十四時です', 'じゅうよ時です', '14:00です'.replace(':00', '時')));
  it('电话号码不打横线', () => ok({ ja: '03-0512です', kana: 'ぜろさんぜろごーいちにです', ruby: '{03-0512|ぜろさんぜろごーいちに}です' }, '030512です', '03-0512です'));
  it('英文：大写小写、片假名、平假名', () => ok(suica, 'Suicaで', 'suicaで', 'ＳＵＩＣＡで', 'スイカで', 'すいかで', 'suikade'));
  it('随便拖长的，打不打都行', () => { ok(yen, 'はい108円でーす', 'はい108円です'); ok(kana('ありがとうございましたー。'), 'ありがとうございました', 'ありがとうございましたあ', 'ありがとーございました'); ok(kana('いいですか。'), 'いいですかー'); });
  it('长音写成哪种都行', () => { ok(kana('コーヒーで。'), 'こうひいで', 'こおひーで', 'コーヒーで'); ok({ ja: '丁寧に', kana: 'ていねいに', ruby: '{丁寧|ていねい}に' }, 'てーねーに', 'ていねえに'); });
  it('づ 和 ず、を 和 お、句尾的っ', () => { ok(kana('つづけてを'), 'つずけてお'); ok(kana('はいっ。'), 'はい', 'はいっ'); });
  it('小写的元音', () => ok(kana('ファイルのチェック'), 'ふあいるのちぇっく', 'ファイルノチエック'));

  const nama = { ja: '生二つとウーロン茶一つですね', kana: 'なまふたつとうーろんちゃひとつですね', ruby: `{生|なま}{二|ふた}つと${B}ウーロン{茶|ちゃ}${B}{一|ひと}つですね` };
  it('〜つ：数字、汉字、假名', () => ok(nama, '生2つとウーロン茶1つですね', 'なまふたつとうーろんちゃひとつですね', '生2つと烏龍茶1つですね'));
  it('ヶ、ヵ、ケ 念 か', () => ok({ ja: '1か月分です', kana: 'いっかげつぶんです', ruby: '{1|いっ}か{月分|げつぶん}です' }, '一ヶ月分です', '1ヵ月分です', '１ケ月分です'));
  it('号码后面拖不拖长都行，一位一位打也行', () => { ok({ ja: '3965です', kana: 'さんきゅうろくごーです', ruby: '{3965|さんきゅうろくごー}です' }, 'さんきゅうろくごです', '3965です'); ok({ ja: '090-0482-3965です', kana: 'x', ruby: '{090-0482-3965|ぜろきゅうぜろぜろよんはちにーさんきゅうろくごー}です' }, 'ぜろきゅうぜろのぜろよんはちにのさんきゅうろくごです', '09004823965です', '090-0482-3965です'); });
  it('7万6千', () => ok({ ja: '76000円です', kana: 'ななまんろくせんえんです', ruby: '{76000円|ななまんろくせんえん}です' }, '7万6千円です', '七万六千円です', '76,000円です'));
  it('という 念 とゆう，行き 念 ゆき', () => { ok(kana('というのは'), 'とゆうのは'); ok({ ja: '高尾行きです', kana: 'たかおゆきです', ruby: '{高尾|たかお}{行|ゆ}きです' }, 'たかおいきです', '高尾行きです'); });
  it('垫话打成哪种都行，不打也行；「あの店」不是垫话', () => { ok(kana('えーと、これで'), 'えっとこれで', 'ええとこれで', 'これで', 'えーとこれで'); ok(kana('あのー、すみません'), 'あのすみません', 'すみません'); expect(go({ ja: 'あの店', kana: 'あのみせ', ruby: 'あの{店|みせ}' }, '店').missed).toEqual(['あの']); });
  it('12時半 打成 12:30', () => { const l = { ja: '12時半です', kana: 'じゅうにじはんです', ruby: '{12時|じゅうにじ}{半|はん}です' }; ok(l, '12:30です', '12時半です', '十二時半です'); expect(go(l, '12:20です').ok).toBe(false); ok({ ja: '9時15分に', kana: 'くじじゅうごふんに', ruby: '{9時|くじ}{15分|じゅうごふん}に' }, '9:15に'); });
  it('オッケー 打成 OK', () => ok(kana('オッケーです'), 'OKです', 'okです', 'おっけーです'));
  it('119 两种念法', () => ok({ ja: '119番です', kana: 'いちいちきゅうばんです', ruby: '{119番|いちいちきゅうばん}です' }, 'ひゃくじゅうきゅうばんです', '119番です', 'いちいちきゅうばんです'));
  it('一个词两种念法的，拆开认', () => { const r = readingsFrom([['表', 'ひょう・おもて']]); expect(match({ ja: '表で', kana: 'おもてで' }, '表で', r).ok).toBe(true); expect(match(kana('おもてで'), '表で', r).ok).toBe(true); });
});

describe('听写对答案：标出哪里', () => {
  const at = (r: ReturnType<typeof match>) => r.answer.filter((p) => p.miss).map((p) => p.text);
  it('漏了助词和ご', () => { const r = go(fukuro, '袋利用ですか'); expect(r).toMatchObject({ ok: false, missed: ['はご'], extra: [] }); expect(at(r)).toEqual(['はご']); });
  it('隔开的两处分开写', () => expect(go({ ja: 'これは私のです', kana: 'これはわたしのです', ruby: 'これは{私|わたし}のです' }, 'これ私です').missed).toEqual(['は', 'の']));
  it('漏了长音，带上前一个音才看得懂', () => expect(go(kana('ビールで'), 'ビルで')).toMatchObject({ missed: ['ビー'], extra: [] }));
  it('短的听成长的', () => { const r = go(kana('おばさんです'), 'おばあさんです'); expect(r).toMatchObject({ ok: false, missed: [], extra: ['あ'] }); expect(r.typed).toEqual([{ text: 'おば' }, { text: 'あ', as: 'extra' }, { text: 'さんです' }]); });
  it('漏了促音、多了促音', () => { expect(go(kana('きってください'), 'きてください').missed).toEqual(['きっ']); expect(go(kana('きてください'), 'きってください').extra).toEqual(['っ']); });
  it('拗音听错', () => expect(go({ ja: 'ご利用', kana: 'ごりよう', ruby: 'ご{利用|りよう}' }, 'ごりょう')).toMatchObject({ missed: ['よ'], extra: ['ょ'] }));
  it('清浊音听错', () => expect(go(kana('かぎです'), 'かきです')).toMatchObject({ missed: ['ぎ'], extra: ['き'] }));
  it('多打了一截', () => { const r = go(suica, 'はいスイカで'); expect(r).toMatchObject({ missed: [], extra: ['はい'] }); });
  it('听成了别的词：打的是认得的汉字词，按它的音比', () => expect(go(fukuro, '袋はご理由ですか')).toMatchObject({ missed: ['よ'], extra: ['理由'] }));
  it('汉字的词没听到，标整个词', () => { const r = go(fukuro, 'はご利用ですか'); expect(r.missed).toEqual(['ふくろ']); expect(at(r)).toEqual(['袋']); });
  it('只听到半个', () => expect(go(fukuro, 'ふくはご利用ですか').missed).toEqual(['ろ']));
  it('数字听错', () => expect(go(yen, 'はい、180円です')).toMatchObject({ missed: ['ひゃくはち'], extra: ['180'] }));
  it('认不出读音的汉字，不说他错', () => expect(go({ ja: '袋で', kana: 'ふくろで', ruby: '{袋|ふくろ}で' }, '嚢で')).toMatchObject({ ok: false, missed: [], extra: [], odd: ['嚢'] }));
  it('什么都没打、只打了标点', () => { for (const s of ['', '  ', '。、']) expect(go(fukuro, s)).toMatchObject({ blank: true, ok: false }); });
  it('完全不对', () => { const r = go(fukuro, 'あああ'); expect(r.ok).toBe(false); expect(r.missed.join('')).toBe('ふくろはごりようですか'); expect(r.extra).toEqual(['あああ']); });
  it('2、3分 不是 23分', () => { const l = { ja: '2、3分前です', kana: 'にさんぷんまえです', ruby: '{2、3分|にさんぷん}{前|まえ}です' }; ok(l, '2、3分前です', '二、三分前です', 'にさんぷんまえです', '2,3分前です'); expect(go(l, '23分前です').ok).toBe(false); });
  it('少一个长音，不怪到前面的助词上', () => { const l = { ja: 'とウーロン茶', kana: 'とうーろんちゃ', ruby: 'とウーロン{茶|ちゃ}' }; expect(go(l, 'とうろん茶').missed).toEqual(['ウー']); });
  it('号码错一位，只标那一位', () => { const r = go({ ja: '03-0512-4670です', kana: 'x', ruby: '{03-0512-4670|ぜろさんぜろごーいちによんろくななぜろ}です' }, '03-0512-4610です'); expect(r).toMatchObject({ missed: ['なな'], extra: ['1'] }); expect(at(r)).toEqual(['7']); });
  it('认得的字打错了，不说「拿不准」', () => expect(match({ ja: 'あの、ね', kana: 'あの、ね' }, 'あの店ね', readingsFrom([['店', 'みせ']]))).toMatchObject({ extra: ['店'], odd: [] }));
  it('只打中文、打的是另一句：整句标，不东一个西一个', () => { const all = 'ふくろはごりようですか'; expect(go(fukuro, '欢迎光临').missed.join('')).toBe(all); expect(go(fukuro, 'でんしゃがとまっています')).toMatchObject({ missed: [all], odd: [] }); });
  it('只打了前半句，打对的不抹掉', () => expect(go(kana('ちょっとおさきにしつれいしますね'), 'ちょっと')).toMatchObject({ extra: [], missed: ['おさきにしつれいしますね'] }));
  it('录音里说得短，打的是完整的：意思对', () => {
    const s = (l: { ja: string; kana: string; ruby?: string }, x: string, y: string[]) => expect(go(l, x), x).toMatchObject({ ok: false, missed: [], extra: [], short: y });
    s({ ja: '袋に入れとくね。', kana: 'ふくろにいれとくね。', ruby: `{袋|ふくろ}に${B}{入|い}れとくね。` }, '袋にいれておくね', ['入れとくね']);
    s(kana('いまやってます'), 'いまやっています', ['いまやってます']); s(kana('わかんないです'), 'わからないです', ['わかんないです']); s(kana('ないんで'), 'ないので', ['ないんで']); s(kana('いかなきゃ'), 'いかなければ', ['いかなきゃ']); s(kana('わすれちゃった'), 'わすれてしまった', ['わすれちゃった']);
  });
  it('没标读音的句子，整句一块也能比', () => { ok({ ja: '袋いりますか', kana: 'ふくろいりますか' }, 'ふくろいりますか', '袋いりますか'); });
  it('很长的一句也不慢', () => { const l = kana('ごきぼうのじかんたいをえらんでください、'.repeat(5)), t = performance.now(); expect(go(l, l.ja.slice(0, 60)).ok).toBe(false); expect(performance.now() - t).toBeLessThan(200); });
});
