// 【系统：单词】看汉字选读音：错的三个读音怎么来。先读 docs/系统.md。
/**
 * 两个字以上的词，挑两处容易弄错的地方各改一下：对的、改了这处、改了那处、两处都改。四个互相一样像，光看选项猜不出哪个是原来的。
 * 改的都是真会弄错的：长短（しょう／しょ）、っ、清浊、ゅ／ょ、い／ん。
 * 一个汉字的（傘、高い、待つ），拿别的词真的读音来：后面的假名一样，长短差不多。几号、几个也一样。
 * 纯函数，测试在 read.test.ts。
 */
import type { Vocab, Word } from './data';
import { mix } from './mix';
import { hasKanji, partsOf, yomi, type Part } from './look';
import { beatsOf, keyOf, sounds } from './sound';

/** 汉字写的，真有别的读法：念成那样也不算错，不能当错的选项。写平假名 */
const ALSO: Record<string, Record<string, 1>> = {
  私: { わたくし: 1, あたし: 1 }, 日本: { にっぽん: 1 }, 日本語: { にっぽんご: 1 }, 日本酒: { にっぽんしゅ: 1 }, 人: { にん: 1, じん: 1 }, 明日: { あす: 1, みょうにち: 1 }, 昨日: { さくじつ: 1 }, 今日: { こんにち: 1 },
  何: { なん: 1 }, 言う: { ゆう: 1 }, 行く: { ゆく: 1 }, 下: { もと: 1, しも: 1, げ: 1 }, 上: { かみ: 1, じょう: 1, うわ: 1 }, 家: { うち: 1, や: 1 }, 方: { ほう: 1 }, 前: { ぜん: 1 },
  空く: { すく: 1 }, 開く: { あく: 1 }, 入る: { いる: 1 }, 辛い: { つらい: 1 }, 止める: { やめる: 1 }, 寂しい: { さみしい: 1 }, 一日: { ついたち: 1, いちじつ: 1 }, '1日': { いちにち: 1, いちじつ: 1 },
  '3日': { さんにち: 1 }, '7日': { なぬか: 1, しちにち: 1 }, '9日': { くにち: 1, きゅうにち: 1 }, 十: { じゅう: 1, とう: 1 }, 月: { げつ: 1, がつ: 1 }, 日: { にち: 1, か: 1, じつ: 1 }, 年: { ねん: 1 }, 何階: { なんがい: 1 },
  何人: { なにじん: 1 }, 十分: { じゅっぷん: 1, じっぷん: 1 }, 分: { ふん: 1, ぷん: 1 }, 大家: { たいか: 1 }, 大事: { おおごと: 1 }, 上手: { うわて: 1, かみて: 1 }, 下手: { したて: 1, しもて: 1 }, 人気: { ひとけ: 1 },
  生: { き: 1, せい: 1 }, 工場: { こうば: 1 }, 角: { つの: 1, かく: 1, すみ: 1 }, 表: { ひょう: 1 }, 間: { ま: 1, かん: 1 }, 車: { しゃ: 1 }, 背: { せい: 1 }, 風: { ふう: 1 },
  雷: { らい: 1 }, 梅雨: { ばいう: 1 }, 空: { から: 1, くう: 1 }, 火: { か: 1 }, 木: { もく: 1 }, 数: { すう: 1 }, 例: { ためし: 1 }, 船: { せん: 1 },
  逆: { さか: 1 }, 汚れる: { けがれる: 1 }, 描く: { えがく: 1 }, 注ぐ: { そそぐ: 1 }, 怒る: { いかる: 1 }, 床: { とこ: 1 }, 音: { ね: 1, おん: 1 }, 魚: { うお: 1 },
  外: { ほか: 1, がい: 1 }, 中: { ちゅう: 1, じゅう: 1 }, 夜: { よ: 1 }, 店: { てん: 1 }, 楽: { がく: 1 }, 本: { もと: 1 }, 米: { よね: 1 }, 鮭: { しゃけ: 1 },
  毎年: { まいねん: 1 }, 毎月: { まいげつ: 1 }, 手術: { しじゅつ: 1 }, 眼鏡: { がんきょう: 1 }, 着替える: { きかえる: 1 }, 洗濯機: { せんたっき: 1 }, 避難所: { ひなんしょ: 1 }, 駐輪場: { ちゅうりんば: 1 },
  左側: { ひだりかわ: 1 }, 右側: { みぎかわ: 1 }, 内側: { うちかわ: 1 }, 窓側: { まどかわ: 1 }, 反対側: { はんたいかわ: 1 }, 残高: { ざんこう: 1 }, 一人: { いちにん: 1 }, 二人: { ににん: 1 },
  体: { てい: 1 }, 力: { りょく: 1 }, 頭: { かしら: 1, ず: 1 }, 妻: { さい: 1 }, 親: { しん: 1 }, 会: { え: 1 }, 強い: { こわい: 1 }, 瓶: { かめ: 1 },
  拭く: { ぬぐう: 1 }, 煙: { けむ: 1 }, 朝食: { あさしょく: 1 }, 当日: { とうにち: 1 }, 今年: { こんねん: 1 }, 昼: { ちゅう: 1 }, 森: { しん: 1 }, 石: { こく: 1, せき: 1 },
  紙: { し: 1 }, 道: { どう: 1 }, 水: { すい: 1 }, 次: { じ: 1 }, 色: { しょく: 1 }, 声: { せい: 1 }, 花: { か: 1 }, 母: { ぼ: 1 },
  父: { ふ: 1 }, 足: { そく: 1 }, 手: { しゅ: 1 }, 目: { もく: 1 }, 口: { こう: 1, く: 1 }, 歌: { か: 1 }, 山: { さん: 1 }, 海: { かい: 1 },
  雪: { せつ: 1 }, 星: { せい: 1 }, 薬: { やく: 1 }, 熱: { ねっ: 1 }, 気: { け: 1 }, 話: { わ: 1 }, 先: { せん: 1 }, 国: { こく: 1 },
  島: { とう: 1 }, 量: { かさ: 1 }, 倍: { へ: 1 }, '110番': { ひゃくじゅうばん: 1 }, 行き: { いき: 1 }, 鶏肉: { けいにく: 1 }, 管理会社: { かんりかいしゃ: 1 }, 温かい: { あったかい: 1 },
  暖かい: { あったかい: 1 }, 温める: { あっためる: 1 }, 埋まる: { うずまる: 1 },
};
/** 真有的读音：自己的、别的读法、写法一样的词的 */
const truly = (all: Vocab, w: Word) => new Set([w.kana, ...Object.keys(ALSO[w.ja] ?? {}), ...Object.values(all.words).filter((x) => x.ja === w.ja).map((x) => x.kana)].map((k) => keyOf(beatsOf(k))));
/** 给测试：表里写到的词 */
export const also = ALSO;

