/** 到处都用的字。名字只在 names 里写一次，别的文件从这里拿。规矩见 docs/文案.md */
import { LEVEL_NAME, type Want } from '../types';

/** 全 App 的叫法，一样东西只有一个名字 */
const names = {
  stream: '泛听',
  retell: '复述',
  follow: '跟着念',
  reply: '接对方的话',
  tell: '不看原文讲一遍',
  book: '学习本',
  later: '回头再听',
  phrases: '常用句',
  quick: '一问一答',
  quiz: '做题',
  records: '练习记录',
  settings: '设置',
  scenes: '场景',
};

/** 每个难度是什么样的对话：只说听得到的 */
const levels: Record<Want, { name: string; about: string }> = {
  1: { name: LEVEL_NAME[1], about: '一次只说一件事，说得也慢一点' },
  2: { name: LEVEL_NAME[2], about: '平常的速度，有时会多问一句' },
  3: { name: LEVEL_NAME[3], about: '会冒出没想到的事，比如没货、要改时间' },
  4: { name: LEVEL_NAME[4], about: '多半说得快，话只说一半，有的旁边很吵' },
  long: { name: '长对话', about: '一两分钟，一件事从头听到尾' },
};

export const common = {
  names,
  levels,

  tabs: { listen: '听', scenes: names.scenes, book: names.book },
  nav: '导航',
  /** 左上角的标志（读屏） */
  brand: 'Kiwari 首页',
  records: names.records,
  settings: names.settings,

  back: '返回',
  /** 弹层右上角的叉 */
  close: '关闭',
  /** 做题、一问一答左上角的叉 */
  exit: '退出',
  ok: '知道了',
  retry: '再试一次',
  fold: '收起',
  showMore: '再看一些',

  loading: '加载中…',
  failed: '没加载出来，看看网络再试',
  copyFailed: '没复制成，长按文字自己选一下',
  /** 记下来以后可以撤 */
  putBack: '放回来',

  /** 地址不对，或者那一段已经撤掉了 */
  noPage: '找不到这个页面',
  noClip: '找不到这段对话',
  toHome: '回首页',
  toScenes: '看全部场景',

  play: '播放',
  pause: '暂停',
  replay: '再听一遍',
  /** 回到这句开头；刚开头就再往前一句 */
  prevLine: '退一句',
  nextLine: '下一句',
  prevClip: '上一段',
  nextClip: '下一段',
  /** 喇叭按钮（读屏） */
  hear: (ja: string) => `听：${ja}`,
  stopHear: (ja: string) => `停：${ja}`,

  /** 对话里自己那一方 */
  you: '你',
  lineNo: (n: number) => `第 ${n} 句`,
  lineOf: (n: number, all: number) => `第 ${n} 句，共 ${all} 句`,
  /** 一段有多长 */
  length: (sec: number) => { const n = Math.round(sec), m = Math.floor(n / 60), s = n % 60; return !m ? `${s} 秒` : s ? `${m} 分 ${s} 秒` : `${m} 分钟`; },
  /** 收在后面的几段 */
  moreClips: (n: number) => `再看 ${n} 段`,

  showText: '看原文',
  hideText: '收起原文',
  /** 原文上面的两个开关 */
  kana: '标读音',
  zh: '中文',
  textOptions: '原文里带什么',

  speed: '倍速',
  speedNow: (x: number) => `倍速，现在 ${x} 倍`,

  /** 记到学习本。只有第一次用 keptFirst，以后按钮变成「记下了」就够 */
  keep: '记下来',
  kept: '记下了',
  /** 又点了一下「记下了」，可是这一条有备注、有 AI 的回答，或者又碰到过：不在这里删 */
  keptStay: '这一条在学习本里，要删去那里删',
  keptFirst: '记下来了，在「学习本」里',
  /** 只有图标的「记下来」（读屏） */
  keepLine: (ja: string) => `记下来：${ja}`,
  askAi: '问 AI',

  sound: {
    loading: '录音加载中…',
    /** 浏览器没让自己放 */
    blocked: '没放出来，再点一次',
    /** 来电话、被别的 App 打断 */
    cut: '刚才断了，再点一次',
    failed: '录音没放出来，看看网络再试',
    /** 连着放的时候坏了一句 */
    skipLine: '这句没放出来，先放下一句',
  },

  mic: {
    asking: '等你允许用麦克风',
    denied: '麦克风没开，去浏览器设置里打开，不录直接说也行',
    none: '没找到麦克风，不录直接说也行',
    busy: '麦克风正被别的 App 用着，不录直接说也行',
    /** 浏览器太老，或者地址不是 https */
    cannot: '这个浏览器录不了音，直接说就行',
    empty: '没录到声音，再录一次',
  },

  /** 哪一天。按早上 4 点换天 */
  day: {
    today: '今天',
    yesterday: '昨天',
    ago: (n: number) => (n === 2 ? '前天' : `${n} 天前`),
    /** 几条不是同一天的 */
    lately: '前几天',
    date: (month: number, day: number) => `${month} 月 ${day} 日`,
    dateYear: (year: number, month: number, day: number) => `${year} 年 ${month} 月 ${day} 日`,
  },

  /** 浏览器存不下，或者开着无痕模式 */
  lost: '记录没存进这台设备，关掉页面就没了。先去设置里存一份备份。',

  /** 只在 iPhone、iPad 的 Safari 里出现 */
  install: {
    title: '把 Kiwari 加到主屏幕',
    why: (device: string) => `一周没打开，${device} 会清掉这里的记录。加到主屏幕就不会。`,
    steps: ['在设置里点「存一份备份」', '点 Safari 的分享按钮，选「添加到主屏幕」（日语手机上是「ホーム画面に追加」）', '从主屏幕打开，在设置里点「用备份恢复」'],
  },

  /** 按钮上的键盘提示，只有带鼠标的设备显示 */
  spaceKey: '空格',
};
