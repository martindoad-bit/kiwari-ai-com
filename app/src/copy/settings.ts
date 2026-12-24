/** 设置（/settings）：开关，备份，清空 */
import type { BadBackup } from '../store';
import { ai } from './ai';
import { common } from './common';

const backupErrors: Record<BadBackup, string> = {
  read: '这个文件打不开，换一个试试',
  other: '这不是 Kiwari 的备份，文件名开头一般是「Kiwari备份」',
  newer: '这份备份是新一点的 Kiwari 存的，把这个页面关掉，重新打开再试',
  broken: '这份备份缺了一部分，用不了，换一份试试',
};

export const settings = {
  title: common.names.settings,
  on: '开',
  off: '关',

  text: {
    title: '原文',
    kana: common.kana,
    kanaAbout: '写在汉字上面',
    /** 三选一，字在 study.show */
    show: '打开原文时',
    zh: '带中文',
    zhAbout: '学习本和常用句里',
  },
  sound: {
    title: '声音',
    speed: common.speed,
    speedAbout: '所有录音一起变快、变慢',
    noise: '周围的说话声',
    noiseAbout: '店里、车站这些吵的地方才有',
  },
  ai: {
    title: common.askAi,
    /** 跟第一次问的时候说的是同一句 */
    about: `你问了才会发。${ai.consent.sent}${ai.consent.notSent}`,
    /** 「不看原文讲一遍」里，说的话变成文字，用的是浏览器自带的 */
    dictate: '复述时把说的话变成文字，用的是浏览器自带的听写，有的会联网。',
    /** 问过才有 */
    forget: '清掉问过的答案',
    forgot: '清掉了',
  },

  records: {
    title: '记录',
    about: '记录和学习本只在这台设备的浏览器里。换手机、清理浏览器之前，先存一份备份。',
    /** 存不进去的时候，写在按钮下面 */
    lost: '记录没存进这台设备，关掉页面就没了。先存一份备份。',
    save: '存一份备份',
    /** 浏览器把文件放哪，这里不知道，只说去哪找 */
    saved: '去「下载」里找这份备份',
    fileName: (year: number, month: string, day: string) => `Kiwari备份 ${year}-${month}-${day}.json`,
    restore: '用备份恢复',
    pick: '选备份文件',
    clear: '清空记录',
  },
  backupErrors,

  restoreSheet: {
    title: '用备份恢复',
    /** day：「今天」「昨天」「12 月 3 日」 */
    when: (day: string) => `这份备份是${/^\d/.test(day) ? ' ' : ''}${day}存的。`,
    about: '恢复以后，这台设备上现在的记录会换成备份里的。',
    inBackup: '备份里',
    here: '现在',
    heard: '听过的对话',
    notes: common.names.book,
    clips: (n: number) => `${n} 段`,
    entries: (n: number) => `${n} 条`,
    fewer: '备份里的比现在少。',
    ok: '换成备份里的',
    no: '不换',
    done: '换好了',
  },

  clearSheet: {
    title: '清空记录',
    about: '会从这台设备上删掉：',
    items: (heard: number, notes: number) => [...(heard ? [`听过的 ${heard} 段`] : []), ...(notes ? [`学习本里的 ${notes} 条`] : []), '做过的题，和这里的设置'],
    warn: '删了就找不回来。',
    saveFirst: '先存一份备份',
    ok: '清空',
    no: '不清空',
    done: '清空了',
  },
};
