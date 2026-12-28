// 【功能】
/** 复习（/review、/review/go）：两页、点开的一条、加一条、导出到 Anki */
import { common } from './common';

const { names } = common;

export const review = {
  title: names.review,

  /* ---------- 复习页 ---------- */
  start: names.startReview,
  hands: names.hands,
  /** 最上面那张卡说今天的事，和本子收起来的那一行（docs/裁决.md 110）。都归功能：标题、按钮。只报今天这一组几句，别的数不报 */
  today: {
    /** 标题：今天有要复习的。n：这一组几句，最多 8。下面是绿的 start */
    due: (n: number) => `今天 ${n} 句`,
    /** 标题：今天复习过，到日子的都答完了。下面是 names.again */
    done: '今天的复习完成了',
    /** 下次哪天。没到日子的时候是标题，下面是 early；今天做完了，是 done 下面的小字。写成「下次复习」，不写「明天复习」：跟下面的按钮连着念会打架。d：离今天几天，1 起，按早上 4 点换天 */
    next: (d: number) => `下次复习：${d === 1 ? '明天' : `${d} 天后`}`,
    /**
     * 句子都复习完了、没到日子，可是词还有要复习的（下面那行 vocab.due）：标题换成 lines，不写「今天的复习完成了」；下次哪天换成 nextLines，说清是句子的，不然跟下面的词打架。
     * 词也没有了，才用 done 和 next
     */
    lines: '今天的句子复习完了',
    nextLines: (d: number) => `下次复习句子：${d === 1 ? '明天' : `${d} 天后`}`,
    /** 按钮，不是绿的：没到日子，现在就想复习 */
    early: '提前复习',
    /** 今天的还没做，本子收成的那一行，点开才看得见。做完了、没到日子就摊开。里头有没听懂的，也有选错的、没说出来的，所以不写「没听懂」（docs/裁决.md 115）；不全是今天要考的，跟上面的「今天 5 句」对不上数，也不写「要复习」。过了的就去「已掌握」，所以叫「未掌握」 */
    fold: '未掌握的句子',
  },
  /** 今天那张卡下面的一行，点了去词汇复习（/basics/go），名字是 names.wordReview，这里是右边的小字。一个词都没学过的，这一行不出 */
  vocab: {
    /** 有要复习的。n：点进去一组几个，最多 40。做完一组还有的，照样写下一组几个，所以不写「今天」；里头也有课程里的句子，所以不写「个词」 */
    due: (n: number) => `一组 ${n} 个`,
    /** 没有到日子的 */
    none: '今天没有要复习的词',
  },
  /** 空着的时候 */
  empty: '没听懂的句子会自动加入复习',
  listen: '去听对话',
  /** 空着，可是听过几段了：最近那段，换他说 */
  turn: '换你说',
  /** 有东西的才出；只有一栏的不出 */
  tabs: { line: '句子', word: '词汇与表达', talk: '对话', label: '复习内容' },
  add: '手动添加',
  /** 手动添加里，三选一（tags 的没听懂、没说出来、不认识）上面的小标题，跟「日文」「中文」一个样子。没有它，看不出这三个是问什么的 */
  way: '哪里不会',
  /** 本子里，这一句怎么了 */
  tags: { ear: names.lost, wrong: '没答对', say: names.unsaid, word: '不认识' },
  /** 那天后来又对了：照最后一回写 */
  mended: { ear: names.got, wrong: '答对了', say: names.saidIt, word: '认识了' },
  /** 右上角的眼睛：日文盖上、露出来（读屏）；词的卡，声音还没放完就想看字 */
  eye: '显示文字',
  /** 自己加的，没说在哪儿听的 */
  mine: '手动添加',

  /* ---------- 一组 ---------- */
  notClear: names.lost,
  know: '认识', strange: '不认识',
  /** 点了「听懂了」「认识」，揭开才发现不是那回事：左边那个按钮 */
  not: { ear: `其实${names.lost}`, word: '其实不认识' },
  next: '继续',
  /** 【学习】报价钱的，第二次起三个里选 */
  price: { ask: '多少钱？', yen: (n: number) => `${n} 日元` },
  /** 【学习】轮到你开口 */
  you: '轮到你',
  /** 【学习】 */
  model: '听听怎么说',
  compare: names.record,
  /** 电车上：说的卡照走，在心里说 */
  quiet: '不方便出声', loud: '能出声了',
  /** 在心里说（代替「轮到你」） */
  think: '在心里说',
  /** 最后那段对话不想走一遍 */
  skip: '跳过',
  toClip: '查看原对话',
  /** 从「你可以说」里来的一句：回那一页，看这件事还有哪几句 */
  toSay: '查看更多句子',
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
  /** 今天开了花的几问。跟「我的」里的是同一个名字 */
  bloom: names.known,
  /** 【学习】一句都没错 */
  allRight: { ear: '都听懂了', say: '都说出来了', both: '听懂了，也说出来了', /** 看着字选的题 */ read: '都答对了' },
  /** 【学习】没过的几句，分开写 */
  weak: { ear: '刚才没听懂的句子', say: '刚才没说出来的句子', word: '刚才不认识的词' },
  /** 【学习】就是这一句：以前哪天没过，今天头一回就过了 */
  better: { ear: '上次没听懂，今天听懂了', say: '上次没说出来，今天说出来了', word: '上次不认识，今天认识了' },

  /* ---------- 点开的一条、加一条 ---------- */
  ja: '日文', zh: '中文', memo: '备注',
  /** 自己加的那条，以前写过在哪儿听到的 */
  where: '出处',
  save: names.keep,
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
