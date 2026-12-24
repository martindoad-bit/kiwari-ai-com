/** 复习（/review、/review/go）：两页、点开的一条、加一条、导出到 Anki */
import { common } from './common';

const { names } = common;

export const review = {
  title: names.review,

  /* ---------- 复习页 ---------- */
  start: names.startReview,
  hands: names.hands,
  /** 空着的时候 */
  empty: '还没有要复习的',
  listen: '去听一段',
  /** 空着，可是听过几段了：最近那段，换他说 */
  turn: '换你说',
  /** 有东西的才出；只有一栏的不出 */
  tabs: { line: '句子', word: '词和说法', talk: '对话', label: '看哪些' },
  add: '加一条',
  /** 本子里，这一句怎么了 */
  tags: { ear: names.lost, wrong: '没答对', say: names.unsaid, word: '不认识' },
  /** 那天后来又对了：照最后一回写 */
  mended: { ear: names.got, wrong: '答对了', say: names.saidIt, word: '认识了' },
  /** 右上角的眼睛：日文盖上、露出来（读屏）；词的卡，声音还没放完就想看字 */
  eye: '看文字',
  /** 自己加的，没说在哪儿听的 */
  mine: '自己加的',

  /* ---------- 一组 ---------- */
  notClear: names.lost,
  know: '认识', strange: '不认识',
  /** 点了「听懂了」「认识」，揭开才发现不是那回事：左边那个按钮 */
  not: { ear: `其实${names.lost}`, word: '其实不认识' },
  next: '继续',
  /** 报价钱的，第二次起三个里选 */
  price: { ask: '多少钱？', yen: (n: number) => `${n} 日元` },
  /** 轮到你开口 */
  you: '轮到你',
  model: '听听怎么说',
  compare: names.record,
  /** 电车上：说的卡照走，在心里说 */
  quiet: '不方便出声', loud: '能出声了',
  /** 在心里说（代替「轮到你」） */
  think: '在心里说',
  /** 最后那段对话不想走一遍 */
  skip: '跳过',
  toClip: '去那段对话',
  /** 从「你要怎么说」里来的一句：回那一页，看这件事还有哪几句 */
  toSay: '看看别的几句',
  /** 答「はい」等于什么 */
  yes: names.yes,
  /** 右上角的 ⋯（读屏） */
  more: '更多',
  noMore: names.noMore,
  /** 点了「不再复习」，底下出来的一条 */
  gone: '这句不再复习了', undo: '撤销',
  /** 又想要它来了 */
  askAgain: '放回复习',
  pace: { label: '说话速度', slow: names.slow, normal: names.normal, fast: names.fast },

  /** 读屏 */
  aria: { right: '对', wrong: '不对', along: (n: number) => `第 ${n} 张`, row: (place: string, n: number) => `${place}，第 ${n} 句` },

  /* ---------- 练完 ---------- */
  done: '练完了',
  /** 今天开了花的几问 */
  bloom: '听得懂了',
  /** 一句都没错 */
  allRight: { ear: '都听懂了', say: '都说出来了', both: '听懂了，也说出来了', /** 看着字选的题 */ read: '都答对了' },
  /** 没过的几句，分开写 */
  weak: { ear: '刚才没听懂的', say: '刚才没说出来的', word: '刚才不认识的' },
  /** 就是这一句：以前哪天没过，今天头一回就过了 */
  better: { ear: '上次没听懂，今天听懂了', say: '上次没说出来，今天说出来了', word: '上次不认识，今天认识了' },

  /* ---------- 点开的一条、加一条 ---------- */
  ja: '日文', zh: '中文', memo: '备注',
  /** 自己加的那条，以前写过在哪儿听到的 */
  where: '在哪儿听到的',
  save: names.keep,
  edit: '修改',
  saveEdit: '改好了',
  drop: '取消收藏',
  keepAgain: names.keep,
  byAi: 'AI 写的',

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
