// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 听一个词，三个中文里选一个。中文母语的人看得懂汉字，难在听不出音：错的两个优先挑读音像的（かくにん／かんけい、びょういん／びよういん），不够再从同一张里拿。
 * 意思挨着的绝不摆在一起：もらう、いただく 都是「得到」，两个都对。选项短，长短差不多。
 * 纯函数，测试在 word-quiz.test.ts；想把全部的词摊开看：SPREAD=1 npx vitest run src/steps/word-quiz.test.ts
 */
import type { CourseWord } from '../course';
import { bare, shuffle } from './options';

export interface WordOpt { zh: string; right: boolean }
type Words = Record<string, CourseWord>;

/* ---------- 音像不像 ---------- */
/** 一拍：辅音、元音。んっー 三样记在辅音上，没有元音。n 是第几种拍子：一个词要跟一千个比，查表比拼字快 */
interface Beat { c: string; v: string; n: number }
const kinds = new Map<string, Beat>();
const beat = (c: string, v: string): Beat => { const k = `${c}|${v}`; let b = kinds.get(k); if (!b) kinds.set(k, b = { c, v, n: kinds.size }); return b; };
const ROWS: [string, string][] = [['', 'あいうえお'], ['k', 'かきくけこ'], ['g', 'がぎぐげご'], ['s', 'さしすせそ'], ['z', 'ざじずぜぞ'], ['t', 'たちつてと'], ['d', 'だぢづでど'], ['n', 'なにぬねの'], ['h', 'はひふへほ'], ['b', 'ばびぶべぼ'], ['p', 'ぱぴぷぺぽ'], ['m', 'まみむめも'], ['r', 'らりるれろ']];
const ODD: Record<string, string> = { し: 'sh', ち: 'ch', つ: 'ts', じ: 'j', ぢ: 'j', づ: 'z', ふ: 'f' };
const KANA = new Map<string, Beat>([
  ...ROWS.flatMap(([c, row]) => [...row].map((k, i): [string, Beat] => [k, beat(ODD[k] ?? c, 'aiueo'[i])])),
  ['や', beat('y', 'a')], ['ゆ', beat('y', 'u')], ['よ', beat('y', 'o')], ['わ', beat('w', 'a')], ['を', beat('', 'o')], ['ゔ', beat('b', 'u')], ['ん', beat('N', '')], ['っ', beat('Q', '')],
]);
const LONG = beat('R', '');
const SMALL: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
/** 接在后面听着是拖长一拍的：おう、おお、えい、ええ、うう、いい、ああ */
const DRAWN = new Set(['ou', 'oo', 'ei', 'ee', 'uu', 'ii', 'aa']);
/** 一个词的几拍。同音的写法算一样：づ＝ず、おお＝おう */
export function beatsOf(kana: string): Beat[] {
  const out: Beat[] = [];
  for (const k of kana.normalize('NFKC').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))) {
    const last = out.at(-1), small = SMALL[k], b = KANA.get(k);
    if (k === 'ー') { if (last) out.push(LONG); } else if (small) {
      // きょ、しゅ 跟前面合成一拍；ティ、ファ 只换元音
      if (last) out[out.length - 1] = beat(/[ゃゅょ]/.test(k) && !/^(sh|ch|j)$/.test(last.c) ? `${last.c}y` : last.c, small);
    } else if (b) out.push(last && !b.c && DRAWN.has((last.v || (last.c === 'R' ? out.at(-2)?.v ?? '' : '')) + b.v) ? LONG : b);
  }
  return out;
}
/** 容易听混的辅音：清浊、き和きゃ、な行ら行だ行、し和ひ、つ和ち和す */
const CLOSE = new Set('k-g s-z sh-j t-d ch-j h-b h-p b-p ts-z z-j s-sh t-ch t-ts ts-ch ts-s n-r r-d n-m sh-hy sh-h h-f f-b -h -y -w k-ky g-gy n-ny h-hy b-by p-py m-my r-ry ky-gy hy-by by-py ny-ry ky-ch gy-j by-y ky-y ry-y my-y ny-y hy-y gy-y'.split(' ').flatMap((x) => [x, x.split('-').reverse().join('-')]));
const EXTRA = new Set(['N', 'Q', 'R']);
const costs: number[][] = [];
/** 一拍换成另一拍要多少。拍子就一百多种，算过的留着 */
const swap = (a: Beat, b: Beat): number => (costs[a.n] ??= [])[b.n] ??= costOf(a, b);
const costOf = (a: Beat, b: Beat): number => {
  if (EXTRA.has(a.c) || EXTRA.has(b.c)) return a.c === b.c ? 0 : EXTRA.has(a.c) && EXTRA.has(b.c) ? 0.35 : 0.8;
  return Math.min(1, (a.c === b.c ? 0 : CLOSE.has(`${a.c}-${b.c}`) ? 0.25 : 0.6) + (a.v === b.v ? 0 : 0.5));
};
/** 多一拍、少一拍。んっー 本来就最听不出来；びよう 里的 び 接着 よ，听着就是 びょ */
const drop = (xs: Beat[], i: number) => (EXTRA.has(xs[i].c) || (xs[i].v === 'i' && xs[i + 1]?.c === 'y') ? 0.35 : 1);
/** 过了这个，算读音像 */
export const LIKE = 0.55;
/** 0 到 1 多一点：1 是一模一样。开头一样、拍数一样的更像 */
export function sounds(a: Beat[], b: Beat[]): number {
  // 拍数差得太多的，像不了，不用细算
  if (!a.length || !b.length || (Math.abs(a.length - b.length) * 0.35) / Math.max(a.length, b.length) > 1 - LIKE + 0.1) return 0;
  const less = b.map((_, j) => drop(b, j)); let row = [0]; for (const [j, d] of less.entries()) row.push(row[j] + d);
  for (let i = 0; i < a.length; i++) { const one = drop(a, i), next = [row[0] + one]; for (let j = 0; j < b.length; j++) next.push(Math.min(row[j] + swap(a[i], b[j]), row[j + 1] + one, next[j] + less[j])); row = next; }
  return 1 - row[b.length] / Math.max(a.length, b.length) + (swap(a[0], b[0]) ? 0 : 0.1) + (a.length === b.length ? 0.05 : 0);
}
const key = (xs: Beat[]) => xs.map((x) => x.n).join('.');

