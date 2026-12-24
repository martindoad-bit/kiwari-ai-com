/** 搜索（/search） */
import { common } from './common';

const { names } = common;

export const find = {
  title: names.search,
  clear: '清空',
  /** 没打字的时候 */
  past: '最近搜过',

  /** 点开一句以后 */
  toClip: '去那段对话',
  /** 一样的没有，听着差不多的 */
  near: '听着像的',
  /** 中文没有，退一步找有这几个字的 */
  part: (q: string) => `有「${q}」的`,
  none: '没找到',
  failed: common.failed,

  /** 读屏 */
  asks: names.phrases, lines: '句子', words: '词', clips: '对话', units: '去哪里',
  openWord: (ja: string, zh: string) => `${ja}，${zh}`,

  /** 问文桑：打的中文 ／ 打的日文 */
  howTo: `问${names.wen}怎么说`,
  mean: `问${names.wen}什么意思`,
  more: '换几种',
};
