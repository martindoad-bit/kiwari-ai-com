// 【功能】
/**
 * 口语 · 聊一个话题（/speak/topic）：选一个话题，对方问一句、答一句，最后把几句回答连起来说。换掉 speak.three。话题的名字、对方的问题、示范在内容里（content/topics.json）。
 * 别处已经有的叫法直接用，这里不再写：选一个话题、昨天说过、点绿色的词（speak.three 的 pick、said、swap）；轮到你（practice.you）；可以这样回答（speak.sample）；别的说法（common.names.other）；自己判的三档（quiz.said）；录音（speak.record）。
 */
import { common } from './common';
import { reply } from './reply';

const { names } = common;

export const topic = {
  title: names.topic,
  /** 口语首页那一行，名字下面一句 */
  about: '对方问一句，你答一句，最后连起来说一遍',
  /** 选话题：每个话题名字下面。n：对方一共问几句 */
  count: (n: number) => `${n} 个问题`,

  /* ---------- 一问一答 ---------- */
  /** 【学习】对方那句上面的小字 */
  them: '对方问',
  /** 答不上来，先中文、再示范，跟听后回答一样 */
  hint: reply.hint, hinted: reply.hinted, model: reply.model,
  next: '下一个问题',

  /* ---------- 连起来说 ---------- */
  whole: {
    /** 【学习】大字 ／ 下面一句 */
    title: '连起来说一遍', about: '把刚才的几句回答连着说出来，中间不停',
    /** 说完一遍，听过示范：按钮 */
    again: '再说一遍',
  },

  /** 都说完了：标题 ／ 按钮，回去选话题。旁边是 common.exit */
  done: '这个话题聊完了', other: '换一个话题',
};
