// 【功能】
/** 词卡：点一个词、一个说法，从底部出来 */
import { common } from './common';

export const study = {
  card: {
    hearWord: '听读音',
    /** 「書いといて ← 書く」（读屏） */
    from: (ja: string, base: string) => `${ja}，原形是 ${base}`,
    usage: '用法',
    /** 【学习】几乎都是对方在说的说法（Say.heard）：〜になります、お預かりします。当客人的说了会很怪 */
    heard: '店员说的，客人不这么说',
    elsewhere: '更多例句',
    ask: common.names.askWen,
    none: '词典里没有这个词',
  },
};
