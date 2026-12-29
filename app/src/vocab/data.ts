// 【系统：词库】2000 个词，分成一本一本。类型和读取都在这一个文件里，别的系统只从这里拿。稿在 tools/vocab/，由 tools/build-vocab.mjs 写成 content/vocab.json。先读 docs/系统.md。
import { V } from '../version';

/** 一句：ja 没有标记；ruby 是 {漢字|かな}；kana 一律平假名；recording 没有就由手机念 */
export interface Saying { ja: string; zh: string; kana: string; ruby?: string; recording?: string }
/** 一个词。id 就是原形（書く），学习记录里写 `w:書く`，定了就不改。写法一样的两个词，后面加括号分开：「入れる（はいれる）」「ただいま（回家）」，给人看的是 ja */
export interface Word extends Saying {
  id: string;
  /** 容易弄错的地方，一两句 */
  note?: string;
  /** 在哪一本 */
  book: string;
  /** 它在的一句，优先用对话里现成的：clip、line 是哪段第几句 */
  ex: Saying & { clip?: string; line?: number };
}
/** 一本。core：核心 500，要滚瓜烂熟的那五本。sets 是一张一张的，每张 20 到 25 个词，照先后排 */
export interface Book { id: string; name: string; core?: true; sets: { name: string; words: string[] }[] }
export interface Vocab { books: Book[]; words: Record<string, Word> }
/**
 * V18 里有、后来拿掉的 35 个（老师：用不着，或者跟别的词重）。学过的人记录里还有 `w:湖`，词库里没有了：
 * 数「学过几个」「今天复习几个」只看记录、不取词库的，要跳过这些，不然写着还有一个，点进去没有。编号不给别的词用。
 */
export const GONE: ReadonlySet<string> = new Set(Object.keys({
  買える: 1, 払える: 1, 長さ: 1, 高さ: 1, 贈り物: 1, 洋服: 1, 品物: 1, 願う: 1, 案: 1, 湖: 1, 島: 1, 草: 1, 星: 1, 石: 1, 森: 1, 雲: 1, 小説: 1, ギター: 1,
  ピアノ: 1, 釣り: 1, 飛ぶ: 1, 美術館: 1, 政治: 1, 経済: 1, 法律: 1, 世界: 1, 歴史: 1, 文化: 1, 開発: 1, 夢中: 1, 熱心: 1, 感動: 1, 反省: 1, 申し上げる: 1, あら: 1,
}));

let kept: Promise<Vocab> | undefined;
/** 全部的本和词。读一次就留着；失败的不留，可以重试 */
export function getVocab(): Promise<Vocab> {
  if (!kept) {
    const p = fetch(`./content/vocab.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`vocab ${r.status}`); return r.json() as Promise<Vocab>; });
    kept = p; p.catch(() => { if (kept === p) kept = undefined; });
  }
  return kept;
}
