/** 学习本（/book） */
import { common } from './common';

const { names } = common;

export const book = {
  title: names.book,
  tabs: { all: '全部', word: '单词', say: '说法', line: '句子', later: names.later },
  tabsLabel: '看哪些',
  /** 从上一版过来的人，第一次打开时说一声 */
  moved: '以前收藏的句子都在这里',

  /** 很早以前收藏的，没留下是哪天 */
  noDay: '更早',
  /** 哪天记的。day：「今天」「12 月 3 日」 */
  noted: (day: string) => `${day}记的`,

  /** 找：记了十几条以后才有 */
  search: {
    label: '找一条',
    placeholder: '日文、中文、场景都行',
    clear: '不找了',
    /** 还没打字时，下面列出几个场景，点了就只看在那里记的 */
    scenes: '在哪里记的',
    scene: (name: string, n: number) => `${name} ${n}`,
    none: (q: string) => `没找到「${q}」`,
  },

  /** 去泛听，放完一轮从头再来 */
  listenAll: '听这些',
  /** 把这一栏复制成文字 */
  copyAll: '复制成文字',
  copied: (n: number) => `${n} 条复制好了`,
  copyFailed: common.copyFailed,
  copySheet: {
    label: '哪些',
    ranges: { today: '今天', week: '最近 7 天', all: '全部' },
    /** 主按钮 */
    ok: (n: number) => `复制这 ${n} 条`,
  },

  /** 又在新对话里碰到 */
  metAgain: (n: number) => `后来又听到 ${n} 次`,
  known: '记住了',
  /** 点了「记住了」 */
  knownDone: '收到最下面了',
  knownList: (n: number) => `记住了的 ${n} 条`,
  putBack: common.putBack,
  /** 上面一条都不剩 */
  allKnown: '这里的都记住了',

  /** 点开一条 */
  detail: {
    openClip: '听这段对话',
    /** 原句慢一点放 */
    slow: '放慢',
    usage: '怎么用',
    memo: '备注',
    memoPlaceholder: '想写什么都行',
    /** 停下来不打字了，就存好了 */
    memoSaved: '存好了',
    elsewhere: '别的对话里也有',
    /** 那段对话是哪天听的 */
    heardOn: (day: string) => `${day}听过`,
    prev: '上一条',
    next: '下一条',
    /** 最后一条 */
    end: common.fold,
    ask: common.askAi,
    remove: '删掉',
    removed: '删掉了',
  },

  /** 空着的时候：说怎么放进来。按钮都是 toListen */
  empty: {
    all: '看原文时，点「记下来」的会放在这里',
    word: '看原文时点一个词，再点「记下来」',
    say: '原文里画虚线的是说法，点开就能记下来',
    line: '看原文时点一句，再点「记这句」',
    later: `听的时候点「${names.later}」，那一段就放在这里`,
  },
  toListen: '去听一段',

  /** 复制出去的一行：日文（读音）　中文　原句：…　备注：… */
  copyLine: (x: { ja: string; read?: string; zh: string; from?: string; mine?: string }) => `${x.ja}${x.read ? `（${x.read}）` : ''}　${x.zh}${x.from ? `　原句：${x.from}` : ''}${x.mine ? `　备注：${x.mine}` : ''}`,
};
