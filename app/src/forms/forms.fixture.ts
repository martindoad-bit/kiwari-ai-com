/** 测试用的：一份小的假变形库，一份记录。真的在 content/forms.json。样子是这里自己变的，不拿 tails.ts 的表，免得自己对自己 */
import type { FormBox, FormTry } from '../store/forms';
import type { Form, FormsData, Line, Rule, Shape, Word } from './data';
import type { Ask } from './ask';

const VERBS = ['type', 'masu', 'te', 'ta', 'nai', 'dic', 'can', 'yo', 'ba', 'do', 'pass', 'make'], ADJS = ['a-nai', 'a-ta', 'a-te', 'a-ku', 'a-na'];
/** 一类：词尾 → 照 VERBS 的先后（从 masu 起），十一个样子 */
const ENDS: Record<string, string> = {
  う: 'います って った わない う える おう えば え われる わせる', つ: 'ちます って った たない つ てる とう てば て たれる たせる', る: 'ります って った らない る れる ろう れば れ られる らせる',
  む: 'みます んで んだ まない む める もう めば め まれる ませる', ぶ: 'びます んで んだ ばない ぶ べる ぼう べば べ ばれる ばせる', ぬ: 'にます んで んだ なない ぬ ねる のう ねば ね なれる なせる',
  く: 'きます いて いた かない く ける こう けば け かれる かせる', ぐ: 'ぎます いで いだ がない ぐ げる ごう げば げ がれる がせる', す: 'します して した さない す せる そう せば せ される させる',
};
const TWO = 'ます て た ない る られる よう れば ろ られる させる', SURU = 'します して した しない する できる しよう すれば しろ される させる';
/** {読|よ}む：后面一样的假名留在外面 */
const ruby = (ja: string, kana: string) => { let n = 0; while (n < ja.length && ja[ja.length - 1 - n] === kana[kana.length - 1 - n]) n++; return n === ja.length ? ja : `{${ja.slice(0, ja.length - n)}|${kana.slice(0, kana.length - n)}}${ja.slice(ja.length - n)}`; };
const shape = (ja: string, kana: string, tail: string): Shape => ({ ja, kana, ruby: ruby(ja, kana), tail, recording: kana });
const word = (of: Word['of'], type: Word['type'], ja: string, kana: string, zh: string, ids: string[], tails: string, stem: [string, string]): Word => {
  const t = tails.split(' '), shapes: Word['shapes'] = {}; ids.forEach((id, i) => { if (t[i] !== '-') shapes[id] = shape(stem[0] + t[i], stem[1] + t[i], t[i]); });
  return { id: ja, of, type, ja, kana, ruby: ruby(ja, kana), zh, recording: kana, shapes };
};
const ids = VERBS.slice(1), cut = (s: string, n = 1) => s.slice(0, -n);
const one = (ja: string, kana: string, zh: string) => word('verb', 1, ja, kana, zh, ids, ENDS[kana.slice(-1)], [cut(ja), cut(kana)]);
const two = (ja: string, kana: string, zh: string) => word('verb', 2, ja, kana, zh, ids, TWO, [cut(ja), cut(kana)]);
const suru = (ja: string, kana: string, zh: string) => word('verb', 3, ja, kana, zh, ids, SURU, [cut(ja, 2), cut(kana, 2)]);
const i = (ja: string, kana: string, zh: string) => word('adj', 1, ja, kana, zh, ADJS, 'くない かった くて く い', [cut(ja), cut(kana)]), na = (ja: string, kana: string, zh: string) => word('adj', 2, ja, kana, zh, ADJS, 'じゃない だった で に な', [ja, kana]);

const iku = one('行く', 'いく', '去'); iku.shapes.te = shape('行って', 'いって', 'って'); iku.shapes.ta = shape('行った', 'いった', 'った');
const aru = one('ある', 'ある', '有'); aru.shapes.nai = shape('ない', 'ない', 'ない'); for (const f of ['can', 'yo', 'do', 'pass', 'make']) delete aru.shapes[f];
const wakaru = one('わかる', 'わかる', '懂'); for (const f of ['can', 'yo', 'do', 'pass', 'make']) delete wakaru.shapes[f];
const KURU = ['き ます', 'き て', 'き た', 'こ ない', 'く る', 'こ られる', 'こ よう', 'く れば', 'こ い', 'こ られる', 'こ させる'], kuru: Word = { ...two('来る', 'くる', '来'), type: 3, shapes: Object.fromEntries(KURU.map((s, n) => { const [a, b] = s.split(' '); return [ids[n], shape(`来${b}`, a + b, b)]; })) };
const ii = i('いい', 'いい', '好'); for (const [f, t] of [['a-nai', 'くない'], ['a-ta', 'かった'], ['a-te', 'くて'], ['a-ku', 'く']]) ii.shapes[f] = shape(`よ${t}`, `よ${t}`, t);