/* ---------- 意思挨不挨着 ---------- */
/**
 * 一个括号里的词，意思说得通、挨得太近，不管音像不像都不摆在一起。照词典一个一个念着写的，写法是词典里的原形。
 * 中文写得一样、一个套着另一个的，程序自己认得出（near），不用写。词表定了要从头念一遍再补。
 */
const GROUPS: Record<string, 1>[] = [
  { はい: 1, ええ: 1, うん: 1, そう: 1, そうです: 1, そうですね: 1, そうなんです: 1 }, { いいえ: 1, いえ: 1, いや: 1, ううん: 1, 違う: 1, 結構: 1, だめ: 1 }, { いい: 1, よい: 1, 良い: 1, 結構: 1, 大丈夫: 1, よろしい: 1, オーケー: 1, 素敵: 1, すてき: 1, 素晴らしい: 1, すばらしい: 1 }, { だめ: 1, 駄目: 1, 無理: 1, 悪い: 1, ひどい: 1, まずい: 1, いけない: 1 },
  { もらう: 1, いただく: 1, 頂く: 1, 頂戴: 1, 受け取る: 1, 受け取り: 1, 受ける: 1, 受け付ける: 1, 受付: 1, 預かる: 1, 取る: 1, 得る: 1 }, { くれる: 1, くださる: 1, あげる: 1, 差し上げる: 1, さしあげる: 1, やる: 1, 渡す: 1, 出す: 1 }, { 言う: 1, いう: 1, おっしゃる: 1, 申す: 1, 話す: 1, しゃべる: 1, 伝える: 1, 語る: 1, 呼ぶ: 1, 話: 1 }, { 教える: 1, 伝える: 1, 知らせる: 1, 連絡: 1, 案内: 1, 説明: 1, お知らせ: 1 },
  { いる: 1, ある: 1, おる: 1, いらっしゃる: 1, ございます: 1, ござる: 1 }, { 行く: 1, いらっしゃる: 1, 参る: 1, 伺う: 1, 向かう: 1, 通う: 1, 出かける: 1, お出かけ: 1 }, { 来る: 1, いらっしゃる: 1, 参る: 1, 伺う: 1, 見える: 1, お越し: 1 }, { 食べる: 1, 召し上がる: 1, いただく: 1, 頂く: 1, 飲む: 1 }, { 見る: 1, ご覧: 1, 拝見: 1, 見える: 1, 見せる: 1, 眺める: 1 }, { する: 1, なさる: 1, いたす: 1, やる: 1, 行う: 1 },
  { 知る: 1, 分かる: 1, わかる: 1, ご存じ: 1, 存じる: 1, 承知: 1, 了解: 1, 理解: 1, かしこまりました: 1, 覚える: 1 }, { 聞く: 1, 伺う: 1, 尋ねる: 1, 質問: 1, 聞こえる: 1, 問い合わせ: 1, 訪ねる: 1 }, { 帰る: 1, 戻る: 1, お帰り: 1, 帰り: 1 }, { 返す: 1, 戻す: 1, 返却: 1, 返品: 1, 返事: 1, お返し: 1 }, { 終わる: 1, 終える: 1, 済む: 1, 済ませる: 1, 完了: 1, 終了: 1, しまう: 1, 終わり: 1, 最後: 1, 以上: 1 },
  { 始まる: 1, 始める: 1, 開始: 1, スタート: 1, 最初: 1, 初めて: 1, 初め: 1, はじめ: 1 }, { 使う: 1, 利用: 1, 使用: 1, 用いる: 1, 使い方: 1 }, { 買う: 1, 購入: 1, 買い物: 1 }, { 作る: 1, 作成: 1, 製作: 1 }, { 直す: 1, 直る: 1, 治る: 1, 治す: 1, 修理: 1, 修正: 1 }, { 変える: 1, 変わる: 1, 変更: 1, 交換: 1, 取り替える: 1, 替える: 1, 代わる: 1, 代わり: 1, 乗り換える: 1, 乗り換え: 1 }, { 閉める: 1, 閉まる: 1, 閉じる: 1 },
  { 開く: 1, 開ける: 1, 空く: 1, 空ける: 1 }, { 止まる: 1, 止める: 1, 停める: 1, やめる: 1, 辞める: 1, 中止: 1, ストップ: 1, キャンセル: 1, 取り消し: 1 }, { つける: 1, つく: 1, 付ける: 1, 付く: 1 }, { 急ぐ: 1, 早い: 1, 速い: 1, 早く: 1, すぐ: 1, 早速: 1, 至急: 1, 急: 1, 急に: 1 }, { すぐ: 1, もうすぐ: 1, そろそろ: 1, まもなく: 1, もう: 1, ただいま: 1, 今: 1, 今すぐ: 1 }, { 今: 1, ただいま: 1, 現在: 1, 今回: 1 },
  { 最近: 1, この頃: 1, この間: 1, この前: 1, 先日: 1 }, { 後: 1, あと: 1, 後で: 1, あとで: 1, 次: 1, 今度: 1, これから: 1, のち: 1, 以降: 1, このあと: 1, この後: 1, この先: 1 }, { 前: 1, 先: 1, 以前: 1, 昔: 1, さっき: 1, 先ほど: 1, 先に: 1 }, { とても: 1, すごく: 1, 大変: 1, 非常に: 1, かなり: 1, 本当に: 1, ずいぶん: 1, けっこう: 1, 結構: 1, だいぶ: 1, すごい: 1, めっちゃ: 1, ちゃんと: 1, しっかり: 1 },
  { 少し: 1, ちょっと: 1, 少々: 1, 少ない: 1 }, { たくさん: 1, いっぱい: 1, 多い: 1, 十分: 1, 大勢: 1 }, { 全部: 1, みんな: 1, 皆: 1, 皆さん: 1, みなさん: 1, 皆様: 1, すべて: 1, 全て: 1, 全員: 1, 全体: 1 }, { たぶん: 1, おそらく: 1, きっと: 1, かもしれない: 1, もしかして: 1, 必ず: 1, 絶対: 1, 絶対に: 1, 確か: 1 }, { だいたい: 1, 大体: 1, ほとんど: 1, およそ: 1, 約: 1, くらい: 1, ぐらい: 1, ほど: 1, ごろ: 1, 頃: 1 },
  { いつも: 1, いつでも: 1, 普段: 1, よく: 1, 毎日: 1, たいてい: 1, 普通: 1 }, { 時々: 1, ときどき: 1, たまに: 1 }, { 必ず: 1, 絶対: 1, 絶対に: 1, もちろん: 1, ちゃんと: 1 }, { でも: 1, しかし: 1, けど: 1, けれど: 1, ただ: 1, だけど: 1, ところが: 1 }, { そして: 1, それから: 1, また: 1, さらに: 1, あと: 1, それに: 1, ほかに: 1 }, { だから: 1, それで: 1, なので: 1, ので: 1, から: 1 },
  { じゃ: 1, じゃあ: 1, では: 1, それでは: 1, それじゃあ: 1 }, { なぜ: 1, どうして: 1, なんで: 1 }, { どこ: 1, どちら: 1, どっち: 1, どの: 1, どれ: 1 }, { ここ: 1, こちら: 1, こっち: 1, この: 1, これ: 1, こんな: 1 }, { そこ: 1, そちら: 1, そっち: 1, その: 1, それ: 1, そんな: 1 }, { あそこ: 1, あちら: 1, あっち: 1, あの: 1, あれ: 1, あんな: 1 }, { 誰: 1, どなた: 1, どちら様: 1 },
  { 何: 1, なん: 1, なんか: 1, 何か: 1, どんな: 1, どう: 1, いかが: 1, どのように: 1, どうやって: 1 }, { いくら: 1, いくつ: 1, どのくらい: 1, どれくらい: 1, どれぐらい: 1 }, { 私: 1, わたくし: 1, 僕: 1, 俺: 1, 自分: 1, 自身: 1 }, { 人: 1, 方: 1, 者: 1 }, { 母: 1, お母さん: 1, 母親: 1 }, { 父: 1, お父さん: 1, 父親: 1 }, { 兄: 1, お兄さん: 1 }, { 姉: 1, お姉さん: 1 }, { 弟: 1, 弟さん: 1 }, { 妹: 1, 妹さん: 1 },
  { 夫: 1, 主人: 1, ご主人: 1, 旦那: 1 }, { 妻: 1, 奥さん: 1, 家内: 1 }, { 子供: 1, 子ども: 1, お子さん: 1, お子様: 1, 子: 1, 赤ちゃん: 1 }, { 両親: 1, ご両親: 1, 親: 1, 家族: 1, ご家族: 1 }, { 家: 1, うち: 1, お宅: 1, 住まい: 1, 部屋: 1, マンション: 1, アパート: 1 }, { 住所: 1, ご住所: 1, 場所: 1, 所: 1, ところ: 1 }, { 店: 1, お店: 1 }, { 店員: 1, スタッフ: 1, 係: 1, 係員: 1, 担当: 1, 担当者: 1 },
  { 客: 1, お客さん: 1, お客様: 1 }, { 会社: 1, 職場: 1, 事務所: 1, オフィス: 1 }, { 仕事: 1, 働く: 1, 勤める: 1, 務める: 1, バイト: 1, アルバイト: 1, 勤務: 1 }, { 医者: 1, 先生: 1, お医者さん: 1 }, { 先生: 1, 教師: 1 }, { 病院: 1, 医院: 1, クリニック: 1 }, { 病気: 1, 具合: 1, 調子: 1, 体調: 1, 気分: 1 }, { 痛い: 1, 痛み: 1 }, { お金: 1, 現金: 1, 料金: 1, 値段: 1, 代金: 1, 価格: 1, 費用: 1, 代: 1, 金額: 1 },
  { 会計: 1, お会計: 1, 支払い: 1, お支払い: 1, 払う: 1, 支払う: 1, 勘定: 1, 精算: 1 }, { お釣り: 1, おつり: 1, 小銭: 1 }, { レシート: 1, 領収書: 1 }, { 切符: 1, きっぷ: 1, チケット: 1, 券: 1 }, { 車: 1, 自動車: 1, タクシー: 1 }, { 電車: 1, 列車: 1, 地下鉄: 1 }, { 道: 1, 通り: 1, 道路: 1 }, { 隣: 1, 横: 1, そば: 1, 近く: 1, 近い: 1, 近所: 1, この辺: 1, 辺: 1, へん: 1, 周り: 1 }, { 中: 1, 内: 1 },
  { 裏: 1, 後ろ: 1 }, { 表: 1, 前: 1 }, { 朝: 1, 午前: 1, 午前中: 1, 今朝: 1 }, { 昼: 1, 午後: 1, お昼: 1 }, { 夜: 1, 晩: 1, 夕方: 1 }, { 今晩: 1, 今夜: 1 }, { 昨日: 1, ゆうべ: 1, 昨夜: 1 }, { 大きい: 1, 広い: 1, 大きな: 1 }, { 小さい: 1, 狭い: 1, 小さな: 1, 細かい: 1 }, { きれい: 1, 美しい: 1, かわいい: 1 }, { 嫌い: 1, 嫌: 1, いや: 1, 苦手: 1 }, { 好き: 1, 大好き: 1, 気に入る: 1 },
  { 楽しい: 1, 面白い: 1, おもしろい: 1, うれしい: 1, 嬉しい: 1 }, { 難しい: 1, 大変: 1, 厳しい: 1, きつい: 1, 困る: 1 }, { 簡単: 1, 易しい: 1, 楽: 1, 便利: 1 }, { 忙しい: 1, 大変: 1 }, { 暇: 1, 空く: 1, 空いている: 1 }, { 暑い: 1, 熱い: 1, 温かい: 1, 暖かい: 1, あたたかい: 1 }, { 寒い: 1, 冷たい: 1, 涼しい: 1 }, { おいしい: 1, うまい: 1, 上手: 1, 得意: 1 }, { 元気: 1, 丈夫: 1, 大丈夫: 1, 健康: 1 },
  { 大切: 1, 大事: 1, 重要: 1, 必要: 1 }, { 必要: 1, 要る: 1, いる: 1, 欲しい: 1, ほしい: 1 }, { 同じ: 1, 一緒: 1, 一緒に: 1 }, { 違う: 1, 別: 1, 別に: 1, 別々: 1, ほか: 1, 他: 1, 他に: 1, ほかに: 1 }, { ありがとう: 1, どうも: 1, ありがとうございます: 1, すみません: 1 }, { すみません: 1, ごめん: 1, ごめんなさい: 1, 申し訳ない: 1, 申し訳ございません: 1, 失礼: 1, 失礼します: 1, 失礼いたします: 1, 恐れ入ります: 1 },
  { お願いします: 1, お願い: 1, ください: 1, 頼む: 1, 注文: 1, 依頼: 1, どうぞ: 1 }, { 携帯: 1, スマホ: 1, 電話: 1 }, { メール: 1, メッセージ: 1, 手紙: 1, ライン: 1 }, { 予約: 1, 約束: 1, 予定: 1, 予定日: 1, 計画: 1, 申し込み: 1, 申し込む: 1, 都合: 1 }, { 休み: 1, 休む: 1, 休憩: 1, 休日: 1, 連休: 1, 欠席: 1 }, { 寝る: 1, 眠る: 1, 休む: 1, 眠い: 1 }, { 着く: 1, 到着: 1, 届く: 1, 届ける: 1 }, { 出発: 1, 出る: 1, 出かける: 1 },
  { 入る: 1, 入れる: 1, 入り口: 1, 入口: 1 }, { 書く: 1, 記入: 1, サイン: 1, 署名: 1 }, { 選ぶ: 1, 決める: 1, 決まる: 1 }, { 考える: 1, 思う: 1, 考え: 1, 意見: 1, 感じる: 1, 検討: 1 }, { 忘れる: 1, 忘れ物: 1, なくす: 1, 落とす: 1, 失くす: 1, 紛失: 1 }, { 探す: 1, 見つける: 1, 見つかる: 1 }, { 手伝う: 1, 助ける: 1, 助かる: 1 }, { 確認: 1, 確かめる: 1, チェック: 1, 調べる: 1, 検査: 1 },
  { 注意: 1, 気をつける: 1, 危ない: 1, 危険: 1 }, { 番号: 1, 数字: 1, 数: 1 }, { 名前: 1, 氏名: 1, 名字: 1, 苗字: 1 }, { 荷物: 1, かばん: 1, バッグ: 1, 物: 1, もの: 1, 品物: 1, 商品: 1 }, { 袋: 1, レジ袋: 1, ビニール袋: 1 }, { 服: 1, 洋服: 1 }, { 着る: 1, 履く: 1, はく: 1, かぶる: 1, かける: 1, 着替える: 1 }, { 食べ物: 1, 食事: 1, 料理: 1, ご飯: 1, 食品: 1, 米: 1 }, { 昼ご飯: 1, 昼食: 1, ランチ: 1, 昼ごはん: 1 },
  { 朝ご飯: 1, 朝食: 1, 朝ごはん: 1 }, { 晩ご飯: 1, 夕飯: 1, 夕食: 1, 晩ごはん: 1 }, { 飲み物: 1, ドリンク: 1 }, { 水: 1, お水: 1, お湯: 1 }, { お酒: 1, 酒: 1, ビール: 1 }, { トイレ: 1, お手洗い: 1, 化粧室: 1 }, { 問題: 1, 質問: 1, 疑問: 1 }, { 答え: 1, 返事: 1, 答える: 1, 回答: 1 }, { 理由: 1, 原因: 1, わけ: 1 }, { 場合: 1, 時: 1, とき: 1 }, { 時間: 1, 時: 1, 時刻: 1, 期間: 1 }, { 方法: 1, やり方: 1, 仕方: 1 },
  { サイズ: 1, 大きさ: 1 }, { 遅い: 1, 遅れる: 1, ゆっくり: 1, 遅刻: 1 }, { 本当: 1, ほんと: 1, 本当に: 1, 確か: 1, 確かに: 1, やっぱり: 1, やはり: 1 }, { 特に: 1, 特別: 1, 専用: 1 }, { できる: 1, 可能: 1, 分かる: 1, 上手: 1, 出来る: 1 }, { 下手: 1, 苦手: 1 }, { もっと: 1, もう少し: 1, さらに: 1 }, { 一番: 1, 最も: 1 }, { 掃除: 1, 片付ける: 1, 洗う: 1, 洗濯: 1, きれい: 1 },
  { 壊れる: 1, 割れる: 1, 壊す: 1, 故障: 1, 壊れた: 1 }, { 心配: 1, 不安: 1, 気になる: 1, 困る: 1 }, { 住む: 1, 暮らす: 1, 生活: 1 }, { 友達: 1, 友人: 1 }, { 彼: 1, 彼氏: 1 }, { 男: 1, 男性: 1, 男の人: 1 }, { 女: 1, 女性: 1, 女の人: 1, 彼女: 1 }, { 週末: 1, 土日: 1 }, { 一度: 1, 一回: 1 }, { もう一度: 1, また: 1, 再度: 1 }, { 写真: 1, 撮る: 1, 絵: 1, 撮影: 1 }, { 貸す: 1, 借りる: 1, レンタル: 1 },
  { 習う: 1, 勉強: 1, 学ぶ: 1, 練習: 1, 学習: 1 }, { 準備: 1, 用意: 1, 支度: 1 }, { 会議: 1, 打ち合わせ: 1, ミーティング: 1 }, { 資料: 1, 書類: 1 }, { 役所: 1, 区役所: 1, 市役所: 1 }, { 薬: 1, 薬局: 1 }, { 途中: 1, 間: 1, あいだ: 1, 真ん中: 1 }, { 参加: 1, 出席: 1 }, { 増える: 1, 増やす: 1, 足す: 1 }, { 減る: 1, 減らす: 1, 割引: 1 }, { まっすぐ: 1, 直接: 1, そのまま: 1 }, { 種類: 1, タイプ: 1 },
  { 限り: 1, まで: 1, だけ: 1, しか: 1 }, { なくなる: 1, 売り切れ: 1, 品切れ: 1, 無くなる: 1 }, { 気持ち: 1, 心: 1, 気分: 1 }, { 送る: 1, 届ける: 1, 配達: 1, 運ぶ: 1, 発送: 1, 配送: 1 }, { 置く: 1, 載せる: 1, 乗せる: 1, 入れる: 1 }, { 乗る: 1, 乗車: 1 }, { 降りる: 1, 下りる: 1, 下がる: 1 }, { 上がる: 1, 登る: 1, 上る: 1 }, { 並ぶ: 1, 並べる: 1, 列: 1 },
];
const GROUP = new Map<string, Set<number>>();
GROUPS.forEach((row, i) => { for (const w of Object.keys(row)) { const s = GROUP.get(w); if (s) s.add(i); else GROUP.set(w, new Set([i])); } });
/** 「入れる（はいれる）」的写法；お茶、茶是一回事 */
const plain = (id: string) => id.replace(/（.*/, ''), root = (id: string) => plain(id).replace(/^[おご](?=[\u4e00-\u9fff])/, '').replace(/(さん|様|さま|ちゃん)$/, '');
/** 词尾会变的：食べる、高い、そろえる */
const bends = (id: string) => /.[うくぐすつぬぶむるい]$/.test(plain(id));
/** 一个词变出来的两个（上がる／上げる、早め／早める、そろう／そろえる），中文说不清差在哪 */
const kin = (x: string, y: string) => (x[0] === y[0] && [x, y].every((z) => /^[\u4e00-\u9fff][ぁ-ん]*$/.test(z))) || (bends(x) && bends(y) && (/^[\u4e00-\u9fff]/.test(x) ? x[0] === y[0] : /^[ぁ-ん]{3,}$/.test(x) && x.slice(0, 2) === y.slice(0, 2)));
/** 几个意思，一个一个的：「带着；拿；有」。括号里的是说明，不算；光剩括号的照用 */
const partsOf = (zh: string): string[] => (zh.replace(/（[^（）]*）/g, '').trim() || zh.replace(/[（）]/g, '')).split(/[；;、，,／/]/).map((x) => x.trim()).filter(Boolean);
/** 看不出意思的字：都有「了」，不算挨着 */
const EMPTY = /[的了得地不很一上下来去出进过起到个些着子啊吧吗呢是有在给把被让]/g;
const duo = (s: string) => { const c = [...s]; return c.slice(1).map((x, i) => c[i] + x); };
/** 意思说得通，或者挨得太近：听的人分不出哪个对 */
export function near(a: CourseWord, b: CourseWord): boolean {
  const x = plain(a.id), y = plain(b.id); if (x === y || root(x) === root(y) || kin(x, y)) return true;
  const g = GROUP.get(x), h = GROUP.get(y); if (g && h && [...g].some((i) => h.has(i))) return true;
  const verbs = bends(x) && bends(y);
  return partsOf(a.zh).some((p) => partsOf(b.zh).some((q) => {
    const s = bare(p), t = bare(q); if (!s || !t) return p === q; if (s.includes(t) || t.includes(s)) return true;
    const two = new Set(duo(t)); if (duo(s).some((d) => two.has(d) && d.replace(EMPTY, ''))) return true;
    return verbs && [...s.replace(EMPTY, '')].some((c) => t.includes(c));
  }));
}

