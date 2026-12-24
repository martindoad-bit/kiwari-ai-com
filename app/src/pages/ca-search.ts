/** 搜索：句子（对话里的、常用句）、问法、事、对话、词和说法。读音怎么比在 ca-sound.ts，测试在 ca-search.test.ts */
import { getSearchRows, LONGS, SCENES, sceneOf, soloIn, UNIT_ORDER, UNITS, unitOf, type AskHead, type SearchRow } from '../content';
import { akaOf, NONE } from '../data/aka';
import { wordName } from '../engine/word';
import type { ClipHead, Learn, LongHead, Say, UnitHead, Word } from '../types';
import { BREAK, plainOf, rubyParts } from '../ui/text';
import { wordsOf } from '../ui/zh';
import { allowed, codes, heard, KANA, kanaOf, loose, loosen, looseWays, plain, scan, spanOf, spoken, type Heard } from './ca-sound';

export { heard, plain };

/** 句子里有没有 q。不能从一个词的中间跨到下一个词：「アポ」不是「じゃあ、ポテト」。两头正好是词的头尾，或者打了 5 个字以上，才可以跨 */
export function has({ s, cut }: Heard, q: string): boolean {
  if (!q) return false;
  for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + 1)) {
    const end = i + q.length;
    if (q.length >= 5 || (cut[i] && cut[end]) || !cut.slice(i + 1, end).includes(true)) return true;
  }
  return false;
}

/** 生活里的说法：打其中一个，同一行别的也找 */
const SAME = `
结账 付钱 付款 买单 收银 会計 お支払い レジで
找零 找钱 零钱 お釣り 小銭
刷卡 信用卡 クレジット カード払い
现金 付现 現金
袋子 塑料袋 购物袋 レジ袋 エコバッグ 袋ご 袋はご 袋はお 袋いり
积分卡 会员卡 ポイントカード
加热 热一下 微波炉 温め
退货 换货 退款 退钱 返品 返金 交換でき
发票 收据 小票 レシート 領収書
餐厅 餐馆 饭店 レストラン
点菜 点单 点餐 注文
打折 便宜 特价 割引 半額 セール
打包 带走 外带 持ち帰り テイクアウト
忌口 过敏 アレルギー 食べられない
分开付 分摊 各付各的 割り勘 別々
厕所 洗手间 卫生间 トイレ お手洗い
挂号 看病 看医生 医院 诊所 初診 診察 病院
发烧 发热 発熱 熱が 体温
感冒 咳嗽 嗓子疼 風邪 咳が 喉が
头疼 头痛 頭痛 頭が痛
孩子 小孩 儿子 女儿 宝宝 子ども 子供 うちの子
点错 上错 上错菜 頼んでな 頼んだのと
催菜 菜没来 还没上 まだ来てな
疫苗 预防针 ワクチン 予防接種
取钱 取款 お引き出
汇款 转账 送金 振り込
坐反 坐错 坐过头 反対のホーム 乗り過ご
宠物 养猫 养狗 ペット
肚子疼 拉肚子 腹痛 下痢 お腹が
牙疼 看牙 牙医 歯医者 虫歯
受伤 伤口 けが 怪我
吃药 买药 取药 药店 处方 処方 薬局 薬を
医保 保险证 マイナ保険証 保険証 資格確認書
快递 包裹 送货 宅配 荷物 配達
垃圾 扔垃圾 倒垃圾 ごみ 粗大ごみ
坏了 修理 报修 故障 壊れ 修理
漏水 水管 水漏れ 水が漏れ
停电 跳闸 停電 ブレーカー
水电 电费 煤气 燃气 ガス 水道 電気
宽带 上网 网络 インターネット 回線
手机 电话卡 流量 スマホ 携帯
信号不好 电波不好 信号差 电波差 没信号 没电波 電波
听不见 听不到 听不清 声音小 断断续续 聞こえな 聞こえづら 途切れ 聞き取れ
搬家 迁入 迁出 引っ越し 転入 転出
押金 礼金 敷金 保証会社
房租 租金 家賃
房东 大家さん
太吵 吵闹 噪音 騒音 うるさ
密码 暗証番号 パスワード
退租 解約 退去
签证 续签 在留卡 入管 在留カード 在留期間
身份证 证件 本人確認 身分証
签字 签名 サイン 署名
盖章 印章 印鑑 ハンコ
银行 开户 口座
地铁 电车 换乘 電車 乗り換え
晚点 延误 停运 遅延 遅れて 運転見合わせ
迷路 问路 怎么走 找不到路 どう行けば 道に迷
迟到 晚到 遅刻 遅れ
请假 休假 有給 お休み 休ませ
病假 请病假 休ませてください
辞职 离职 不干了 辞め 退職
打工 兼职 面试 アルバイト バイト 面接
加班 残業
开会 会议 会議 打ち合わせ
报价 見積
合同 契約
回电话 打回来 回拨 折り返し
转接 帮我转 おつなぎ 代わりま
不在 离开座位 席を外 不在に
名片 名刺
预约 订位 改约 予約
改时间 换时间 改期 改约 改到 改天 改日子 日程変更 日程を変更 変更 ずら
临时 突然 急事 急用 急に
取消 不去了 キャンセル
等一下 稍等 等一会儿 お待ちください 少々お待ち
没听清 听不懂 再说一遍 もう一度 聞き取れ ゆっくり
报警 警察 110番 交番
救护车 急救 119 救急車
丢东西 丢了 钱包 忘れ物 落とし物 財布
理发 剪头发 美容院 カット 前髪
道歉 对不起 申し訳 お詫び
辛苦了 お疲れ
好久不见 久しぶり
`.trim().split('\n').map((l) => [...new Set(l.split(' ').map(plain))]);

/** 只往一边找：打「数字」是想练价格、日期这些，打「价格」却不是想找电话号码 */
const ALSO: Record<string, string[]> = { 数字: ['价格', '数量和', '时间和日期', '电话号码'] };

