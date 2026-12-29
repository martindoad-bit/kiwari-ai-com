// 【功能】
/**
 * 句子（/lines）：200 句的页面和题目。每一组的名字、说之前的场合在内容里（content/phrases.json）。
 * 做题时的按钮、「说出来」自己判的三档、哪天再来、一组做完，在 quiz.ts。
 * 「怎么算会」写在两栏的 about 里：他问过「复习一个句子的标准是什么」。
 */
import { common } from './common';
import { lines } from './lines';
import { play } from './play';
import { progress } from './progress';

const { names } = common;

export const sentences = {
  /** 页面最上面的标题 */
  title: names.sentences,
  /** 首页「句子」入口，名字下面一行。跟 vocab.entry 一个写法 */
  entry: (fresh: number, due: number) => [fresh && `新句子 ${fresh} 个`, due && `复习 ${due} 个`].filter(Boolean).join('，') || common.study.enough,

  /* ---------- 页面 /lines ---------- */
  /** 标题下面：「已掌握 31 / 200」。每一组名字右边也用它 */
  known: progress.known,
  /** 二十一个场合上面的小标题：没听清、收银台、点菜…… */
  sets: '按场合学',
  /** 分两栏：对方说的、你说的。about 是栏名下面一行，学新句子的卡上也有：学到什么样。写明是目标，不然像在说他已经会了 */
  sides: {
    them: { name: names.phrases, about: '目标：听一遍就懂' },
    me: { name: names.mine, about: '目标：看着中文，能说出日语' },
  },
  /** 【提示】他自己收来的句子里，有几句配不出错的选项，考不了（phrases/own.ts 的 cant）。没有的不出 */
  cant: (n: number) => `你的句子里有 ${n} 个出不了选择题，复习时不会问。在「${names.review}」页还能听`,
  /** 绿的按钮：今天还有新的 ／ 旁边的：到日子的 */
  learn: (n: number) => `学 ${n} 个新句子`, review: (n: number) => `复习 ${n} 个句子`,
  /** 今天的新句子学够了，代替 learn ／ 还想学，再来一份 */
  enough: '今天的新句子学完了', extra: (n: number) => `再学 ${n} 个新句子`,
  /** 没有到日子的，代替 review ／ 全都学过了，代替 learn */
  none: '今天没有要复习的句子', all: (n: number) => `${n} 个句子都学过了`,
  /** 每天学几个新的，跟 vocab.daily 一样用 */
  daily: { title: '每天学新句子', each: (n: number) => `${n} 个` },

  /* ---------- 做题 ---------- */
  /** 顶上的标题：学新的 ／ 复习 */
  run: { learn: '学新句子', review: '复习句子' },
  /**
   * 【学习】题目。前三种考对方说的，后三种考你说的。
   * mean 听了选意思；gap 放一遍，那句话空着一处；back 选回答；pick 看中文选日文；build 看中文，把几块日文排成一句；say 看中文，自己说
   */
  ask: { mean: names.saying, gap: '听录音，空格里是什么？', back: lines.others.answers, pick: play.turn.pick, build: '把这句话拼成日语', say: '用日语说出这句话' },

  /**
   * 最上面那张卡，「不方便出声」点开了才出，紧挨在它下面：要说的（ask.say）这会儿换成拼句（ask.build）了，拼对也不算掌握（裁决 139）。
   * 只在这里说一回，做题的时候不说；点了「能出声了」就收起来
   */
  quiet: `要开口说的题，先换成拼句子。以后开口说对了，才算${names.known}`,
  /** 【提示】没网，句子还没下载到手机里 */
  off: '没网，句子打不开，连上再学',
};
