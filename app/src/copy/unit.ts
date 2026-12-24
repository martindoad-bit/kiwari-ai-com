/** 小场景页（/unit/5.3），和常用句（/unit/5.3/phrases） */
import { common } from './common';

const { names } = common;

export const unit = {
  /** 首页也换成这一个小场景 */
  start: '听这些对话',
  /** 一行右边的书签（读屏） */
  laterFor: (title: string) => `${names.later}：${title}`,
  marks: { heard: '听过', said: `${names.retell}过` },

  /** 对话下面的几样 */
  extras: '想做再做',
  phrases: { name: names.phrases, about: '对方会怎么说，可以怎么答' },
  quick: { name: names.quick, about: '听一句，自己答一句', done: (n: number) => `答过 ${n} 句` },
  quiz: { name: names.quiz, fresh: (all: number) => `听一句，选答案，${all} 题`, count: (all: number, done: number, right: number) => (done ? `做过 ${done} 题，对 ${right} 题，共 ${all} 题` : `${all} 题`) },

  /** 跟打工有关的 */
  workNote: '打工前，先确认自己的在留资格能不能打工',
  next: '下一个',

  phrasePage: {
    title: names.phrases,
    /** 上面一排：选对方在问什么 */
    asksLabel: '对方在问什么',
    theirs: '对方会这样说，越往下越难',
    replies: '可以这样答',
    mine: '你要说的',
    mineAbout: '这几句你先开口',
    keywords: '关键词',
    keywordsAbout: '听到这几个词，就知道在说什么',
    playAll: '连着放一遍',
    stop: (n: number, all: number) => `停（第 ${n} 句，共 ${all} 句）`,
    empty: `这里没有${names.phrases}`,
  },
};