/** 简体（繁体）和日文写法不一样的字，两个一对：「电波」也能找到「電波」 */
const TO_JA = new Map<string, string>();
{ const s = `专専业業东東两両严厳丧喪个個举挙义義乐楽乘乗习習书書买買产産亲親仆僕从従仓倉价価伞傘传伝伤傷來来侧側倂併值値偿償傳伝價価內内兩両关関兴興冈岡册冊冰氷决決况況冻凍净浄准準凉涼减減创創别別剂剤劑剤务務动動劳労勞労區区华華协協单単卖売卷巻卻却厅庁历歴县県參参发発变変叶葉吃喫后後吕呂员員响響單単嚙噛嚴厳团団园園围囲图図圆円國国圍囲圓円圖図團団场場坏壊增増壞壊壽寿处処备備复復头頭奧奥姊姉孙孫學学宁寧实実审審宫宮寢寝實実寫写对対导導專専對対屆届岁歳岛島师師帐帳带帯帶帯并並广広库庫应応廣広廳庁开開异異张張弹弾强強彈弾归帰录録征徴從従徵徴态態总総恶悪惡悪惯慣愿願應応戾戻扫掃扬揚护護报報拂払拔抜拜拝择択挂掛挾挟损損换換搖揺摇揺擇択擔担擧挙收収效効數数斷断无無时時晚晩晝昼曆暦會会术術杂雑权権构構查査标標栏欄样様桥橋條条检検槪概樂楽樣様樱桜橫横檢検櫻桜權権步歩歲歳歷歴歸帰殘残毆殴每毎气気氣気汉漢汤湯洼窪测測济済浓濃涂塗涩渋淨浄淺浅渍漬溫温溼湿满満滥濫滨浜滿満澀渋澁渋濕湿濟済濱浜灭滅灾災烟煙烧焼热熱燒焼營営牀床狀状狱獄狹狭环環现現瓣弁甁瓶產産电電畫画當当疗療癡痴發発盐塩盜盗眞真硏研确確禀稟禦御禮礼离離种種积積稅税竝並笺箋简簡类類紧緊絕絶經経綠緑緖緒緣縁縣県總総繩縄繼継續続红紅约約级級纳納纷紛纸紙线線练練组組细細终終绊絆绍紹经経结結给給络絡绝絶绞絞继継绪緒续続绳縄绵綿绿緑缐線缔締缘縁缲繰罐缶职職联連聯連聲声肠腸肤膚肿腫胜勝脫脱腳脚臟臓臺台與与舉挙舊旧舍舎范範药薬菸煙营営萬万藏蔵藥薬虑慮處処號号蟲虫补補袭襲裝装覺覚覽覧见見规規览覧觉覚觸触說説證証譯訳讀読變変计計订訂认認讨討讬託议議记記许許论論设設访訪证証识識诊診译訳试試诘詰诚誠话話诞誕详詳语語诱誘说説请請读読课課谁誰调調谈談谢謝豫予貓猫賣売賴頼负負财財质質贩販贮貯贴貼贵貴贷貸费費贺賀赁賃资資赏賞赖頼輕軽轉転车車轩軒转転轮輪轻軽载載较較辈輩输輸辨弁辩弁辭辞辯弁达達过過运運进進远遠违違连連迟遅迹跡适適选選遗遺遲遅邊辺邮郵邻隣鄰隣酱醤醉酔醫医醬醤采採里裏鉴鑑銳鋭鋪舗錄録鐵鉄针針钓釣钵鉢铁鉄铃鈴银銀铺舗锅鍋锐鋭锭錠键鍵镜鏡长長關関门門闭閉问問间間闻聞队隊阴陰阶階际際险険隐隠險険隱隠难難雜雑雞鶏靜静韩韓顏顔顶頂顷頃项項顺順须須顽頑顿頓预預领領题題颜顔额額风風飜翻飞飛餘余饭飯饮飲饲飼饺餃馀余馆館騷騒驅駆驗験驛駅马馬驱駆驻駐驿駅验験骚騒體体髮髪鱼魚鲑鮭鷄鶏鸟鳥鸡鶏鸣鳴鹰鷹鹽塩麥麦麪麺麵麺黃黄黑黒點点齒歯齡齢齿歯龄齢`; for (let i = 0; i < s.length; i += 2) TO_JA.set(s[i], s[i + 1]); }
const jaOf = (q: string) => [...q].map((c) => TO_JA.get(c) ?? c).join('');

/** 拆开就不是那个意思的话：整个当一个字，搜「不好」不会带出几百句「不好意思」 */
const WHOLE = '不好意思 对不起 没关系 没问题 不客气 麻烦您 麻烦你 怎么样 差不多 不得了 不得不 来不及 大不了 了不起'.split(' ');
const TIE = new RegExp(WHOLE.join('|'), 'g'), tight = (s: string) => s.replace(TIE, (w) => String.fromCharCode(0xe000 + WHOLE.indexOf(w)));
const TIGHT = /[\ue000-\ue0ff]/, untie = (s: string) => s.replace(/[\ue000-\ue0ff]/g, (c) => WHOLE[c.charCodeAt(0) - 0xe000]);

/* ---------- 打的是什么 ---------- */
/** 查询里的一个词 */
export interface Term {
  /** 打的那个 */
  q: string;
  /** 念什么，放宽写法的（假名、罗马字、带汉字的日文才有） */
  ways: string[];
  /** 意思相近的说法 */
  near: string[];
  /** 换成日文写法的汉字 */
  ja: string;
  /** 罗马字变成的假名 */
  kana: string;
  /** 「周五」「下午」这种：对得上当然好，只对上它不算找到 */
  light: boolean;
}
/** whole：每一截原样的；words：再按词拆开的，「预约改时间」是「预约」「改时间」。lang：打的是日文（假名、罗马字）还是中文 */
export interface Query { /** 原样的 */ text: string; whole: string[]; words: Term[]; lang: 'ja' | 'zh' }