/* ---------- 改一处 ---------- */
/** 第几截、从哪到哪，换成什么。w 是有多像真的会弄错 */
interface Edit { part: number; at: number; end: number; to: string; w: number }
const VOICE = 'かがきぎくぐけげこごさざしじすずせぜそぞただてでとどはばひびふぶへべほぼ', FLIP = new Map([...VOICE].map((c, i) => [c, VOICE[i ^ 1]]));
/** 从哪儿改：正则、换成什么、几分。前后要看的写在 (?<=)、(?=) 里 */
const RULES: [RegExp, (m: string) => string, number][] = [
  [/(?<=[ゃゅょ])う/g, () => '', 1], [/(?<=[おこそとのほもよろごぞどぼぽゆくすつふぐるむ])う/g, () => '', 0.9],
  [/(?<=[きしちにひみりぎじびぴ])[ゅょ](?![うくんっつ])/g, (m) => `${m}う`, 0.9], [/(?<=[^っ])[こそとよもろごど](?![うおんっいー])(?=.)/g, (m) => `${m}う`, 0.6],
  [/っ(?=[かきくけこ])/g, () => 'く', 0.6], [/っ(?=[さしすせそたちつてとぱぴぷぺぽ])/g, () => 'つ', 0.7], [/っ/g, () => '', 0.9],
  [/[くつち](?=[かきくけこさしすせそたちつてと])/g, () => 'っ', 0.8],
  [/(?<=[きしちにひみりぎじびぴ])[ゅょ]/g, (m) => (m === 'ゅ' ? 'ょ' : 'ゅ'), 0.7],
  [/(?<=[えけせてねへめれげぜでべぺかさたなはまらがざだば])い/g, () => 'ん', 0.7], [/(?<=[えけせてねへめれげぜでべぺかさたなはまらがざだば])ん/g, () => 'い', 0.6],
  [/(?<!っ)[かけこさしすせそたてとはひふへほがげござじずぜぞだでどばびぶべぼ]/g, (m) => FLIP.get(m)!, 0.8], [/(?<!っ)[きくぎぐ]/g, (m) => FLIP.get(m)!, 0.4],
];
/** 一截读音里能改的地方。kanji 是这一截几个汉字：一个汉字的只改长短、清浊没意思，不在这里 */
function slips(part: number, r: string, first: boolean): Edit[] {
  return RULES.flatMap(([re, to, w]) => [...r.matchAll(re)].map((m): Edit => ({ part, at: m.index, end: m.index + m[0].length, to: to(m[0]), w: w - (m.index === 0 && first ? 0.25 : 0) })));
}

