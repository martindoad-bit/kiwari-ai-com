/** 目录里的搜索：小场景 + 对话（按标题）+ 句子（对话里的、常用句、题里的）。测试在 ca-search.test.ts */
import { getSearchRows, LONGS, sceneOf, UNIT_ORDER, UNITS, unitOf, type SearchRow } from '../content';
import type { ClipHead, UnitHead } from '../types';
import { plainOf, rubyParts } from '../ui/text';
import { wordsOf } from '../ui/zh';

/** 统一全半角和大小写，片假名转平假名，去掉空格和标点 */
export const plain = (s: string) => s.normalize('NFKC').toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[\s\p{P}\p{S}\u200b]+/gu, '');

/* ---------- 日文怎么比 ---------- */
/** 一句日文：去掉标点的 s，和每个字前面是不是词的边界（文节之间、标点、平假名和片假名之间）。cut 比 s 多一位，是句尾 */
export interface Heard { s: string; cut: boolean[] }
const kata = (c: string) => /[\u30a1-\u30fa]/.test(c), digit = (c = '') => /\d/.test(c);
const folded = new Map<string, string>();
const fold = (c: string) => folded.get(c) ?? folded.set(c, plain(c)).get(c)!;
export function heard(text: string): Heard {
  let s = '', edge = true, was: boolean | null = null;
  const cut: boolean[] = [];
  for (const c of text.normalize('NFKC')) {
    const x = fold(c);
    if (!x) { edge = true; was = null; continue; }
    const now: boolean = c === 'ー' && was !== null ? was : kata(c);
    if (was !== null && was !== now) edge = true;
    // 「1,000」「10:30」中间的标点不算
    if (digit(x) && digit(s.at(-1))) edge = false;
    for (const y of x) { s += y; cut.push(edge); edge = false; }
    was = now;
  }
  return { s, cut: [...cut, true] };
}
/** 句子里有没有 q。不能从一个词的中间跨到下一个词：「アポ」不是「じゃあ、ポテト」。两头正好是词的头尾，或者打了 5 个字以上，才可以跨 */
export function has({ s, cut }: Heard, q: string): boolean {
  if (!q) return false;
  for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + 1)) {
    const end = i + q.length;
    if (q.length >= 5 || (cut[i] && cut[end]) || !cut.slice(i + 1, end).includes(true)) return true;
  }
  return false;
}
const O = 'おこそとのほもよろごぞどぼぽょ', U = 'うくすつぬふむゆるぐずづぶぷゅ', E = 'えけせてねへめれげぜでべぺ', SAMEKANA: Record<string, string> = { ぢ: 'じ', づ: 'ず', を: 'お' };
/**
 * 写法宽一点：长音（ー、「おう」的う、「えい」的い、「おお」）和促音都不看，「だいじょぶ」也能找到「だいじょうぶ」；ぢ づ を 当成 じ ず お。
 * 两边用同一种办法变过再比。
 */
export function loosen({ s, cut }: Heard): Heard {
  let out = '', edge = false;
  const at: boolean[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i], b = cut[i] ? '' : s[i - 1] ?? '';
    edge ||= cut[i];
    if (c === 'ー' || c === 'っ' || (b && ((c === 'う' && (O + U).includes(b)) || (c === 'お' && O.includes(b)) || (c === 'い' && E.includes(b))))) continue;
    out += SAMEKANA[c] ?? c; at.push(edge); edge = false;
  }
  return { s: out, cut: [...at, true] };
}
const loose = (q: string) => (/^[\u3041-\u3096ー]+$/.test(q) ? loosen({ s: q, cut: [] }).s : '');

/** 生活里的说法：打其中一个，同一行别的也找 */
const SAME = `
结账 付钱 付款 买单 收银 会計 お支払い レジで
找零 找钱 零钱 お釣り 小銭
刷卡 信用卡 クレジット カード払い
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
肚子疼 拉肚子 腹痛 下痢 お腹が
牙疼 看牙 牙医 歯医者 虫歯
吃药 买药 取药 药店 处方 処方 薬局 薬を
医保 保险证 マイナ保険証 保険証 資格確認書
快递 包裹 送货 宅配 荷物 配達
垃圾 扔垃圾 倒垃圾 ごみ 粗大ごみ
坏了 修理 报修 故障 壊れ 修理
漏水 水漏れ
水电 电费 煤气 燃气 ガス 水道 電気
宽带 上网 网络 インターネット 回線
手机 电话卡 流量 スマホ 携帯
搬家 迁入 迁出 引っ越し 転入 転出
押金 礼金 敷金 保証会社
房租 租金 家賃
房东 大家さん
密码 暗証番号 パスワード
退租 解約 退去
签证 在留卡 入管 在留カード 在留期間
银行 开户 口座
地铁 电车 换乘 電車 乗り換え
晚点 延误 停运 遅延 遅れて 運転見合わせ
迷路 问路 怎么走 どう行けば 道に迷
迟到 晚到 遅刻 遅れ
请假 休假 有給 お休み 休ませ
辞职 离职 不干了 辞め 退職
打工 兼职 面试 アルバイト バイト 面接
加班 残業
预约 订位 改约 予約
改时间 换时间 改期 改约 変更
取消 不去了 キャンセル
没听清 听不懂 再说一遍 もう一度 聞き取れ ゆっくり
报警 警察 110番 交番
救护车 急救 119 救急車
丢东西 丢了 钱包 忘れ物 落とし物 財布
理发 剪头发 美容院 カット 前髪
道歉 对不起 申し訳 お詫び
`.trim().split('\n').map((l) => [...new Set(l.split(' ').map(plain))]);