const KNOWN = new RegExp([...new Set([...SAME.flat(), ...WHOLE.map((_, i) => String.fromCharCode(0xe000 + i))])].filter((m) => m.length > 1 || TIGHT.test(m)).sort((a, b) => b.length - a.length).join('|'), 'g');
/** 有没有都一样的词：「我想退货」找的是「退货」 */
const EMPTY = new Set('我 我想 我要 我没 想 要 想要 的 了 吗 呢 在 去 跟 和 给 把 是 有 用 说 问 能 会 怎么 怎么说 怎么办 什么 什么时候 时候 一下 一个 这个 那个 请问 日语 日语怎么说 可以 没有 不要 不用 您 你 啊 吧 太 很 真 好 请 能不能 可不可以 行不行 好不好 是不是 有没有 会不会 要不要 我这边 这边 那边 有点 一点 有事 有点事 事 帮 帮我 帮忙 麻烦 因为 所以 但是 不过 然后 还是 就是 那 就 都 也 还 又 再 先 被 让 给我 跟您 跟你 他 她 我们 你们 自己'.split(' '));
/** 在问、在求人 */
const ASKING = /能不能|可不可以|能.*吗|可以.*吗|行不行|行吗|好吗|[?？]\s*$/;
/** 哪天、几点 */
const WHEN = /^((周|星期|礼拜)[一二三四五六日天末]|[今明后昨前]天|[上中下]午|早上|晚上|傍晚|[上这下]个?(周|星期|月)|几点|现在|最近|刚才|\d+(点|号|日|分)?|一会儿)$/;
function split(q: string): string[] {
  // 带假名的是日文，「108円」这种也是一个词，整句找
  if (q.length < 3 || /[\u3041-\u3096ー]/.test(q) || !/[\u4e00-\u9fff]/.test(q) || (/\d/.test(q) && q.length < 7)) return [q];
  const out: string[] = [];
  let end = 0;
  for (const m of [...q.matchAll(KNOWN), null]) {
    out.push(...wordsOf(q.slice(end, m?.index)));
    if (m) { out.push(m[0]); end = m.index + m[0].length; }
  }
  // 「太贵了」切成「太」「贵了」：后面的语气不算
  const real = out.map((w) => (w.length > 1 && !/^(为了|除了|目的|别的|有的)$/.test(w) ? w.replace(/[了的吗呢吧啊]$/, '') : w)).filter((w) => !EMPTY.has(w)), big = real.filter((w) => w.length > 1 || TIGHT.test(w));
  return big.length ? [...new Set(big)] : real.length ? real : [q];
}
const LATIN = /^[a-z'-]+$/;
export function terms(text: string): Query {
  // 中文的整句，按标点分开：不然「有点事，能不能」会连成一串
  const raw = (/[\u3041-\u30ff]/.test(text) ? text : text.replace(/[，。！？、；：]/g, ' ')).normalize('NFKC').split(/\s+/).filter((x) => plain(x)), roma = new Map(raw.map((x) => [plain(x), /[a-z]/i.test(x) && LATIN.test(x.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[.,!?]/g, '')) ? kanaOf(x) : '']));
  const whole = raw.map((x) => tight(plain(x))), all = [...new Set(whole.flatMap(split))];
  // 整句里的「不好意思」「麻烦您」是客气话，不是要找的。「denpa ga warukute」里的 ga、「で んぱ」：一个假名的到处都是，有别的词时不看
  const one = (q: string) => KANA.test(roma.get(q) || q) && (roma.get(q) || q).length < 2, some = all.filter((q) => !one(q) && !TIGHT.test(q) && !EMPTY.has(q)), use = some.length ? some : all;
  return {
    text, whole, lang: /[\u3041-\u3096ー]/.test(whole.join('')) || [...roma.values()].some(Boolean) ? 'ja' : 'zh',
    words: use.map((q) => {
      const kana = roma.get(q) ?? '';
      return { q, kana, ways: looseWays(kana || q).filter((x) => x.length > 1), ja: jaOf(q), light: WHEN.test(q), near: [...new Set(SAME.filter((g) => g.some((m) => m === q || (q.length > 1 && m.includes(q)) || (m.length > 1 && q.includes(m)))).flat()), ...(ALSO[q] ?? [])].filter((m) => m !== q) };
    }),
  };
}
/** 按顺序含有每个字：「便利店结账」能找到「便利店和超市结账」 */
const inOrder = (s: string, q: string) => { let i = 0; for (const c of s) if (c === q[i]) i++; return q.length > 2 && i === q.length; };

