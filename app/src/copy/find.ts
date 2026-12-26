// 【功能】
/** 搜索（/search） */
import { common } from './common';

const { names } = common;

export const find = {
  title: names.search,
  clear: '清空',
  /** 没打字的时候 */
  past: '搜索历史',

  /** 点开一句以后 */
  toClip: '查看原对话',
  /** 一样的没有，听着差不多的 */
  near: '发音相近',
  /** 中文没有，退一步找有这几个字的 */
  part: (q: string) => `包含「${q}」`,
  none: '没有找到结果',
  failed: common.failed,

  /** 读屏 */
  asks: names.phrases, lines: '句子', words: '词', clips: '对话', units: '相关练习',
  openWord: (ja: string, zh: string) => `${ja}，${zh}`,

  /** 问文桑：打的中文 ／ 打的日文 */
  howTo: `问${names.wen}怎么说`,
  mean: `问${names.wen}什么意思`,
  more: '换一批',
};