/* ---------- 换成别的汉字的读音 ---------- */
interface Stem { r: string; next: string; prev: boolean }
const stems = new WeakMap<Vocab, Stem[]>();
/** 词库里一个汉字一截的读音，后面跟着哪个假名、前面有没有东西 */
function stemsOf(all: Vocab): Stem[] {
  let xs = stems.get(all);
  if (!xs) {
    const seen = new Map<string, Stem>();
    for (const w of Object.values(all.words)) { const ps = partsOf(w); ps.forEach((p, i) => { if (p.r && p.t.length === 1 && hasKanji(p.t)) { const s = { r: p.r, next: ps[i + 1]?.t[0] ?? '', prev: i > 0 }; seen.set(`${s.r}|${s.next}|${s.prev}`, s); } }); }
    stems.set(all, xs = [...seen.values()]);
  }
  return xs;
}
const like = (a: string, b: string) => sounds(beatsOf(a), beatsOf(b));
/** 换掉整截：后面跟的假名一样、一样长的，最像的几个 */
function swaps(all: Vocab, ps: Part[], part: number): Edit[] {
  const p = ps[part], next = ps[part + 1]?.t[0] ?? '', n = beatsOf(p.r!).length;
  return stemsOf(all).filter((s) => s.r !== p.r && s.next === next && beatsOf(s.r).length === n).map((s) => ({ part, at: 0, end: p.r!.length, to: s.r, w: 0.5 + like(s.r, p.r!) / 2 })).sort((a, b) => b.w - a.w).slice(0, 5);
}

const put = (ps: Part[], edits: Edit[]) => ps.map((p, i) => { let r = p.r ?? p.t; for (const e of edits.filter((x) => x.part === i).sort((a, b) => b.at - a.at)) r = r.slice(0, e.at) + e.to + r.slice(e.end); return r; }).join('');

