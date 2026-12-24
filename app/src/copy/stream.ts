/** 泛听（/stream） */
import { common } from './common';

const { names } = common;

export const stream = {
  title: names.stream,

  source: {
    label: '放哪些',
    /** 首页选好的那个范围 */
    here: (place: string, level: string) => `${place}，${level}`,
    heard: '听过的',
    later: `${names.later}的`,
    notes: `${names.book}里的句子`,
    notesAbout: '每句放两遍',
    /** 只放学习本里的一栏：单词、说法、句子 */
    notesOf: (tab: string) => `${names.book}里的${tab}`,
    /** 只放最近一天记的。when 是「昨天」「前天」「5 天前」 */
    notesOn: (when: string) => `${when}记的`,
    clips: (n: number) => `${n} 段`,
    lines: (n: number) => `${n} 句`,
    /** 选不了的时候，写在数字的位置 */
    none: '还没有',
  },

  prev: common.prevClip,
  next: common.nextClip,
  /** 放学习本里的句子时 */
  prevLine: '上一句',
  nextLine: common.nextLine,
  later: names.later,
  showText: common.showText,
  hideText: common.hideText,
  place: (n: number, all: number) => `第 ${n} 段，共 ${all} 段`,
  placeLine: common.lineOf,

  timer: {
    label: '定时停',
    off: '一直放',
    after: (min: number) => `${min} 分钟后`,
    left: (min: number) => (min < 1 ? '放完这段就停' : `${min} 分钟后停`),
    done: '时间到，停下来了',
  },

  /** 原文下面：去能放慢、一句一句放的那一页 */
  slowly: '慢慢听这段',

  /** 半路没网，还没停下 */
  waiting: '没网，连上以后接着放',
  /** 连着几段都放不出来，停下了 */
  failed: common.sound.failed,
};
