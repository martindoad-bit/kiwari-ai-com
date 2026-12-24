/** 和文桑聊（/talk/1.1）：文桑扮这件事里的对方 */
import { common } from './common';

/** 「119 接线员」前面空一格 */
const gap = (who: string) => (/^[\dA-Za-z]/.test(who) ? ` ${who}` : who);

export const talk = {
  as: (who: string) => `文桑扮${gap(who)}`,
  start: '开始',
  /** 说自己的一件事。点了出一个框 */
  own: '聊别的事',
  ownLabel: '想说什么事',
  /** 换一段对话的场合（读屏） */
  other: '换一个场合',
  /** 原来只有广播、机器在说的，换一个能问的人来扮 */
  stand: { station: '站务员', shop: '店员', other: '工作人员' },

  /** 你先开口的 */
  first: '你先说',
  waiting: '等一下…',
  zh: common.zh,
  /** 点开自己说过的一句 */
  redo: '重说',
  /** 读屏 */
  label: '用日语说',
  voice: '念出来',
  mic: '说话',
  micOff: '说完了',
  send: '发给文桑',
  micFailed: '没听出来，再说一次',
  micDenied: '麦克风没开，去浏览器设置里打开',
  /** 点之前写清，用过一次就不出了 */
  micNote: common.mic.sent,

  hint: '提示',
  hintJa: '看日文',
  hintUse: '用这句',

  /** 对方道别了 */
  over: '说完了',
  again: '再聊一次',
  see: '看看怎么改',
  seeing: '文桑在看…',
  seen: '这样说更自然',
  seenNone: '没有要改的',
  said: '你说的',
};
