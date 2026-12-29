// 【功能】
/** 复述（/tell/编号）：不看原文，用自己的话把这件事讲一遍 */
import { common } from './common';

const { names } = common;

export const tell = {
  title: names.retell,
  /** 场合下面的几个词（读屏） */
  words: '参考词', shut: '隐藏参考词', open: '显示参考词',
  hear: common.replay, hearStop: '停',

  /** 框（读屏）；批改里原来那句的前面也是它【学习】 */
  label: '你讲的',
  speak: '说话', more: '继续说', stop: '说完了',
  record: '录音', again: '重录', mine: '听录音',
  restart: '重新讲',
  check: '让文桑批改',
  /** 只写了几个字 */
  short: '再多讲一两句',

  /** 【提示】说话变成字之前写清。who：声音交给谁 */
  heardBy: common.mic.sent,
  /** 【提示】 */
  recordNote: '录音不上传，也不保存',
  /** 【提示】跟 talk.micFailed 一样 */
  failed: '没转成文字。再说一次，打字也行',
  /** 【提示】 */
  denied: '麦克风没开。去浏览器设置里打开，打字也行',

  last: '上次的复述',
  seeing: '文桑在看…',
  /** 【学习】说的是听的那个人 */
  reached: { yes: '对方能听懂', part: '对方只能听懂一部分', no: '对方不太能听懂' },
  /** 【学习】后面接一句中文：对方会理解成什么 */
  got: '对方会理解成',
  /** 【学习】 */
  hard: '容易听错的地方',
  /** 【学习】 */
  soft: '这样说更自然',
  /** 【学习】 */
  whole: '整段可以这样讲',
};
