// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 一段对话放完，问一句：挑里头对方的一句，问「对方在说什么」（docs/裁决.md 106）。
 * 选项还是 walk.ts 的 choicesFor、kinds.ts 的 optionsFor 出的，这里只管三样：问哪一句，哪几问不能拿来当错的，答对以后换哪种说法。纯函数，测试在 after.test.ts。
 *
 * 对话里的句子跟练习的不一样：一句里常常带着别的事（「お会計378円です。お支払い方法は？」），也常常不是哪种说法一字不差的。所以宁可少出：
 *   - 这一句里提到了、说得上的那几问，不当错的；剩下的凑不齐两个，就不问这一句。
 *   - 听不出是在问这件事的（「はい、どうぞ」），不问。
 *   - 场合里已经写破的（「要一个袋子」），不问，换这一段里别的句子（told.ts）。只有这一句的，这一段就不问。
 */
import { EASY, PHRASES } from '../data/easy';
import { dayNo } from '../engine/day';
import type { Ask, Clip, Learn, Line, Phrase, Unit, Variant } from '../types';
import { isOpen, splits } from './ask';
import { ALONE, HARD, LOOSE, TWICE } from './clash';
import { alikeWay, kindsLeft, optionsFor, type Quiz } from './kinds';
import type { Mate } from './mates';
import { bare, shuffle } from './options';
import { guessed, saidIn } from './told';
import { also, apart, choicesFor, PALS } from './walk';

export interface After {
  /** 问的是这一段的第几句 */ line: number;
  /** 哪一问：1.1-Q1 */ ask: string;
  /** kind 只有 'intent'（对方在说什么）和 'number' 两种；三个选项 */ quiz: Quiz;
  /** 答对以后再放的那句别的说法：同一问、意思一样、答「はい」也一样、有录音、不是刚才那句。没有就不写 */ other?: Phrase & { v: number };
}

/* ---------- 念出来的 ---------- */
/**
 * 2026-12 把问得了的每一句（1600 多句）连着能摆出来的错选项念了一遍，下面三张是照着写的；对话改了要回来看。
 * NOT：问左边这一问的时候，右边几问跟它挨得太近，或者那几句里常常也说到了，不摆。clash.ts 的 ALSO 念的是练习里的说法，这里是对话里的句子。左边写成「4.9-01/3」的，只管那一句。
 */
