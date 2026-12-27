// 【功能】
/** 播放页中间：一句的工具、原文最后那一块 */
import { common } from './common';

const { names } = common;

export const lines = {
  /** 盖着的一句（读屏） */
  hidden: (n: number, who: string) => `第 ${n} 句${who ? `，${who}` : ''}`,
  /** 长对话里换地方的那一行，点了从那里放（读屏） */
  gap: (text: string) => `从这里放：${text}`,
  /** 一句的「⋯」（读屏），点出来的那几行上面也写它 */
  one: '这一句',
  tools: { label: (n: number) => `第 ${n} 句`, other: names.other, keep: names.keep, kept: names.kept, dictate: '听写', record: names.record, ask: names.askWen, from: '从这句播放', copy: '复制', copied: '已复制' },

  record: {
    title: names.record,
    original: '听原句', start: '录音', stop: '停', again: '重录', mine: '听录音', both: '轮流听',
    /** 录着的时候（读屏） */
    going: (sec: number) => `停，录了 ${sec} 秒`,
    /** 【提示】第一次录之前说一声 */
    note: '录音不上传，也不保存',
  },
  /** 【学习】 */
  dictate: {
    title: '听写',
    /** 读屏 */
    box: '听到什么打什么',
    again: '再听一遍', check: '对答案', retry: '再写一次', next: common.nextLine,
    right: '都听出来了',
    /** 只给读屏：眼睛看得见的，底下已经标了颜色、划掉了 */
    missed: '没听出来的：', extra: '多写的：',
    typed: '你写的：',
    /** 打的是完整的说法，后面跟录音里那几个字 */
    short: '意思对，录音里说的是短的：',
    far: '跟这句对不上',
  },
  others: {
    title: names.other,
    /** 【学习】 */
    answers: '怎么回答？',
  },
  /** 【学习】原文最后 */
  tail: { picks: '常用表达' },
};
