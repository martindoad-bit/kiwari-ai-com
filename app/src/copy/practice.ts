// 【学习】
/** 练一练、练说、试 5 句、寺子屋的题 */
import { common } from './common';
import { reply } from './reply';

export const practice = {
  /** 三个选项都不像 */
  missed: common.names.lost,
  /** 看着选的题 */
  unknown: '不知道',
  /** 【功能】 */
  next: '下一句',
  /** 最后一句的 */
  last: '练完了',
  /** 试 5 句，过了，离开。没过的写「结束练习」【功能】 */
  done: '完成',
  /** 轮到你开口 */
  you: '轮到你',
  /** 不等那三秒 */
  model: reply.model,
  /** 练完：看着选的，没选对的几句 */
  shaky: '需要再练',
  /** 一件事过了，盖上樱花 */
  passed: '练熟了',

  /** 读屏 */
  aria: { path: (n: number) => `第 ${n} 句`, hidden: '文字已隐藏', opts: common.names.saying, right: '对', wrong: '不对' },
  /** 说话多快，点一下换一档（读屏） */
  pace: (now: string) => `说话速度：${now}`,
  names: { slow: common.names.slow, normal: common.names.normal, fast: common.names.fast },
};