/* ---------- 事 ---------- */
export interface UnitHit { head: UnitHead; score: number; /** 打的原样就在名字里 */ named: boolean; /** 只有对话标题对得上时，是哪一段 */ clip?: ClipHead }
const heads = UNIT_ORDER.map((id) => {
  const head = UNITS[id];
  return { head, name: plain(head.name), can: plain(head.canDo), scene: plain(sceneOf(id)?.name ?? ''), clips: head.clips.map((c) => ({ c, t: plain(c.title) })) };
});
/** 名字和说明里对上的词越多越前；一样多的，名字比说明前，原词比意思相近的前。对上不到一半的不列。signs：门口的招牌，「居酒屋」 */
export function findUnits({ whole, words }: Query, signs?: (scene: number) => string): UnitHit[] {
  // 生活里的词（「漏水」「续签」）直接对着哪几件事，比名字、说明里碰上的准
  const out: UnitHit[] = [], aka = akaOf(whole.join(''));
  for (const h of heads) {
    const place = h.scene + plain(signs?.(h.head.scene) ?? '');
    let score = 0, n = 0, own = false, clip: ClipHead | undefined;
    for (const t of words.filter((w) => !w.light || words.length < 2)) {
      const near = (x: string) => t.near.some((m) => x.includes(m));
      const title = h.clips.find((x) => x.t.includes(t.q));
      let s = h.name.includes(t.q) ? 10 : inOrder(h.name, t.q) ? 9.7 : near(h.name) ? 9.5 : h.can.includes(t.q) ? 9 : near(h.can) ? 8.5 : 0;
      if (s) own = true;
      else {
        s = place.includes(t.q) ? 4 : near(place) ? 3.2 : 0;
        const hit = title ?? (s ? undefined : h.clips.find((x) => near(x.t)));
        if (hit) { s ||= title ? 3 : 1; clip ??= hit.c; }
      }
      if (s) { score += s; n++; }
    }
    // 拆出来全是单个字的（「坐错车」），要都对上才算
    const k = aka.indexOf(h.head.id), few = !n || n * 2 < words.length || (n < words.length && words.every((t) => t.q.length < 2));
    if (few && k < 0) continue;
    // 打的话原样就在名字里
    const named = whole.some((q) => h.name.includes(q) || inOrder(h.name, q));
    if (words.length > 1 && named) score += 5;
    if (k >= 0) { score += 40 - k * 3; own = true; }
    out.push({ head: h.head, score, named, clip: own ? undefined : clip });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** 列表里写的是短名，记得哪个名字都找得到 */
const titles = [...UNIT_ORDER.flatMap((id): ClipHead[] => UNITS[id].clips), ...LONGS].map((c) => ({ c, t: `${plain(c.title)} ${plain(c.s ?? '')}` }));
/** 名字对得上的对话，长的短的都找。原词比意思相近的前；对上不到一半的不列 */
export function findClips({ words: all, whole }: Query): ClipHead[] {
  const main = all.filter((w) => !w.light), words = main.length ? main : all, aka = akaOf(whole.join(''));
  return titles.map(({ c, t }) => {
    const s = words.map((w): number => (t.includes(w.q) ? 10 : w.near.some((m) => m.length > 1 && t.includes(m)) ? 3 : 0)), n = s.filter(Boolean).length, home = 'units' in c ? (c as LongHead).units : [unitOf(c.id)], k = aka.findIndex((u) => home.includes(u));
    const hit = n && n * 2 >= words.length && (n === words.length || words.some((w) => w.q.length > 1));
    // 名字里没有这个词，可正是这件事的，也算：「快递没收到」→「看到不在联络单，打给司机」。比全对上的靠后，比只对上一半的靠前
    return { c, score: hit ? (s.reduce((x, y) => x + y, 0) * n) / words.length + ([6, 3, 2][k] ?? 0) : k === 0 ? 8.5 : 0 };
  }).filter((x) => x.score).sort((x, y) => y.score - x.score).map((x) => x.c);
}

/* ---------- 句子 ---------- */
export type Kind = 'clip' | 'ask' | 'say' | 'bank';
/** 这一句是哪里的，点了去哪。搜到的句子、收藏的句子（from.clip、from.line）都用它 */
export function placeOf([id, i]: readonly [string, number, ...unknown[]]): { kind: Kind; to: string } {
  const unit = unitOf(id), part = id.slice(unit.length + 1);
  // 题库的编号是三位数，对话是两位
  if (/^\d{3}$/.test(part)) return { kind: 'bank', to: `/unit/${unit}/bank?at=${part}` };
  if (/^Q\d/.test(part)) return { kind: 'ask', to: `/ask/${id.split('/')[0]}` };
  if (part.startsWith('say')) return { kind: 'say', to: `/say/${unit}` };
  return { kind: 'clip', to: `/play/${id}/${i}` };
}
/** 「没听过的，试 5 句」用的题：搜得到就等于先给看了 */
const secret = ([id]: SearchRow) => /-T\d/.test(id);

/** 几千句接成一长串，一次找完：第 i 句从 off[i] 开始 */
interface Long { s: string; off: Int32Array }
export interface Index {
  /** 一样的话只算一句，记着它在哪几处 */
  rows: SearchRow[][];
  ja: Long; said: Long; zh: Long;
  /** said 里每个字的号，算「听着像」用 */
  codes: Uint8Array;
  /** 汉字怎么念，用得最多的那种念法 */
  reads: Map<string, string>;
  /** 「1.1-01/2」是第几句 */
  at: Map<string, number>;
  /** 一句的词边界，用到了才算 */
  jaOf(i: number): Heard; saidOf(i: number): Heard;
}
const marked = (r: SearchRow) => (r[4].includes('{') ? r[4] : null);
const jaHeard = (r: SearchRow) => { const m = marked(r); return heard(m ? plainOf(m) : r[2]); };
/** 没有汉字的句子，读音那一栏没标换行，用原来的字（片假名、平假名分得开） */
const saidHeard = (r: SearchRow) => loosen(spoken(marked(r) ?? r[2]));
/** 一点一点地建，每做一会儿歇一下，不卡住打字 */
export function* build(all: SearchRow[]): Generator<void, Index> {
  const rows: SearchRow[][] = [], seen = new Map<string, number>(), ja: string[] = [], said: string[] = [], zh: string[] = [], at = new Map<string, number>(), many = new Map<string, Map<string, number>>();
  let n = 0;
  for (const r of all) {
    if (!UNITS[unitOf(r[0])]) continue;
    const m = marked(r), parts = m ? rubyParts(m) : [r[2]], j = heard(m ? parts.map((x) => (typeof x === 'string' ? x : x[0])).join('') : r[2]).s, key = j.replace(/ー/g, ''), z = tight(plain(r[3])), had = seen.get(key);
    if (had === undefined) {
      seen.set(key, rows.length); at.set(`${r[0]}/${r[1]}`, rows.length); rows.push([r]); ja.push(j); said.push(loosen(spoken(parts)).s); zh.push(z);
      for (const x of parts) if (typeof x !== 'string') { let o = many.get(x[0]); if (!o) many.set(x[0], (o = new Map())); o.set(x[1], (o.get(x[1]) ?? 0) + 1); }
    } else {
      at.set(`${r[0]}/${r[1]}`, had); rows[had].push(r);
      // 同一句日文，不同的地方译得不一样，都找得到
      if (!zh[had].includes(z)) zh[had] += '|' + z;
    }
    if (++n % 40 === 0) yield;
  }
  const long = (xs: string[]): Long => { const off = new Int32Array(xs.length + 1); let p = 0; xs.forEach((x, i) => { off[i] = p; p += x.length + 1; }); off[xs.length] = p; return { s: xs.join('\n') + '\n', off }; };
  const s = long(said);
  yield;
  const lazy = (f: (r: SearchRow) => Heard) => { const m = new Map<number, Heard>(); return (i: number) => { let x = m.get(i); if (!x) m.set(i, (x = f(rows[i][0]))); return x; }; };
  return {
    rows, ja: long(ja), said: s, zh: long(zh), codes: codes(s.s), at, jaOf: lazy(jaHeard), saidOf: lazy(saidHeard),
    reads: new Map([...many].map(([k, o]) => [plain(k), plain([...o].sort((a, b) => b[1] - a[1])[0][0])])),
  };
}
export function indexOf(rows: SearchRow[]): Index { const g = build(rows); for (;;) { const x = g.next(); if (x.done) return x.value; } }

let index: Promise<Index> | null = null;
/** 一次做 10 毫秒，中间让打字、画面先走。不用 setTimeout：连着叫会被浏览器拖慢 */
const slices = (g: Generator<void, Index>) => new Promise<Index>((ok, no) => {
  const { port1, port2 } = new MessageChannel(), end = (f: () => void) => { port1.close(); f(); };
  port1.onmessage = () => { try { for (const till = performance.now() + 10; performance.now() < till;) { const x = g.next(); if (x.done) { end(() => ok(x.value)); return; } } port2.postMessage(0); } catch (e) { end(() => no(e)); } };
  port2.postMessage(0);
});
/** 打开搜索时就开始读，打字的时候已经好了 */
export function getIndex(): Promise<Index> {
  if (!index) {
    const p = getSearchRows().then((r) => slices(build(r.filter((x) => !secret(x)))));
    p.catch(() => { index = null; });
    index = p;
  }
  return index;
}
/** 只打了一个假名、一个字母时，几乎每句都有，先不找 */
export const tooShort = ({ words }: Query) => words.some((t) => /^[\u3041-\u3096ーa-z]$/.test(t.q) || (/^(..?|shi|chi|tsu)$/.test(t.q) && /^[\u3041-\u3096]$/.test(t.kana)));

/** 含有 q 的是哪几句 */
function rowsWith({ s, off }: Long, q: string): number[] {
  const out: number[] = [];
  for (let i = s.indexOf(q), r = 0; i >= 0; i = s.indexOf(q, off[r + 1])) {
    // 从上一处往后找是第几句：跳着找，不一句一句数
    let step = 1; while (r + step < off.length && off[r + step] <= i) { r += step; step *= 2; }
    while (step >= 1) { if (r + step < off.length && off[r + step] <= i) r += step; else step = step > 1 ? step >> 1 : 0; }
    out.push(r);
  }
  return out;
}

/** 找到的一句。rows：在哪几处；sure：打的字原样在里面（不是意思相近、写法放宽的） */
export interface Hit { rows: SearchRow[]; score: number; sure: boolean }

/** 词典、说法表、「在哪几句里」（content/index.json），整理成好找的样子 */
export interface Dict {
  words: { id: string; /** 原样的 */ p: string; read: string; senses: string[]; stem: string; w: Word; ja: string }[];
  says: { id: string; ways: string[]; g: Say }[];
  refs: Record<string, string[]>;
  /** 读音 → 哪几个词 */
  byRead: Map<string, string[]>;
}
/** 「（手机）信号」→ 信号 */
const senses = (zh: string) => zh.replace(/[（(][^）)]*[）)]/g, '').split(/[；;，,、／/]/).map((x) => plain(x)).filter(Boolean);
/** 去掉最后一个假名，「悪い」→「悪」：打的「悪くて」就对得上 */
const stemOf = (k: string) => (/[\u3041-\u3096]$/.test(k) && k.length > 1 ? k.slice(0, -1) : '');
export function dictOf(words: Record<string, Word>, says: Record<string, Say>, refs: Dict['refs']): Dict {
  const list = Object.entries(words).map(([ja, w]) => { const name = wordName(ja), p = plain(name), stem = stemOf(p); return { id: `w:${ja}`, ja: name, p, read: loose(plain(w.read)), senses: senses(w.zh), stem: /[\u4e00-\u9fff]/.test(stem) ? stem : '', w }; });
  const byRead = new Map<string, string[]>();
  for (const x of list) { const o = byRead.get(x.read); if (o) o.push(x.id); else byRead.set(x.read, [x.id]); }
  // 「〜といて」：去掉「〜」再比
  return { words: list, refs, byRead, says: Object.entries(says).map(([id, g]) => ({ id: `g:${id}`, g, ways: g.ja.split(/[／/]/).map((x) => loose(plain(x.replace(/〜/g, '')))).filter(Boolean) })) };
}

/** 每个词对上了哪些句子，对得有多好（满分 10）。weak：放宽以后只剩两个假名（「きって」成了「きて」），不太可靠 */
function hitsOf(ix: Index, t: Term, dict?: Dict): { of: Map<number, number>; weak: Set<number> } {
  const of = new Map<number, number>(), weak = new Set<number>(), put = (i: number, v: number) => { if (v > (of.get(i) ?? 0)) of.set(i, v); };
  // 一个汉字的（水、薬），自己是一个词才算准：「水道」不是水
  const alone = t.q.length > 1 || KANA.test(t.q) ? () => true : (i: number) => ix.rows[i][0][4].includes(`{${t.q}|`);
  const plainly = rowsWith(ix.ja, t.q);
  // 「です」这种上千句都有的，不一句一句核对词的边界
  for (const i of plainly) if (plainly.length > 1500 || has(ix.jaOf(i), t.q)) put(i, alone(i) ? 10 : 5);
  if (/[\u4e00-\u9fff\ue000-\ue0ff]/.test(t.q)) {
    const rows = rowsWith(ix.zh, t.q);
    for (const i of rows) put(i, t.q.length > 1 || TIGHT.test(t.q) || (rows.length < 600 && wordsOf(ix.rows[i][0][3]).includes(t.q)) ? 10 : 5);
    if (t.ja !== t.q) for (const i of rowsWith(ix.ja, t.ja)) if (has(ix.jaOf(i), t.ja)) put(i, 7);
  }
  const ways = KANA.test(t.kana || t.q) ? t.ways : /[\u3041-\u3096]/.test(t.q) ? looseWays(readOf(t.q, ix.reads)).filter((x) => x.length > 1) : [];
  for (const w of ways) for (const [k, i] of rowsWith(ix.said, w).entries()) {
    if (of.has(i) || (k < 1500 && !has(ix.saidOf(i), w))) continue;
    put(i, 8);
    if (w.length < 3 && !has(spoken(marked(ix.rows[i][0]) ?? ix.rows[i][0][2]), t.kana || t.q)) weak.add(i);
  }
  // 打的是一个词的原形：「悪い」，「悪くて」也算
  if (dict) for (const k of new Set([`w:${t.q}`, `w:${t.ja}`, ...t.ways.flatMap((w) => (w.length > 2 ? dict.byRead.get(w) ?? [] : []))])) for (const r of dict.refs[k] ?? []) { const i = ix.at.get(r); if (i !== undefined) put(i, 8); }
  for (const m of t.near) for (const i of new Set([...rowsWith(ix.ja, m), ...rowsWith(ix.zh, m)])) put(i, 3 + Math.min(3, m.length));
  return { of, weak };
}
/** 带汉字的日文念什么：「電波わるくて」→「でんぱわるくて」。有一个字不会念就算了 */
export function readOf(q: string, reads: Index['reads']): string {
  let out = '';
  for (let i = 0; i < q.length;) {
    if (KANA.test(q[i])) { out += q[i++]; continue; }
    let n = Math.min(8, q.length - i); while (n && !reads.has(q.slice(i, i + n))) n--;
    if (!n) return '';
    out += reads.get(q.slice(i, i + n)); i += n;
  }
  return out;
}

/** 打的是一整句中文（超过 8 个字）：是想问日语怎么说，不是在找一个词 */
const isSentence = ({ whole, lang }: Query) => lang === 'zh' && whole.join('').length > 8;
/** 是想开口说这句话，不是在找一个词：一整句，或者「能不能……」「我想……」这样的 */
export const toSay = (q: Query) => isSentence(q) || (q.lang === 'zh' && q.whole.join('').length > 4 && (ASKING.test(q.text) || /^(我|能|可以|麻烦|请|帮|不要|想)/.test(q.text)));
/** 列对上最多的那些。全对上的太少时，再补上对上了最要紧那个词的（「信号」比「不好」要紧：有它的句子少） */
const FEW = 5;
export function findLines(ix: Index, query: Query, units: UnitHit[] = [], dict?: Dict): Hit[] {
  const { whole } = query, main = query.words.filter((t) => !t.light), words = main.length ? main : query.words, light = main.length ? query.words.filter((t) => t.light) : [];
  if (!words.length || tooShort(query)) return [];
  const sentence = isSentence(query);
  const aka = akaOf(whole.join('')), near = new Map(units.map((u, i) => [u.head.id, aka.includes(u.head.id) ? 4 - aka.indexOf(u.head.id) : i < 3 ? 1.5 - i * 0.25 : 0.5])), n = ix.rows.length;
  const rate = (t: Term) => {
    const h = hitsOf(ix, t, dict);
    // 整句是在说一件事，换个说法（改到／変更）一样算数
    if (sentence) for (const [i, v] of h.of) if (v < 7) h.of.set(i, v + 3.5);
    return { ...h, w: Math.log(1 + n / (1 + h.of.size)) * (t.light ? 0.35 : 1) };
  }, each = words.map(rate), when = light.map(rate), max = [...each, ...when].reduce((s, x) => s + x.w, 0) || 1;
  const all = new Set(each.flatMap((x) => [...x.of.keys()])), top = each.reduce((a, b) => (b.of.size && (!a.of.size || b.w > a.w) ? b : a));
  // 打的是在问、在求人，问句先来
  const asking = query.lang === 'zh' && ASKING.test(query.text), asks = (i: number) => asking && /[？?]\s*$/.test(ix.rows[i][0][3]);
  const hits: { i: number; n: number; score: number; weak: boolean; low: number }[] = [];
  let best = 0, sure = false;
  for (const i of all) {
    let score = 0, k = 0, weak = false, low = 10;
    for (const x of each) { const v = x.of.get(i); if (v === undefined) continue; k++; score += (x.w * v) / max; low = Math.min(low, v); weak ||= x.weak.has(i); }
    // 「周五」「下午」对上了更好，没对上不算缺
    for (const x of when) score += (x.w * (x.of.get(i) ?? 0)) / max;
    sure ||= !weak; best = Math.max(best, k);
    hits.push({ i, n: k, score: asks(i) ? score * 1.2 : score, weak, low });
  }
  if (sentence) {
    // 整句中文：一句全对上的多半没有。对上的词越要紧越前，差得远的不要
    // 想说的话，先给「你要怎么说」、怎么答里现成的
    for (const h of hits) if (ix.rows[h.i].some((r) => /(-say|\/r)$/.test(r[0]))) h.score *= 1.15;
    const most = Math.max(0, ...hits.map((h) => h.score));
    return hits.filter((h) => h.score >= most * 0.5).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 20).map((h) => ({ rows: ix.rows[h.i], score: h.score, sure: h.score >= most * 0.7 }));
  }
  // 连一半都对不上，就是没有
  if (best * 2 < words.length || (best < words.length && words.every((t) => t.q.length < 2))) return [];
  // 没有一句全对上的：只要有最要紧那个词的
  const full = hits.filter((h) => h.n === best && !(sure && h.weak) && (best === words.length || top.of.has(h.i))), more = full.length < FEW && words.length > 1 ? hits.filter((h) => h.n < best && h.n * 2 >= words.length && top.of.has(h.i) && !h.weak) : [];
  const len = words.reduce((k, t) => k + (t.kana || t.q).length, 0), field = query.lang === 'ja' ? ix.said : ix.zh, all1 = (i: number) => words.length > 1 && whole.every((q) => ix.zh.s.slice(ix.zh.off[i], ix.zh.off[i + 1]).includes(q) || has(ix.jaOf(i), q));
  const out = [...full, ...more].map((h) => {
    const rows = ix.rows[h.i], home = Math.max(...rows.map((r) => near.get(unitOf(r[0])) ?? 0)), size = field.off[h.i + 1] - field.off[h.i] - 1;
    // 整句差不多就是打的这几个字的在前；一样的，相关的事在前
    return { rows, sure: h.n === best && h.low >= 7, score: h.score + (h.n === best ? 10 : 0) + (all1(h.i) ? 4 : 0) + home + Math.min(1, len / Math.max(1, size)) * 2 };
  });
  return out.sort((a, b) => b.score - a.score);
}