/** 照常用的先后 */
const words: Word[] = [
  suru('する', 'する', '做'), iku, aru, two('見る', 'みる', '看'), kuru, two('食べる', 'たべる', '吃'), one('読む', 'よむ', '看、读'), one('飲む', 'のむ', '喝'), one('書く', 'かく', '写'), one('話す', 'はなす', '说'), one('帰る', 'かえる', '回去'), one('買う', 'かう', '买'),
  one('待つ', 'まつ', '等'), one('会う', 'あう', '见面'), wakaru, one('聞く', 'きく', '听'), two('起きる', 'おきる', '起床'), one('遊ぶ', 'あそぶ', '玩'), one('泳ぐ', 'およぐ', '游泳'), one('死ぬ', 'しぬ', '死'), suru('勉強する', 'べんきょうする', '学习'), one('入る', 'はいる', '进去'),
  i('高い', 'たかい', '贵'), ii, na('静か', 'しずか', '安静'), i('新しい', 'あたらしい', '新'), na('きれい', 'きれい', '漂亮'), na('有名', 'ゆうめい', '有名'), i('楽しい', 'たのしい', '开心'),
];
/** 多一点词：模拟十几天用 */
const MORE = '使う つかう|思う おもう|作る つくる|乗る のる|知る しる|持つ もつ|住む すむ|休む やすむ|頼む たのむ|呼ぶ よぶ|選ぶ えらぶ|着く つく|歩く あるく|働く はたらく|急ぐ いそぐ|脱ぐ ぬぐ|出す だす|探す さがす|貸す かす|払う はらう|洗う あらう|終わる おわる|走る はしる|切る きる|運ぶ はこぶ|立つ たつ', MORE2 = '寝る ねる|出る でる|教える おしえる|開ける あける|借りる かりる|着る きる|忘れる わすれる|降りる おりる|覚える おぼえる', MORE3 = '電話する でんわする|予約する よやくする|料理する りょうりする';
const list = (s: string, f: typeof one) => s.split('|').map((x) => { const [ja, kana] = x.split(' '); return f(ja, kana, ja); });

