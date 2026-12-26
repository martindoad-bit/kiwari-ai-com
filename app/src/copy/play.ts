// 【功能】
/** 播放页（/play）和小播放条 */
import { common } from './common';

const { names } = common;

export const play = {
  /** 字给到哪 */
  text: { name: '显示文字', none: '不显示', ja: '日文', zh: '日文和中文', kana: common.kana },
  /** 顶上的「⋯」（读屏） */
  more: '更多',
  menu: { list: '播放列表', loop: names.loop, stop: names.stopEach, timer: names.timer, tell: names.retell, keep: '收藏对话', kept: names.kept },
  /** 播放列表里的小标题：哪件事、哪一堆 */
  pile: (thing: string, pile: string) => `${thing} · ${pile}`,
  timers: { off: '关', min: (n: number) => `${n} 分`, clip: '播完本段' },

  modes: { name: '播放方式', listen: names.listen, echo: names.echo, role: names.role },
  paces: { slow: names.slow, normal: names.normal, fast: names.fast, /** 读屏 */ now: (x: string) => `说话速度：${x}` },
  /** 中间的大按钮（读屏）。只有「说完了」写在按钮上 */
  main: { play: common.play, pause: common.pause, said: '说完了', again: '再来一遍', retry: common.retry },
  strip: '播放进度',
  at: common.lineNo,

  /** 【提示】除了头两个，都是出了事 */
  now: {
    turn: '轮到你', echo: '跟着说',
    /** 中间的大按钮这时是「再试一次」 */
    failed: '没放出来，看看网络，再点一次',
    /** 手机显示有网、可是连不过来的时候也出，所以不说「没网」 */
    offline: '没连上网，连上后继续播放', slow: '网络有点慢，还在加载',
    stored: '没连上网，先播放已下载的对话', skipped: '有一句没放出来，先跳过了', gone: '有一段没放出来，先跳过了',
  },
  /** 一段放完 */
  end: {
    again: '再来一遍', mine: names.role, listen: '听一遍', next: '下一段',
    /** 拨到另一堆去：马上从那一堆里放起，后面一直是那一堆 */
    easy: '简单一点', hard: '难一点',
    /** 这件事都放完了：绿的是练一练，旁边是同一个地方的下一件 */
    drill: names.drill, /** 后面跟那件事的名字 */ thing: '下一个：',
  },
  nothing: '没有正在播放的对话',
  /** 小播放条（读屏） */
  open: (what: string) => `回到播放页：${what}`,
};