/* ---------- 差一点也找得到 ---------- */
/** 打的这些念起来是什么。中文、念不出来的是空的 */
export function soundOf({ words, whole, lang }: Query, ix: Index): string[] {
  const parts = whole.map((q) => { const t = words.find((x) => x.q === q), k = t?.kana || q; return KANA.test(k) ? k : readOf(k, ix.reads); });
  // 全是汉字的：有日文才有的字，或者两个字以上连着念得出来，才当日文念
  if (parts.some((x) => !x) || (lang === 'zh' && !whole.every((q) => q.length > 1 && [...Array(q.length - 1)].some((_, i) => ix.reads.has(q.slice(i, i + 2)))))) return [];
  return looseWays(parts.join('')).slice(0, 2);
}
const MANY = 8;
/** 差一点的：by 是 sound，按读音找的；是一截字的，里面有这几个字（只列三句，后面还能问文桑） */
export interface Near { hits: Hit[]; by: 'sound' | string }
/** 听着最像的几句，最像的在前。中文和念不出来的汉字，退一步找有其中一截的 */
export function findNear(ix: Index, query: Query, not: Hit[] = []): Near {
  const ways = query.lang === 'zh' && not.length ? [] : soundOf(query, ix), skip = new Set(not.map((h) => h.rows)), { off } = ix.said;
  const look = (q: string): { i: number; gap: number }[] => {
    const c = codes(q), most = allowed(c.length);
    if (!most) return [];
    // 从一个词的中间开始像的，多半是碰巧
    return scan(c, ix.codes, off, most).sort((a, b) => a.gap - b.gap).slice(0, 60)
      .map(({ i }) => { const x = spanOf(c, codes(ix.said.s.slice(off[i], off[i + 1] - 1))), { cut } = ix.saidOf(i); return { i, gap: x.gap + (cut[x.s] ? 0 : 2) }; }).filter((x) => x.gap <= most);
  };
  let found = ways.flatMap(look);
  // 记了一长串，前后两半不在同一句里：分开找
  if (!found.length && ways[0]?.length >= 10) { const w = ways[0], m = w.length >> 1; found = [...look(w.slice(0, m)), ...look(w.slice(m))]; }
  // 已经有原样的了，只补几乎一样的
  if (not.some((h) => h.sure)) found = found.filter((x) => x.gap <= (ways[0]?.length ?? 0) * 0.6);
  const size = (i: number) => off[i + 1] - off[i], best = Math.min(...found.map((x) => x.gap)), seen = new Set<number>();
  const hits = found.sort((a, b) => a.gap - b.gap || size(a.i) - size(b.i)).filter((x) => x.gap <= best + 6 && !skip.has(ix.rows[x.i]) && !seen.has(x.i) && seen.add(x.i)).slice(0, MANY).map((x) => ({ rows: ix.rows[x.i], score: -x.gap, sure: false }));
  if (hits.length || not.length) return { hits, by: 'sound' };
  const q = [...query.words].map((t) => t.q).filter((x) => !KANA.test(x) && wordsOf(x).some((w) => !EMPTY.has(w))).sort((a, b) => b.length - a.length), text = q.every((x) => x.length < 2) ? q.join('') : q[0] ?? '';
  for (let n = Math.min(text.length, 8); n >= 2; n--) for (let i = 0; i + n <= text.length; i++) {
    const part = text.slice(i, i + n), rows = /[\u4e00-\u9fff]{2}/.test(part) ? [...new Set([...rowsWith(ix.zh, part), ...rowsWith(ix.ja, part), ...rowsWith(ix.ja, jaOf(part))])] : [];
    if (rows.length) return { by: part, hits: rows.sort((a, b) => size(a) - size(b)).slice(0, 3).map((r) => ({ rows: ix.rows[r], score: 0, sure: false })) };
  }
  return { hits: [], by: 'sound' };
}

