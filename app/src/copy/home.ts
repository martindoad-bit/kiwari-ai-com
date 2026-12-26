// 【功能】
/** 首页 */
import type { What, When } from '../review/home';
import { common } from './common';
import { place } from './place';

const { names } = common;
const WHEN: Record<When, string> = { 1: '昨天', 2: '前天', days: '前几天', long: '前一阵' };
const WHAT: Record<What, string> = { ear: `${names.lost}的句子`, say: `${names.unsaid}的句子`, word: '不认识的词', keep: `${names.keep}的内容`, did: '练过的内容' };

export const home = {
  /** 光看名牌想不到里面有什么的，下面补一行小字，两三个词。大场景的号 → 小字 */
  subs: { 0: '数字、片假名', 1: '超市、衣服', 3: '聊天', 4: '打车、酒店', 6: '快递、报修', 8: '紧急情况', 10: '打电话', 11: '手续、手机卡', 12: '租房', 15: '洗衣、健身' } as Record<string, string>,
  /** 木头卡片底下多出来的一行，有才出。日子得是真的那天 */
  tryNew: (name: string) => `${name}，${place.tryNew}`,
  last: (what: What, when: When) => `${WHEN[when]}${WHAT[what]}`,

  /** 【提示】没网，一处都没下载过 */
  off: '没网，连上再听',
  /** 【提示】没网，有下载过的地方，别的都暗着 */
  lit: '没网，亮着的能听',

  /** 读屏 */
  map: '街区',
  others: '其他地方',
  spot: (sign: string, sub?: string) => (sub ? `${sign}，${sub}` : sign),
};
