// 【功能】
/**
 * 复习页（/review）上半部分：今天复习什么，一个键。单词、200 句、他自己的句子排在一起。换掉 review 里的 today、vocab、says。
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
  /** 一个单词、一句话都没学过 ／ 它下面的按钮，去 /words */
  empty: '学过的单词和句子，会按时出现在这里', go: '去学单词',

  /** 下半部分的小标题：对话里没听懂的、收藏的、手动添加的。about 是标题下面一行 */
  own: { title: '你的句子', about: '没听懂的、收藏的、手动添加的句子' },
};
