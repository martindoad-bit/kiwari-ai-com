// 【功能】
/**
 * 单词（/words）：页面、每天学几个、词书、学新词那张卡。词书的名字、里头每一组的名字在内容里（content/vocab.json）。
 * 做题时的按钮、答对答错、哪天再来、一组做完，在 quiz.ts。
 * 别处已经有的叫法直接用，这里不再写：认识、不认识（review.know、review.strange）；再听一遍（common.replay）；不再复习（common.names.noMore）；手机朗读、还没有录音（common.sound）。
 */
import { common } from './common';
import { play } from './play';
import { progress } from './progress';

const { names, study } = common;

export const vocab = {
  /** 页面最上面的标题 */
  title: names.vocab,
  /** 首页「单词」入口，名字下面一行。fresh：今天还要学几个新的；due：今天要复习几个。两样都是 0，写最后那句 */
  entry: (fresh: number, due: number) => [fresh && `新词 ${fresh} 个`, due && `复习 ${due} 个`].filter(Boolean).join('，') || study.enough,

  /* ---------- 页面 /words ---------- */
  /** 标题下面：「已掌握 128 / 2000」。掌握是什么意思，用 progress.about */
  known: progress.known,
  /** 绿的按钮：今天还有新的。n：今天还要学几个 */
  learn: (n: number) => `学 ${n} 个新词`,
  /** 旁边的按钮：到日子的 */
  review: (n: number) => `复习 ${n} 个单词`,
  /** 今天的新词学够了，代替 learn */
  enough: '今天的新词学完了',
  /** 学够了还想学：按钮，再来一份。n：一份几个 */
  extra: (n: number) => `再学 ${n} 个新词`,
  /** 没有到日子的，代替 review */
  none: '今天没有要复习的单词',
  /** 全都学过了，代替 learn */
  all: (n: number) => `${n} 个单词都学过了`,

  /** 每天学几个新的：页面上的一行，右边写 each；点开的弹层，标题也是它。五个数选一个：5、10、20、30、50 */
  daily: {
    title: '每天学新词',
    each: (n: number) => `${n} 个`,
    /** 选着的那个数下面一句。d：没学过的个数除以每天几个，往上取整 */
    days: study.days,
  },

  /** 词书：小标题，下面一行一本 */
  books: {
    title: '词书',
    /** 分两块，各一个小标题：最常用的 500 个，五本 ／ 其余十三本 */
    core: '核心词汇', rest: '扩展词汇',
    /** 书名下面一行。seen：学过几个（学习中的和已掌握的都算） */
    seen: study.seen,
    /** 书名右边的小签：新词从这本里出 ／ 一个没学的都不剩了 */
    on: study.on, done: study.done,
    /** 点开一本，底下的按钮：以后的新词从这本里出 */
    use: '学这本',
    /** 点开一本，单词列表上面那条分段。label 是读屏 */
    tabs: { all: '全部', unseen: names.unseen, learning: names.learning, known: names.known, label: '学习状态' },
  },

  /* ---------- 学新词 ---------- */
  /** 顶上的标题：学新的 ／ 复习 */
  run: { learn: '学新词', review: '复习单词' },
  card: {
    /** 【学习】声音放着，字还盖着，写在两个按钮上面 */
    ask: '听一听，认识这个词吗？',
    /** 【学习】没有声音的（放不出、不方便出声），字一开始就亮着：代替 ask */
    askSeen: '认识这个词吗？',
    /** 光听认不出来，先把字亮出来看看。中文还盖着 */
    show: study.show,
    /** 【学习】点了「认识」，马上考一题听意思，写在题目上面 */
    check: '选对了，就算认识',
    /** 【学习】揭开以后，例句上面的小标题 */
    ex: '例句',
    next: study.next,
  },
  /** 【学习】三种问法的题目。gap 是没有汉字的词用的：一句例句，空着一处 */
  ask: { ear: '这个词是什么意思？', zh: play.turn.pick, read: '这个词怎么读？', gap: '空格里填哪个词？' },
  /** 学完一组的标题。今天的都学完了，用 enough。下面一句 part，n 是今天还有几个没学 */
  done: { title: '这组新词学完了', part: (n: number) => `今天还有 ${n} 个新词`, more: study.more,
    /** 今天的新词都看过了，最后一组没做完题就关了：写在「继续学」（more）下面。上面的大字是「今天学完了」，所以说清剩的是题。n：还有几个词 */
    wait: (n: number) => `今天学的新词，还有 ${n} 个没做完题` },

  /** 【提示】没网，单词还没下载到手机里 */
  off: '没网，单词打不开，连上再学',
};