/* ---------- 听过的在前 ---------- */
/** 一段对话什么时候听过：没听过是 null，听过但没留下日子的是 0 */
export type HeardAt = (clip: string) => number | null;
/** 长对话是短的接起来的：听过它，里面那几段也算听过 */
const longsOf = new Map<string, string[]>();
for (const l of LONGS) for (const p of l.parts ?? []) longsOf.set(p, [...longsOf.get(p) ?? [], l.id]);
export const heardIn = (clips: Learn['clips']): HeardAt => (id) => {
  let at: number | null = null;
  for (const x of [id, ...longsOf.get(id) ?? []]) { const c = clips[x]; if (c?.heard) at = Math.max(at ?? 0, c.at); }
  return at;
};
/** 摆出来的一句：选听过的那一处，没有就选第一处 */
export interface Shown { row: SearchRow; at: number | null; more: number }
export function show(hits: Hit[], heardAt: HeardAt): Shown[] {
  const xs = hits.map((h) => {
    let row = h.rows[0], at: number | null = null;
    for (const r of h.rows) { const t = heardAt(r[0]); if (t !== null && (at === null || t > at)) { at = t; row = r; } }
    return { row, at, more: h.rows.length - 1, h };
  });
  // 打的字原样在里面的在前；里面听过的在前；再看对得有多好
  const rank = (x: (typeof xs)[number]) => (x.h.sure ? 2 : 0) + (x.at !== null ? 1 : 0);
  return xs.map((x, i) => ({ x, i })).sort((a, b) => rank(b.x) - rank(a.x) || a.i - b.i).map(({ x: { row, at, more } }) => ({ row, at, more }));
}

