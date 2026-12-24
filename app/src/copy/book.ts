/** 手帐（/book）：列表、点开的一条、加一条、导出 */
import { common } from './common';

const { names } = common;

export const book = {
  title: names.book,
  /** 标题旁边：现在看到几条 */
  count: (n: number) => `${n} 条`,
  found: (n: number) => `找到 ${n} 条`,
  tabs: { all: '全部', word: '词', say: '说法', line: '句子' },
  /** 从上一版过来的人，第一次打开时说一声 */
  moved: '以前学习本里的都在这里',

  /** 按地方看。名牌在 copy/place.ts */
  places: {
    label: '在哪儿记的',
    all: '全部地方',
    /** 自己加的 */
    out: '外面听来的',
    /** 用「日语怎么说」问来的 */
    how: names.howToSay,
    /** 那个地方后来撤掉了 */
    gone: '别处',
    one: (name: string, n: number) => `${name} ${n}`,
  },
  /** 列表怎么排 */
  sort: { new: '最近的在前', place: '按地方' },

  /** 种类、顺序、盖住哪边，收在这个按钮里。拨过的写在按钮上，都没拨就写这几个字 */
  look: { name: '怎么看', open: (now: string) => `怎么看：${now || '都没改过'}`, kind: '看哪些', sort: '顺序' },

  /** 盖住一边，看着另一边想。点一条掀开那条。跟播放页的「字」是同一块布 */
  hide: {
    label: '字',
    none: '都不盖', ja: '盖住日文', zh: '盖住中文',
    /** 读屏：这一条的日文、中文盖着 */
    open: { ja: '日文盖着，点一下掀开', zh: '中文盖着，点一下掀开' },
    /** 掀开过几条以后才有 */
    again: '都盖上',
    /** 说明里写着那句日文的地方，盖着的时候换成这个 */
    gap: '「…」',
    /** 日文盖着的时候，喇叭不能把日文念给读屏 */
    hear: '听原句',
  },

  /** 送去播放页，能跟读、留空、听写 */
  listen: names.playThese,
  lines: (n: number) => `${n} 句`,
  /** 自己加的、AI 写的没有录音，手机来念 */
  spoken: (n: number, all: number) => (n === all ? '手机念的' : `其中 ${n} 句是手机念的`),
  /** 手机没有日语声音：几条放不了 */
  mute: (n: number) => `还有 ${n} 条放不了，这台设备没有日语声音`,
  allMute: '没有录音，这台设备也没有日语声音，放不了',

  /** 自己凑的一组：「明天看病」 */
  packs: {
    /** 进去挑，一条一条打勾 */
    pick: '挑几条',
    picked: (n: number) => (n ? `挑了 ${n} 条` : '点哪条，就挑哪条'),
    /** 正在改哪一组 */
    pickedFor: (name: string, n: number) => `${n} 条，${name}`,
    all: '全挑上',
    none: '全不挑',
    stop: common.close,
    save: '凑成一组',
    /** 改完了 */
    keep: '改好了',
    /** 起好名字 */
    named: '就叫这个',
    saved: '放好了',
    name: '叫什么',
    /** 已经有几组的时候 */
    into: '放进',
    /** 点开一组以后 */
    edit: '再挑几条',
    rename: '改名',
    drop: '拆掉这组',
    dropped: (name: string) => `「${name}」拆掉了，里面的还在手帐里`,
    empty: '这组里一条也没有了',
    one: (name: string, n: number) => `${name} ${n}`,
    label: (name: string) => `自己凑的一组：${name}`,
  },

  /** 很早以前记的，没留下是哪天 */
  noDay: '更早',
  /** 哪天记的。day：「今天」「12 月 3 日」 */
  noted: (day: string) => `${day}记的`,

  search: {
    label: '找一条',
    /** 写在框上面 */
    about: '日文、读音、中文、备注，都能找',
    clear: '不找了',
    none: (q: string) => `没找到「${q}」`,
    /** 挑过「词」「诊所」，在里面没找到，整本里有 */
    more: (n: number) => `整本里有 ${n} 条`,
    /** 没找到，当场写进来 */
    add: (q: string) => `把「${q}」加进来`,
  },

  /** 又在别的对话里碰到 */
  metAgain: (n: number) => `又听到 ${n} 次`,
  known: '记住了',
  /** 点了「记住了」 */
  knownDone: '收到最下面了',
  knownList: (n: number) => `记住了的 ${n} 条`,
  putBack: common.putBack,
  /** 上面一条都不剩 */
  allKnown: '这里的都记住了',
  /** AI 写的东西旁边 */
  byAi: 'AI 写的',

  /** 点开一条 */
  detail: {
    /** 送去播放页：跟读、录音对比、听写、循环 */
    practice: '练这句',
    /** 没有录音的一条，手机来念 */
    spoken: '没有录音，手机念的',
    noVoice: '没有录音，这台设备也没有日语声音，放不了',
    openClip: '听这段对话',
    /** 原句慢一点放 */
    slow: '放慢',
    /** 不知道是谁说的 */
    other: '对方',
    /** 自己写的「在哪儿听到的」前面 */
    heardAt: '在哪儿听到的',
    answers: '问过文桑的',
    memo: '备注',
    /** 停下来不打字了，就存好了 */
    memoSaved: '存好了',
    elsewhere: '别的对话里也有',
    /** 自己加的词，对话里正好有 */
    inClips: '对话里也有',
    /** 那段对话是哪天听的 */
    heardOn: (day: string) => `${day}听过`,
    prev: '上一条',
    next: '下一条',
    /** 最后一条 */
    end: common.fold,
    ask: names.askWen,
    edit: '改',
    remove: '删掉',
    removed: '删掉了',
  },

  /** 加一条、改一条 */
  add: {
    title: '加一条',
    editTitle: '改这一条',
    ja: '日文',
    jaAbout: '听到什么写什么，假名也行',
    where: '在哪儿听到的',
    /** 16 个名牌里选一个，按地方看就在那里 */
    place: '放在手帐哪一处',
    zh: '中文',
    read: '读音',
    why: '用法',
    optional: '不写也行',
    kind: '记成',
    /** 词典里查到的，点一下填好 */
    dict: '词典里有',
    /** 对话里正好有一模一样的一句 */
    line: '对话里有这一句，带录音',
    have: '手帐里已经有了',
    wen: '让文桑填',
    /** 填好以后 */
    filled: '空着的填上了，哪儿不对直接改',
    /** 空着的都写了，没有要填的 */
    full: '都写了，没有空着的',
    /** 文桑觉得听错、写错了 */
    maybe: (ja: string) => `可能是「${ja}」`,
    swap: '换成这个',
    save: common.keep,
    saveEdit: '改好了',
    saved: '记下来了',
  },

  export: {
    title: '导出',
    which: '导出哪些',
    now: (n: number) => `眼前的 ${n} 条`,
    all: (n: number) => `全部 ${n} 条`,
    copy: '复制成文字',
    copied: (n: number) => `${n} 条复制好了`,
    file: '存成 Anki 能读的文件',
    fileAbout: '只有字，不带声音。在 Anki 里点「导入」，打开这个文件。以后再导一次，一样的不会重复。',
    fileName: (year: number, month: string, day: string) => `波波岛手帐 ${year}-${month}-${day}.csv`,
    /** 浏览器把文件放哪，这里不知道，只说去哪找 */
    saved: '去「下载」里找这个文件',
    /** Anki 里那一叠的名字 */
    deck: '波波岛手帐',
    /** 每一列叫什么。back：卡片反面，读音、中文、说明、原句合在一起 */
    columns: { ja: '日文', back: '背面', read: '读音', zh: '中文', why: '说明', from: '原句', where: '地方', tags: '标签' },
    from: (ja: string) => `原句：${ja}`,
  },
  copyFailed: common.copyFailed,

  /** 空着的时候：怎么才会有 */
  empty: {
    all: '听的时候点一句，再点「记下来」，就写进这里',
    word: '听的时候点一个词，再点「记下来」',
    say: '原文里画虚线的是说法，点开就能记下来',
    line: '听的时候点一句，再点「记下来」',
    at: (sign: string) => `在${sign}还没记过`,
    /** 那里记过别的，这一种没有 */
    atKind: (sign: string, kind: string) => `在${sign}还没记过${kind}`,
    out: '在外面听到的，点「加一条」写进来',
  },

  /** 复制出去的一行：日文（读音）　中文　原句：…　备注：… */
  copyLine: (x: { ja: string; read?: string; zh: string; from?: string; where?: string; mine?: string; ai?: boolean }) => [`${x.ja}${x.read ? `（${x.read}）` : ''}`, x.zh, x.from && `原句：${x.from}`, x.where && `听到的地方：${x.where}`, x.mine && `备注：${x.mine}`, x.ai && 'AI 写的'].filter(Boolean).join('　'),
};
