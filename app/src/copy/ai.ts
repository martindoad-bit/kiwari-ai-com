/** 问 AI 的弹层，看讲得怎么样 */
import type { AiWhy } from '../ai';
import { common } from './common';

/** 点了原样发出去，所以是用户在问 */
const questions = {
  line: ['这句话拆开来是什么意思？', '换个简单点的说法，怎么说？', '这么说客气吗？跟谁都能用吗？'],
  /** 词和说法共用 */
  word: ['平时怎么用？举两个例子', '跟中文的意思有什么不一样？', '跟意思差不多的说法怎么分？'],
};
/** 旁边就是「再试一次」的按钮，这里不重复 */
const errors: Record<AiWhy, string> = {
  offline: '没连上网，连上以后再试',
  slow: '等了 15 秒还没回',
  /** 太多人在用，或者服务的额度用完了 */
  busy: '现在问不了，过一会儿再试',
  broken: '没问成',
};

export const ai = {
  title: common.askAi,
  questions,
  /** 输入框里的灰字：还没问过 ／ 已经有回答 */
  placeholder: '也可以自己打字问',
  followUp: '接着问',
  send: '发送',
  waiting: 'AI 在写…',
  stop: '不等了',
  errors,
  retry: common.retry,
  keep: common.keep,
  kept: common.kept,
  /** 回答、看过以后，下面的小字 */
  caution: 'AI 有时会说错',

  /** 第一次用时出一次。改了发什么，这里要一起改 */
  consent: {
    title: '会发给 AI 的东西',
    sent: '这段对话、你问的、你讲的，会发给一个在线的 AI 服务（DeepSeek）。',
    notSent: '录音、备注和练习记录不会发。',
    ok: '发出去',
    no: '先不发',
  },

  /** 不看原文讲一遍，AI 看过以后 */
  feedback: {
    waiting: 'AI 在看…',
    reached: { yes: '这样讲，听的人能明白', part: '这样讲，听的人只明白一部分', no: '这样讲，听的人不太明白' },
    /** 后面接一句中文：对方会理解成什么 */
    got: '听的人会理解成',
    fixes: '可以改的地方',
    noFixes: '没有要改的地方',
    whole: '整段可以这样讲',
    mine: '你讲的',
    again: '再讲一遍',
  },
};
