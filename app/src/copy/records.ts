// 【功能】
/** 我的（/me）、收听记录（/records）、下载（/downloads） */
import { common } from './common';
import { practice } from './practice';

const { names } = common;
/** 要不要下、删哪个，看这个数 */
const mb = (kb: number) => `${Math.max(1, Math.round(kb / 1024))} MB`;

export const records = {
  title: names.records,
  half: names.half,
  /** 很早以前听的，没留下日子 */
  before: '更早',
  empty: '还没有收听记录',
  start: '去听对话',

  me: names.me,

  known: {
    title: names.known,
    empty: '复习时多次答对的句子会出现在这里',
    /** 【学习】最上面：以前按过没听懂、没说出来的那几句 */
    won: { ear: `以前${names.lost}，现在${names.got}`, say: `以前${names.unsaid}，现在${names.saidIt}`, wrong: '以前没答对，现在答对了' },
    /** 读屏：熟了的事 */
    doneOf: (unit: string) => `${unit}，${practice.passed}`,
  },

  save: {
    title: names.download,
    size: mb,
    /** 按钮（读屏）：下载便利店 */
    get: (place: string) => `${names.download}${place}`,
    stopOf: (place: string) => `停止下载${place}`,
    done: '已下载',
    /** 下好过，后来内容换了一版 */
    newer: '有更新',
    /** 点了垃圾桶，再点这个才删 */
    drop: (kb: number) => `删除 ${mb(kb)}`,
    dropOf: (place: string) => `删除${place}`,
    /** 单词、句子、变形，下载页上的一行（聊一个话题的三十个也在里面，少，不写）。写明是录音：字本来就跟着 App 走；点删除的时候，也不会以为学过的单词要没了 */
    words: `${names.vocab}、${names.sentences}、变形的录音`,
    /** 以前一段一段挑着存的 */
    loose: '单独下载的对话',
    /** 【提示】 */
    offline: '没网，连上再下载',
    /** 【提示】 */
    full: (kb: number) => `手机空间不够，空出 ${mb(kb)} 再下载`,
    /** 【提示】没网，又什么都没下 */
    nothing: '没网，连上再下载',
  },
};