/** 写法照变形库：编号 哪几类 词尾 变成 表上的例词。词尾写假名（くる、いく），分三类的写 iる，な形容词没有词尾（-） */
const U = 'う,く,ぐ,す,つ,ぬ,ぶ,む,る', col = (f: string) => U.split(',').map((e) => ENDS[e].split(' ')[ids.indexOf(f)]).join(','), at = (s: string, f: string) => s.split(' ')[ids.indexOf(f)];
const te = (f: string, s: (x: string) => string) => `${f}.u 1 う,つ,る ${s('って')} 買う 待つ 帰る|${f}.mu 1 む,ぶ,ぬ ${s('んで')} 読む|${f}.ku 1 く ${s('いて')} 書く|${f}.gu 1 ぐ ${s('いで')} 泳ぐ|${f}.su 1 す ${s('して')} 話す|${f}.iku 1 いく ${s('いって')} 行く|${f}.2 2 る ${s('て')} 食べる|${f}.3 3 する,くる ${s('して')},${s('きて')} する 来る`;
const RULES: Record<string, string> = {
  type: 'type.u 1 う,く,ぐ,す,つ,ぬ,ぶ,む 一类 飲む|type.ru 1 aる,uる,oる 一类 ある|type.2 2 iる,eる 二类 食べる|type.odd 1 iる,eる 一类 帰る|type.3 3 する,くる 三类 する 来る',
  te: te('te', (x) => x), ta: te('ta', (x) => x.replace('て', 'た').replace('で', 'だ')),
  nai: 'nai.1 1 く,ぐ,す,つ,ぬ,ぶ,む,る かない,がない,さない,たない,なない,ばない,まない,らない 飲む|nai.u 1 う わない 買う|nai.aru 1 ある ない ある|nai.2 2 る ない 食べる|nai.3 3 する,くる しない,こない する 来る',
  ba: 'ba.1 1 う,く,ぐ,す,つ,ぬ,ぶ,む えば,けば,げば,せば,てば,ねば,べば,めば 飲む|ba.ru 123 る れば 食べる ある する 来る',
  dic: `dic.1 1 ${col('masu')} ${U} 飲む|dic.2 2 ます る 食べる|dic.3 3 します,きます する,くる する 来る`,
};
const plain = (f: string) => `${f}.1 1 ${U} ${col(f)} 飲む|${f}.2 2 る ${at(TWO, f)} 食べる|${f}.3 3 する,くる ${at(SURU, f)},- する 来る`;
const adj = (f: string, n = ADJS.indexOf(f)) => `${f}.i 1 い ${'くない かった くて く い'.split(' ')[n]} 高い|${f}.na 2 - ${'じゃない だった で に な'.split(' ')[n]} 静か${f === 'a-na' ? '' : `|${f}.ii 1 いい よ${'くない かった くて く'.split(' ')[n]} いい`}`;
/** る前面的音是哪一行 */
const before = (w: Word) => `${['いきぎしじちにひびみり', 'うくぐすずつぬふぶむる', 'えけげせぜてでねへべめれ', 'おこごそぞとどのほぼもよろ'].reduce((a, s, n) => (s.includes(w.kana.slice(-2, -1)) ? 'iueo'[n] : a), 'a')}る`;
function rules(id: string, ws: Word[]): Rule[] {
  const rs = (RULES[id] ?? (id.startsWith('a-') ? adj(id) : plain(id))).split('|').map((r) => { const [rid, type, ends, to, ...eg] = r.split(' '); return { type, rule: { id: rid, ends: ends === '-' ? [''] : ends.split(','), to: to.split(','), eg } as Rule }; });
  const fit = (w: Word, e: string) => (/^[aiueo]る$/.test(e) ? w.kana.endsWith('る') && before(w) === e : (id === 'dic' ? w.shapes.masu!.kana : w.kana).endsWith(e));
  for (const w of ws.filter((x) => x.of === (id.startsWith('a-') ? 'adj' : 'verb') && (id === 'type' || x.shapes[id]))) {
    const own = rs.filter((r) => r.type.includes(String(w.type))).flatMap((r) => r.rule.ends.filter((e) => fit(w, e)).map((e) => ({ r: r.rule, n: e.length }))).sort((a, b) => b.n - a.n)[0].r;
    if (!own.eg.includes(w.id)) own.eg.push(w.id);
  }
  return rs.map((r) => r.rule);
}
const form = (id: string, ws: Word[]): Form => ({ id, of: id.startsWith('a-') ? 'adj' : 'verb', tier: ['can', 'yo', 'ba', 'do', 'pass', 'make'].includes(id) ? 'more' : 'base', name: id, zh: id, from: id === 'dic' ? 'masu' : 'dic', use: [], rules: rules(id, ws) });

/** 每个词隔一种形一句。待つ 的て形那一句，た形也说得通 */
const lines = (ws: Word[]): Line[] => ws.flatMap((w, n) => (w.of === 'verb' ? VERBS.slice(1) : ADJS).filter((f, m) => w.shapes[f] && ((n + m) % 2 === 0 || (w.id === '待つ' && f === 'te'))).map((f): Line => ({ id: `${w.id}-${f}`, form: f, word: w.id, zh: w.zh, ja: `＿＿（${f}）`, kana: '', ruby: '', full: { ja: w.shapes[f]!.ja, kana: '', ruby: '', recording: '' }, ...(w.id === '待つ' && f === 'te' ? { also: ['ta'] } : {}) })));
const pack = (ws: Word[]): FormsData => ({ v: 1, forms: [...VERBS, ...ADJS].map((id) => form(id, ws)), words: ws, lines: lines(ws) });
/** 小的 */
export const data = pack(words);
/** 大一点的：六十来个动词，照常用的先后 */
export const many = pack([...words, ...list(MORE, one), ...list(MORE2, two), ...list(MORE3, suru)]);

export const wordOf = (id: string, d = data) => d.words.find((w) => w.id === id)!;
export const empty: FormBox = { tries: {}, seen: {} };
/** at：哪一下，秒。不写的是老记录 */
export const hit = (day: number, ok = true, k: FormTry['k'] = 'tail', at?: number): FormTry => ({ day, ok, k, ...(at === undefined ? {} : { at }) }) as FormTry;
export const boxOf = (tries: Record<string, FormTry[]>, seen: Record<string, number> = {}): FormBox => ({ tries, seen });
/** 照【学习记录】那样记一笔（store/forms.ts 的 addForm、sawForm），只是不存 */
export function mark(box: FormBox, q: Pick<Ask, 'id' | 'form' | 'k' | 'teach'>, ok: boolean, day: number, at?: number): FormBox {
  return { tries: { ...box.tries, [q.id]: [...(box.tries[q.id] ?? []), hit(day, ok, q.k, at)].slice(-8) }, seen: q.teach ? { [q.form]: day, ...box.seen } : box.seen };
}
