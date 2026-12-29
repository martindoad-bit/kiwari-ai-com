// 【学习】
/**
 * 答题（src/quiz/）：一道题、一组做完。单词、句子、复习共用。键名、形状跟 src/quiz/words.ts 一样，那边换成 export { quiz as words } from '../copy' 就行。
 * 题目在 vocab.ask、sentences.ask。听后回答、聊一个话题自己判的时候，也用 say 和 rule。
 */
import { common } from './common';
import { lines } from './lines';
import { play } from './play';
import { practice } from './practice';
import { reply } from './reply';
import { review } from './review';
import { speak } from './speak';

const { names } = common;

/** 几天后。d 是 memory 的 gap。两个月以内写天数，再远写大约几个月；最长一年 */
const day = (d: number) => (d <= 0 ? '今天' : d === 1 ? '明天' : d === 2 ? '后天' : d < 60 ? `${d} 天后` : d < 345 ? `约 ${Math.round(d / 30)} 个月后` : '约 1 年后');

/** 三样共用，都得是真的：想得久、慢放过、说得不顺 */
const SHAKY = '答对了，不太顺';

export const quiz = {
  /** 【功能】顶上，名字下面：这一组还剩几个，正在问的也算。一个词、一句话算一个：学新的时候一个词问三样，三样都答完才减（quiz/line.ts 的 left）；错了还要再来的不减 */
  left: (n: number) => `还剩 ${n} 个`,

  /* ---------- 答之前 ---------- */
  /** 底下的按钮。点了算不会 */
  unknown: practice.unknown,
  /** 【功能】声音旁边的小按钮：慢一点再放一遍 */
  slow: names.slower,
  /** 又来了的那道，题面上面的小签，后面可能跟着场合。点了「不知道」的也会再来，所以不写「没答对」（docs/裁决.md 117）。跟 soon 是一个说法 */
  again: '再问一次',
  /** 听的题放不出声音，题面改成了假名：假名下面的小字。为什么放不出来，另有一句（common.sound） */
  read: '没有声音，看假名回答',
  /** 【功能】拼句：排好了，点它看对不对 */
  check: lines.dictate.check,
  /** 说：中文上面的小字 */
  you: practice.you,
  /** 【功能】说：绿的，点了出日文、放示范 ／ 手机放不出声音的，只出日文 */
  model: reply.model, answer: '看答案',
  /** 【功能】说：卡下面的一行，点了改成拼句 ／ 再点变回来 */
  quiet: review.quiet, loud: review.loud,

  /* ---------- 揭晓：在问的那句话的位置 ---------- */
  right: play.quiz.right, wrong: play.quiz.wrong,
  /** 对了，可是想得久、慢放过。为什么，写在 back 下面（told）。不写「还不熟」：已掌握的这样答，还是已掌握（裁决 142）。做完的单子里用 over.shaky */
  shaky: SHAKY,
  /**
   * long、slowed：shaky 的缘故，back 下面的小字，soon 的位置。两样都有的，写 slowed。secs 传 judge.ts 的 SLOW。
   * guessed：点了 guess 以后，代替 right 的大字。算不会（裁决 139），back 是「明天」，soon 也出；做完了在「需要再练」里，不算「一次答对」
   */
  told: { long: (secs: number) => `因为想了 ${secs} 秒以上`, slowed: '因为慢放过', guessed: '蒙对的，不算答对' },
  /** 点了「不知道」，没选 */
  unsaid: practice.unknown,
  /** 【功能】跟在上面四句后面：「下次复习：明天」「下次复习：3 天后」。不写「3 天后再来」：像是叫他 3 天后再打开 */
  back: (d: number) => `下次复习：${day(d)}`,
  /** 没答对的、点了「不知道」的、点了 guess 的，back 下面的小字。上面刚写了「明天」，所以这里写「今天」：两回都有，不是打架。不写隔几题：后面没题了，马上就问 */
  soon: '今天这一组里还会再问',
  /** 答对了才出的按钮：其实不会，碰对的。点了，大字换成 told.guessed */
  guess: '蒙对的',
  /** 【功能】绿的按钮。最后一题也是它，所以不写「下一题」 */
  next: review.next,

  /* ---------- 说出来，自己判 ---------- */
  /** 三个按钮上面的一行 */
  rule: speak.judge,
  /** 三个按钮，由不会到会。下面的小字是 day */
  say: { 1: names.unsaid, 2: '说得不顺', 3: names.saidIt },
  /** 【功能】跟 back 一个意思，只写哪天：三个按钮下面、做完的单子右边 */
  day,

  /* ---------- 一组做完 ---------- */
  over: {
    /** 大标题。ok：头一回就答对的几个，all：这一组几个。错了的后来都再问过，所以写「一次答对」。写明「这一组」：下面 left 说的是今天别的，两个数常常一样。一个都没有的不写 0 个，下面的单子里都有 */
    title: (ok: number, all: number) => (!ok ? '这一组做完了' : ok < all ? `这一组 ${all} 个，${ok} 个一次答对` : all > 1 ? `${all} 个都答对了` : play.quiz.right),
    /** 【功能】标题下面：这一组以外，今天还剩几个。单词里可能是新词，所以不写「要复习」 */
    left: (n: number) => `今天还剩 ${n} 个`,
    /** 两份单子的小标题 */
    wrong: practice.shaky, /** 说得不顺（say 的 2）也在这一堆 */ shaky: SHAKY,
    /** 点了 quiet，这一组又全是要说的，没有能拼的 */
    none: '这一组都要开口说，方便出声的时候再练',
    /** 【功能】 */
    leave: names.leave, more: names.again,
  },

  /** 【功能】读屏：拼出来的那一行 ／ 下面还能选的几块 ／ 对的、错的选项 */
  aria: { tray: '拼出来的句子', pool: '可以选的词', right: review.aria.right, wrong: review.aria.wrong },
};