/* ---------- 选项写成什么样 ---------- */
/** 一个选项最多几个字：一眼看得完 */
const WIDE = 7;
/** 选项里没有占两格的字，直接数 */
const size = (s: string) => s.length;
/** 一个词能写成哪几种长短：「带着」「带着；拿」「带着；拿；有」。头一个意思再长也得写全 */
function formsOf(zh: string): string[] { const out: string[] = []; for (const p of partsOf(zh)) { const s = out.length ? `${out.at(-1)}；${p}` : p; if (out.length && size(s) > WIDE) break; out.push(s); } return out; }
/** 跟对的那个长短最接近的写法 */
const fit = (forms: string[], n: number): string => { let out = forms[0], gap = Infinity; for (const f of forms) { const d = Math.abs(size(f) - n); if (d < gap) { gap = d; out = f; } } return out; };

/* ---------- 出题 ---------- */
/** 一个词怎么念、能写成哪几种长短，算一次留着。两个念法的（ひらく・あく）都算 */
const kept = new WeakMap<CourseWord, { beats: Beat[][]; keys: string[]; forms: string[] }>();
const about = (w: CourseWord) => { let x = kept.get(w); if (!x) { const beats = w.kana.split(/[・／/]/).map(beatsOf).filter((b) => b.length); kept.set(w, x = { beats, keys: beats.map(key), forms: formsOf(w.zh) }); } return x; };
const alike = (a: CourseWord, b: CourseWord) => { let top = 0; for (const x of about(a).beats) for (const y of about(b).beats) top = Math.max(top, sounds(x, y)); return top; };
/** 像到这个份上的（びょういん／びよういん），一定拿一个出来考 */
const TWIN = 0.8;
/** 别的从最像的几个里按 seed 抽：老是同样两个，记住的是选项，不是音 */
const TOP = 5;
/** 长短差一个字，抵多少像 */
const GAP = 0.04;
/**
 * 三个中文，一个对。seed 换了，错的和位置都换；同一个 seed 永远一样。
 * 错的：同一层里读音像的；不够，同一张里的；再不够，同一层、别的层里最像的。意思挨着的、听着一模一样的（橋／箸），哪一步都不要。
 * 没有这个词给空。词太少、凑不齐两个错的，有几个给几个。
 */
