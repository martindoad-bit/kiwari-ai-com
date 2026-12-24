/** 岛上：接着听、街区地图、别的地方 */
import { common } from './common';

const { names } = common;

export const home = {
  /** 只有第一次打开才有这一句 */
  first: '点一处，听听那里的人在说什么',

  resume: names.resume,
  /** 停在哪：「诊所，停在第 8 句」。还没放过一句的只写名牌 */
  at: (sign: string, line: number) => (line > 1 ? `${sign}，停在第 ${line} 句` : sign),
  /** 上次放完了停下的，点了从头放 */
  ended: (sign: string, book: boolean) => (book ? `${sign}，从头放` : `${sign}，这段再听一遍`),
  /** 不是对话，是一件事的各种问法：「定食屋，对方会怎么说」 */
  made: (sign: string, what: string) => `${sign}，${what}`,

  /** 读屏：地图、名牌（「诊所，看病」） */
  map: '街区地图',
  spot: (sign: string, name: string) => `${sign}，${name}`,
  others: '别的地方',

  /** 卡片下面一排：没听完的，和常听的几组。点一组就放 */
  half: (n: number) => `没听完的 ${n} 段`,
  strip: names.often,
  playGroup: (name: string) => `${names.playThese}：${name}`,
  /** 读屏：存在手机里的 */
  saved: '没网也能听',

  /** 一行小字入口，有才出 */
  mine: '你听过、记过的',
  heard: (n: number) => `${names.heard} ${n} 段`,
  later: (n: number) => `${names.later}的 ${n} 段`,
  book: (n: number) => `${names.book}里的 ${n} 条`,
};