/** 不像日文的；改着改着成了脏话的（迷子） */
const odd = (s: string) => /^[っんー]|まんこ|ちんこ|ちんぽ|ちんちん|うんこ|きんたま|おっぱい/.test(s);
/** 三个错的读音。凑不出来给空 */
export function misread(all: Vocab, w: Word, seed: string): string[] {
  const ps = partsOf(w), right = yomi(w), no = truly(all, w), real = (s: string) => no.has(keyOf(beatsOf(s)));
  const kanji = ps.flatMap((p, i) => (p.r ? [i] : [])), count = /^[0-9一二三四五六七八九十]+([つ人日]|$)/.test(w.ja);
  if (!count) {
    const edits = kanji.flatMap((i) => (ps[i].t.length > 1 ? slips(i, ps[i].r!, i === 0) : kanji.length > 1 ? [...swaps(all, ps, i), ...(i ? slips(i, ps[i].r!, false) : [])] : []));
    const pairs: { xs: string[]; w: number }[] = [];
    edits.forEach((a, i) => edits.slice(i + 1).forEach((b) => {
      if (a.part === b.part && a.at < b.end && b.at < a.end) return;
      const xs = [put(ps, [a]), put(ps, [b]), put(ps, [a, b])]; if (xs.some((x) => real(x) || odd(x)) || new Set([right, ...xs].map((x) => keyOf(beatsOf(x)))).size < 4) return;
      pairs.push({ xs, w: a.w + b.w + (a.part !== b.part ? 0.2 : 0) + Math.min(3, Math.abs(a.at - b.at)) * 0.03 });
    }));
    const top = pairs.sort((a, b) => b.w - a.w).slice(0, 6); if (top.length) return mix(top, `${seed}/${w.id}`)[0].xs;
  }
  return others(all, w, right, real, seed, count);
}
/** 别的词真的读音：头尾看得见的假名要一样。不够的，拿别的汉字的读音接上去 */
function others(all: Vocab, w: Word, right: string, real: (s: string) => boolean, seed: string, count: boolean): string[] {
  const ps = partsOf(w), plain = (p: Part) => (p.r ? '' : p.t), head = plain(ps[0]), tail = plain(ps.at(-1)!), body = right.slice(head.length, right.length - tail.length), n = beatsOf(right).length, size = beatsOf(body).length;
  const set = count ? all.books.flatMap((b) => b.sets).find((s) => s.words.includes(w.id)) : undefined, fits = (x: string) => x.length > head.length + tail.length && x.startsWith(head) && x.endsWith(tail);
  // 有一个汉字一样的（食べ物／買い物）、写出来的假名一样的（危ない／少ない），更像
  const twin = (x: Word) => 0.3 + ([...x.ja].some((c) => hasKanji(c) && w.ja.includes(c)) ? 0.25 : 0) + (plain(partsOf(x).at(-1)!) === tail ? 0.2 : 0);
  const pool = Object.values(all.words).filter((x) => x.id !== w.id && hasKanji(x.ja) && (!set || set.words.includes(x.id))).map((x) => ({ x: yomi(x), w: twin(x) })).filter((p) => fits(p.x));
  const more = head || tail ? stemsOf(all).filter((s) => beatsOf(s.r).length === size).map((s) => ({ x: head + s.r + tail, w: tail && s.next === tail[0] ? 0.1 : -0.1 })) : [];
  const best = new Map<string, number>(); for (const { x, w: b } of [...pool, ...more]) { if (real(x) || odd(x)) continue; const s = like(x, right) + b - Math.abs(beatsOf(x).length - n) * 0.3; if (s > (best.get(x) ?? -9)) best.set(x, s); }
  const top = [...best].sort((a, b) => b[1] - a[1]).map(([x]) => x), out: string[] = [], key = (x: string) => keyOf(beatsOf(x));
  const add = (xs: string[]) => { const x = xs.find((y) => !out.some((z) => key(z) === key(y))); if (x) out.push(x); };
  add(mix(top.slice(0, 5), `${seed}/${w.id}`)); add(mix(top.slice(0, 8), `${seed}|${w.id}`));
  // 第三个跟头一个错的像，不跟对的像：不然对的那个总在正中间
  const near = (x: string) => like(x, out[0]) - Math.abs(beatsOf(x).length - n) * 0.3; if (out[0]) add(top.slice(0, 40).sort((a, b) => near(b) - near(a)));
  return out.length === 3 ? out : [];
}
