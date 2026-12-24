/** 我的（/me）、听过的（/records）、下载（/downloads） */
import { common } from './common';

const { names } = common;
/** 要不要下、删哪个，看这个数 */
const mb = (kb: number) => `${Math.max(1, Math.round(kb / 1024))} MB`;

export const records = {
  title: names.records,
  half: names.half,
  /** 很早以前听的，没留下日子 */
  before: '更早',
  empty: '还没听过',
  start: '去听一段',

  me: names.me,

  known: {
    title: names.known,
    empty: '还没有会了的',
    /** 最上面：以前按过没听懂、没说出来的那几句 */
won: { ear: `以前${names.lost}，现在${names.got}`, say: `以前${names.unsaid}，现在${names.saidIt}`, wrong: '以前没答对，现在答对了' },
    /** 读屏：熟了的事 */
    doneOf: (unit: string) => `${unit}，熟了`,
  },

  save: {
    title: names.download,
    size: mb,
    /** 按钮（读屏）：下载便利店 */
    get: (place: string) => `${names.download}${place}`,
    stopOf: (place: string) => `停下：${place}`,
    done: '已下载',
    /** 下好过，后来内容换了一版 */
    newer: '有更新',
    /** 点了垃圾桶，再点这个才删 */
    drop: (kb: number) => `删除 ${mb(kb)}`,
    dropOf: (place: string) => `删除${place}`,
    /** 以前一段一段挑着存的 */
    loose: '零散的几段',
    offline: '没网',
    full: (kb: number) => `放不下了，要空出 ${mb(kb)}`,
    /** 没网，又什么都没下 */
    nothing: '没网，连上再下载',
  },
};
