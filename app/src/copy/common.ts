// 【功能】
/** 到处都用的字。名字只在 names 里写一次，别的文件从这里拿。规矩见 docs/文案.md */
/** 全 App 的叫法，一样东西只有一个名字 */
const names = {
  /* 词表：docs/产品设计.md 第 1 节。一样东西只有一个名字，别的叫法一律不用 */
  review: '复习', me: '我的', search: '搜索', settings: '设置', download: '下载',
  /** 「我的」里的一行，点了是那张地图；那一页的标题也是它。下面不带小字 */
  atlas: '图鉴',
  keep: '收藏', kept: '已收藏',
  start: '开始听', resume: '继续听', mix: '随机播放', heard: '收听记录', known: '已掌握', half: '未听完', /** 一件事的两堆对话。全 App 一个开关，拨在哪就放哪一堆 */ easy: '简单', hard: '稍难',
  listen: '听', echo: '跟读', role: '换你说', stopEach: '逐句暂停', loop: '单段循环', timer: '定时关闭', retell: '复述',
  slow: '慢', normal: '原速', fast: '快',
  lost: '没听懂', got: '听懂了', unsaid: '没说出来', saidIt: '说出来了',
  /** 【学习】 */ phrases: '对方常说', /** 【学习】 */ mine: '你可以说', /** 播放页那个键；按了「没听懂」，对方换的那句简单的，上面的小字也是它 */ other: '别的说法', drill: '练一练',
  /** 按了「没听懂」，没有别的说法，慢放一遍 */
  slower: '慢放',
  /** 【学习】选意思的题，写在选项上面，正上方就是那句录音。选项用 askSaid（phrases.ts）：「这句话是什么意思？」「问你要不要袋子」，连着念得通 */
  saying: '这句话是什么意思？',
  /** 【学习】没有人问话、只有广播和机器的地方才有 */
  words: '会听到的词',
  startReview: '开始复习', hands: '连续播放', again: '再来一组', leave: '结束练习', noMore: '不再复习',
  records: '收听记录',
  /** 【学习】答「はい」会答反：这一句答了等于什么。「行」「不行」只有约朋友见面在用，跟朋友说うん */
  yes: (means: string) => `「${/^不?行$/.test(means) ? 'うん' : 'はい'}」＝ ${means}`,
  /** 【学习】录自己的，跟原句对着听 */
  record: '录音对比',
  wen: '文桑', askWen: '问 AI 文桑', talkWen: '和文桑聊',
};

export const common = {
  /** App 的名字 */
  app: '波波岛日语',
  names,

  tabs: { home: '首页', review: names.review, me: names.me },
  nav: '导航',
  /** 左上角的标志（读屏） */
  brand: '波波岛日语，回首页',

  back: '返回',
  /** 弹层右上角的叉 */
  close: '关闭',
  /** 做题、一问一答左上角的叉 */
  exit: '退出',
  retry: '再试一次',
  fold: '收起',
  showMore: '展开更多',

  loading: '加载中…',
  /** 【提示】 */
  failed: '没加载出来，看看网络',
  /** 【提示】没网，眼前要听的又没存：播放页、地方页、找，都是这一句。can 后面跟着存了的几处，点了就去 */
  offline: { clip: '这段没下载，有网再听' },
  /** 【提示】 */
  copyFailed: '没复制成，长按文字自己选一下',

  /** 【提示】有一页画不出来。底下是「回首页」 */
  broke: '这一页没打开，学习记录还在',
  /** 地址不对，或者那一段已经撤掉了 */
  noPage: '找不到这个页面',
  noClip: '找不到这段对话',
  toHome: '回首页',

  play: '播放',
  pause: '暂停',
  replay: '再听一遍',
  /** 回到这句开头；刚开头就再往前一句 */
  prevLine: '上一句',
  nextLine: '下一句',
  /** 喇叭按钮（读屏） */
  hear: (ja: string) => `听：${ja}`,
  stopHear: (ja: string) => `停：${ja}`,

  /** 对话里自己那一方 */
  you: '你',
  lineNo: (n: number) => `第 ${n} 句`,

  kana: '显示假名',
  /** 「看意思」的图标取第一个字 */
  zh: '中文',

  /** 【提示】 */
  sound: {
    /** 浏览器没让自己放 */
    blocked: '没放出来，再点一次',
    /** 来电话、被别的 App 打断 */
    cut: '刚才断了，再点一次',
    failed: '没放出来，看看网络',
  },

  /** 【提示】 */
  mic: {
    asking: '等你允许用麦克风',
    denied: '麦克风没开。去浏览器设置里打开，不录也行',
    none: '没找到麦克风，直接说就行',
    busy: '别的 App 在用麦克风，直接说就行',
    /** 浏览器太老，或者地址不是 https */
    cannot: '这个浏览器录不了音，直接说就行',
    empty: '没录到声音，再录一次',
    /** 说的话变成字，用的是浏览器的识别：点之前就要写清。who：做浏览器的公司 */
    sent: (who: string) => `你说的话会交给 ${who} 变成文字`,
  },

  /** 哪一天。按早上 4 点换天 */
  day: {
    today: '今天',
    yesterday: '昨天',
    ago: (n: number) => (n === 2 ? '前天' : `${n} 天前`),
    date: (month: number, day: number) => `${month} 月 ${day} 日`,
    dateYear: (year: number, month: number, day: number) => `${year} 年 ${month} 月 ${day} 日`,
  },

  /** 【提示】浏览器存不下，或者开着无痕模式 */
  lost: '学习记录没存住，关掉就没了。先去设置里备份。',
};
