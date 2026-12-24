/** 播放页（/play）和小播放条 */
import { common } from './common';

const { names } = common;

export const play = {
  /** 字给到哪 */
  text: { name: '显示文字', none: '不显示', ja: '日文', zh: '日文和中文', kana: common.kana },
  /** 顶上的「⋯」（读屏） */
  more: '更多',
  menu: { list: '播放列表', loop: names.loop, stop: names.stopEach, timer: names.timer, tell: names.retell, keep: '收藏这段', kept: names.kept },
  /** 播放列表里的小标题：哪件事、哪一堆 */
  pile: (thing: string, pile: string) => `${thing} · ${pile}`,
  timers: { off: '关', min: (n: number) => `${n} 分`, clip: '放完这段' },

  modes: { name: '怎么放', listen: names.listen, echo: names.echo, role: names.role },
  paces: { slow: names.slow, normal: names.normal, fast: names.fast, /** 读屏 */ now: (x: string) => `说话速度：${x}` },
  /** 中间的大按钮（读屏）。只有「说完了」写在按钮上 */
  main: { play: common.play, pause: common.pause, said: '说完了', again: '再来一遍', retry: common.retry },
  strip: '放到哪一句',
  at: common.lineNo,

  now: {
    turn: '轮到你', echo: '跟着说',
    failed: '没放出来',
    /** 手机显示有网、可是连不过来的时候也出，所以不说「没网」 */
    offline: '没连上，连上了接着放', slow: '网慢，还在等',
    stored: '没连上，先放下载好的', skipped: '有一句没放出来', gone: '这段没放出来',
  },
  /** 一段放完 */
  end: {
    again: '再来一遍', mine: names.role, listen: '听一遍', next: '下一段',
    /** 拨到另一堆去：马上从那一堆里放起，后面一直是那一堆 */
    easy: '容易点', hard: '难一点',
    /** 这件事都放完了：绿的是练一练，旁边是同一个地方的下一件 */
    drill: names.drill, /** 后面跟那件事的名字 */ thing: '下一件：',
  },
  nothing: '还没有在放的',
  /** 小播放条（读屏） */
  open: (what: string) => `回到播放页：${what}`,
};
