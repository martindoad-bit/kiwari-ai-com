/** 到处都用的字。名字只在 names 里写一次，别的文件从这里拿。规矩见 docs/文案.md */
import { LEVEL_NAME, type Want } from '../types';

/** 全 App 的叫法，一样东西只有一个名字 */
const names = {
  /** 四种放法 */
  flow: '连着听', stop: '一句一停', echo: '跟读', role: '接话',
  /** 播放页自己的名字：标签页上、小播放条的读屏 */
  play: '播放页',
  fine: '细调',
  list: '播放列表',
  pick: '挑对话',
  /** 放一张看得见的列表 */
  playThese: '听这些',
  resume: '接着听',
  wen: '文桑',
  askWen: '问文桑',
  talk: '接着聊',
  talkWen: '找文桑聊',
  tell: '讲一遍',
  howToSay: '日语怎么说',
  book: '手帐',
  later: '回头再听',
  /** 挑好了留着的几组 */
  often: '常听的',
  heard: '听过的',
  phrases: '对方会怎么说',
  mine: '你要说的',
  /** 没有人问话、只有广播和机器的地方才有 */
  words: '会听到的词',
  quick: '一问一答',
  quiz: '做题',
  save: '存到手机',
  records: '听过的',
  settings: '设置',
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
  /** App 的名字 */
  app: '波波岛日语',
  names,
  levels,

  tabs: { home: '岛上', find: '找', book: names.book },
  nav: '导航',
  /** 左上角的标志（读屏） */
  brand: '波波岛日语，回岛上',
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
  /** 没网，眼前要听的又没存：播放页、地方页、找，都是这一句。can 后面跟着存了的几处，点了就去 */
  offline: { clip: '没网，这段没存', here: '没网，这里没存', part: (n: number) => `没网，这里存了 ${n} 段`, can: '能听的：', none: '连上以后再听', off: '没网，' },
  copyFailed: '没复制成，长按文字自己选一下',
  /** 记下来以后可以撤 */
  putBack: '放回来',

  /** 有一页画不出来 */
  broke: '这一页没打开',
  /** 地址不对，或者那一段已经撤掉了 */
  noPage: '没有这一页',
  noClip: '找不到这段对话',
  toHome: '回岛上',
  toScenes: '去找别的',

  play: '播放',
  pause: '暂停',
  replay: '再听一遍',
  /** 回到这句开头；刚开头就再往前一句 */
  prevLine: '上一句',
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
  /** 一共约多久：一站车、一趟车能不能听完，看这个。久了只说到半小时 */
  about: (sec: number) => { const m = Math.round(sec / 60), h = Math.round(sec / 1800) / 2; return m < 1 ? '不到 1 分钟' : m < 90 ? `约 ${m} 分钟` : `约 ${Math.floor(h)} ${h % 1 ? '个半小时' : '小时'}`; },
  /** 收在后面的几段 */
  moreClips: (n: number) => `再看 ${n} 段`,

  kana: '标读音',
  /** 「看意思」的图标取第一个字 */
  zh: '中文',

  speed: '倍速',
  speedNow: (x: number) => `倍速，现在 ${x} 倍`,

  /** 记到手帐。只有第一次用 keptFirst，以后按钮变成「记下了」就够 */
  keep: '记下来',
  kept: '记下了',
  /** 又点了一下「记下了」，可是这一条有备注、有 AI 的回答，或者又碰到过：不在这里删 */
  keptStay: '要删，去「手帐」里删',
  keptFirst: '记下来了，在「手帐」里',
  /** 只有图标的「记下来」（读屏） */
  keepLine: (ja: string) => `记下来：${ja}`,
  askAi: names.askWen,

  sound: {
    loading: '录音加载中…',
    /** 浏览器没让自己放 */
    blocked: '没放出来，再点一次',
    /** 来电话、被别的 App 打断 */
    cut: '刚才断了，再点一次',
    failed: '录音没放出来，看看网络再试',
  },

  mic: {
    asking: '等你允许用麦克风',
    denied: '麦克风没开，去浏览器设置里打开，不录直接说也行',
    none: '没找到麦克风，不录直接说也行',
    busy: '麦克风正被别的 App 用着，不录直接说也行',
    /** 浏览器太老，或者地址不是 https */
    cannot: '这个浏览器录不了音，直接说就行',
    empty: '没录到声音，再录一次',
    /** 录之前说一声。录的只在这一页 */
    kept: '录下来的不会传出去，离开这页就删掉',
    /** 说的话变成字，用的是浏览器的识别：点之前就要写清 */
    sent: '用说的，声音会传给做浏览器的公司',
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
    title: '把波波岛加到主屏幕',
    why: (device: string) => `一周没打开，${device} 会清掉这里的记录。加到主屏幕就不会。`,
    steps: ['在设置里点「存一份备份」', '点 Safari 的分享按钮，选「添加到主屏幕」（日语手机上是「ホーム画面に追加」）', '从主屏幕打开，在设置里点「用备份恢复」'],
  },

  /** 按钮上的键盘提示，只有带鼠标的设备显示 */
  spaceKey: '空格',
};