export function wordQuiz(words: Words, id: string, seed: string): { opts: WordOpt[] } {
  const me = Object.hasOwn(words, id) ? words[id] : undefined; if (!me || !about(me).forms.length) return { opts: [] };
  const { keys, forms } = about(me), right = forms.at(-1)!, n = size(right), text = (w: CourseWord) => fit(about(w).forms, n), gap = (w: CourseWord) => Math.abs(size(text(w)) - n);
  // 听着一样的几个词，意思都算对：はやい 是早，也是快
  const all = Object.values(words).filter((w) => about(w).forms.length), twins = all.filter((w) => w === me || about(w).keys.some((k) => keys.includes(k))), can = (w: CourseWord) => !twins.some((t) => t === w || near(t, w));
  const wrong: CourseWord[] = [], add = (xs: CourseWord[]) => { for (const w of xs) { if (wrong.length > 1) return; if (!wrong.includes(w) && can(w) && !wrong.some((x) => near(x, w))) wrong.push(w); } };
  /** 照读音像不像排，长短差得多的往后 */
  const near2far = (xs: CourseWord[]) => xs.map((w) => { const like = alike(me, w); return { w, like, at: like - gap(w) * GAP }; }).sort((a, b) => b.at - a.at);
  const layer = near2far(all.filter((w) => w.layer === me.layer)), top: typeof layer = []; for (const x of layer) { if (top.length === TOP) break; if (x.like >= LIKE && can(x.w)) top.push(x); }
  if (top[0]?.like >= TWIN) add([top[0].w]);
  add(shuffle(top, `${seed}?${id}`).map((x) => x.w));
  // 同一张里：词尾一样的先（都是动词），不然听见「る」就知道选动作
  const end = (w: CourseWord) => Number(bends(w.id) !== bends(id)); if (wrong.length < 2) add(shuffle(all.filter((w) => w.set === me.set), `${seed}!${id}`).sort((a, b) => end(a) - end(b) || gap(a) - gap(b)));
  if (wrong.length < 2) add([...layer, ...near2far(all.filter((w) => w.layer !== me.layer))].map((x) => x.w));
  return { opts: shuffle([{ zh: right, right: true }, ...wrong.map((w) => ({ zh: text(w), right: false }))], seed + id) };
}
