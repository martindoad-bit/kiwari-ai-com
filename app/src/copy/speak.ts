// 【功能】
/**
 * 口语：首页（/speak）和里头三样：听后回答（/speak/reply，新加的字在 reply.ts）、聊一个话题（/speak/topic，字在 topic.ts）、和文桑聊（字在 talk.ts）。
 * 几个名字在 common.names：口语 speak、听后回答 reply、聊一个话题 topic、和文桑聊 talkWen。话题的名字在内容里（content/topics.json）。
 * 别处已经有的叫法直接用，这里不再写：轮到你、听示范（practice）；没听懂、没说出来、说出来了、再来一组、结束练习（common.names）；不方便出声、能出声了、在心里说（review）；练完的标题和没说出来的几句（review.allRight、review.done、review.weak.say）；麦克风的几句（common.mic）。
 * 联着网却没读出来的，用 common.failed 和 common.retry。
 */
import { common } from './common';
import { lines } from './lines';
import { reply } from './reply';
import { topic } from './topic';

const { names } = common;

export const speak = {
  /** 页面最上面的标题 */
  title: names.speak,

  /* ---------- 首页 /speak ---------- */
  /** 三行，由易到难：reply、topic、talk，每行都能直接点。about 是名字下面一行。talk 那行名字后面挂 AI 的小牌 */
  levels: {
    /**
     * steps：拨难度时每一档一句，一轮做完换难度的那一条也用它，别用 grade.steps。口语的难度两头合着算，取难的那头（steps/reply-steps.ts 的 pairStep）：
     * 三档、五档常常是对方说得短，难在他要答得长，光说对方怎么样就不是真的。拿表里 1919 组对过（2026-12）：四档，对方九成五说得长，他九成八答一两句
     */
    reply: {
      name: names.reply, about: '听对方说一句，用日语回答',
      steps: { 1: '对方说得短，你也答得短', 2: '对方说得短，你答一整句', 3: '对方说得长一点，或者你要答得长一点', 4: '对方说得长，你答一两句', 5: '对方说得很长，或者你要答得很长' },
    },
    topic: { name: names.topic, about: topic.about },
    talk: { name: names.talkWen, about: '模拟对话，文桑扮演对方' },
  },

  /* ---------- 听后回答 ---------- */
  /** 【学习】听后回答：对方说完了，写在 practice.you 下面。这时不出字，也不给中文 */
  reply: '用日语回答',
  /** 【学习】听后回答：揭开以后，示范上面的小标题 */
  sample: '可以这样回答',
  /** 【学习】示范下面、「没说出来／说出来了」上面的一句：怎么才算说出来了 */
  judge: '意思对就算说出来了，不用一字不差',

  /**
   * 录下来，跟示范对着听，不录也能往下走。听后回答：揭开以后才出。
   * 聊一个话题：连起来说的时候就能录；听示范、轮流听等示范出来了再出。录着的时候（读屏）用 lines.record.going
   */
  record: {
    title: names.record,
    start: lines.record.start, stop: lines.record.stop, again: lines.record.again,
    /** 录完：听示范 ／ 听自己的 ／ 一句示范一句自己的 */
    model: reply.model, mine: lines.record.mine, both: lines.record.both,
    /** 【提示】第一次录之前 */
    note: lines.record.note,
  },

  /** 【提示】没网，题在手机里又没有。/speak 首页上不出 */
  off: '没网，练习打不开，连上再练',
  /** 【提示】话题的地址不对。底下的按钮去选话题，写 topic.pick */
  none: '找不到这个话题',
};
