/** 设置（/settings）：字、声音、备份、文桑、关于 */
import type { BadBackup } from '../store';
import { ai } from './ai';
import { common } from './common';

const { names } = common;

const backupErrors: Record<BadBackup, string> = {
  read: '这个文件打不开，换一个试试',
  other: '这不是波波岛的备份。文件名开头是「波波岛备份」，以前的是「Kiwari备份」',
  newer: '这份备份是新一点的波波岛存的。把这个页面关掉，重新打开再试',
  broken: '这份备份缺了一部分，用不了，换一份试试',
};

export const settings = {
  title: names.settings,
  on: '开',
  off: '关',

  text: {
    title: '字',
    size: '字的大小',
    sizes: ['平常', '大', '更大'],
    /** 字多大，当场看得到 */
    sample: { ja: '袋はご利用ですか？', ruby: '{袋|ふくろ}はご{利用|りよう}ですか？', zh: '要袋子吗？' },
    kana: common.kana,
  },
  sound: {
    title: '声音',
    speed: common.speed,
    noise: '周围的说话声',
  },

  records: {
    title: '备份',
    about: `听过的、${names.book}里的，只在这台设备的浏览器里。换手机、清理浏览器之前，先存一份。`,
    /** 存不进去的时候，写在按钮下面 */
    lost: '记录没存进这台设备，关掉页面就没了。先存一份备份。',
    save: '存一份备份',
    /** 浏览器把文件放哪，这里不知道，只说去哪找 */
    saved: '去「下载」里找这份备份',
    fileName: (year: number, month: string, day: string) => `波波岛备份 ${year}-${month}-${day}.json`,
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
    notes: names.book,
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
    items: (heard: number, notes: number, groups: number) => [...(heard ? [`听过的 ${heard} 段`] : []), ...(notes ? [`${names.book}里的 ${notes} 条`] : []), '做过的题', '问过文桑的、聊过的、讲过的', ...(groups ? [`${names.often} ${groups} 组`] : []), '这里的设置'],
    warn: '删了就找不回来。',
    saveFirst: '先存一份备份',
    ok: '清空',
    no: '不清空',
    done: '清空了',
  },

  wen: {
    title: names.wen,
    /** 跟第一次问的时候说的是同一句 */
    about: `点了才会发。${ai.consent.sent}${ai.consent.notSent}`,
    /** 对着手机说话变成文字，用的是浏览器自带的 */
    dictate: `${common.mic.sent}。`,
    /** 点过「发出去」才有 */
    askAgain: '下次发之前先问',
    askedAgain: '下次会先问',
    /** 问过才有。聊过的、讲过的一起清 */
    forget: '清掉问过、聊过、讲过的',
    forgot: '清掉了',
  },

  about: {
    title: '关于',
    /** 下面几行。第二行是署名：声音库的规约要求写出来，名字照它们自己的写法，不能改也不能省。用了哪些见 audio/coverage.json 的 voices */
    lines: [
      '对话的录音多半是机器念的，有几个字会念错。',
      '其中几个声音用的是 VOICEVOX:WhiteCUL、VOICEVOX:波音リツ、VOICEVOX:玄野武宏、VOICEVOX:No.7、VOICEVOX:剣崎雌雄、VOICEVOX:青山龍星',
      '文桑写的都标着「AI 写的」，记进手帐、导出去也带着。',
    ],
  },
};
