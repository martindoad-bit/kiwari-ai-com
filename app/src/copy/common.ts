// 【功能】
/** 到处都用的字。名字只在 names 里写一次，别的文件从这里拿。规矩见 docs/文案.md */
/** 全 App 的叫法，一样东西只有一个名字 */
const names = {
  /* 词表：docs/产品设计.md 第 1 节。一样东西只有一个名字，别的叫法一律不用 */
  review: '复习', me: '我的', search: '搜索', settings: '设置', download: '下载',
  /** 「我的」里的一行，点了是那张地图；那一页的标题也是它。下面不带小字 */
  atlas: '图鉴',
  keep: '收藏', kept: '已收藏',
  start: '开始听', resume: '继续听', mix: '随机播放', heard: '收听记录', known: '已掌握', half: '未听完',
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
  startReview: '开始复习', again: '再来一组', leave: '结束练习', noMore: '不再复习',
  records: '收听记录',
  /** 【学习】答「はい」会答反：这一句答了等于什么。「行」「不行」只有约朋友见面在用，跟朋友说うん */
  yes: (means: string) => `「${/^不?行$/.test(means) ? 'うん' : 'はい'}」＝ ${means}`,
  /** 【学习】录自己的，跟原句对着听 */
  record: '录音对比',
  /** 练开口的那一页（/speak），首页上的入口也是它。reply 是里头头一样，后面两样是 topic、talkWen */
  speak: '口语', reply: '听后回答',
  /** 一段长对话放完，可以做的三道选择题（/detail/5.L1） */
  detail: '听力题',
  /**
   * V19 的几样。vocab、sentences 是两页（/words、/lines）的名字，首页的入口、「我的」里的一行、标签页的标题都是它。
   * 一个单词、一句话学到哪了，只有三种：没学过 unseen ／ 答过、还没掌握 learning ／ 已掌握 known（上面那个）。算不算掌握，照 src/memory 的 stateOf
   */
  vocab: '单词', sentences: '句子', unseen: '未学', learning: '学习中',
  /** 寺子屋里的动词变形、形容词变形，合起来叫它：备份、清除的时候用。两页各自的名字在 forms.title */
  forms: '变形练习',
  /** 口语里的第二样（换掉 three） */
  topic: '聊一个话题',
  /** 首页那一条点进去、「我的」里那一块 */
  time: '练习时间',
  /** 设置里的一块。没部署好（FLAGS.cloud 关着）不出 */
  login: '登录和同步',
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

  /** 学单词、学句子共用的。vocab 里原来的那几个（books.seen、on、done，done.more，card.next、show，daily.days）现在指这里，两页都换过来就删 */
  study: {
    /** 学过几个，学习中的和已掌握的都算 */
    seen: (seen: number, all: number) => `已学 ${seen} / ${all}`,
    /** 一本词书、一个场合的小签：新的从这里出 ／ 没学过的都不剩了 */
    on: '正在学', done: '已学完',
    /** 按钮：上次学到一半 ／ 看完一个，翻到后面那个 ／ 声音先放，字还盖着 */
    more: '继续学', next: '下一个', show: '显示日文',
    /** 今天新的学完了，到日子的也复习完了。首页小卡一行只放得下六个字；/words、/lines 最上面的大字也是它 */
    enough: '今天学完了',
    /** 每天学几个，选着的那个数下面一句。d：没学过的个数除以每天几个，往上取整 */
    days: (d: number) => `每天都学的话，大约 ${d} 天学完`,
  },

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
    /** 没网，这一句又没存在手机里：代替 blocked、failed，也代替 none（录音是有的，只是取不到）。有网了再点就能听 */
    off: '没网，这句放不出来，连上再听',
    /** 没有录音、手机的日语语音在念的：自己加的句子，课程里还没配音的词和句子。喇叭旁边的小字 */
    phone: '手机朗读',
    /** 没有录音，手机里也没有日语语音：不出喇叭，那一句下面写它 */
    none: '还没有录音，手机里也没有日语语音。到手机设置里添加日语语音，就能听了',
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
    /** 说的话变成字，声音交给谁：点之前就要写清。who：手机自带的识别，写做它的公司（audio 的 earOf）；登录了走云的，写 Cloudflare。云上只转文字，录音不存（cloud/worker.ts 的 /hear），所以多写一句 */
    sent: (who: string) => (who === 'Cloudflare' ? `录音会传到 ${who} 转成文字，转完不保存` : `你说的话会交给 ${who} 变成文字`),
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
