/** 在听一段的页面里点开原文以后：每一句、词卡、说法卡、这段可以记的 */
import { common } from './common';

const { names } = common;

export const study = {
  /** 原文上面三选一：给看多少，记住上次的 */
  show: { label: '原文', none: '不看字', ja: '日文', zh: '日文和中文' },
  /** 藏着的一句 */
  hidden: { open: '看这句', play: (n: number, who: string) => `放第 ${n} 句，${who}说的` },
  /** 只在第一次点开原文时出 */
  tip: '点一句就放，点里面的词看意思',
  /** 广播、机器说完，人要做什么 */
  todo: '听完要做什么',

  /** 点开的那一句下面 */
  line: {
    slow: '放慢',
    loop: '循环',
    follow: names.follow,
    /** 中文没显示时才有 */
    zh: '看中文',
    ask: common.askAi,
    keep: '记这句',
    kept: common.kept,
  },

  /** 点一个词、一个说法，从底部出来 */
  card: {
    hearWord: '听读音',
    /** 「書いといて ← 書く」（读屏） */
    from: (ja: string, base: string) => `${ja}，原形是 ${base}`,
    usage: '怎么用',
    /** 几乎都是对方在说的说法（Say.heard）：〜になります、お預かりします。当客人的说了会很怪 */
    heard: '多半是店员、工作人员这么说，听懂就行',
    elsewhere: '别的对话里也有',
    openClip: '听这段',
    ask: common.askAi,
    /** 词典里没有 */
    none: '这里没有解释，可以问 AI',
  },

  /** 原文最后 */
  picks: { title: '这段可以记的' },
};
