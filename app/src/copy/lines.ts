/** 播放页中间：对话气泡、一句的工具、原文最后那一块 */
import { common } from './common';

const { names } = common;
/** 说话的人是做什么的。人名、「楼下的人」，写「别的人」 */
const ROLE = /(店员|店长|店主|服务员|前台|工作人员|站务员|司机|警察|医生|牙医|护士|药剂师|接线员|快递员|理发师|按摩师|维修工|技师|职员|老师|教练|同事|前辈|后辈|客户|管理员|面试官|保安|房产中介|房东|邻居|引导员|广播|语音|收银机)$/;

export const lines = {
  /** 盖着的一句（读屏） */
  hidden: (n: number, who: string) => `放第 ${n} 句${who ? `，${who}说的` : ''}`,
  open: '掀开',
  shut: '盖上',
  openOf: (n: number) => `掀开第 ${n} 句`,
  /** 中文没显示时，点开的那句里才有 */
  zh: '看中文',
  /** 接话的时候，轮到自己的那句 */
  turn: '轮到你',

  /** 点开一句才出来的 */
  tools: {
    label: (n: number) => `第 ${n} 句`,
    slow: '放慢',
    loop: '循环',
    record: '录音对比',
    dictate: '听写',
    others: '换个说法',
    ask: names.askWen,
    keep: common.keep,
    kept: common.kept,
    more: '更多',
    range: '选几句放',
    from: '从这句放',
    copy: '复制',
    copied: '复制好了',
    /** 长对话：现在这一场，换地方之前的那几句 */
    stage: '放这一场',
    cut: '只放一截',
    /** 正在放的那句旁边的「⋯」（读屏） */
    open: '这一句的工具',
    /** 手帐里的句子、问法：去它本来那段对话 */
    home: (place: string) => (place ? `去这段对话：${place}` : '去这段对话'),
    /** 里面展开着的，右上角 */
    fold: common.fold,
  },
  /** 点了「选几句放」以后 */
  rangeHint: '再点一句，放到那句为止',
  cancel: '不选了',
  /** 长对话里换地方的那一行，点了从那里放（读屏） */
  gap: (text: string) => `从这里放：${text}`,

  /** 只放一截：一句里的几个词 */
  cut: {
    name: '只放一截',
    from: '点一个词，从它开始放',
    to: '再点一个词，放到它为止',
    on: '循环',
    play: '放这一截', stop: '停',
    whole: '回到整句',
    failed: common.sound.failed,
  },

  record: {
    title: '录音对比',
    original: '听原句',
    start: '录',
    stop: (sec: number) => `停，录了 ${sec} 秒`,
    stopShort: '停',
    going: (sec: number) => `录了 ${sec} 秒`,
    again: '重录',
    mine: '听自己的',
    both: '轮着放',
    /** 第一次录的时候说一声 */
    note: common.mic.kept,
    /** 手机能把话变成字的才有 */
    phone: '说给手机听',
    listening: '在听，说吧',
    phoneStop: '说完了',
    /** 声音会传给做浏览器的公司：点之前就要写清 */
    phoneNote: '看它听成什么。声音会传给做浏览器的公司',
    heard: '手机听成了：',
    same: '手机听到的跟原句一样',
    phoneFailed: '没听出来，再说一次',
    phoneDenied: common.mic.denied,
  },

  dictate: {
    title: '听写',
    about: '听到什么打什么，汉字、假名都行',
    /** 读屏 */
    box: '听到的',
    again: '再听一遍',
    check: '对答案',
    right: '都听出来了',
    /** 后面跟着几个音：は、ご */
    missed: '没听出来的：',
    /** 打的是另一句话 */
    far: '跟这句对不上',
    /** 打的是完整的说法，后面跟录音里那几个字 */
    short: '意思对，录音里说的是短的：',
    /** 漏得多，不一个一个列 */
    many: '有颜色的几处没听出来',
    extra: '多打的：',
    /** 打了少见的汉字，不知道念什么 */
    odd: '认不出读音的字：',
    typed: '你打的：',
    retry: '再写一次',
    next: common.nextLine,
  },

  others: {
    title: '换个说法',
    /** 同一个意思，换个讲法。who 认得出是做什么的才写：「别的店员这么问」 */
    theirs: (who: string, asks: boolean) => `别的${ROLE.test(who) ? who.replace(/^[\d ]+/, '') : '人'}这么${asks ? '问' : '说'}`,
    /** 同一类事，说的内容不一样（多少钱、怎么走） */
    diff: '这时候还会听到', diffAbout: '每句说的事不一样',
    /** 行和不行的说法都有 */
    both: '也可能这么说', bothAbout: '有的意思正相反',
    /** 答「はい」会答反的那几种问法 */
    yes: (means: string) => `答「はい」＝${means}`,
    /** 你要说的：列的是能怎么答，不一定跟原句一个意思 */
    mine: '可以这么答',
    elsewhere: '别的对话里也有',
    playAll: names.playThese,
    more: (n: number) => `再看 ${n} 种`,
    /** 一种现成的都没有 */
    none: '对话里没有别的说法',
    ask: `${names.askWen}：还能怎么说`,
    openClip: '听这段',
  },

  /** 原文最后 */
  tail: {
    todo: '听完要做什么',
    picks: '这段可以记的',
    more: (n: number) => `再看 ${n} 条`,
    asks: '这段里问了什么',
    tell: names.tell,
    talk: names.talk,
  },
};
