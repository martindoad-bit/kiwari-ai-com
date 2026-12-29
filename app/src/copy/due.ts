// 【功能】
/**
 * 复习页（/review）上半部分：今天复习什么，一个键。单词、200 句、他自己的句子排在一起。review 里的 today、vocab 只剩下面两句还在用的。
 * 今天都做完了的标题还用 review.today.done（今天的复习完成了）；空着时没听懂的句子去哪，用 review.empty。
 */
import { common } from './common';
import { quiz } from './quiz';

const { names } = common;

export const due = {
  /** 大字。单词、句子各几个，是 0 的那样不写；都是 0 不用它，用 none。他自己的句子算在 lines 里 */
  title: (words: number, lines: number) => `今天要复习 ${[words && `${words} 个单词`, lines && `${lines} 个句子`].filter(Boolean).join('、')}`,
  /** 大字下面一行。min：照他平时一题多久算，至少写 1 */
  about: (min: number) => `大约 ${min} 分钟`,
  /** 绿的按钮。做到一半回来的也是它：大字里写的已经是剩下的 */
  start: names.startReview,
  /** 顶上的标题，点了 start 以后 */
  run: names.review,

  /** 今天没有到日子的，也没做过。做过、做完了的，用 review.today.done */
  none: '今天不用复习',
  /** none、「今天的复习完成了」下面一行：最早的哪天来。d：离今天几天 */
  next: quiz.back,
  /**
   * 到日子的太多，今天只排 100 个（docs/裁决.md 136）：大字下面一行，做完了在「今天的复习完成了」下面。n：排到后面的几个，单词、句子都有。
   * 写「已排到」：没丢，也不用他自己记着。不写「还欠」「没做完」
   */
  later: (n: number) => `其余 ${n} 个，已排到后面几天`,
  /**
   * 跟 later 说的是同一件事，前面没报过数的地方用：「其余」在那儿没有着落。
   * 给到日子的句子多过一天上限的人看：句子主页，「今天没有要复习的句子」下面。n：排到后面的几个
   */
  laterOnly: (n: number) => `还有 ${n} 个，已排到后面几天`,
  /** 一个单词、一句话都没学过 ／ 它下面的按钮，去 /words */
  empty: '学过的单词和句子，会按时出现在这里', go: '去学单词',

  /** 下半部分的小标题：没听懂的、没说出来的（换你说选错的也算）、收藏的、手动添加的。about 是标题下面一行 */
  own: {
    title: '你的句子', about: '没听懂、没说出来、收藏、手动添加的句子',
    /**
     * 大卡上，紧挨着大字的那一行（放在 about、「一组 20 个」前面，不然「其中」会接错）：今天的里头，有几个是下面这一块里的。n 是 0 的不出；all：今天一共几个，单词也算
     */
    today: (n: number, all: number) => (n < all ? `其中 ${n} 个来自「你的句子」` : '都来自「你的句子」'),
    /** 一句的右边，平常写哪天再来（quiz.day）的位置：配不出错的选项，出不了选择题，复习时不会问。喇叭还在，照样能听。句子页上说几句，用 sentences.cant */
    cant: '不出题',
  },
};
