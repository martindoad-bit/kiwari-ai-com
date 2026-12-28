// 【功能】
/** 首页 */
import type { What, When } from '../review/home';
import { basics } from './basics';
import { common } from './common';
import { place } from './place';

const { names } = common;
const WHEN: Record<When, string> = { 1: '昨天', 2: '前天', days: '前几天', long: '前一阵' };
const WHAT: Record<What, string> = { ear: `${names.lost}的句子`, say: `${names.unsaid}的句子`, word: '不认识的词', keep: `${names.keep}的内容`, did: '练过的内容' };

export const home = {
  /**
   * 名牌下面的一行小字，两三个词。方图的六个字以内（再长，窄屏和大字会出框），寺子屋那条宽，七个字。大场景的号 → 小字。三种用处：
   * 名牌是日本街上的招牌（交番、役所、不动产、寺子屋、定食屋），小字用中文说它是什么；
   * 里头还有招牌以外的（便利店这一格还装着超市），开头写「和」，跟名牌连成一句：「便利店，和超市、衣服」，不写就像便利店里卖超市；别的，写在里头做什么
   */
  subs: { 0: '学数字、片假名', 1: '和超市、衣服', 2: '餐厅、咖啡店', 3: '聊天', 4: '和打车、酒店', 6: '快递、报修', 8: '派出所、急救', 10: '打电话', 11: '区政府、手机', 12: '租房中介', 15: '和洗衣、健身' } as Record<string, string>,
  /** 方图上面的小标题，按生活分组 */
  groups: { eat: '吃饭、购物', out: '出门', sick: '看病、紧急情况', house: '家里、邻居', paper: '办手续', work: '工作' },
  /** 新用户的大卡，名字底下的一行：没听懂怎么办。只说马上看得见的好处，加入复习的事按了以后再说 */
  first: `哪句没听懂，点「${names.lost}」看中文`,
  /** 大卡底下多出来的一行，有才出。日子得是真的那天。点了直接开始复习，所以开头写「复习」：只写「昨天没听懂的句子」，会当成点了是看一张单子 */
  tryNew: (name: string) => `${name}，${place.tryNew}`,
  last: (what: What, when: When) => `${names.review}${WHEN[when]}${WHAT[what]}`,

  /**
   * 大卡下面并排的两个入口，名字是 names.basics、names.speak，这里是名字下面的一行小字。
   * course：一节都没学过写 about；学过的写下一节的标题（在课程的内容里）；都学完了写 done。读不到课程的时候也写 about
   */
  course: { about: '学常用的词和句子', next: (title: string) => `下一节：${title}`, done: '全部学完了' },
  speak: '先自己说，再听示范',

  /**
   * 最近一次做的是学课：大卡换成下一节课，「课程」那一块换成听对话。
   * lesson：大卡的标题和键，跟平时的「便利店 · 结账」一个写法；标题下面的小字用那一节教的那一处（内容里的 point），跟课程页一样。
   * talk：那一块的名字和下面的小字。go 是平时写在大卡键上的那几个字（继续听、开始听、练一练、再听一遍），name 是那件事：「继续听：便利店 · 结账」
   */
  lesson: { title: (title: string) => `${names.basics} · ${title}`, start: basics.card.start, /** 这一节学到一半，键换成它 */ resume: basics.card.resume },
  talk: { name: place.clips, line: (go: string, name: string) => `${go}：${name}` },

  /** 【提示】没网，一处都没下载过 */
  off: '没网，连上再听',
  /** 【提示】没网，有下载过的地方，别的方图都暗着 */
  lit: '没网，亮着的能听',

  /** 读屏 */
  spot: (sign: string, sub?: string) => (sub ? `${sign}，${sub}` : sign),
};
