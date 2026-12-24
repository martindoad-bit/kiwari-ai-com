/** 词卡：点一个词、一个说法，从底部出来 */
import { common } from './common';

export const study = {
  card: {
    hearWord: '听读音',
    /** 「書いといて ← 書く」（读屏） */
    from: (ja: string, base: string) => `${ja}，原形是 ${base}`,
    usage: '怎么用',
    /** 几乎都是对方在说的说法（Say.heard）：〜になります、お預かりします。当客人的说了会很怪 */
    heard: '多半是店员、工作人员在说，客人一般不这么说',
    elsewhere: '别的对话里也有',
    openClip: '听这段',
    ask: common.askAi,
    /** 词典里没有 */
    none: '词典里没有这个',
  },
};