/* ---------- 是哪几个字 ---------- */
/** 句子里对上的那一截，按文节切：[前面, 对上的, 后面]。找得到才有 */
export function spotIn(r: SearchRow, { words }: Query, sound: string[] = []): [string, string, string] | null {
  const m = marked(r); if (!m) return null;
  const parts = m.split(BREAK);
  if (parts.length < 2) return null;
  // 文节的开头一定是词的边界，所以一块一块变出来的，接起来跟整句变的一样
  const said = parts.map((x) => loosen(spoken(x)).s), ja = parts.map((x) => heard(plainOf(x)).s);
  const cover = (xs: string[], s: number, e: number): [string, string, string] | null => {
    let p = 0, a = -1, b = -1; xs.forEach((x, i) => { if (p < e && p + x.length > s) { if (a < 0) a = i; b = i; } p += x.length; });
    return a < 0 || (a === 0 && b === parts.length - 1) ? null : [parts.slice(0, a).join(BREAK), parts.slice(a, b + 1).join(BREAK), parts.slice(b + 1).join(BREAK)];
  };
  for (const w of sound) { const c = codes(w), x = spanOf(c, codes(said.join(''))); if (x.gap <= allowed(c.length)) return cover(said, x.s, x.e); }
  if (sound.length) return null;
  for (const [xs, qs] of [[ja, words.flatMap((t) => [t.q, t.ja])], [said, words.flatMap((t) => t.ways)], [ja, words.flatMap((t) => t.near)]] as const) {
    const all = xs.join('');
    for (const q of qs) { const i = q ? all.indexOf(q) : -1; if (i >= 0) return cover(xs, i, i + q.length); }
  }
  return null;
}
/** 中文里对上的那几个字 */
export function spotZh(zh: string, { words }: Query): [string, string, string] | null {
  for (const q of words.flatMap((t) => [untie(t.q), ...t.near])) { const i = q.length > 1 || words.length === 1 ? zh.indexOf(q) : -1; if (i >= 0 && /[\u4e00-\u9fff]/.test(q)) return [zh.slice(0, i), q, zh.slice(i + q.length)]; }
  return null;
}

