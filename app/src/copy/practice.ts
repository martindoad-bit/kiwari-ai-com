/** 一问一答（/unit/5.3/quick），做题（/unit/5.3/test、/unit/0.3/bank），录音对比 */
import { common } from './common';

const { names } = common;

export const practice = {
  /** 底下三个按钮。左边只有图标，字给读屏 */
  prev: '上一句',
  next: '下一句',
  again: common.replay,

  /** 放录音的卡片 */
  sound: {
    /** 读屏：放录音的大按钮 */
    play: '放录音',
    playing: '正在放…',
    failed: common.sound.failed,
    slow: '放慢',
    open: '掀开',
    shut: '盖上',
    meaning: '看意思',
    covered: '盖着的一句',
  },

  /** 录音对比 */
  compare: {
    record: '录',
    asking: common.mic.asking,
    stop: (secs: number) => `停（${secs} 秒）`,
    mine: '听自己的',
    turns: '轮着放',
    again: '重录',
    private: common.mic.kept,
    /** 跟谁比：示范，或者原句 */
    model: '听示范',
    line: '听原句',
  },

  quick: {
    title: names.quick,
    /** 第一行：现在问的是哪些。点开能挑。只问一样时不用这个，写它的名字：「要不要袋子」 */
    asksNow: (n: number) => `问 ${n} 样`,
    linesNow: (n: number, only: boolean) => (only ? `没听出来的 ${n} 句` : `${n} 句`),
    pick: '挑着问',
    asks: '问什么',
    levels: '难度',
    all: '全部',
    missed: '只要没听出来的',
    /** 挑完的按钮。这里是对面问、你来答，不是放着听 */
    go: (n: number) => `问这些（${n} 句）`,
    none: '这样挑，一句也没有',
    /** 只要没听出来的，听完了 */
    noMissed: '没听出来的，现在都听出来了',
    everything: '全部都要',

    yourTurn: '轮到你',
    answer: '怎么答',
    choose: '选意思',
    /** 自己点了选项才有对错 */
    right: '听出来了',
    wrong: '不是这个意思',
    /** 掀开、看过意思以后再选的 */
    notCounted: '看过意思再选的，不记',
    /** 下面一列：这一次问过的 */
    asked: (n: number) => `问过的 ${n} 句`,
    jump: (ja: string) => `回到这一句：${ja}`,
    empty: '这里没有人问话',
  },

  quiz: {
    title: names.quiz,
    prev: '上一题',
    next: '下一题',
    skip: '跳过',
    place: (n: number, all: number) => `第 ${n} 题，共 ${all} 题`,
    /** 点开是所有的题，点哪个去哪个 */
    list: '去第几题',
    mark: { right: '对', wrong: '不对', none: '没做过' },

    ask: {
      /** 选项是日文的 */
      reply: '怎么答？',
      /** 选项是中文的（广播、机器） */
      which: '哪个对？',
      meaning: '是什么意思？',
      heard: '听到的是哪个？',
      read: '怎么读？',
      say: '用日语怎么说？',
    },
    right: '对',
    wrong: '不对',
    /** 选项右边（读屏也念） */
    yours: '你选的',
    picked: '选对了',
    answer: '是这个',
    /** 「是这个」旁边的喇叭（读屏） */
    hearAnswer: '听这一句',
    notCounted: '看着字答的，不记',

    /** 看着说的题 */
    model: '听示范',
    didSay: '说出来了',
    notYet: '没说出来',
    /** 后面接日文 */
    notThis: '别说成：',

    /** 题多的那几处：先挑做哪些 */
    modes: { 听: '听着选', 看: '看着选', 说: '自己说' },
    modesLabel: '怎么做',
    unsolved: '只要没答对的',
    start: (n: number) => `做这些（${n} 题）`,
    groups: '也可以只做一种',
    /** 几件事一起做时，一种前面写上是哪件事的 */
    groupOf: (unit: string, group: string) => `${unit}：${group}`,
    count: (all: number, done: number, right: number) => (done ? `${all} 题，做过 ${done} 题，对 ${right} 题` : `${all} 题`),
    none: '这样挑，一题也没有',
    everything: '全部都要',
    empty: '这里没有题',

    /** 最后一题后面 */
    end: '后面没有题了',
    missed: '没答对的',
    skipped: '跳过的',
    solved: '答对的',
    correct: '是这个：',
    keepAll: (n: number) => `把这 ${n} 句记下来`,
    redo: (n: number) => (n === 1 ? '再做没答对的那题' : `再做没答对的 ${n} 题`),
    restart: '从第 1 题再来',
  },
};
