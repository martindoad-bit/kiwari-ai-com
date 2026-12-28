// 【功能】
/** 播放页（/play）和小播放条 */
import { common } from './common';
import { practice } from './practice';
import { review } from './review';
import { talk } from './talk';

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
  /** 「换你说」轮到你，三句日文里选一句（docs/裁决.md 111）。「轮到你」「跟着说」在 now，「答对了」「没答对」在 quiz */
  turn: {
    /** 【学习】气泡里是「轮到你」和那句中文，这一行接着问。要选的，下面是三句日文和「不知道」；以前选对过、盖住让他自己说的，下面是「提示」。凑不齐三句的不出 */
    pick: '用日语怎么说？',
    /** 【学习】三句下面的小按钮：都不认识。点了等于没选对，可是不写「没答对」（docs/裁决.md 117）。跟练习里是同一个词 */
    unknown: practice.unknown,
    /** 【功能】按钮：隔天再来，选对过的那句盖住了，点了又出三句。跟和文桑聊里的是同一个词 */
    hint: talk.hint,
  },
  /** 一段放完 */
  end: {
    again: '再来一遍', mine: names.role, listen: '听一遍', next: '下一段',
    /** 拨到另一堆去：马上从那一堆里放起，后面一直是那一堆。往难的拨：到「稍难」写 hard，到「长对话」写 long。往回拨，不管回到哪一堆，都写 easy：从「长对话」回「稍难」写成「难一点」就反了 */
    easy: '简单点', hard: '难一点', long: names.long,
    /** 长对话放完，有题的才出：去做那三道题（/detail/5.L1）。不点也照样往下放 */
    detail: `做${names.detail}`,
    /** 这件事都放完了：绿的是练一练，旁边是同一个地方的下一件 */
    drill: names.drill, /** 后面跟那件事的名字 */ thing: '下一个：',
  },
  /** 一段放完问一句（docs/裁决.md 106）。题面是 phrases.saying，答对后再放的那句，上面写 names.other */
  quiz: {
    /** 【学习】选对了，字出来的时候。跟复习里的小签是同一个词 */
    right: review.mended.wrong,
    /** 【学习】选错了，出日文和中文、慢放一遍的时候 */
    wrong: review.tags.wrong,
    /** 【功能】选错了、点了「没听懂」，那句进了复习以后。真存进去了才出 */
    added: '已加入复习',
    /** 【学习】答满五句停下来的那一页，最上面的标题。不写几句：有时会多答一句才停 */
    title: '刚才这几句',
    /** 【学习】答满五句停下来，两栏的小标题：答对的、没答对和点了「没听懂」的 */
    got: names.got, lost: names.lost,
    /** 【功能】那一页底下的两个键：绿的接着放，旁边的回首页。不是练习，不写「结束练习」 */
    more: names.resume, leave: '结束',
  },
  nothing: '没有正在播放的对话',
  /** 小播放条（读屏） */
  open: (what: string) => `回到播放页：${what}`,
};
