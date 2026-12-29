// 【功能】
/**
 * 口语 · 聊一个话题（/speak/topic）：选一个话题，对方问一句、答一句，最后把几句回答连起来说。换掉 speak.three。话题的名字、对方的问题、示范在内容里（content/topics.json）。
 * 别处已经有的叫法直接用，这里不再写：轮到你（practice.you）；可以这样回答（speak.sample）；别的说法（common.names.other）；自己判的三档（quiz 的 say、rule）；录音（speak.record）。
 */
import { common } from './common';
import { reply } from './reply';

const { names } = common;

export const topic = {
  title: names.topic,
  /** 口语首页那一行（speak.levels.topic），名字下面一句。旁边就是「和文桑聊」，所以写清聊的是什么：聊自己的事，不是办事 */
  about: '聊聊天气、周末，一问一答',
  /** 选话题那一屏的标题 */
  pick: '选一个话题',
  /** 每个话题名字下面。n：对方一共问几句 */
  count: (n: number) => `${n} 个问题`,
  /** 说过的话题，右边的小字。day 是 common.day 里的写法。话题的名字里就有「昨天」「今天」，光写哪天会当成名字的一部分：「昨天的晚饭　昨天」 */
  said: (day: string) => `${day}说过`,

  /* ---------- 一问一答 ---------- */
  /** 【学习】对方那句上面的小字 */
  them: '对方问',
  /** 答不上来，先中文、再示范，跟听后回答一样 */
  hint: reply.hint, hinted: reply.hinted, model: reply.model,
  next: '下一个问题',
  /** 【学习】示范下面一句：绿底的词能点 ／ 点开以后，几个可以换的词上面的小标题。两句是同一个说法 */
  swap: '点绿色的词，换成自己的情况', own: '换成自己的情况',

  /* ---------- 连起来说 ---------- */
  whole: {
    /** 【学习】大字 ／ 下面一句 */
    title: '连起来说一遍', about: '把刚才的几句连着说出来，想不起来就点灯泡',
    /** 说完一遍，听过示范：按钮 */
    again: '再说一遍',
  },
  /** 【学习】说完一遍以后，几句示范上面的小标题 */
  sample: '示范',
  /** 【学习】都说完了，对方可以被反问的那一句上面的小标题。话题里有这一句的才出 */
  back: { sample: '再问问对方' },

  /** 都说完了：标题 ／ 按钮，回去选话题。旁边是 common.exit */
  done: '这个话题聊完了', other: '换一个话题',
};
