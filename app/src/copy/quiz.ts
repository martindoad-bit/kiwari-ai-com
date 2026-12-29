// 【学习】
/**
 * 答题：一道题、一组做完。单词、句子、复习、找起点共用。题目在 vocab.ask、sentences.ask。
 * 别处已经有的叫法直接用，这里不再写：再听一遍（common.replay）；例句（vocab.card.ex）；都答对了（review.allRight.read）；再来一组、结束练习（common.names.again、leave）；听听怎么说（practice.model）；录音对比（common.names.record）。
 */
import { common } from './common';
import { detail } from './detail';
import { lines } from './lines';
import { play } from './play';
import { practice } from './practice';
import { speak } from './speak';

const { names } = common;

/** 几天后。d 是 memory 的 gap。两个月以内写天数，再远写大约几个月；最长一年 */
const when = (d: number) => (d <= 0 ? '今天' : d === 1 ? '明天' : d < 60 ? `${d} 天后` : d < 345 ? `约 ${Math.round(d / 30)} 个月后` : '约 1 年后');

export const quiz = {
  /** 【功能】顶上的小字：这一组还剩几个，正在问的也算 */
  left: (n: number) => `还剩 ${n} 个`,

  /* ---------- 答之前 ---------- */
  /** 选项最下面一个。点了算不会，不写「没答对」 */
  unknown: practice.unknown,
  /** 【功能】喇叭旁边的小按钮 */
  slow: names.slower,
  /** 【功能】拼句：排好了，点它看对不对。点排上去的一块，退回来 */
  check: lines.dictate.check,

  /* ---------- 答完 ---------- */
  right: play.quiz.right, wrong: play.quiz.wrong,
  /** 点了「不知道」、选错了：正解上面的小标题 */
  answer: '正确答案',
  /** 答对了才出的小按钮：其实不会，碰对的。点了，下次早点来 */
  guess: '蒙对的',
  /** 【功能】这一个哪天再来：「下次复习：明天」「下次复习：3 天后」「下次复习：约 2 个月后」。点了 guess，照新算出来的写 */
  back: (d: number) => `下次复习：${when(d)}`,
  /** 【功能】同样的意思，只写哪天：一组做完，单子上每一行的右边 */
  when,
  /** 没答对的、点了「不知道」的，代替 back：这一组里换个问法再问，答对为止。哪天再来，做完那张单子上有 */
  soon: '这一组里还会再问',
  /** 【功能】绿的按钮：还有题 ／ 最后一题 */
  next: detail.next, last: detail.last,

  /* ---------- 说出来，自己判 ---------- */
  /** 听完示范，三个里选一个。上面一句是 judge */
  said: { no: names.unsaid, part: '说得不顺', yes: names.saidIt },
  judge: speak.judge,

  /* ---------- 一组做完 ---------- */
  /** 【功能】标题。一个都没错的，用 review.allRight.read */
  done: '这一组做完了',
  /** 标题下面一句。right：头一回就答对的几个；all：这一组几个 */
  score: (right: number, all: number) => `共 ${all} 个，一次答对 ${right} 个`,
  /** 头一回没答对的几个，小标题。每行右边是 when */
  weak: practice.shaky,
  /** 【功能】到日子的还有：按钮「再来一组」（names.again）上面一句。没有了不出 */
  rest: (n: number) => `今天还有 ${n} 个要复习`,
};
