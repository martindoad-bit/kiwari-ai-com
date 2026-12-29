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
  entry: (fresh: number, due: number) => [fresh && `新句子 ${fresh} 个`, due && `复习 ${due} 个`].filter(Boolean).join('，') || '今天的都学完了',

  /* ---------- 页面 /lines ---------- */
  /** 标题下面：「已掌握 31 / 200」。每一组名字右边也用它 */
  known: progress.known,
  /** 分两栏：对方说的、你说的。about 是栏名下面一行，写学到什么样算会 */
  sides: {
    them: { name: names.phrases, about: '听一遍，就知道是什么意思' },
    me: { name: names.mine, about: '看着中文，能用日语说出来' },
  },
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

  /** 【提示】没网，句子还没下载到手机里 */
  off: '没网，句子打不开，连上再学',
};
