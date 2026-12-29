// 【系统：单词】成套的词：星期几、几号、几个、几点几位、电话号码、百千万。先读 docs/系统.md。
/**
 * 中文一看就是一路的：听见 119，四个里只有一个是数字，等于没考；看着「9日」，没人会选星期二。
 * 所以这些词，错的只从自己那一套里拿，三种问法都一样。词库里那一套不够的，拿 SPARE 补。
 */
import type { Word } from './data';

type Suit = 'week' | 'date' | 'count' | 'ask' | 'call' | 'sum';
const SUITS: [Suit, RegExp][] = [
  ['week', /^[月火水木金土日]曜日$/], ['date', /^\d+日$/], ['count', /^[一二三四五六七八九][つ人枚本個回日]$|^十$/],
  ['ask', /^何(時|時ごろ|人|名様|回|階|日)$|^いく[つら]$|^いつ(ごろ)?$/], ['call', /^\d+番$/], ['sum', /^[百千万億]$/],
];
const kept = new WeakMap<Word, Suit | ''>();
/** 哪一套。不成套的给空。「十」念「とお」是十个，念「じゅう」是数字 */
export const suitOf = (w: Word): Suit | '' => { let s = kept.get(w); if (s === undefined) kept.set(w, s = w.ja === '十' && w.kana !== 'とお' ? 'sum' : SUITS.find(([, re]) => re.test(w.ja))?.[0] ?? ''); return s; };
/** 几个：量词是什么。十（とお）跟 一つ、二つ 是一路 */
export const unitOf = (w: Pick<Word, 'ja'>) => (w.ja === '十' ? 'つ' : w.ja.slice(1));
/** 问的话里，这几个问的是一回事 */
const ALIKE: Record<string, 1>[] = [{ 何時: 1, 何時ごろ: 1, いつ: 1, いつごろ: 1 }, { 何日: 1, いつ: 1, いつごろ: 1 }, { 何人: 1, 何名様: 1, いくつ: 1 }];
/** 一套里、数不一样的两个，不会都对：星期一和星期二、一个人和两个人、几次和多少钱 */
export const apart = (a: Word, b: Word) => { const s = suitOf(a); return !!s && s === suitOf(b) && (s === 'count' ? a.ja[0] !== b.ja[0] : s === 'ask' ? !ALIKE.some((r) => r[a.ja] && r[b.ja]) && a.ja !== b.ja : a.ja !== b.ja); };

/** 词库里没有的，只当错的选项：写法、读音、中文。都是真的：117 报时，118 海上保安厅 */
const MORE: Record<string, [string, Record<string, 1>]> = { '117番': ['ひゃくじゅうななばん', { 117: 1 }], '118番': ['ひゃくじゅうはちばん', { 118: 1 }], 十: ['じゅう', { 十: 1 }], 億: ['おく', { 亿: 1 }] };
export const SPARE: Word[] = Object.entries(MORE).map(([ja, [kana, x]]) => { const zh = Object.keys(x)[0]; return { id: ja, ja, kana, zh, ruby: `{${ja}|${kana}}`, book: '', ex: { ja, zh, kana } }; });
