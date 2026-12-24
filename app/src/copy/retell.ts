/** 复述（/play/编号/say）：跟着念，接对方的话，不看原文讲一遍 */
import { common } from './common';

const { names } = common;

export const retell = {
  title: names.retell,
  /** 三种，没有先后 */
  ways: {
    follow: { name: names.follow, about: '放一句，念一句，可以录下来对着听' },
    reply: { name: names.reply, about: '放对方说的，轮到你就停下来' },
    tell: { name: names.tell, about: '只留几个关键词，用日语讲讲这件事' },
    /** 广播、机器：没有自己要说的，「接对方的话」点不了 */
    noReply: '这段只有对方在说',
  },
  change: '换一种',
  prev: '上一句',
  /** 点「第 3 句，共 17 句」，弹层的标题 */
  jump: '从哪一句开始',

  follow: {
    original: '听原句',
    record: '录下来',
    stop: (sec: number) => `停，录了 ${sec} 秒`,
    again: '重录',
    mine: '听自己的',
    /** 先放原句，再放自己的 */
    both: '对着听',
    /** 开关：关了就是对方说的也念 */
    onlyMine: '只念你那几句',
    next: common.nextLine,
    /** 第一次录的时候说一声。三种都会录 */
    recordNote: '录音不会传出去，离开这页就删掉',
  },

  reply: {
    talking: (who: string) => `${who}在说`,
    /** 只应一声「はい」的，不停下来 */
    skipped: '这句不用说，替你应了',
    yourTurn: '轮到你',
    zh: '看中文',
    ja: '看日文',
    model: '听示范',
    again: '再听对方说的',
    theirText: '看对方说的',
    /** 对方还在说，不想等 */
    cut: '不等了，直接说',
    next: common.nextLine,
    stuck: '对方这句没放出来，看着字接着说',
    modelFailed: '示范没放出来，先看字',
  },

  tell: {
    words: '可以用上这些词',
    mine: '听自己的',
    /** 主按钮。说日语，出来的是文字 */
    dictate: '开始说',
    listening: '在听，可以说了',
    stop: '说完了',
    more: '接着说',
    clear: '重新说',
    /** 手机不能直接识别：用键盘自带的语音输入 */
    noDictate: '点下面的框，把键盘换成日语，用键盘上的麦克风说',
    dictateFailed: '没听出来，再说一次，或者打字',
    dictateDenied: '麦克风没开，去浏览器设置里打开，也可以打字',
    boxLabel: '你讲的',
    box: '说的话会写在这里，也能自己改',
    check: '让 AI 看看',
    /** 只写了几个字 */
    short: '再多讲一两句',
    hear: '听原来的对话',
  },

  /** 一遍说完。不说好不好 */
  done: (n: number) => (n === 1 ? '这一句说完了' : `${n} 句都说完了`),
  again: '再说一遍',
  back: common.back,
  nextClip: common.nextClip,
};
