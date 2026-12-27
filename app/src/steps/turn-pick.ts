// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 换你说：轮到你的这一句，给他三句日文选（docs/裁决.md 111）。题面是这一句的中文，对的就是对话里的原句。纯函数，测试在 turn-pick.test.ts。
 *
 * 错的两句，从同一件事里你会说的别的话里挑：别的对话里你的句子、问的答法、「你可以说」。
 * 最怕两个都对，所以宁可少出：拿到这句中文，说得上「也对」的一律不要；凑不齐两句就是 null，照老样子只给中文。
 * 错的是哪两句，只看这一句本身，不跟着 seed 变（seed 只管位置）：这样念过的就是他看到的。
 */
import { tiny } from '../engine';
import { EASY } from '../data/easy';
import type { Clip, Phrase, Unit } from '../types';
import { repliesOf } from './ask';
import type { QuizOpt } from './kinds';
import { alike, bare, shuffle } from './options';

export interface TurnPick { /** 三句日文，一句对：ja:true、ruby、zh 都带 */ opts: QuizOpt[] }

/* ---------- 念出来的 ---------- */
/** 规则认不出、念出来挨着了的：一句是左边那种、一句是右边那种，就不摆在一起（倒过来也不摆） */
export const CLOSE: [RegExp, RegExp][] = [
  [/買ってないです。$/, /^いえ、ここだけです/], [/^いえ、単品で/, /^いえ、これだけで/], [/友達に聞いてみます/, /ちょっと相談します/],
  [/予約できますか/, /診てもらえますか/], [/まだ1年目/, /まだ1年経って/], [/今送ります/, /出しておきます/], [/何て言いますか/, /何て言いますか/], [/入れないんですが/, /通れなかった/], [/現金だけですか/, /カードもだめ/], [/……はい、どうぞ/, /書きました/], [/食べに行きます/, /飲まないけど、行きます/], [/お返事/, /お決めに/], [/お先に失礼/, /おやすみなさい/], [/^よろしくお願いいたします。失礼/, /^鈴木様ですね/],
  [/引っ越しの手続き|住所を変更したい|転入届を出したい/, /引っ越しの手続き|住所を変更したい|転入届を出したい/], [/ジェネリックで/, /^安いほうで/],
];

/** 念「你可以说」和问的答法时又挨着的几对。只管 sayPickOf：对话里的那些不跟着变 */
export const CLOSE_SAY: [RegExp, RegExp][] = [
  [/レシート、なくし/, /レシートがなくて/], [/敷金は戻るんですね/, /敷金はあとで戻ってきますか/], [/内訳を教えて/, /何のお金が引かれて/], [/こちらで結構です/, /こちらで失礼いたします/],
  [/これ、もう一つ|おかわり/, /同じの/], [/日曜は？/, /日曜のほうがいい/], [/今日診てもらえますか/, /今日空いていますか/], [/何も食べられません/, /食欲はない/], [/今すぐ来て/, /もう少し早く来/],
  [/全部でいくら/, /先に金額を/], [/土曜日がいいです/, /土曜日は空いて/], [/気がつきませんでした/, /うるさかったですか/], [/これが終わってからでも/, /後でいいですか/], [/今日中ですね/, /今日中で大丈夫ですか/],
  [/書き方を教えて/, /何を書けばいい/], [/次は(絶対)?行きます/, /また誘ってください/], [/手が離せなくて/, /今日は無理そう/], [/^単品で/, /これだけで/], [/^はい、(これです|あります)/, /^(はい、)?在留カードです/],
];