export const NOT: Record<string, string[]> = Object.fromEntries(`
  1.5-Q4 1.6-Q1 1.7-Q2 ｜ 1.6-Q1 1.7-Q2 ｜ 1.7-Q4 1.7-Q3 ｜ 2.2-Q1 2.2-Q6 ｜ 2.2-Q6 2.2-Q1 ｜ 2.2-Q2 2.2-Q1 2.2-Q4 ｜ 2.2-Q3 2.2-Q1 ｜ 2.2-Q4 2.2-Q1 2.2-Q2 ｜ 2.3-Q2 2.3-Q1
  3.2-Q1 3.2-Q3 3.2-Q4 ｜ 3.2-Q2 3.2-Q3 3.2-Q4 ｜ 3.2-Q4 3.2-Q1 3.2-Q2 3.2-Q3 ｜ 3.3-Q1 3.3-Q2 ｜ 4.3-Q1 4.3-Q3 ｜ 4.3-Q3 4.3-Q1
  5.1-Q5 5.1-Q1 5.3-Q1 5.3-Q3 5.3-Q4 5.3-Q5 ｜ 5.3-Q1 5.3-Q4 ｜ 5.3-Q3 5.3-Q1 5.1-Q1 5.1-Q5 ｜ 5.3-Q4 5.3-Q1 5.1-Q1 5.1-Q5 ｜ 5.6-Q5 5.4-Q4
  6.3-Q4 6.3-Q2 ｜ 6.4-Q3 6.4-Q4 ｜ 6.4-Q4 6.4-Q3 ｜ 6.8-Q1 6.8-Q2 ｜ 6.8-Q2 6.8-Q1
  7.1-Q1 7.1-Q2 ｜ 7.1-Q2 7.2-Q3 7.3-Q1 ｜ 7.1-Q3 7.1-Q2 ｜ 7.1-Q4 7.1-Q2 7.1-Q3 ｜ 7.1-Q5 7.1-Q2 ｜ 7.2-Q1 7.8-Q2 7.8-Q4 ｜ 7.2-Q2 7.2-Q1 ｜ 7.8-Q1 7.7-Q3 7.7-Q4 ｜ 7.8-Q2 7.4-Q2 7.7-Q3 7.7-Q4
  8.1-Q6 8.1-Q3 ｜ 8.1-Q7 8.1-Q3 ｜ 8.1-Q8 8.1-Q3 ｜ 8.1-Q9 8.1-Q3 ｜ 8.2-Q4 8.2-Q1
  9.1-Q2 9.1-Q1 9.2-Q2 ｜ 9.2-Q2 9.2-Q1 ｜ 9.2-Q4 9.2-Q2 ｜ 10.1-Q1 10.1-Q5 ｜ 10.1-Q5 10.1-Q1 ｜ 10.2-Q2 10.1-Q1 10.1-Q5
  12.3-Q1 12.4-Q4 ｜ 12.3-Q2 12.3-Q1 12.4-Q4 ｜ 12.4-Q4 12.3-Q1 ｜ 13.2-Q1 13.2-Q3 ｜ 13.4-Q2 13.2-Q4 ｜ 13.4-Q3 13.1-Q6 ｜ 13.4-Q4 13.2-Q4
  13.6-Q4 13.6-Q1 13.6-Q3 ｜ 13.7-Q1 13.6-Q4 ｜ 13.7-Q2 13.4-Q1 ｜ 14.2-Q1 14.2-Q2 ｜ 14.2-Q2 14.2-Q1 ｜ 14.4-Q1 14.1-Q1 14.2-Q5 14.3-Q2 ｜ 15.1-Q2 15.1-Q1 ｜ 15.1-Q3 15.1-Q1
  4.9-01/3 4.9-Q2 ｜ 6.7-02/3 6.7-Q3 ｜ 6.7-03/1 6.7-Q3 ｜ 8.7-08/3 8.7-Q1
`.trim().split(/\s*[｜\n]\s*/).map((x) => { const [id, ...xs] = x.split(' '); return [id, xs]; }));
/** 对话里标着是这一问，单拿出来听，说的是别的（「100円なんで、出しときます」标的是每人给多少），或者听不出：不问 */
export const SKIP = new Set((
  '1.6-14/4 1.7-04/1 1.8-07/3 2.8-07/1 3.1-21/0 3.7-13/1 4.1-10/2 4.7-02/4 4.9-07/2 5.3-05/0 6.5-01/4 6.5-03/4 6.5-09/2 6.5-13/0 6.7-01/3 7.1-02/0 7.1-03/3 7.1-08/2 7.1-09/1 7.1-15/1 7.1-21/1 7.1-35/1 7.1-41/2 7.5-02/1 7.7-03/0 8.6-02/4 8.7-06/4 '
  + '9.2-06/0 9.2-10/1 9.2-16/1 9.3-13/2 9.4-01/1 11.1-10/3 11.3-02/3 11.4-04/2 11.9-04/1 11.9-06/0 11.9-06/2 12.1-08/6 12.3-02/4 12.4-01/4 12.4-03/4 12.4-04/6 13.7-17/1'
).split(' '));
/** 名字太宽，什么话都套得上的几问：别的事里拿来补（mates）的时候不要 */
const WIDE = /附和|高兴的事|倒霉的事|平时的事|聊两句|聊你自己|顺着你的话|再细一点|客气|招呼你|东西怎么了|还要你?做什么|找你帮忙|交给你一件事/;

