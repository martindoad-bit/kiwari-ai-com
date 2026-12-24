/** 一问一答，做题 */
import { common } from './common';

const { names } = common;

export const practice = {
  start: '开始',
  next: '下一题',
  nextLine: common.nextLine,
  /** 最后一题的按钮 */
  toResult: '看结果',
  skip: '跳过',
  end: common.back,
  place: (n: number, all: number) => `第 ${n} 题，共 ${all} 题`,
  placeLine: common.lineOf,

  /** 放录音的卡片 */
  sound: {
    play: '放录音',
    playing: '正在放…',
    again: common.replay,
    failed: common.sound.failed,
    /** 录音放不出来，看着字也能答 */
    readInstead: '看着字答',
  },
  /** 看着字答的，不进成绩 */
  readNote: '看着字答的，不算对错',

  ask: {
    /** 没放完，还不能选 */
    wait: '听完再选',
    meaning: '是什么意思？',
    reply: '怎么答？',
    /** 选项是中文的（广播、机器） */
    which: '哪个对？',
    heard: '听到的是哪个？',
    read: '怎么读？',
  },
  right: '对',
  wrong: '不对',
  /** 选项右边（读屏也念） */
  yours: '你选的',
  picked: '选对了',
  answer: '正确答案',
  hearAnswer: '听正确答案',

  quick: {
    title: names.quick,
    /** 只在第一次出 */
    intro: '听一句，答一句',
    about: (n: number) => `${n} 句，先选意思，再自己答，最后听示范`,
    yourTurn: '换你答',
    yourTurnAbout: '说出声，再听示范，不一样也没关系',
    said: '说完了，听示范',
    model: '示范',
    modelAgain: '再听示范',
    modelFailed: '示范没放出来，先看字',
    others: (n: number) => `还能这样答（${n} 种）`,
    /** 做完：列出来，想听再点 */
    missed: (n: number) => `没听出来的 ${n} 句`,
    allRight: (n: number) => `${n} 句都听出来了`,
    /** 做完，听出来的也列着，想记的可以记 */
    got: '听出来的',
    more: '再来几句',
    none: '这里没有要答的句子',
  },

  quiz: {
    title: names.quiz,
    /** 开始页：总数，做过的 */
    count: (all: number) => `${all} 题`,
    before: (done: number, right: number) => `做过 ${done} 题，对 ${right} 题`,
    all: '全部做一遍',
    rest: (n: number) => `做剩下的 ${n} 题`,
    wrongOnly: (n: number) => `只做错的 ${n} 题`,
    /** 题多的：一次做几题，或者选一类 */
    some: (n: number) => `做 ${n} 题`,
    orGroup: '也可以只做一类',
    none: '这里没有题',
    /** 看着说的题 */
    sayFirst: '先说出声，再听示范',
    hearModel: '听示范',
    saidIt: '刚才说出来了吗？',
    notYet: '没说出来',
    didSay: '说出来了',
    /** 后面接日文 */
    notThis: '别说成：',
  },

  result: {
    score: (all: number, right: number) => (right === all ? `${all} 题都对` : `${all} 题，对 ${right} 题`),
    /** 看着说的题 */
    saidScore: (all: number, said: number) => `${all} 句，说出来 ${said} 句`,
    /** 全是看着字答的 */
    noScore: '都是看着字答的，不算对错',
    wrong: '没答对的',
    /** 没答对的里面，还有看着字答的 */
    wrongOrRead: '没答对的，和看着字答的',
    right: '答对的',
    correct: '正确答案：',
    keep: (n: number) => (n === 1 ? '把这一句记下来' : `把这 ${n} 句记下来`),
    kept: common.keptFirst,
    again: (n: number) => (n === 1 ? '再做这一题' : `再做这 ${n} 题`),
    more: (n: number) => `再做 ${n} 题`,
  },
};