/* ---------- 对方会怎么说 ---------- */
/** 「问你要不要袋子」这一类。说的正好是打的这件事的在前，然后是搜到的那几句在问的事 */
export const findAsks = (asks: AskHead[], q: Query, hits: Hit[] = []): AskHead[] => rankAsks(asks, q, hits).map((x) => x.a);
function rankAsks(asks: AskHead[], { words: all }: Query, hits: Hit[]): { a: AskHead; /** 打的几个词，这一问的名字里都有 */ whole: boolean }[] {
  const main = all.filter((w) => !w.light), words = main.length ? main : all;
  const by = new Map<string, number>(), at = new Map<string, string[]>();
  for (const a of asks) for (const r of a.in) at.set(r, [...at.get(r) ?? [], a.id]);
  hits.slice(0, 12).forEach((h, i) => { if (h.sure) for (const id of new Set(h.rows.flatMap((r) => [...(/-Q\d+$/.test(r[0]) ? [r[0]] : []), ...at.get(`${r[0]}/${r[1]}`) ?? []]))) by.set(id, (by.get(id) ?? 0) + 1 / (i + 2)); });
  // 句子多的时候，光有一句提到的不算：打「便宜」，不是在找「要不要仿制药」
  const least = hits.length > 5 ? 0.6 : 0;
  return asks.map((a) => {
    const t = plain(a.intent), s = words.map((w): number => (t.includes(w.q) ? 10 : w.near.some((m) => m.length > 1 && t.includes(m)) ? 6 : 0)), n = s.filter(Boolean).length;
    const own = n && n * 2 >= words.length ? s.reduce((x, y) => x + y, 0) : 0, seen = by.get(a.id) ?? 0;
    return { a, whole: words.every((w) => t.includes(w.q)), score: own || seen > least ? own + seen : 0 };
  }).filter((x) => x.score).sort((x, y) => y.score - x.score).slice(0, 30);
}

/* ---------- 去哪儿：结果最上面的三行 ---------- */
export type Goto = { scene: number } | { unit: string } | { ask: AskHead };
const MOST = 3;
/**
 * 先是地方（便利店），再是名字就叫这个的事（结账），再是正好问这个的那一问（要不要袋子），再是生活里的词对着的事（漏水 → 报修）；
 * 都没有，才从找到的句子里看他们在问什么。想开口说一句话的，只留对着的事
 */
export function goesTo(query: Query, asks: AskHead[], units: UnitHit[], hits: Hit[], sign: (scene: number) => string): Goto[] {
  if (tooShort(query) || NONE.test(query.whole.join(''))) return [];
  const say = toSay(query), out: Goto[] = [], has = new Set<string>(), aka = akaOf(query.whole.join(''));
  const add = (id: string, x: Goto) => { if (out.length < MOST && !has.has(id)) { has.add(id); out.push(x); } };
  if (say) { for (const u of aka.slice(0, 2)) add(u, { unit: u }); return out; }
  const scenes = SCENES.filter((s) => query.whole.some((q) => sign(s.no).includes(q)));
  // 只有一件事的地方（邮局），直接给那件事
  for (const s of scenes) { const solo = soloIn(s.no); if (solo) add(solo, { unit: solo }); else add(`s${s.no}`, { scene: s.no }); }
  for (const u of units.filter((x) => x.named && !scenes.some((s) => s.no === x.head.scene)).slice(0, 2)) add(u.head.id, { unit: u.head.id });
  const named = out.length > 0, ranked = rankAsks(asks, query, named || aka.length ? [] : hits);
  const own = ranked.filter((x) => x.whole).slice(0, aka.length ? 1 : 2).map((x) => x.a);
  // 「过敏」问得最多的是餐馆，不是药妆店：那一问不在最该去的那件事里，就排在它后面
  if (aka.length && own[0]?.unit !== aka[0]) add(aka[0], { unit: aka[0] });
  for (const a of own) add(a.id, { ask: a });
  for (const u of aka) add(u, { unit: u });
  if (!aka.length) for (const { a } of ranked.slice(0, named ? 1 : MOST)) add(a.id, { ask: a });
  return out;
}

/* ---------- 词和说法 ---------- */
export interface Entry { key: string; kind: 'word' | 'say'; ja: string; read: string; zh: string; /** 在哪几句里见过，「1.1-01/2」 */ refs: string[] }
/** 打的正好是一个词、一个说法，或者它的变形、它的中文意思 */
export function findEntries(query: Query, dict: Dict, ix?: Index): Entry[] {
  const q = untie(query.whole.join('')), only = query.words.length === 1 ? untie(query.words[0].q) : q, k = query.words.map((t) => t.kana).join('') || q;
  if ((query.whole.length !== 1 && query.lang === 'zh') || (KANA.test(k) && k.length < 2)) return [];
  const ways = looseWays(k), ja = jaOf(q), hits: { e: Entry; s: number }[] = [], list = (id: string) => dict.refs[id] ?? [];
  // 「お箸」在词典里是「箸」
  const bare = ways.filter((w) => /^[おご]/.test(w) && w.length > 2).map((w) => w.slice(1));
  for (const { id, ja: w, p, read, senses: z, stem, w: x } of dict.words) {
    const sense = z.includes(q) ? z.indexOf(q) : z.indexOf(only);
    let s = p === q || p === only ? 10 : p === ja ? 9 : ways.includes(read) ? 8.5 : sense >= 0 ? 8 - sense * 0.5 : bare.includes(read) ? 7 : 0;
    // 变形：同一个开头，剩下的全是假名
    if (!s && stem && q.length > stem.length && q.length - stem.length < 6 && q.startsWith(stem) && KANA.test(q.slice(stem.length))) s = 5 + stem.length * 0.2;
    if (s) hits.push({ s: s + Math.min(0.4, list(id).length / 100), e: { key: id, kind: 'word', ja: w, read: x.read, zh: x.zh, refs: list(id) } });
  }
  for (const { id, g, ways: p } of dict.says) {
    const s = p.some((x) => ways.includes(x)) ? 9 : p.some((x) => x.length >= 3 && ways.some((y) => y.endsWith(x) && y.length - x.length < 4)) ? 6 : 0;
    if (s) hits.push({ s, e: { key: id, kind: 'say', ja: g.ja, read: '', zh: g.zh, refs: list(id) } });
  }
  const top = Math.max(0, ...hits.map((h) => h.s));
  return hits.filter((h) => h.s >= Math.max(top - 2.5, 5)).sort((a, b) => b.s - a.s).slice(0, 3).map(({ e }) => {
    if (e.refs.length || !ix) return e;
    // 只在一处出现过的词，反查表里没有：自己找一句
    const p = plain(e.ja), refs = rowsWith(ix.ja, stemOf(p) || p).slice(0, 30).flatMap((i) => ix.rows[i]).filter((r) => placeOf(r).kind === 'clip').slice(0, 6).map((r) => `${r[0]}/${r[1]}`);
    return { ...e, refs };
  });
}