/* ---------- 这一句是哪种说法 ---------- */
/** 一句话一句话地切开，套话（いらっしゃいませ、ありがとうございました）不要。ruby 还带着读音，照汉字认 */
const parts = (s: string) => s.replace(/\u200b/g, '').split(/[。？?！!…]+/).map((x) => x.trim()).filter((x) => bare(x) && !stock(x.replace(/\{([^|{}]*)\|[^{}]*\}/g, '$1')));
const flat = (s: string) => bare(s).replace(/[ー〜～]|っ$/g, '');
const stock = (s: string) => s.split(/[、,\s]+/).map(flat).filter(Boolean).every((x) => EASY.has(x) || PHRASES.has(x));
/** 开头应的一声也不要：「はい、お決まりですか」 */
const lead = (s: string) => { const xs = s.split(/[、,]/); while (xs.length > 1 && stock(xs[0].replace(/\{([^|{}]*)\|[^{}]*\}/g, '$1'))) xs.shift(); return xs.join('、'); };
type Said = Pick<Phrase, 'ja' | 'kana' | 'ruby'>;
/** 怎么念。は 说不说、音拖不拖长、なにか 还是 なんか，都算一样 */
const sound = (p: Said) => parts(p.ruby?.includes('{') ? p.ruby : p.kana || p.ja).map((x) => bare(lead(x).replace(/\{[^|{}]*\|([^{}]*)\}/g, '$1')).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[ーは]/g, '').replace(/なんか/g, 'なにか')).join('');
const live = (v: Variant) => !v.off && !!v.recording;
/** 一字不差的先；去掉套话、念起来一样的也算。都不是，-1 */
const wayOf = (l: Line, a: Ask) => { const ja = bare(l.ja), k = sound(l), i = a.variants.findIndex((v) => live(v) && bare(v.ja) === ja); return i >= 0 ? i : a.variants.findIndex((v) => live(v) && !!k && sound(v) === k); };

