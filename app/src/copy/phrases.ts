// 【学习】
/** 对方常说（/ask/1.1-Q1），你可以说（/say/1.1） */
import { common } from './common';

/** 列表和标题里的名字（对方常说、你可以说、搜索、已掌握）。内容里写的是「问你要不要袋子」，这几处只要那件事：「要不要袋子」。去掉就像在问他自己的（懂了吗，底下正好是「没听懂」），写成「问你，你懂了吗」，留下的是对方的话。别的（让你刷卡、只能付现金）原样写。名字都在 tools/intents.json */
export const askName = (intent: string): string => intent.replace(/^问(?:你，|你(?!的)|(?=[是你那他车]))|^告诉你/, '').replace('，问你', '，');
/** 题的选项：接在「这句话是什么意思？」（names.saying）后面念，所以「问你」「告诉你」「让你」都留着，不然像在问他自己。只收掉给列表用的两样：「问你，你懂了吗」的逗号，「打 #7119，问你急不急」的前半句 */
export const askSaid = (intent: string): string => intent.replace(/^打 #\d+，/, '').replace(/^问你，你?/, '问你');

export const phrases = {
  /** 会答反的：这一句答「はい」等于什么 */
  yes: common.names.yes,
  /** 「不要」「没带」「还没取」：跟平常反着，写成红的 */
  isNo: (means: string) => /^(不|没(?!事|变)|还没)/.test(means),
  /** 「袋は？」「どうしますか？」：答一个はい，人家还得再问一遍 */
  open: '不能只答「はい」',
  /** 剩下的几句，不是在问要不要的 */
  rest: common.names.other,
  /** 选他是什么意思的题面。别的题面都有，这种不写，选项会当成是在问他自己 */
  saying: common.names.saying,
  /** 最后：你可以怎么答 */
  replies: '怎么回答？',
  /** 选はい还是いえ的题面。只写「你不要袋子」，会当成是让他判断对不对 */
  soHow: (so: string) => `${so}，怎么回答？`,
  /** 【功能】右上角的眼睛（读屏） */
  cover: '隐藏文字',
  /** 【功能】 */
  uncover: '显示文字',
  /** 底下两边的箭头（读屏） */
  prev: (name: string) => `上一问：${name}`,
  next: (name: string) => `下一问：${name}`,
};
