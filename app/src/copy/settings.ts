// 【功能】
/** 设置（/settings） */
import type { BadBackup } from '../store';
import { common } from './common';
import { due } from './due';

const { names } = common;

/** 【提示】读不了的时候什么都没动 */
const backupErrors: Record<BadBackup, string> = {
  read: '这个文件打不开，学习记录没变。换一个文件',
  other: '这不是波波岛的备份，学习记录没变。换一个文件',
  newer: '这份备份比较新，学习记录没变。关掉波波岛，重新打开再试',
  broken: '这份备份缺了一块，学习记录没变。换一份备份',
};

/** 【提示】清除学习记录会清掉的 */
const CLEARED = `${names.vocab}、${names.sentences}、对话和${names.forms}的进度，${names.time}、${names.keep}、${names.records}、${names.atlas}、文桑聊天记录、搜索历史和设置，`;

export const settings = {
  title: names.settings,

  size: '字号',
  sizes: ['标准', '大', '更大'],
  kana: common.kana,
  noise: '环境音',

  backup: '学习记录',
  save: '备份',
  /** 文件名开头跟以前一样 */
  fileName: (year: number, month: string, day: string) => `波波岛备份 ${year}-${month}-${day}.json`,
  saved: '备份完成',
  restore: '恢复备份',
  pick: '选择备份文件',
  /** 【提示】存不进去的时候 */
  lost: '学习记录没存住，关掉就没了。先备份',
  backupErrors,
  /**
   * 【提示】哪些合、哪些换，照 store 的 restoreBackup 写：它把整份记录换掉，另存的几样（takeRest：单词、句子、变形、练习时间、图鉴的星）合起来。
   * 复习页「你的句子」要单独写出来，写它的名字：它在换掉的那份里，光说「句子的进度不会丢」，他会以为它也不动；写「没听懂的句子」，猜的人看了两遍，说「同样是句子」。
   * 登录着的（现在没开）不是这样：一同步，换掉的又从云上合回来。开的时候要另写一句
   */
  restoring: {
    title: '恢复备份',
    /** day：「今天」「昨天」「12 月 3 日」 */
    about: (day: string | null) => `${day ? `这份是${/^\d/.test(day) ? ' ' : ''}${day}存的。` : ''}${names.vocab}、${names.sentences}和${names.forms}的进度、${names.time}、${names.atlas}不会丢，会跟备份里的合在一起。对话的进度、${names.records}、${names.keep}、设置，还有${names.review}页的「${due.own.title}」，会换成备份里的，换了找不回来。想留着现在的，先点「取消」，再点「备份」。`,
    /** 只比会换掉的：听过几段、收藏几条，有一样少就出 */
    fewer: `备份里的${names.records}或${names.keep}比现在少，恢复以后会少掉一些。`,
    ok: '恢复', no: '取消', done: '恢复完成',
  },

  anki: '导出到 Anki',

  /** 【提示】记录坏了，读不出来，也没有别的一份能顶上 */
  broken: {
    title: '以前的学习记录打不开了',
    about: '有备份，恢复就行。没有的话从头记起，打不开的那份替你留着，也能导出来。',
    save: '导出那份',
    /** 设置里的一行 */
    row: '导出打不开的学习记录',
    file: (year: number, month: string, day: string) => `波波岛打不开的记录 ${year}-${month}-${day}.txt`,
  },

  /** 文桑：开着就是答应发，关掉了下次问之前会再说一遍 */
  wen: names.wen,

  clear: '清除学习记录',
  /**
   * 【提示】清掉哪些，照 store 的 clearAll 和 Settings 里那个按钮写。跟文桑聊过的（ai 的 forgetAnswers）、搜索历史只存在这台设备上，不同步。
   * about：没登录的。signed：登录着的，代替 about；按下去会先退出登录。没有云的时候别出 signed：设置里没有登录，看不懂
   */
  clearing: {
    about: `${CLEARED}都会清空，找不回来。已下载的对话还在。想留一份，先备份。`,
    signed: `${CLEARED}都会从这台设备清空，还会退出登录。已经同步到云端的还在，重新登录就能找回；文桑聊天记录和搜索历史找不回来。已下载的对话还在。`,
    ok: '清除', no: '取消', done: '清除完成',
  },

  about: '关于',
  /** 署名：声音库的规约要求写出来，名字照它们自己的写法，不能改也不能省。用了哪些见 audio/coverage.json 的 voices */
  credits: '一部分录音用了 VOICEVOX:WhiteCUL、VOICEVOX:波音リツ、VOICEVOX:玄野武宏、VOICEVOX:No.7、VOICEVOX:剣崎雌雄、VOICEVOX:青山龍星',
};