/* ---------- 这一句说到了哪些事 ---------- */
/** 哪儿都有的字，说明不了是在讲哪件事 */
const PLAIN = /^(?:大丈夫|利用|願|様|方|今|今日|出|来|見|言|申|訳|上|下|何|一|二|三|四|五|六|七|八|九|十|私|客|少|々|少々|次|本|当|後|前|中|時|入|行|使|店|伺|決|失礼|思|他|物|事|人|一番|最近|普段|ワン)$/;
/** 句子里的实词：汉字、片假名、字母连着的一截，加上几个问话的词。数字不算，单位（円、番、名）算 */
function words(ja: string): Set<string> {
  const s = ja.normalize('NFKC').replace(/\u200b/g, ''), out = [...s.match(/[\p{Script=Han}]+|[ァ-ヶー]{2,}|[A-Za-z]{2,}|いつ|どこ|どちら|どっち|いくら|いくつ|どなた|どんな|どうして|なんで|なぜ|はんこ|もう一度|おかえり|ってらっしゃい|ひさしぶり|おいしい|ごちそう/gu) ?? []];
  return new Set(out.filter((x) => !PLAIN.test(x)));
}
const HAN = /^\p{Script=Han}+$/u;
/** 同一个词，或者一个包着另一个：予約 和 予約日 */
const meet = (a: string, b: string) => a === b || (HAN.test(a) && HAN.test(b) && (a.includes(b) || b.includes(a)));
const kept = new WeakMap<Ask, Set<string>[]>();
const waysOf = (a: Ask) => { let xs = kept.get(a); if (!xs) kept.set(a, xs = a.variants.filter((v) => !v.off).map((v) => words(parts(v.ja).join('。')))); return xs; };
/** 这个词，这一问里有几成的说法带着 */
const share = (a: Ask, w: string) => { const xs = waysOf(a); return xs.filter((x) => [...x].some((y) => meet(w, y))).length / Math.max(1, xs.length); };
/** 句子里有左边的，名字里有右边的那几问就说得上：补来的问（mates）只有名字，没有说法可比；同一件事里的，正解也是说这类事的不算（什么时候开始的、下次什么时候来，本来就该分得出） */
/** 付钱的几问（怎么付、在哪付、一起付、多少钱）名字挨得太近，说到钱就都不摆，不管正解是不是也在说钱 */
const PAY = { ja: /円|会計|支払|料金|料が|値段|無料|有料|精算|いただきません|レジ(?!袋)|カード|現金/, intent: /钱|付|费|账|贵|价|刷卡/ };
const CUES: [ja: RegExp, intent: RegExp][] = [
  [/待|少々|並|呼/, /等|排队/], [/[\d一二三四五六七八九十]時|時間|半年|何年|年目|長い|分ほど|分くらい|分で|いつ|何日|何曜|日に|日から|曜|明日|来週|今週|月曜|火曜|水曜|木曜|金曜|土曜|日曜/, /几点|时候|多久|几号|哪天|时间|星期|哪一年|到期|有空/],
  [/名前|お名|フルネーム/, /名字|叫什么|哪位|是谁|本人|登记/], [/どこ|どちら|こちら|あちら|そちら|あっち|階|番|隣|横|奥/, /哪里|哪儿|在哪|怎么走|窗口|站台|旁边|去付款机/], [/ですね|でよろしい|でよろしかった|間違い|確認/, /核对|确认|对不对|是不是你本人/],
  [/おはよう/, /打招呼/], [/ありがとう|すみません|すいません|申し訳|とんでもない|いえいえ|おかげ/, /客气|谢|道歉|没关系|没事/], [/ない|ません|なくて|できかね|切らし|いっぱい|満席/, /没有|不行|不能|能不能|行不行|没了|不了|没座|难办/], [/出身|どちらから|お国/, /从哪儿来/], [/趣味|ハマ/, /爱好/], [/人数|名様/, /几位/], [/雨|雪|晴|天気|寒|暑|冷え|降る|降り/, /天气/], [/書|記入/, /写|填|签/], [/サイン|印鑑|はんこ|署名/, /签|印章|盖章/],
  [/電話|番号/, /电话|号码|单号|编号/], [/カード|証/, /卡|证|护照/], [/持ち帰|召し上が|店内|食べ/, /带走|在这|吃/], [/予約/, /预约|约/], [/仕事|会社|勤|部署/, /上班|工作|公司/], [/薬/, /药|处方/], [/痛|熱|症状|具合/, /疼|舒服|怎么了|病/], [/けが|怪我/, /伤|怎么了/], [/ニンニク|トッピング|汁|サラダ|ポテト|付け/, /配菜/], [/いい(です|っす|よ)|もちろん|大丈夫|わかった|了解|任せ/, /答应/], [/ください|お願い|いただけ/, /^让你/],
];
/** 中文里的两个字两个字。两个字都是到处能用的，不算；「告诉你」「跟你」是名字的开头，说明不了是在讲哪件事 */
const LOOSE_ZH = /^[你您我他她它的了吗呢吧啊是在有没不要要什么怎哪几这那个一下来去就都也还可以能会好请问给让说点多少]+$|^告诉$|^诉[你我]$|^跟[你我]$/;
const pairs = (s: string) => { const b = [...bare(s)]; return new Set(b.slice(1).map((c, i) => b[i] + c).filter((x) => !LOOSE_ZH.test(x))); };
/** 这一句里也说到了那件事：不拿来当错的 */
function touches(l: Line, me: Ask, b: { id: string; intent: string } & Partial<Ask>): boolean {
  if (NOT[me.id]?.includes(b.id) || (!b.variants && WIDE.test(b.intent))) return true;
  const zh = pairs(l.zh), mine = pairs(me.intent), its = pairs(b.intent); if ([...its].some((x) => zh.has(x) && !mine.has(x))) return true;
  if (PAY.intent.test(b.intent) && PAY.ja.test(l.ja)) return true;
  if (CUES.some(([ja, name]) => name.test(b.intent) && (!b.variants || !name.test(me.intent)) && ja.test(l.ja))) return true;
  return !!b.variants && [...words(parts(l.ja).join('。'))].some((w) => { const n = share(b as Ask, w); return n > 0 && n >= share(me, w) / 2; });
}
const heard = new WeakMap<Ask, string[]>();
const soundsOf = (a: Ask) => { let xs = heard.get(a); if (!xs) heard.set(a, xs = a.variants.filter((v) => !v.off).map(sound)); return xs; };
/** 有五个音连着跟这一问的哪种说法一样，别的问里没有 */
const echoes = (l: Line, a: Ask, unit: Unit) => { const k = [...sound(l)]; return k.some((_, i) => { const g = k.slice(i, i + 5).join(''); return i + 5 <= k.length && unit.asks.every((b) => soundsOf(b).some((x) => x.includes(g)) === (b === a)); }); };
/** 听得出是在说这件事：带着它的说法里的词，或者有一截跟它的说法一样，或者自己说得够具体（有两个实词）。「はい、どうぞ」听不出 */
const clear = (l: Line, a: Ask, unit: Unit) => { const xs = [...words(parts(l.ja).join('。'))]; return xs.length > 1 || xs.some((w) => share(a, w) > 0) || echoes(l, a, unit); };