/* ---------- 一句话里有什么 ---------- */
/** 只是在应、在谢、在答应、在回绝：别的什么都没说。左边认中文，右边认日文，沾一边就算。只拿来比「光应一声」的，所以宁可宽 */
const ACTS: [act: string, zh: RegExp, ja: RegExp][] = [
  ['no', /不用|不要|不需要|没事|没关系|不要紧|够了|就这样|不了|先不|算了|不必|带了|行了/, /いらない|いりません|大丈夫(?!ですか)|結構|けっこう|なし|そのまま|遠慮|やめ|いいです(?![かねよ])|持って(ます|きました)/],
  ['yes', /[要请]|麻烦|拜托|可以|没问题|好啊|行[，。]|好的?，|好的?。|没关系|没事/, /お願い|大丈夫|いいです|いいよ|もちろん|ぜひ|どうぞ|構いません|かまいません|ください|わかりました|いいんですか/],
  ['none', /没|不是|不[，。]/, /ない|ません|まだ|違/],
  ['have', /有|带了|在这|给您|给你|这个/, /あります|持って|これ|どうぞ|こちら|います/],
  ['ack', /知道了|明白|好的|^好|，好|懂了|行[，。]|了解|放心|这样啊|是吧|对吧/, /わかりました|わかった|了解|承知|かしこまり|安心|そうします|そうなんです|そうですか|ですね/],
  ['thanks', /谢|帮大忙|太好了|得救|辛苦|高兴|客气|开动|那我吃/, /ありがと|助かり|どうも|よかった|恐れ入|お世話|うれし|嬉し|いただき/],
  ['sorry', /不好意思|对不起|抱歉|打扰/, /すみません|すいません|ごめん|申し訳|失礼|恐れ入/],
  ['right', /^对|，对|没错|是的|是啊|^是[，。]|就是|是吧|对吧/, /そうです|そう$|合って|間違いない|その通り|ですね/],
];
/** 光应一声的才比上面那些；这两样，句子再长也比：都在回绝，都在请他再说一遍 */
const AGAIN = [/再说|再讲|重复|没听清|没听见|没听懂/, /もう(一度|一回|1回|いちど)(?!取|撮|書|行)|聞こえ|聞き取/];
const refuses = (a: Said, b: Said) => a.says.has('no') && b.acts.has('no'), again = (p: Phrase) => AGAIN[0].test(p.zh) || AGAIN[1].test(p.ja);
/** 中文里到处都有的字，说明不了在讲什么 */
const PLAIN = /[你您我他她它们的了吗呢吧啊呃嗯诶哦喂唉那这个啦呀嘛是在有没不要就也都还可以能会好请问给让说点儿下来去到把被和跟得着过什么怎哪几多少一二两三四五六七八九十为因所但而且或如果行对用想做些里上样时候从现今天分号位次先再后前面边知道明白意思麻烦拜托已经自己只太真很用带]/;
const NUM: Record<string, string> = { 一: '1', 两: '2', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9', 十: '10', 半: 'half' };
const all = (s: string, r: RegExp) => s.match(r) ?? [];
const PAY = /现金|刷卡|信用卡|交通卡|Suica|PayPay|扫码/g;
/** 同一类里只能有一个答案的：两句各占一个、又不重的，就是两回事 */
const SLOTS: ((zh: string) => string[])[] = [
  (s) => all(s, /\d+|[一两二三四五六七八九十半](?=[个双点号位天年月次份杯张件盒瓶楼层间小分万千百人站片条趟晚周半])/g).map((x) => NUM[x] ?? x),
  (s) => all(s, /[左右东西南北](?!西)|里面|外面|楼上|楼下|前面|后面|对面|旁边/g),
  // 昨天可能就是周五，早上可能就是今天：各比各的
  (s) => all(s, /[今明昨][天晚]|[前后]天/g).map((x) => x[0]),
  (s) => all(s, /(?:周|星期)[一二三四五六日天末]/g).map((x) => x.slice(-1).replace(/天/, 'sun').replace(/日/, 'sun')),
  (s) => all(s, /早上|上午|中午|下午|傍晚|晚上|夜里|半夜/g).map((x) => (/[傍夜晚]/.test(x) ? 'night' : /早|上/.test(x) ? 'morning' : x)),
  (s) => all(s, /下下周|下周|这周|上周|下个?月|这个月|上个?月/g),
  // 刷卡、交通卡、Suica 都是卡，分不清
  (s) => all(s, PAY).map((x) => (/卡|Suica/.test(x) ? 'card' : x)),
  (s) => all(s, /[大小](?!家)/g),
  (s) => all(s, /[冷热冰凉]/g).map((x) => (/热/.test(x) ? 'hot' : 'cold')),
  (s) => all(s, /贵|便宜/g),
  // 问的是什么
  (s) => (/[？?]/.test(s) ? [...(/哪[儿里边]|几号[窗站货]/.test(s) ? ['where'] : []), ...(/多少钱|贵|收费|免费|费/.test(s) ? ['money'] : []), ...(/几点|什么时候|多久|几天|多长时间|几号|哪天/.test(s) ? ['when'] : []), ...(/什么意思|是什么/.test(s) ? ['meaning'] : []), ...(/怎么/.test(s) ? ['how'] : [])] : []),
];
/** 日文里到处都有的汉字 */
const COMMON = /[願大丈夫何番一二三四五六七八九十人今日明昨時分円方様本出来行見言思私少々次前後中上下目間失礼申訳待持使用食飲入取書気手]/;
/** 换个说法，还是那回事：换成同一个记号，记号也算一个实字 */
const SYN: [RegExp, string][] = [[/左右/g, ''], [/结束|办好|做好|弄好|完/g, ' done '], [/洗手间|厕所/g, ' toilet '], [/不动|停/g, ' stop '], [/领取?|取|拿/g, ' take '], [/帮大忙|谢/g, ' thanks '], [/回去|回家|告辞|走/g, ' leave '], [/弄丢|不见了|丢/g, ' lost '], [/再看看|想想|想一想/g, ' think look '], [/考虑/g, ' think '], [/看/g, ' look '], [/挺好|不错|真好|很好|太好/g, ' nice ']];
const NEG = /NOT|不(?!好意思|客气|错|过(?!去|敏))|没|(?<![特分区告个])别(?!的|人)/;
/** 「能给我一个吗」「可以……吗」是在求人，跟「请给我一个」一回事，不算在问 */
const asks = (zh: string, ja: string) => /[？?]/.test(zh) && !/(もら|いただ|くれ|くださ|いいです|いいか|でき|ありま|ある|ない|ません)/.test(ja.replace(/すみません/g, ''));
const FILL = /^(啊|呃|嗯|诶|哦|喂|唉|哎呀|那个|这个|那|不好意思|对不起|抱歉|谢谢|谢谢你|谢谢您|多谢|谢了|太好了|帮大忙了|好|好的|好啊|知道了|明白了|我知道了|我明白了|麻烦了|麻烦您了|麻烦你了|拜托了|对|是|是的|是啊|没错|不|不是|有|没有|我没有|要|不要|不用|可以|行|没事|没关系|没问题|早上好|你好|您好|晚上好|这样啊|是吗)$/;

/** 一截话 */
interface Bit { zh: string; /** 说了什么：中文里的实字 */ body: Set<string>; slots: Set<string>[]; neg: boolean; /** 有问号的：「换也不行吗」「可以换吗」问的是一回事 */ wonder: boolean; /** 真的在问，不是在求人 */ ask: boolean }
interface Said extends Bit { p: Phrase; ja: string; /** 中文里应了什么 */ says: Set<string>; /** 中文、日文，沾一边就算：「大丈夫です」又是好又是不用 */ acts: Set<string>; /** 应声的不算，一截一截的 */ bits: Bit[]; /** 只有应声的话 */ thin: boolean; polite: boolean; /** 日文里的实字：中文译得不一样，日文是同一个词的也认得出 */ kanji: Set<string> }
function bit(raw: string, ja: string): Bit {
  const zh = SYN.reduce((x, [r, to]) => x.replace(r, to), raw);
  // 怎么付的钱归 SLOTS 管，不算实字：「刷卡」「用 Suica」没有一个字一样，可是一回事
  const rest = zh.replace(PAY, ''), body = new Set([...rest].filter((c) => /\p{Script=Han}/u.test(c) && !PLAIN.test(c))); for (const x of all(rest, /[A-Za-z]+/g)) if (x !== 'NOT') body.add(x.toLowerCase());
  return { zh: bare(raw), body, slots: SLOTS.map((f) => new Set(f(zh))), neg: NEG.test(zh), wonder: /[？?]/.test(zh), ask: asks(zh, ja) };
}
function read(p: Phrase): Said {
  // 他的名字，中文里有时写成假名；「积分卡吗？没有」是一截话，不是在问
  const zh = p.zh.normalize('NFKC').replace(/,/g, '，').replace(/!/g, '。').replace(/ワ、?ン/g, 'wang').replace(/王/g, 'wang').replace(/吗?\?(?=[…。]*(?:啊，|呃，)?(?:没有|没带|不用|不要)[。，]?)/g, 'NOT'), cut = zh.match(/[^。？?…，、;；]+[？?]?/g)?.map((x) => x.trim()).filter((x) => bare(x) && !FILL.test(x.replace(/[？?]$/, ''))) ?? [];
  const whole = bit(cut.join('，'), p.ja), bits = cut.map((x) => bit(x, p.ja)); return { ...whole, zh: bare(p.zh), p, ja: bare(p.ja), bits, says: new Set(ACTS.flatMap(([k, z]) => (z.test(zh) ? [k] : []))), acts: new Set(ACTS.flatMap(([k, z, j]) => (z.test(zh) || j.test(p.ja.replace(/[。、！!…\s]+$/, '')) ? [k] : []))), thin: bits.every((b) => !b.body.size && b.slots.every((x) => !x.size)), kanji: new Set([...p.ja].filter((c) => /[\p{Script=Han}]/u.test(c) && !COMMON.test(c))), polite: /です|ます|ません|でした|ました|ください/.test(p.ja) };
}
const meets = <T>(a: Set<T>, b: Set<T>) => [...a].some((x) => b.has(x));
const within = <T>(a: Set<T>, b: Set<T>) => a.size > 0 && [...a].every((x) => b.has(x));
/** n：只比前几类。1 只比数、2 加上方向 */
const apart = (a: Bit, b: Bit, n = 99) => a.slots.some((x, i) => i < n && x.size > 0 && b.slots[i].size > 0 && !meets(x, b.slots[i]));
/** 一句要、一句不要，或者数、方向、日子不一样 */
const hard = (a: Bit, b: Bit) => (a.neg !== b.neg && !(a.wonder && b.wonder) && (within(a.body, b.body) || within(b.body, a.body))) || apart(a, b);
/** 说的是同一样东西，可是一句要、一句不要，或者数、方向、日子不一样，或者一句在问、一句不是：一看就是两回事 */
const clash = (a: Bit, b: Bit) => hard(a, b) || (a.ask !== b.ask && a.wonder !== b.wonder && !(LOOK.test(a.zh) || LOOK.test(b.zh)));
/** 「我想去车站」「我想开住民票」，就是在问车站在哪儿、住民票在哪儿开 */
const LOOK = /想|找|来办|要去/;
/** 这一截跟那一截，说的可能是一回事 */
const like = (a: Bit, b: Bit) => !clash(a, b) && (a.zh === b.zh || meets(a.body, b.body) || ((!a.body.size || !b.body.size) && a.slots.some((x, i) => meets(x, b.slots[i]))));
const paid = (p: Phrase) => new Set(all(p.zh, PAY).map((x) => (/卡|Suica/.test(x) ? 'card' : x)));
/** 去掉到处都有的头尾，剩下的日文：「はい、出しておきます」和「今日出しておきます」 */
const core = (s: string) => s.replace(/^(はい|いえ|あ|え|じゃあ|では|すみません)、|お願い(いた)?します|すみません|ありがとうございま(す|した)|ください|(です|ます)(か|ね)?(?=[。？?]|$)/g, '');
/** 谢，不管怎么谢 */
const GRATE = /特意|费心|多亏|托您|请客|款待|照顾|破费|承蒙/;
const thanking = (a: Said) => a.bits.length > 0 && a.bits.every((b) => b.body.size > 0 && [...b.body].every((c) => c === 'thanks'));
const grateful = (a: Said, b: Said) => b.acts.has('thanks') && (thanking(a) || (GRATE.test(a.p.zh) && (GRATE.test(b.p.zh) || thanking(b) || b.thin)));
/** 「失礼します」：告辞、坐下、进门、挂电话，都是它 */
const LEAVE = /失礼(いた)?します/;
/** 拿到 a 的中文，说 b 也说得过去（拿不准的也算） */
function near(a: Said, b: Said): boolean {
  if (a.ja === b.ja || a.zh === b.zh || a.ja.includes(b.ja) || b.ja.includes(a.ja)) return true;
  // 日文大半一样，或者中文大半一样，只差是不是在问：分不清
  if ((alike(core(a.p.ja), core(b.p.ja)) || alike(a.zh, b.zh)) && !hard(a, b)) return true;
  if (meets(a.slots[0], b.slots[0]) && meets(a.kanji, b.kanji) && !apart(a, b)) return true;
  // 光是应一声的，跟别的应声的话分不清；带着同一种应声的长句也不行
  if (a.thin || b.thin) return meets(a.says, b.acts) || (a.thin && b.thin) || (meets(a.kanji, b.kanji) && !hard(a, b));
  // 「能刷卡吗」和「刷卡」，柜台前是一回事
  if (meets(paid(a.p), paid(b.p))) return true;
  if (refuses(a, b) || grateful(a, b) || (LEAVE.test(a.p.ja) && LEAVE.test(b.p.ja)) || (again(a.p) && again(b.p))) return true;
  // 有一截对得上，就是对了一半；除非别处的数、方向明摆着不一样
  return (meets(a.kanji, b.kanji) && !clash(a, b)) || (!apart(a, b, 2) && a.bits.some((x) => b.bits.some((y) => like(x, y))));
}

/* ---------- 你会说的话 ---------- */
/** 什么都能答的几截 */
const ANY = /^(お願いします|お願い|大丈夫です|大丈夫|そうです|いいです|いいですよ|わかりました|はい、?)$/;
const loose = (ja: string) => tiny(ja) || ja.split(/[、。…！!？?\s]+/).filter(Boolean).every((x) => EASY.has(x) || ANY.test(x));
/** 「那就要那个」：指什么都行 */
const THAT = /^(これ|それ|こちら)(で|に|を)?(お願いします|します|ください)[。！]?$/;
/** 太短的、什么都能答的，不当错的 */
const small = (ja: string) => loose(ja) || THAT.test(ja.replace(/^((はい|いえ|じゃあ|では|あ)、)+/, '')) || bare(ja).length < 4;
/** 一句日文，在这件事里可能有几种中文（はい、一つで：「一双」「一个」），都得比 */
interface Own { of: Set<string>; as: Said[] }
const kept = new WeakMap<Unit, Own[]>();
function poolOf(unit: Unit): Own[] {
  let out = kept.get(unit); if (out) return out;
  const by = new Map<string, Own>(), add = (p: Phrase, of: string[]) => { if (small(p.ja) || !p.zh) return; const k = bare(p.ja), had = by.get(k) ?? { of: new Set<string>(), as: [] }; by.set(k, had); of.forEach((x) => had.of.add(x)); if (!had.as.some((x) => x.zh === bare(p.zh))) had.as.push(read(p)); };
  for (const c of unit.clips) for (const l of c.lines) if (l.isMe) add(l, [l.r ?? []].flat());
  for (const a of unit.asks) for (const { p } of repliesOf(a)) add(p, [a.id]);
  for (const p of unit.say) add(p, []);
  kept.set(unit, out = [...by.values()]); return out;
}

/* ---------- 挑哪两句 ---------- */
const len = (s: Said) => [...s.ja].length;
/** 长短差不多：不看也猜得出最长的那句是对的，就白考了 */
const fits = (a: Said, b: Said) => Math.abs(len(a) - len(b)) <= Math.max(4, len(a) * 0.4);
const han = (s: string) => new Set([...s].filter((c) => /[\p{Script=Han}ァ-ヶA-Za-z]/u.test(c)));
/** 越像越先：答的是同一问的，说的是同一样东西的，字面上也看不出来的 */
function rank(a: Said, of: Set<string>, b: Said, its: Set<string>): number {
  const both = [...han(a.ja)].filter((c) => han(b.ja).has(c)).length;
  return (meets(of, its) ? 4 : 0) + (meets(a.body, b.body) ? 3 : 0) + (/[？?]/.test(a.p.zh) === /[？?]/.test(b.p.zh) ? 2 : 0) + Math.min(2, both * 0.7) - Math.abs(len(a) - len(b)) / 3
    - (/\d/.test(a.ja) !== /\d/.test(b.ja) ? 2 : 0) - (a.polite !== b.polite ? 2 : 0) - (b.thin ? 3 : 0);
}
const digits = (s: string) => s.replace(/\d+/g, '0');
const shut = (a: string, b: string, list = CLOSE) => list.some(([x, y]) => (x.test(a) && y.test(b)) || (x.test(b) && y.test(a)));
/** 两条路走的都是这里：l 是对的那句，of 是它答的哪几问（只管先挑谁，不管能不能摆），close 是念出来挨着的 */
function pick(l: Phrase, of: Set<string>, unit: Unit, seed: string, close = CLOSE): TurnPick | null {
  if (tiny(l.ja) || !bare(l.zh)) return null;
  // 中文说得比日文细（「麻烦热一下」「给您」：お願いします），或者只是「呃……」：看着中文选不出来，不出
  const me = read(l); if ((loose(l.ja) && !me.thin) || (!me.says.size && me.thin) || (/^はい、お願いします/.test(l.ja) && /给您/.test(l.zh))) return null;
  const list = shuffle(poolOf(unit), me.ja).filter(({ as }) => fits(me, as[0]) && !shut(l.ja, as[0].p.ja, close) && !as.some((x) => near(me, x))).map((x) => ({ ...x, n: rank(me, of, x.as[0], x.of) })).sort((a, b) => b.n - a.n), wrong: Said[] = [];
  // 错的两句，自己也不能是一回事；只差一个数的，最多一句
  for (const { as: [x] } of list) if (wrong.length < 2 && !wrong.some((y) => near(y, x) || near(x, y) || (/\d/.test(x.ja) && digits(x.ja) === digits(y.ja)))) wrong.push(x);
  if (wrong.length < 2) return null;
  return { opts: shuffle([l, ...wrong.map((x) => x.p)].map((p, i): QuizOpt => ({ text: p.ja, right: !i, ja: true, ...(p.ruby ? { ruby: p.ruby } : {}), zh: p.zh })), seed) };
}
/** 轮到你的这一句，给他三句选。题面是这一句的中文。null：凑不齐三句，照老样子 */
export function turnPickOf(clip: Clip, line: number, unit: Unit, seed: string): TurnPick | null {
  const l = clip.lines[line]; return l?.isMe ? pick(l, new Set([l.r ?? []].flat()), unit, seed) : null;
}
const BOTH = [...CLOSE, ...CLOSE_SAY];
/** 这句话答的是哪几问：问的答法里有它的，对话里你这么答过的 */
const answers = (ja: string, unit: Unit) => { const is = (x: Phrase) => bare(x.ja) === bare(ja); return new Set([...unit.asks.filter((a) => repliesOf(a).some((x) => is(x.p))).map((a) => a.id), ...unit.clips.flatMap((c) => c.lines.flatMap((l) => (l.isMe && is(l) ? [l.r ?? []].flat() : [])))]); };
/** 不靠对话，只凭一句你会说的话和它的中文出三句（复习里「说」的卡：「你可以说」、问的答法）。unit 是这句话那件事。null：凑不齐，或者看着中文选不出来 */
export function sayPickOf(p: Pick<Phrase, 'ja' | 'zh' | 'ruby' | 'kana'>, unit: Unit, seed: string): TurnPick | null {
  return pick(p, answers(p.ja, unit), unit, seed, BOTH);
}
