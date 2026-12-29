// 【功能】
/**
 * 口语：首页（/speak）和里头三样：听后回答（/speak/reply，新加的字在 reply.ts）、聊一个话题（/speak/topic，字在 topic.ts）、和文桑聊（字在 talk.ts）。看中文说、连说三句是老的，页面换完就删。
 * 几个名字在 common.names：口语 speak、听后回答 reply、聊一个话题 topic、和文桑聊 talkWen。话题的名字在内容里（content/topics.json）。
 * 别处已经有的叫法直接用，这里不再写：轮到你、听听怎么说（practice）；没听懂、没说出来、说出来了、再来一组、结束练习（common.names）；不方便出声、能出声了、在心里说（review）；练完的标题和没说出来的几句（review.allRight、review.done、review.weak.say）；麦克风的几句（common.mic）。
 * 联着网却没读出来的，用 common.failed 和 common.retry。
 */
import { common } from './common';
import { lines } from './lines';
import { play } from './play';
import { topic } from './topic';

const { names } = common;

export const speak = {
  /** 页面最上面的标题 */
  title: names.speak,

  /* ---------- 首页 /speak ---------- */
  /** 三行，由易到难：reply、topic、talk，每行都能直接点。about 是名字下面一行。talk 那行名字后面挂 AI 的小牌。swap、three 是老的两行，页面换完就删 */
  levels: {
    reply: { name: names.reply, about: '听对方说一句，用日语回答' },
    topic: { name: names.topic, about: topic.about },
    swap: { name: names.swap, about: '把课程里的句子用日语说出来' },
    three: { name: names.three, about: '选一个话题，连着说三句日语' },
    talk: { name: names.talkWen, about: '模拟对话，文桑扮演对方' },
  },

  /* ---------- 听后回答、看中文说 ---------- */
  /** 【学习】听后回答：对方说完了，写在 practice.you 下面。这时不出字，也不给中文 */
  reply: '用日语回答',
  /** 【学习】看中文说：题面，下面是中文 */
  swap: play.turn.pick,
  /** 【学习】听后回答：揭开以后，示范上面的小标题 */
  sample: '可以这样回答',
  /** 【学习】示范下面、「没说出来／说出来了」上面的一句：怎么才算说出来了。三样里只有前两样自己判，只在这两样出 */
  judge: '意思对就算说出来了，不用一字不差',

  /* ---------- 连说三句：换成 topic 了，页面换完就删 ---------- */
  three: {
    /** 选话题那一屏的标题。下面一行一个话题 */
    pick: topic.pick,
    /** 说过的话题，右边的小字。day 是 common.day 里的写法。话题的名字里就有「昨天」「今天」，光写哪天会当成名字的一部分：「昨天晚上　昨天」 */
    said: topic.said,
    /** 【学习】选好以后，写在三个中文提示上面 */
    ask: '照着提示，连着说三句',
    /** 【学习】点了 practice.model 以后：三句示范上面的小标题 */
    sample: '示范',
    /** 【学习】「示范」下面一句：绿底的词能点。点开以后的小标题是 own，两句是同一个说法 */
    swap: topic.swap,
    /** 【学习】示范里能换的那个词，点开以后，几个可以换的词上面的小标题 */
    own: topic.own,
    /** 换完，三个中文提示又回来，再自己说一遍 */
    again: '再说一遍',
    /**
     * 【学习】说完三句，把话递回给对方。话题里有反问那一句的才出，没有的两样都不出。
     * sample：示范里第四句（〜さんは？）上面的小标题，跟「示范」一个样子
     * ask：再说一遍的时候，三个提示下面多出来的一条。上面写着「连着说三句」，所以这一条开头写「说完」，不算在三句里。
     *   只说问一句，不说问什么：有的话题反问的不是同一件事（说完天气，问的是「你今天要出门吗」）
     */
    back: { sample: '再问问对方', ask: '说完，再问对方一句' },
    /** 绿的按钮：这个话题说完了，回到选话题 */
    done: '完成',
  },

  /**
   * 录下来，跟示范对着听，不录也能往下走。听后回答、看中文说：揭开以后才出。
   * 连说三句：选好话题就能录；听示范、轮流听等示范出来了再出。录着的时候（读屏）用 lines.record.going
   */
  record: {
    title: names.record,
    start: lines.record.start, stop: lines.record.stop, again: lines.record.again,
    /** 录完：听示范 ／ 听自己的 ／ 一句示范一句自己的 */
    model: '听示范', mine: lines.record.mine, both: lines.record.both,
    /** 【提示】第一次录之前 */
    note: lines.record.note,
  },

  /** 【提示】没网，题在手机里又没有。/speak 首页上不出 */
  off: '没网，练习打不开，连上再练',
  /** 【提示】话题的地址不对。底下的按钮去选话题，写 topic.pick */
  none: '找不到这个话题',
};