/* ---------- 出这一句的题 ---------- */
/** 这一句问得了的那一问：对方说的、有录音、只属于这一问、不光是套话。这件事只有一问的，正解每回都一样，不问 */
const askable = (unit: Unit, l: Line, at: string): Ask | undefined => { const q = [l.q ?? []].flat(); return unit.asks.length > 1 && q.length === 1 && !l.isMe && l.recording && parts(l.ja).length && !SKIP.has(at) ? unit.asks.find((a) => a.id === q[0]) : undefined; };
/** 同一句的数字答对过，隔这么多天才再考，跟 kinds.ts 一样 */
const AGAIN = 21;
/** 数字，答对过「在说什么」以后才考，一回隔一回 */
const picked = (learn: Learn, ask: string) => (learn.cards[`q:${ask}`]?.tried ?? []).filter((t) => t.how === 'pick' || t.kind === 'hear');
/** 一段对话里的一句，拿它来考「对方在说什么」（或数字）。at 是「1.1-01/0」。null：这句没有现成的题。挑错选项的规矩跟 afterOf 一样，复习里考原句也用它 */
export function lineQuiz(learn: Learn, unit: Unit, l: Line, ask: string, at: string, seed: string, mates: Mate[]): Quiz | null {
  const a = askable(unit, l, at); if (a?.id !== ask) return null;
  const v = wayOf(l, a); if (v >= 0 ? LOOSE.has(`${a.id}/${v}`) : !clear(l, a, unit)) return null;
  const had = picked(learn, a.id), last = had.at(-1);
  if (last?.ok && last.kind !== 'number' && v >= 0 && bare(l.ja) === bare(a.variants[v].ja) && kindsLeft(unit, a.id, v, had).includes('number') && !had.some((t) => t.kind === 'number' && t.ok && t.at === at && dayNo(Date.now()) - t.day < AGAIN)) return optionsFor(unit, a.id, v, 'number', seed);
  // 不是一字不差的，照整问来：跟这一问的哪一种说法说得通的，都不当错的
  const ways = v >= 0 ? [v] : a.variants.flatMap((x, i) => (x.off ? [] : [i])); if (!ways.length) return null;
  const skip = (b: { id: string; intent: string }) => { const own = unit.asks.find((x) => x.id === b.id); return ways.some((i) => (own ? also(unit, { ask: a.id, v: i }, own) : apart({ ask: a.id, v: i }, b.id))) || !!NOT[at]?.includes(b.id) || (!PALS[a.id]?.includes(b.id) && touches(l, a, own ?? b)); };
  // 错的先挑沾边的。场合写着这一问的，挑场合也写着的另一问，不听还是分不出；没有这样的一问，就不问。没写着的，挑这一段里别的句子在问的；要从别的事里补，挨着的两件先（9.1 喝什么、9.2 点菜）
  const clip = at.split('/')[0], said = saidIn(clip), told = said.includes(a.id), here = told ? said : unit.clips.find((c) => c.id === clip)?.lines.flatMap((x) => (x.isMe ? [] : x.q ?? [])) ?? [];
  const no = (id: string) => parseInt(id.split('.')[1]), next = mates.flatMap((m) => (Math.abs(no(m.id) - no(unit.id)) < 2 ? [m.id] : []));
  const opts = choicesFor(unit, { ask: a.id, v: ways[0] }, seed, mates, skip, [...here, ...next]); return opts.length < 3 || (told && !opts.some((o) => o.of && said.includes(o.of))) ? null : { kind: 'intent', opts, say: a.variants[v]?.reply ?? null };
}

