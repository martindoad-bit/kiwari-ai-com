/** 讲一遍（/tell/编号）：不看原文，用自己的话把这件事讲一遍 */
import { common } from './common';

const { names } = common;

export const tell = {
  title: names.tell,
  about: '不看原文，用日语把这件事讲一遍',
  /** 场合下面的几个词 */
  words: '可以用上的词',
  shut: '盖上这几个词',
  open: '掀开几个词',
  hear: '听原来的对话',
  hearStop: '停',

  label: '你讲的',
  /** 不能直接识别的浏览器：用键盘自带的 */
  labelType: '你讲的。键盘换成日语，能用键盘上的麦克风',
  dictate: '说日语，变成字',
  dictateMore: '接着说',
  dictateStop: '说完了',
  listening: '在听，说吧',
  failed: '没听出来，再说一次，或者打字',
  denied: '麦克风没开，去浏览器设置里打开，也可以打字',
  /** 说话变成字之前写清 */
  micNote: common.mic.sent,

  record: '录下来',
  recordStop: (sec: number) => `停，录了 ${sec} 秒`,
  recordAgain: '重录',
  mine: '听自己的',
  /** 第一次录的时候说一声 */
  recordNote: common.mic.kept,

  restart: '重新讲',
  check: '让文桑看看',
  /** 只写了几个字 */
  short: '再多讲一两句，文桑才看得明白',

  /** 上次讲的。day：「昨天」「3 天前」 */
  last: (day: string) => `上次讲的，${day}`,
  lastBetter: '那次文桑写的整段',

  seeing: '文桑在看…',
  /** 看过以后又改了几个字 */
  older: '下面说的是改之前的',
  reached: { yes: '这样讲，听的人能明白', part: '这样讲，听的人只明白一部分', no: '这样讲，听的人不太明白' },
  /** 后面接一句中文：对方会理解成什么 */
  got: '听的人会理解成',
  hard: '这几处会听不懂、听错',
  soft: '这样说更自然',
  none: '文桑没挑出要改的',
  whole: '整段可以这样讲',
  said: '你讲的',
};