/** 只往一边找：打「数字」是想练价格、日期这些，打「价格」却不是想找电话号码 */
const ALSO: Record<string, string[]> = { 数字: ['价格', '数量和', '时间和日期', '电话号码'] };

/* ---------- 打的是什么 ---------- */
/** 查询里的一个词：打的那个，放宽写法的（只有假名才有），和意思相近的说法 */
export interface Term { q: string; loose: string; near: string[] }
/** whole：每一截原样的；words：再按词拆开的，「预约改时间」是「预约」「改时间」 */
export interface Query { whole: string[]; words: Term[] }

const KNOWN = new RegExp([...new Set(SAME.flat())].filter((m) => m.length > 1).sort((a, b) => b.length - a.length).join('|'), 'g');
/** 有没有都一样的词：「我想退货」找的是「退货」 */
const EMPTY = new Set('我 我想 我要 想 要 想要 的 了 吗 呢 在 去 跟 和 给 把 是 有 用 说 问 能 会 怎么 怎么说 怎么办 什么 什么时候 时候 一下 一个 这个 那个 请问 日语 可以 没有 不要 不用'.split(' '));
function split(q: string): string[] {
  // 带假名的是日文，「108円」这种也是一个词，整句找
  if (q.length < 3 || /[\u3041-\u3096ー]/.test(q) || (/\d/.test(q) && q.length < 7)) return [q];
  const out: string[] = [];
  let end = 0;
  for (const m of [...q.matchAll(KNOWN), null]) {
    out.push(...wordsOf(q.slice(end, m?.index)));
    if (m) { out.push(m[0]); end = m.index + m[0].length; }
  }
  const real = out.filter((w) => !EMPTY.has(w)), big = real.filter((w) => w.length > 1);
  return big.length ? [...new Set(big)] : real.length ? real : [q];
}
export function terms(text: string): Query {
  const whole = text.normalize('NFKC').split(/\s+/).map(plain).filter(Boolean);
  return { whole, words: [...new Set(whole.flatMap(split))].map((q) => {
    const l = loose(q);
    return { q, loose: l.length > 1 ? l : '', near: [...new Set(SAME.filter((g) => g.some((m) => m === q || (q.length > 1 && m.includes(q)) || (m.length > 1 && q.includes(m)))).flat()), ...(ALSO[q] ?? [])].filter((m) => m !== q) };
  }) };
}
/** 按顺序含有每个字：「便利店结账」能找到「便利店和超市结账」 */
const inOrder = (s: string, q: string) => { let i = 0; for (const c of s) if (c === q[i]) i++; return q.length > 2 && i === q.length; };

