// 【功能】
/** 复习（/review、/review/go）：两页、点开的一条、加一条、导出到 Anki */
import { common } from './common';

const { names } = common;

export const review = {
  title: names.review,

  /* ---------- 复习页 ---------- */
  /** 最上面那张卡的大字：今天的做完了。哪天再来、没做的时候写什么，在 due.ts */
  today: { done: '今天的复习完成了' },
  /** 那张卡大字下面的一行，今天的多于一组时才出。n：一组几个。句子、单词一起算，做完一组还有下一组 */
  vocab: { due: (n: number) => `一组 ${n} 个` },
  /** 空着的时候 */
  empty: '没听懂的句子会自动加入复习',
  listen: '去听对话',
  /** 有东西的才出；只有一栏的不出 */
  tabs: { line: '句子', word: '词汇与表达', talk: '对话', label: '复习内容' },
  add: '手动添加',
  /**
   * 手动添加时只填了中文、日文还空着的一条。
   * about：【提示】「收藏」键（save）下面一句。没填日文的不来考，按之前就说清。填了日文，键就换成 join，写的也是「加入复习」
   * tag：本子里这一条的小签，摆在「没听懂」那种小签的位置
   */
  bare: { about: '日文可以以后再填，填上才会加入复习', tag: '未填日文' },
  /** 本子里，这一句怎么了。键就是 Item 的 missed：没听懂 ／ 自己没说出来 ／ 选错了（换你说选错的也是它，没让他自己说） */
  tags: { ear: names.lost, say: names.unsaid, wrong: '没答对' },
  /** 那天后来又对了：照最后一回写 */
  mended: { ear: names.got, say: names.saidIt, wrong: '答对了' },
  /** 自己加的，没说在哪儿听的 */
  mine: '手动添加',

  /* ---------- 一组 ---------- */
  know: '认识', strange: '不认识',
  /** 点了「认识」，揭开才发现不是那回事：左边那个按钮 */
  not: { word: '其实不认识' },
  next: '继续',
  compare: names.record,
  /** 电车上：说的卡照走，在心里说 */
  quiet: '不方便出声', loud: '能出声了',
  /** 在心里说（代替「轮到你」） */
  think: '在心里说',
  toClip: '查看原对话',
  /** 从「你可以说」里来的一句：回那一页，看这件事还有哪几句 */
  toSay: '查看更多句子',
  noMore: names.noMore,
  undo: '撤销',
  /** 又想要它来了 */
  askAgain: '放回复习',

  /** 读屏 */
  aria: { right: '对', wrong: '不对', row: (place: string, n: number) => `${place}，第 ${n} 句` },

  /* ---------- 练完 ---------- */
  done: '练完了',
  /** 今天开了花的几问。跟「我的」里的是同一个名字 */
  bloom: names.known,
  /** 【学习】一句都没错 */
  allRight: { ear: '都听懂了', say: '都说出来了', /** 看着字选的题 */ read: '都答对了' },
  /** 【学习】没过的几句，分开写 */
  weak: { ear: '刚才没听懂的句子', say: '刚才没说出来的句子' },
  /** 【学习】就是这一句：以前哪天没过，今天头一回就过了 */
  better: { ear: '上次没听懂，今天听懂了', say: '上次没说出来，今天说出来了' },

  /* ---------- 点开的一条、加一条 ---------- */
  ja: '日文', zh: '中文', memo: '备注',
  /** 自己加的那条，以前写过在哪儿听到的 */
  where: '出处',
  /** 手动添加的按钮，只填了中文的时候：先存着，不来考（bare.about） */
  save: names.keep,
  /** 手动添加的按钮，填了日文的，和两格都还空着的：明天就来复习，光写「收藏」会以为只是存着。存在本子的「收藏」里 */
  join: '加入复习',
  edit: '修改',
  saveEdit: '保存',
  drop: '取消收藏',
  keepAgain: names.keep,
  byAi: 'AI 生成',

  /* ---------- 导出到 Anki ---------- */
  anki: {
    file: (year: number, month: string, day: string) => `波波岛 ${year}-${month}-${day}.csv`,
    /** Anki 里那一叠的名字 */
    deck: '波波岛',
    columns: { ja: '日文', back: '背面', read: '读音', zh: '中文', why: '说明', from: '原句', where: '地方', tags: '标签' },
    from: (ja: string) => `原句：${ja}`,
    kinds: { word: '词', say: '说法', line: '句子' },
  },
};
