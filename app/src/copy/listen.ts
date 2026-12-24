/** 听一段（/listen、/play），和都听过了那一屏。原文展开以后的字在 study.ts */
import { common } from './common';

const { names } = common;

export const listen = {
  /** 底部左边：没展开原文 ／ 展开以后 */
  showText: common.showText,
  retell: names.retell,
  /** 底部右边，主按钮 */
  next: common.nextClip,
  /** 展开以后，左上角的返回是收起原文（读屏） */
  hideText: common.hideText,
  /** 右上角 */
  later: names.later,
  /** 第一次点「回头再听」：说一声去哪找。以后只看图标变没变 */
  laterFirst: `在「${names.book}」的「${names.later}」里`,

  /** 浏览器没让自己放时，场合下面的一行 */
  tapToPlay: '点一下，开始放',
  loading: common.sound.loading,

  /** 听完，这段里有学习本里的东西 */
  met: (xs: string[]) => `这段里有你记过的${xs.slice(0, 2).map((x) => `「${x}」`).join('')}${xs.length > 2 ? `等 ${xs.length} 个` : ''}`,

  /** 从场景、搜索、学习本进来的，后面没有了 */
  last: '后面没有了',

  /** 这个范围全听过一遍 */
  allHeard: {
    title: (place: string, level: string) => `「${place}」的「${level}」都听过了`,
    again: common.replay,
    /** 写出难一点的那个叫什么；没有更难的就不出 */
    harder: (level: string) => `听难一点的「${level}」`,
    place: '换个场景',
  },

  /** 读屏 */
  aria: {
    player: '播放',
    lines: '从哪一句开始放',
    from: (n: number, who: string) => `从第 ${n} 句放，${who}说的`,
  },
};
