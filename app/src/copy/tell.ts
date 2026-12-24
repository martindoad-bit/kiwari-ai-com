/** 复述（/tell/编号）：不看原文，用自己的话把这件事讲一遍 */
import { common } from './common';

const { names } = common;

export const tell = {
  title: names.retell,
  /** 场合下面的几个词（读屏） */
  words: '用得上的词', shut: '盖上词', open: '掀开词',
  hear: common.replay, hearStop: '停',

  /** 框（读屏） */
  label: '你讲的',
  speak: '说话', more: '接着说', stop: '说完了',
  record: '录音', again: '重录', mine: '听自己的',
  restart: '重新讲',
  check: '让文桑看看',
  /** 只写了几个字 */
  short: '再多讲一两句',

  /** 说话变成字之前写清。who：做浏览器的公司 */
  heardBy: common.mic.sent,
  recordNote: '录音不上传，也不保存',
  failed: '没听出来，再说一次',
  denied: '麦克风没开，去浏览器设置里打开',

  last: '上次讲的',
  seeing: '文桑在看…',
  reached: { yes: '能听懂', part: '只听懂一部分', no: '不太听得懂' },
  /** 后面接一句中文：对方会理解成什么 */
  got: '听起来是说',
  hard: '会听错的',
  soft: '这样说更自然',
  whole: '整段可以这样讲',
};
