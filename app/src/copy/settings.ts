/** 设置（/settings） */
import type { BadBackup } from '../store';
import { common } from './common';

const { names } = common;

const backupErrors: Record<BadBackup, string> = {
  read: '这个文件打不开，换一个',
  other: '这不是波波岛的备份',
  newer: '这份备份比较新。关掉波波岛，重新打开再试',
  broken: '这份备份缺了一块，换一份',
};

export const settings = {
  title: names.settings,

  size: '字的大小',
  sizes: ['标准', '大', '更大'],
  kana: common.kana,
  noise: '背景人声',

  backup: '记录',
  save: '备份',
  /** 文件名开头跟以前一样 */
  fileName: (year: number, month: string, day: string) => `波波岛备份 ${year}-${month}-${day}.json`,
  saved: '备份好了',
  restore: '恢复备份',
  pick: '选备份文件',
  /** 存不进去的时候 */
  lost: '记录没存住，关掉就没了。先备份',
  backupErrors,
  restoring: {
    title: '恢复备份',
    /** day：「今天」「昨天」「12 月 3 日」 */
    about: (day: string | null) => `${day ? `这份是${/^\d/.test(day) ? ' ' : ''}${day}存的。` : ''}现在的记录会换成备份里的。`,
    fewer: '备份里的比现在少。',
    ok: '恢复', no: '算了', done: '恢复好了',
  },

  anki: '导出到 Anki',

  /** 记录坏了，读不出来，也没有别的一份能顶上 */
  broken: {
    title: '以前的记录打不开了',
    about: '有备份，恢复就行。没有的话从头记起，打不开的那份替你留着，也能导出来。',
    save: '导出那份',
    /** 设置里的一行 */
    row: '导出打不开的记录',
    file: (year: number, month: string, day: string) => `波波岛打不开的记录 ${year}-${month}-${day}.txt`,
  },

  /** 文桑：开着就是答应发，关掉了下次问之前会再说一遍 */
  wen: names.wen,

  clear: '清除记录',
  clearing: { about: '收藏的、听过的、练过的，还有设置，都会清空，找不回来。下载的还在。', ok: '清除', no: '算了', done: '清空了' },

  about: '关于',
  /** 署名：声音库的规约要求写出来，名字照它们自己的写法，不能改也不能省。用了哪些见 audio/coverage.json 的 voices */
  credits: '一部分录音用了 VOICEVOX:WhiteCUL、VOICEVOX:波音リツ、VOICEVOX:玄野武宏、VOICEVOX:No.7、VOICEVOX:剣崎雌雄、VOICEVOX:青山龍星',

  /** 只在 iPhone、iPad 的 Safari 里出现 */
  install: {
    title: '加到主屏幕',
    /** 首页的小卡片上 */
    soon: (device: string) => `一周不打开，${device} 会清掉记录`,
    why: (device: string) => `一周不打开，${device} 会清掉记录。加到主屏幕就不会。`,
    steps: ['备份记录', '点分享按钮，选「添加到主屏幕」（ホーム画面に追加）', '从主屏幕打开，恢复备份'],
  },
};