/* ---------- 小场景 ---------- */
export interface UnitHit { head: UnitHead; score: number; /** 只有对话标题对得上时，是哪一段 */ clip?: ClipHead }
const heads = UNIT_ORDER.map((id) => {
  const head = UNITS[id];
  return { head, name: plain(head.name), can: plain(head.canDo), scene: plain(sceneOf(id)?.name ?? ''), clips: head.clips.map((c) => ({ c, t: plain(c.title) })) };
});
/** 名字和说明里对上的词越多越前；一样多的，名字比说明前，原词比意思相近的前。对上不到一半的不列 */
export function findUnits({ whole, words }: Query): UnitHit[] {
  const out: UnitHit[] = [];
  for (const h of heads) {
    let score = 0, n = 0, own = false, clip: ClipHead | undefined;
    for (const t of words) {
      const near = (x: string) => t.near.some((m) => x.includes(m));
      const title = h.clips.find((x) => x.t.includes(t.q));
      let s = h.name.includes(t.q) ? 10 : inOrder(h.name, t.q) ? 9.7 : near(h.name) ? 9.5 : h.can.includes(t.q) ? 9 : near(h.can) ? 8.5 : 0;
      if (s) own = true;
      else {
        s = h.scene.includes(t.q) ? 4 : near(h.scene) ? 3.2 : 0;
        const hit = title ?? (s ? undefined : h.clips.find((x) => near(x.t)));
        if (hit) { s ||= title ? 3 : 1; clip ??= hit.c; }
      }
      if (s) { score += s; n++; }
    }
    // 拆出来全是单个字的（「坐错车」），要都对上才算
    if (!n || n * 2 < words.length || (n < words.length && words.every((t) => t.q.length < 2))) continue;
    // 打的话原样就在名字里
    if (words.length > 1 && whole.some((q) => h.name.includes(q) || inOrder(h.name, q))) score += 5;
    out.push({ head: h.head, score, clip: own ? undefined : clip });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** 标题对得上的对话，长的短的都找。原词比意思相近的前；对上不到一半的不列 */
const titles = [...UNIT_ORDER.flatMap((id): ClipHead[] => UNITS[id].clips), ...LONGS].map((c) => ({ c, t: plain(c.title) }));
export function findClips({ words }: Query): ClipHead[] {
  return titles.map(({ c, t }) => { const s = words.map((w): number => (t.includes(w.q) ? 10 : w.near.some((m) => m.length > 1 && t.includes(m)) ? 3 : 0)); return { c, n: s.filter(Boolean).length, score: s.reduce((x, y) => x + y, 0) }; })
    .filter((x) => x.n && x.n * 2 >= words.length && (x.n === words.length || words.some((w) => w.q.length > 1))).sort((x, y) => y.score - x.score).map((x) => x.c);
}

/* ---------- 句子 ---------- */
export type Kind = 'clip' | 'phrase' | 'test' | 'bank';
/** 这一句是哪里的，点了去哪。搜到的句子、学习本里记的句子（from.clip、from.line）都用它。at：常用句页里的第几句 */
export function placeOf([id, i]: readonly [string, number, ...unknown[]]): { kind: Kind; to: string } {
  const unit = unitOf(id), part = id.slice(unit.length + 1);
  if (/^T\d/.test(part)) return { kind: 'test', to: `/unit/${unit}/test?at=${part}` };
  // 题库的编号是三位数，对话是两位
  if (/^\d{3}$/.test(part)) return { kind: 'bank', to: `/unit/${unit}/bank` };
  if (/^(Q\d|say)/.test(part)) return { kind: 'phrase', to: `/unit/${unit}/phrases?at=${encodeURIComponent(`${id}/${i}`)}` };
  return { kind: 'clip', to: `/play/${id}/${i}` };
}

interface Indexed { row: SearchRow; zh: string; /** 照原样写的、按读音的，和放宽写法的 */ ja: Heard; read: Heard; loose: Heard; unit: string; less: number }
export type Index = Indexed[];
export function indexOf(rows: SearchRow[]): Index {
  const use = new Map(UNIT_ORDER.flatMap((id) => UNITS[id].clips.map((c) => [c.id, c.use] as const)));
  return rows.filter((r) => UNITS[unitOf(r[0])]).map((row) => {
    const [id, , text, zh, marked] = row, ruby = marked.includes('{');
    const ja = heard(ruby ? plainOf(marked) : text);
    const read = ruby ? heard(rubyParts(marked).map((x) => (typeof x === 'string' ? x : x[1])).join('')) : ja;
    return { row, zh: plain(zh), ja, read, loose: loosen(read), unit: unitOf(id), less: placeOf(row).kind !== 'clip' ? 0.3 : use.get(id) !== 'main' ? 0.5 : 0 };
  });
}
let index: Promise<Index> | null = null;
/** 句子第一次搜的时候才读 */
export function getIndex(): Promise<Index> {
  if (!index) {
    const p = getSearchRows().then(indexOf);
    p.catch(() => { index = null; });
    index = p;
  }
  return index;
}
/** 只打了一个假名时，几乎每句都有，先不找 */
export const tooShort = ({ words }: Query) => words.some((t) => /^[\u3041-\u3096ー]$/.test(t.q));
export function findLines(index: Index, query: Query, units: UnitHit[]): SearchRow[] {
  const { whole, words } = query;
  if (!words.length || tooShort(query)) return [];
  const near = new Map(units.map((u, i) => [u.head.id, i < 3 ? 3 - i * 0.5 : 1]));
  const hits: { x: Indexed; score: number; n: number; weak: boolean }[] = [];
  let best = 0, sure = false;
  for (const x of index) {
    let score = 0, n = 0, weak = false;
    for (const t of words) {
      const s = has(x.ja, t.q) || x.zh.includes(t.q) ? 10 : has(x.read, t.q) ? 8 : t.loose && has(x.loose, t.loose) ? 6 : t.near.some((m) => x.ja.s.includes(m) || x.zh.includes(m)) ? 3 : 0;
      if (s) { score += s; n++; }
      // 放宽以后只剩两个假名（「きって」成了「きて」），不太可靠
      if (s === 6 && t.loose.length < 3) weak = true;
    }
    if (!n) continue;
    sure ||= !weak;
    if (words.length > 1 && whole.every((q) => x.zh.includes(q) || has(x.ja, q))) score += 10;
    best = Math.max(best, n);
    hits.push({ x, n, weak, score: score + (near.get(x.unit) ?? 0) - x.less });
  }
  // 打了几个词时，只列对上最多的那些；连一半都对不上，就是没有
  if (best * 2 < words.length || (best < words.length && words.every((t) => t.q.length < 2))) return [];
  const seen = new Set<string>();
  return hits.filter((h) => h.n === best && !(sure && h.weak)).sort((a, b) => b.score - a.score).filter(({ x }) => !seen.has(x.ja.s) && seen.add(x.ja.s)).map(({ x }) => x.row);
}