/* ---------- 别的说法 ---------- */
/** 不是哪种说法一字不差的：答「はい」等于什么说不准的（よろしいですか、大丈夫ですか、なしで）不换 */
const UNSURE = /よろし|大丈夫|だいじょうぶ|なし|なく|ない|いい|結構/;
/** 光答「はい」不行的。ask.ts 的 isOpen 看不出「なんで？」「きっかけって？」 */
const open = (ja: string) => isOpen({ ja }) || /なんで|どうして|なぜ|きっかけ|いくら|って？$/.test(ja);
const covers = (a: Set<string>, b: Set<string>) => [...a].every((w) => [...b].some((x) => meet(w, x)));
/** 听着还是刚才那句：一样，或者只多一声「お、」「です」 */
const echo = (q: string, me: string) => me.includes(q) || (q.includes(me) && q.length - me.length < 4);
function otherOf(l: Line, a: Ask): After['other'] {
  const v = wayOf(l, a), me = sound(l), mine = words(parts(l.ja).join('。'));
  if (v < 0 && (a.kind || splits(a) || ALONE[a.id] || parts(l.ja).length !== 1 || /\d/.test(l.ja.normalize('NFKC')) || UNSURE.test(l.ja))) return undefined;
  const fit = (q: Variant, i: number) => live(q) && !LOOSE.has(`${a.id}/${i}`) && !echo(sound(q), me) && open(q.ja) === open(l.ja) && (v >= 0 ? alikeWay(a, v, i) : !HARD.has(`${a.id}/${i}`) && !TWICE.test(q.ja) && !UNSURE.test(q.ja) && !/\d/.test(q.ja.normalize('NFKC')) && words(q.ja).size > 0 && covers(words(q.ja), mine) && covers(mine, words(q.ja)));
  const [x] = a.variants.map((q, i) => ({ q, i })).filter(({ q, i }) => fit(q, i)).sort((x, y) => x.q.lv - y.q.lv || x.q.ja.length - y.q.ja.length);
  return x && { ja: x.q.ja, zh: x.q.zh, kana: x.q.kana, ...(x.q.ruby ? { ruby: x.q.ruby } : {}), recording: x.q.recording, v: x.i };
}

/* ---------- 问哪一句 ---------- */
/** 这一段问哪句。null：没有能问的。mates 照 useMates 给的；seed 定了就不变；last：上一段问的是哪一问，有别的可挑就不连着问同一问 */
export function afterOf(learn: Learn, clip: Clip, unit: Unit, seed: string, mates: Mate[], last?: string): After | null {
  if (clip.parts) return null;
  const all = clip.lines.flatMap((l, line) => { const ask = askable(unit, l, `${clip.id}/${line}`); return ask ? [{ l, line, ask }] : []; });
  // 还没答对过的先，里头看场合就猜得到的放后面；都答对过的，最久没答的先
  const by = (id: string) => { const xs = picked(learn, id), ok = xs.some((t) => t.ok); return [Number(id === last), Number(ok), Number(!ok && guessed(clip.id, id)), xs.at(-1)?.day ?? 0]; };
  const order = shuffle(all, seed).map((x) => ({ ...x, n: by(x.ask.id) })).sort((x, y) => x.n[0] - y.n[0] || x.n[1] - y.n[1] || x.n[2] - y.n[2] || x.n[3] - y.n[3]);
  for (const { l, line, ask } of order) { const quiz = lineQuiz(learn, unit, l, ask.id, `${clip.id}/${line}`, seed, mates); if (quiz) { const other = otherOf(l, ask); return { line, ask: ask.id, quiz, ...(other ? { other } : {}) }; } }
  return null;
}
